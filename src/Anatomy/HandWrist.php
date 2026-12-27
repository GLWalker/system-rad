<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Digest-pinned teaching derivatives exported from the validated M2 catalog. */
final class HandWrist {
	private const FILES = [
		'landmarks.json' => 'e86315dccf98a8dd01208da6083424c0fd5b8785a416281092acca16c6f68ac7',
		'joints.json' => 'f862f336bed087269715db561b0ee3c70603ea77728865f72eef5a693f60fc9a',
		'left-dorsal.png' => 'bfc7ec6e05795d7ac16c73c96010355a258201e0ad3b63dd51d3ff756cd8ab60',
		'left-palmar.png' => 'b00d35769411602560d165ab2938bd956d6958f445af4cd4c36807992c368d1d',
		'left-radial.png' => '44571c016f04131f26c0e9a340f95a91426165fa28274b1fd298c86bc710ec6a',
		'left-ulnar.png' => 'b1f867897f9a91051ecba1bf1fa21727d34c6f013619df25735b1afd7e276df9',
		'left.glb' => '7a59ca53ef81afef12bcf63830f29b1d1b780cd26eb31f3dbb8108c79aa1fced',
		'left.json' => '3401d8e25f6b036f8907756b0ad7393e6075743c33d0deb1a91f6f545fd0a3ef',
		'pairs.json' => '7c772ab7faad681bb23a950ca87012ed842bafd2822116ebce66acb56c7a5846',
		'right-dorsal.png' => '4ea393d45a816d6de4ebddc8c2b9be7d3839f8e49a269296db4f432d17cac80f',
		'right-palmar.png' => 'aacada7e2572fa71da70b0e69cf19f16a63a045ffa03cc91a8646da0e2ee8cb7',
		'right-radial.png' => 'add0e2e1bfc07fe396c52bd18c3d0d8c4961d1acf22eae0f7fed38fb07d6c269',
		'right-ulnar.png' => 'e76b73b3464fc6dcb583eb2c520a8c6a122acf1614fbaa3844762f1f2bb966db',
		'right.glb' => 'ee9f530812c4d30df80158b31da25272116ab43ad644a1e2e004999202edf79b',
		'right.json' => '397bb0a85ec3ba4b81e9fcb666d1867a6cff3997d6edc5e0892fbac1e3bd7f8e',
	];

	public static function valid_request( string $key ): bool {
		return 1 === preg_match( '~\A(?:(?:catalog|practice|geometry|joints|landmarks)/(?:right|left)|(?:plate|still)/(?:right|left)/(?:dorsal|palmar|radial|ulnar))\z~D', $key );
	}

	private static function demand( bool $ok ): void {
		if ( ! $ok ) {
			throw new \UnexpectedValueException( 'Teaching resource unavailable.' );
		}
	}

	private function bytes( string $name ): string {
		self::demand( isset( self::FILES[ $name ] ) );
		$file = dirname( __DIR__, 2 ) . '/blocks/skeletal-anatomy-laboratory/hand-wrist/' . $name;
		self::demand( is_file( $file ) && is_readable( $file ) && ! is_link( $file ) );
		$bytes = file_get_contents( $file );
		self::demand( false !== $bytes && hash_equals( self::FILES[ $name ], hash( 'sha256', $bytes ) ) );
		return $bytes;
	}

	private function records( string $name ): array {
		return json_decode( $this->bytes( $name . '.json' ), true, 128, JSON_THROW_ON_ERROR );
	}

	public function snapshot( string $side ): array {
		self::demand( self::valid_request( 'catalog/' . $side ) );
		$data = $this->records( $side );
		self::demand( $data['side'] === $side && 29 === count( $data['items'] ) );
		$views = array_column( $this->records( 'pairs' )[ $side ], 'view', 'target' );
		foreach ( $data['items'] as $index => $bone ) {
			$data['items'][ $index ]['reference'] = $views[ $bone['id'] ];
		}
		foreach ( $data['items'] as $item ) {
			self::demand( 'trial.1' === $item['revision'] && self::FILES[ $side . '.glb' ] === $item['sha'] );
		}
		return $data;
	}

	/** Teaching relationships only. No scoring or independent spatial approval. */
	public function joints( string $side ): array {
		$bones = array_column( $this->snapshot( $side )['items'], null, 'id' );
		$registry = $this->records( 'joints' );
		$data = $registry[ $side ];
		$opposite = 'left' === $side ? 'right' : 'left';
		$others = array_column( $registry[ $opposite ]['items'], null, 'id' );
		self::demand( 1 === $data['version'] && $side === $data['side'] && 'trial.1' === $data['revision']
			&& self::FILES[ $side . '.glb' ] === $data['sha'] );
		$seen = [];
		foreach ( $data['items'] as $row ) {
			$id = $row['id'];
			$other = $others[ $row['other'] ];
			$parts = $row['participants'];
			self::demand( ! isset( $seen[ $id ] ) && $other['other'] === $id && $row['label'] === $other['label']
				&& count( array_unique( $parts ) ) >= 2 && count( $parts ) === count( $other['participants'] ) );
			$seen[ $id ] = true;
			foreach ( $parts as $i => $part ) {
				self::demand( isset( $bones[ $part ] ) && $bones[ $part ]['other'] === $other['participants'][ $i ] );
			}
			if ( 'context-only' === $row['status'] ) {
				self::demand( empty( $row['views'] ) && ! isset( $row['attachment'] ) );
				continue;
			}
			$anchors = $row['attachment']['anchors'];
			self::demand( 'technical-only' === $row['status'] && 'individual' === $row['scope']
				&& 2 === count( $parts ) && $parts === array_column( $anchors, 'parent' )
				&& $row['views'] && ! array_diff( $row['views'], [ 'dorsal', 'palmar' ] ) );
			foreach ( $anchors as $anchor ) {
				self::demand( $bones[ $anchor['parent'] ]['topology'] === $anchor['topology'] );
			}
		}
		return $data;
	}

	/** Read-only relationship graph for catalog consumers. No spatial approvals are imported. */
	public function joint_catalog(): Catalog {
		return $this->relationship_catalog( 'joint' );
	}

	public function landmarks( string $side ): array {
		$bones = array_column( $this->snapshot( $side )['items'], null, 'id' );
		$registry = $this->records( 'landmarks' );
		$data = $registry[ $side ];
		$opposite = 'left' === $side ? 'right' : 'left';
		$others = array_column( $registry[ $opposite ]['items'], null, 'id' );
		self::demand( 1 === $data['version'] && $side === $data['side'] && 'trial.1' === $data['revision']
			&& self::FILES[ $side . '.glb' ] === $data['sha'] );
		$seen = [];
		foreach ( $data['items'] as $row ) {
			$id = $row['id'];
			$bone = $bones[ $row['parent'] ];
			$other = $others[ $row['other'] ];
			self::demand( ! isset( $seen[ $id ] ) && $id !== $bone['id'] && $other['other'] === $id
				&& $bone['other'] === $other['parent'] && $other['label'] === $row['label'] );
			$seen[ $id ] = true;
			$a = $row['attachment'] ?? null;
			if ( 'held' === $row['status'] ) {
				self::demand( null === $a && [] === $row['views'] );
				continue;
			}
			self::demand( $a['topology'] === $bone['topology'] && 'frame.gltf' === $a['frame']
				&& 'retained.1' === $a['pose'] && in_array( $a['view'], [ 'dorsal', 'palmar', 'ulnar' ], true )
				&& ( 'ulnar' !== $a['view'] || 'explore' === $row['status'] )
				&& in_array( $row['status'], [ 'technical-only', 'explore' ], true )
				&& $row['views'] === ( 'technical-only' === $row['status'] ? [ $a['view'] ] : [] ) );
		}
		return $data;
	}

	public function landmark_catalog(): Catalog {
		return $this->relationship_catalog( 'landmark' );
	}

	private function relationship_catalog( string $kind ): Catalog {
		$region = 'wsfive.anatomy.region.hand-wrist';
		$db = [
			'schema' => 1,
			'versions' => [
				'content' => $kind . 's.1', 'terminology' => 'teaching.1', 'geometry' => 'trial.1',
				'transforms' => 'retained.1', 'annotations' => 'none',
			],
			'concepts' => [ [
				'id' => $region, 'category' => 'region', 'label' => 'Hand & Wrist',
				'definition' => 'Hand and distal forearm', 'lifecycle' => 'active',
			] ],
			'instances' => [], 'terms' => [], 'relations' => [], 'rights' => [], 'sources' => [],
			'frames' => [], 'representations' => [], 'annotations' => [], 'reviews' => [], 'migrations' => [],
		];
		foreach ( [ 'right', 'left' ] as $side ) {
			$rows = [ 'bone' => $this->snapshot( $side ), $kind => 'joint' === $kind ? $this->joints( $side ) : $this->landmarks( $side ) ];
			foreach ( $rows as $category => $snapshot ) {
				foreach ( $snapshot['items'] as $row ) {
					$id = $row['id'];
					self::demand( str_ends_with( $id, '.' . $side ) );
					$concept = substr( $id, 0, -strlen( $side ) - 1 );
					$reference = $row['source'] ?? 'BodyParts3D 4.0 PART-OF';
					if ( 'right' === $side ) {
						$definition = [
							'id' => $concept, 'category' => $category, 'label' => $row['label'],
							'definition' => $row['region'], 'lifecycle' => 'active', 'group' => $row['group'],
							'classification' => $row['classification'] ?? null, 'scope' => $row['scope'] ?? null,
						];
						if ( isset( $row['parent'] ) ) {
							$definition['parent'] = substr( $row['parent'], 0, -strlen( $side ) - 1 );
						}
						$db['concepts'][] = $definition;
						$db['terms'][] = [
							'id' => 'term.' . $concept, 'concept' => $concept, 'label' => $row['label'],
							'language' => 'en', 'kind' => 'preferred', 'authority' => 'WSFive teaching vocabulary',
							'edition' => '1', 'citation' => $reference, 'verification' => 'pending', 'reuse' => 'permitted',
						];
					}
					$db['instances'][] = [
						'id' => $id, 'concept' => $concept, 'side' => $side, 'regions' => [ $region ],
						'missing' => isset( $row['limitation'] ) ? [ $row['limitation'] ] : [],
					];
					foreach ( [ 'counterpart' => [ $row['other'] ], 'participant' => $row['participants'] ?? [], 'landmark-of' => isset( $row['parent'] ) ? [ $row['parent'] ] : [] ] as $type => $ids ) {
						foreach ( $ids as $to ) {
							$db['relations'][] = [
								'id' => "edge.$type.$id.$to", 'type' => $type, 'from' => $id, 'to' => $to,
								'evidence' => $reference, 'review' => 'pending', 'scope' => 'regional',
								'role' => 'counterpart' === $type ? 'contralateral' : 'bony context',
							];
						}
					}
				}
			}
		}
		return new Catalog( static fn() => $db );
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
		self::demand( 29 === count( $pairs ) );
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
