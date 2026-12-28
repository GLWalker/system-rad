<?php
declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Restrict directory records and practice to the selected publishing region. */
final class Regional {
	public const LABELS = [
		'hand-wrist' => 'Hand & Wrist', 'fingers' => 'Fingers', 'thumb' => 'Thumb',
		'hand' => 'Hand', 'wrist' => 'Wrist', 'forearm' => 'Forearm', 'elbow' => 'Elbow',
	];
	private const FILES = [
		'elbow-left-anterior.png' => '243f40bf706ace9371f2a17701272889424400a05b206cce91e84643f81d15e0',
		'elbow-left-lateral.png' => 'cd5935ff6ec567002e0013e3dcb05713efed0c2f54fec18ecbe58c35e3e5cec9',
		'elbow-left-medial.png' => 'b2e2acc71f3294948c575f172b903fd7e604de1c242ed04011b7bcf36c6f1db4',
		'elbow-left-posterior.png' => '8d5d366d020f6379fc6c3334095d168f6e444f2f21a25c0e7945fbe84584bcf6',
		'elbow-right-anterior.png' => 'fbff8457ee0bd66d16db56b4960aaeaa9982bfc1546678b13c59c77ca1c2e1c6',
		'elbow-right-lateral.png' => 'a20c0b5cc9bada6229f1e8d9a317b9c88bc7a41998511ac4e8f8e229f684c832',
		'elbow-right-medial.png' => '7e7bc072703cd454a1bede5423cdfb9429e5bd3db35ff1147f7b054e26901155',
		'elbow-right-posterior.png' => 'b5f1db614336ccdd4a1e82e3bca85453c430d43f67c4ebf459efbc04b372018e',
		'forearm-left-anterior.png' => 'ede29aa51ea0d8407772e6c633542c8086b85efd077bf23e9557c96a7a0fb94a',
		'forearm-left-lateral.png' => '182c22e72d03b0078f42d829a1dfefbed8420bcdfcac8490c0e4b6779e5d3f65',
		'forearm-left-medial.png' => 'f1a03fdc628ed3d89a87251281b68a686046f581eb661ccd9f9567064b3e4115',
		'forearm-left-posterior.png' => 'ddf803da455dddae2eb20c03350983ad00584815eee17328f03f3cf20d44e94e',
		'forearm-right-anterior.png' => '44049422ecd8503a6e3a1366a74d841e782ca84f050e6b2b501ea747ef295321',
		'forearm-right-lateral.png' => '182426c8be53e0e8e113b214e3b12276d538cf48d0c5296600472f7e76f73060',
		'forearm-right-medial.png' => '31d7f7fa76c7267022040cfdf0e4558d14ee3b58bcd6d474b54d2cd1825bca18',
		'forearm-right-posterior.png' => '9c4b6aa2c33e7e9bf6bd4c57c6f7a9defe2d4672748a0c5e60f2ec12c79b4b29',
		'left.glb' => 'ab0d5d1641342dc63c79e7e5546eacc2b117c28f83131ae12df425f643ff516e',
		'left.json' => '3217af5926b33bb74af3bff5ce99f4aabcb9e6de2352d5cc7403428600d3fd4f',
		'right.glb' => '2991e01d3a72c0b3e98b7b5d18dfe3eb661249afd28be77194825aaaed815437',
		'right.json' => 'fce14d7c29f755bcc68fc868d21cb934a9545154261872528a053ca49b1cf327',
	];
	private string $region;
	private bool $arm;
	private HandWrist $hand;

	public function __construct( string $region ) {
		if ( ! isset( self::LABELS[ $region ] ) ) {
			throw new \InvalidArgumentException();
		}
		$this->region = $region;
		$this->arm = self::arm( $region );
		$this->hand = new HandWrist();
	}

	public static function arm( string $region ): bool {
		return in_array( $region, [ 'forearm', 'elbow' ], true );
	}

	public static function accepts( string $region, string $key ): bool {
		return isset( self::LABELS[ $region ] ) && ( self::arm( $region )
			? 1 === preg_match( '~\A(?:(?:catalog|practice|geometry|joints|landmarks)/(?:right|left)|(?:plate|still)/(?:right|left)/(?:anterior|posterior|medial|lateral))\z~D', $key )
			: HandWrist::valid_request( $key ) );
	}

	private function bytes( string $key ): string {
		if ( ! isset( self::FILES[ $key ] ) ) {
			throw new \InvalidArgumentException();
		}
		$path = dirname( __DIR__, 2 ) . '/blocks/skeletal-anatomy-laboratory/forearm-elbow/' . $key;
		if ( ! is_file( $path ) || is_link( $path ) || ! is_readable( $path ) ) {
			throw new \UnexpectedValueException();
		}
		$bytes = file_get_contents( $path );
		if ( false === $bytes || ! hash_equals( self::FILES[ $key ], hash( 'sha256', $bytes ) ) ) {
			throw new \UnexpectedValueException();
		}
		return $bytes;
	}

	private function arm_data( string $side, string $type ): array {
		$data = json_decode( $this->bytes( "$side.json" ), true, 64, JSON_THROW_ON_ERROR );
		if ( $data['catalog']['side'] !== $side || self::FILES[ "$side.glb" ] !== $data['catalog']['items'][0]['sha'] ) {
			throw new \UnexpectedValueException();
		}
		return $data[ $type ];
	}

	public function snapshot( string $side ): array {
		$data = $this->arm ? $this->arm_data( $side, 'catalog' ) : $this->hand->snapshot( $side );
		$data['region'] = $this->region;
		if ( ! $this->arm ) {
			$data['items'] = array_values( array_filter( $data['items'], function ( $item ) use ( $side ) {
				$digit = in_array( $item['group'], [ 'Phalanges', 'Metacarpals' ], true );
				$thumb = $digit && str_ends_with( $item['id'], "-i.$side" );
				return match ( $this->region ) {
					'fingers' => $digit && ! $thumb,
					'thumb' => $thumb,
					'hand' => ! $item['cropped'],
					'wrist' => $item['cropped'] || 'Carpals' === $item['group'],
					default => true,
				};
			} ) );
		}
		return $data;
	}

	private function subset( string $side, string $type ): array {
		$data = $this->arm ? $this->arm_data( $side, $type ) : $this->hand->$type( $side );
		$ids = array_column( $this->snapshot( $side )['items'], 'id' );
		$data['items'] = array_values( array_filter( $data['items'], function ( $item ) use ( $ids ) {
			if ( $this->arm && ! in_array( $item['membership'] ?? $item['scope'], [ 'both', $this->region ], true ) ) {
				return false;
			}
			return ! array_diff( $item['participants'] ?? [ $item['parent'] ], $ids );
		} ) );
		return $data;
	}

	public function joints( string $side ): array {
		return $this->subset( $side, 'joints' );
	}

	public function landmarks( string $side ): array {
		return $this->subset( $side, 'landmarks' );
	}

	public function practice( string $side ): array {
		if ( $this->arm ) {
			return $this->arm_data( $side, 'practice' );
		}
		$ids = array_column( $this->snapshot( $side )['items'], 'id' );
		return array_values( array_filter( $this->hand->practice( $side ), static fn( $row ) => in_array( $row['target'], $ids, true ) ) );
	}

	public function geometry( string $side ): string {
		return $this->arm ? $this->bytes( "$side.glb" ) : $this->hand->geometry( $side );
	}

	public function plate( string $side, string $view ): string {
		return $this->arm ? $this->bytes( "{$this->region}-$side-$view.png" ) : $this->hand->plate( $side, $view );
	}
}
