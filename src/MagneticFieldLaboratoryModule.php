<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class MagneticFieldLaboratoryModule implements Module {
	public static function register(): void {
		register_block_type( dirname( __DIR__ ) . '/blocks/magnetic-field-laboratory' );
	}
}
