<?php

declare( strict_types=1 );

namespace SystemRad;

defined( 'ABSPATH' ) || exit;

final class Autoloader {
	private const PREFIX = __NAMESPACE__ . '\\';

	public static function register(): void {
		spl_autoload_register( array( self::class, 'load' ) );
	}

	private static function load( string $class ): void {
		if ( ! str_starts_with( $class, self::PREFIX ) ) {
			return;
		}

		$relative_class = substr( $class, strlen( self::PREFIX ) );
		$segments       = explode( '\\', $relative_class );

		foreach ( $segments as $segment ) {
			if ( ! preg_match( '/\A[A-Za-z_][A-Za-z0-9_]*\z/', $segment ) ) {
				return;
			}
		}

		$file = plugin_dir_path( __FILE__ ) . implode( '/', $segments ) . '.php';
		if ( is_file( $file ) ) {
			require_once $file;
		}
	}
}
