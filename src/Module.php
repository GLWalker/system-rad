<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

interface Module {
	public static function register(): void;
}
