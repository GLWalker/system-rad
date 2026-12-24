<?php

declare( strict_types=1 );

namespace SystemRad\Anatomy;

defined( 'ABSPATH' ) || exit;

/** Column vectors. Named anatomical directions need not form a rotation. */
final class Coordinates {
	public const IDENTITY = array( [ 1, 0, 0, 0 ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ] );
	public const LPS_TO_GLTF = array( [ .001, 0, 0, 0 ], [ 0, 0, .001, 0 ], [ 0, -.001, 0, 0 ], [ 0, 0, 0, 1 ] );
	public const GLTF_TO_LPS = array( [ 1000, 0, 0, 0 ], [ 0, 0, -1000, 0 ], [ 0, 1000, 0, 0 ], [ 0, 0, 0, 1 ] );

	public static function point( array $matrix, array $point ): array {
		self::vector( $point, 3 );
		self::matrix( $matrix );
		$result = [];
		foreach ( array_slice( $matrix, 0, 3 ) as [ $x, $y, $z, $offset ] ) {
			$result[] = $x * $point[0] + $y * $point[1] + $z * $point[2] + $offset;
		}
		self::vector( $result, 3 );
		return $result;
	}

	public static function vector( array $values, int $size ): void {
		if ( array_keys( $values ) !== range( 0, $size - 1 ) ) {
			throw new \InvalidArgumentException( 'Invalid dimensions' );
		}
		foreach ( $values as $n ) {
			if ( ! ( is_int( $n ) || is_float( $n ) ) || ! is_finite( $n ) ) {
				throw new \InvalidArgumentException( 'Non-finite coordinate' );
			}
		}
	}

	public static function matrix( array $matrix ): void {
		if ( array_keys( $matrix ) !== [ 0, 1, 2, 3 ] || [ 0, 0, 0, 1 ] != $matrix[3] ) {
			throw new \InvalidArgumentException( 'Invalid affine matrix' );
		}
		foreach ( $matrix as $row ) {
			self::vector( $row, 4 );
		}
	}

	public static function frame( array $frame ): void {
		$metres = 'm' === $frame['units'];
		self::matrix( $frame['toLPS'] );
		self::matrix( $frame['fromLPS'] );
		if ( $frame['toLPS'] != ( $metres ? self::GLTF_TO_LPS : self::IDENTITY )
			|| $frame['fromLPS'] != ( $metres ? self::LPS_TO_GLTF : self::IDENTITY ) ) {
			throw new \InvalidArgumentException( 'Inconsistent units or transform' );
		}
	}
}
