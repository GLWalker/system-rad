<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Read-only, local trial adapter. No caller-provided filenames or master fallback. */
final class HandWrist {
	private string $root;
	private array $manifest;

	public static function valid_request( string $key ): bool {
		return 1 === preg_match( '~\A(?:(?:catalog|practice|geometry)/(?:right|left)|(?:plate|still)/(?:right|left)/(?:dorsal|palmar|radial|ulnar))\z~D', $key );
	}

	public static function private_directory( string $path ): bool {
		if ( '' === $path || realpath( $path ) !== $path || ! is_dir( $path ) || ! is_readable( $path . '/manifest.json' ) ) {
			return false;
		}
		foreach ( [ ABSPATH, $_SERVER['DOCUMENT_ROOT'] ?? '', defined( 'WP_CONTENT_DIR' ) ? WP_CONTENT_DIR : '' ] as $web ) {
			if ( '' !== $web && false !== realpath( $web ) && str_starts_with( $path . '/', rtrim( realpath( $web ), '/' ) . '/' ) ) {
				return false;
			}
		}
		return true;
	}

	private static function demand( bool $ok ): void {
		if ( ! $ok ) {
			throw new \UnexpectedValueException( 'Private trial unavailable.' );
		}
	}

	public function __construct( string $root, string $digest ) {
		self::demand( self::private_directory( $root ) );
		$this->root     = $root;
		$this->manifest = json_decode( $this->bytes( 'manifest.json', $digest ), true, 32, JSON_THROW_ON_ERROR );
		self::demand( 1 === $this->manifest['version'] );
	}

	private function bytes( string $name, ?string $expected = null ): string {
		$file = $this->root . '/' . $name;
		self::demand( basename( $name ) === $name && realpath( $file ) === $file && is_file( $file ) && is_readable( $file ) );
		$bytes = file_get_contents( $file );
		self::demand( false !== $bytes && hash_equals( $expected ?? $this->manifest['files'][ $name ], hash( 'sha256', $bytes ) ) );
		return $bytes;
	}

	private function records( string $name ): array {
		return json_decode( $this->bytes( $name . '.json' ), true, 128, JSON_THROW_ON_ERROR );
	}

	private static function resolved( Catalog $catalog, string $id ): array {
		$row = $catalog->resolve( $id );
		self::demand( 'ok' === $row['status'] && $row['record']['id'] === $id );
		return $row['definition'];
	}

	public function snapshot( string $side ): array {
		self::demand( self::valid_request( 'catalog/' . $side ) );
		$catalog = new Catalog( fn() => $this->records( 'catalog' ) );
		$axes    = $this->records( 'axes' )[ $side ];
		$mapping = $this->records( 'bindings' );
		$rows    = [];
		$seen    = [];
		foreach ( $catalog->region( $this->manifest['region'], $side, 'bone' ) as $id ) {
			$definition = self::resolved( $catalog, $id );
			$label      = $definition['label'];
			$lookup     = $catalog->lookup( $label, 'en', $side );
			self::demand( 'ok' === $lookup['status'] && $lookup['record']['id'] === $id );
			$rep = $catalog->representation( $id, 'trial', 'trial.1' );
			self::demand( 'ok' === $rep['status'] && 1 === count( $rep['parts'] ) );
			$part    = $rep['parts'][0];
			$binding = $part['binding'];
			$asset   = $part['representation'];
			$trusted = $mapping[ $id ];
			self::demand( $trusted['side'] === $side && $binding['instance'] === $id && 'GLB' === $asset['format']
				&& 'trial' === $asset['purpose'] && 'trial.1' === $asset['revision']
				&& $trusted['revision'] === $asset['revision'] && $trusted['hash'] === $asset['hash']
				&& $asset['hash'] === $this->manifest['files'][ $side . '.glb' ]
				&& $part['frame']['toLPS'] == Coordinates::GLTF_TO_LPS && $binding['world'] == Coordinates::IDENTITY );
			foreach ( [ 'source', 'node', 'mesh', 'primitive', 'topology' ] as $field ) {
				self::demand( $trusted[ $field ] === $binding[ $field ] );
			}
			self::demand( ! isset( $seen[ $binding['node'] ] ) && 0 === $binding['primitive'] );
			$seen[ $binding['node'] ] = true;
			$counter = $catalog->relations( $id, 'counterpart' );
			self::demand( 1 === count( $counter ) );
			$other = $counter[0]['to'];
			self::demand( $mapping[ $other ]['side'] !== $side && self::resolved( $catalog, $other )['id'] === $definition['id'] );
			$related = [];
			foreach ( [ 'landmark-of', 'surface-of', 'participant' ] as $type ) {
				foreach ( $catalog->relations( $id, $type, true ) as $edge ) {
					$term      = self::resolved( $catalog, $edge['from'] );
					$related[] = [ 'type' => $term['category'], 'label' => $term['label'] ];
				}
			}
			$cropped = isset( $binding['cropZmaxMM'] );
			$group   = $cropped ? 'Forearm' : ( str_starts_with( $label, 'Metacarpal ' ) ? 'Metacarpals' : ( str_contains( $label, 'phalanx' ) ? 'Phalanges' : 'Carpals' ) );
			$rows[]  = [
				'id' => $id, 'other' => $other, 'label' => $cropped ? 'Distal ' . strtolower( $label ) : $label,
				'group' => $group, 'region' => in_array( $this->manifest['hand'], $catalog->relations( $id, 'region' ), true ) ? 'Hand' : 'Forearm',
				'cropped' => $cropped, 'related' => $related, 'sha' => $asset['hash'], 'revision' => $asset['revision'],
				'node' => $binding['node'], 'mesh' => $binding['mesh'], 'primitive' => 0, 'topology' => $binding['topology'],
			];
			$rights = $part['rights'];
		}
		self::demand( 29 === count( $rows ) && 58 === count( $mapping ) );
		return [
			'version' => 1, 'side' => $side, 'axes' => $axes, 'items' => $rows,
			'credit' => $rights['credit'], 'terms' => $rights['uri'], 'notice' => $rights['notice'],
		];
	}

	public function practice( string $side ): array {
		$items = array_column( $this->snapshot( $side )['items'], null, 'id' );
		$pairs = $this->records( 'pairs' )[ $side ];
		$seen  = [];
		foreach ( $pairs as $pair ) {
			$id = $pair['target'];
			self::demand( isset( $items[ $id ] ) && ! isset( $seen[ $id ] ) && $pair['parent'] === $id
				&& $pair['side'] === $side && 'bone' === $pair['kind'] && 'technical-only' === $pair['review']
				&& 1 === $pair['version'] && 'point' === $pair['shape'] && 'frame.gltf' === $pair['frame']
				&& 'retained.1' === $pair['pose'] && 'opaque-interior.1' === $pair['rule']
				&& in_array( $pair['view'], [ 'dorsal', 'palmar' ], true ) );
			foreach ( [ 'revision', 'sha', 'node', 'mesh', 'primitive', 'topology' ] as $field ) {
				self::demand( $pair[ $field ] === $items[ $id ][ $field ] );
			}
			$seen[ $id ] = true;
		}
		self::demand( count( $pairs ) === $this->manifest['counts'][ $side ] );
		return $pairs;
	}

	public function plate( string $side, string $view ): string {
		self::demand( self::valid_request( "plate/$side/$view" ) );
		return $this->bytes( "$side-$view.png" );
	}

	/** Check the exact GLB and per-primitive streams even on local HTTP without Web Crypto. */
	public function geometry( string $side ): string {
		$items = $this->snapshot( $side )['items'];
		$bytes = $this->bytes( $side . '.glb' );
		$size  = unpack( 'V', $bytes, 12 )[1];
		$gltf  = json_decode( substr( $bytes, 20, $size ), true, 64, JSON_THROW_ON_ERROR );
		self::demand( 'glTF' === substr( $bytes, 0, 4 ) && 29 === count( $gltf['nodes'] ) && 29 === count( $gltf['meshes'] ) );
		foreach ( $items as $item ) {
			$node = $gltf['nodes'][ $item['node'] ];
			self::demand( $node['mesh'] === $item['mesh'] );
			$primitive = $gltf['meshes'][ $node['mesh'] ]['primitives'][ $item['primitive'] ];
			$hash      = hash_init( 'sha256' );
			foreach ( [ $primitive['attributes']['POSITION'], $primitive['indices'] ] as $index ) {
				$accessor = $gltf['accessors'][ $index ];
				$view     = $gltf['bufferViews'][ $accessor['bufferView'] ];
				$offset   = 28 + $size + ( $view['byteOffset'] ?? 0 );
				self::demand( 0 === $view['buffer'] && empty( $accessor['byteOffset'] ) && empty( $view['byteStride'] )
					&& $offset >= 28 + $size && $offset + $view['byteLength'] <= strlen( $bytes ) );
				hash_update( $hash, substr( $bytes, $offset, $view['byteLength'] ) );
			}
			self::demand( hash_equals( $item['topology'], hash_final( $hash ) ) );
		}
		return $bytes;
	}
}
