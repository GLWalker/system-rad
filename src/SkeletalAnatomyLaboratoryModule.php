<?php

declare( strict_types=1 );

namespace SystemRad;

use SystemRad\Anatomy\HandWrist;

defined( 'ABSPATH' ) || exit;

final class SkeletalAnatomyLaboratoryModule implements Module {
	public const ACTION = 'system_rad_hand_wrist';

	public static function allowed(): bool {
		return defined( 'SYSTEM_RAD_ANATOMY_ENABLED' ) && true === SYSTEM_RAD_ANATOMY_ENABLED
			&& in_array( wp_get_environment_type(), [ 'local', 'development' ], true )
			&& defined( 'SYSTEM_RAD_ANATOMY_OWNER' ) && is_user_logged_in()
			&& get_current_user_id() === SYSTEM_RAD_ANATOMY_OWNER
			&& current_user_can( 'manage_options' ) && current_user_can( 'edit_pages' )
			&& defined( 'SYSTEM_RAD_ANATOMY_DIR' ) && is_string( SYSTEM_RAD_ANATOMY_DIR )
			&& defined( 'SYSTEM_RAD_ANATOMY_MANIFEST' ) && is_string( SYSTEM_RAD_ANATOMY_MANIFEST )
			&& HandWrist::private_directory( SYSTEM_RAD_ANATOMY_DIR );
	}

	public static function register(): void {
		if ( ! self::allowed() ) {
			return;
		}
		register_block_type( dirname( __DIR__ ) . '/blocks/skeletal-anatomy-laboratory' );
		add_action( 'admin_post_' . self::ACTION, [ self::class, 'serve' ] );
	}

	public static function serve(): void {
		nocache_headers();
		header( 'Cache-Control: private, no-store, max-age=0' );
		header( 'Cross-Origin-Resource-Policy: same-origin' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Referrer-Policy: no-referrer' );
		header( "Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" );

		if ( ! self::allowed() || 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' )
			|| 'same-origin' !== ( $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin' )
			|| ! is_string( $_POST['_wpnonce'] ?? null )
			|| ! wp_verify_nonce( wp_unslash( $_POST['_wpnonce'] ), self::ACTION ) ) {
			status_header( 403 );
			exit;
		}

		$key = $_POST['resource'] ?? null;
		if ( ! is_string( $key ) || ! HandWrist::valid_request( $key ) ) {
			status_header( 404 );
			exit;
		}

		try {
			$provider = new HandWrist( SYSTEM_RAD_ANATOMY_DIR, SYSTEM_RAD_ANATOMY_MANIFEST );
			[ $type, $side, $view ] = array_pad( explode( '/', $key ), 3, '' );
			if ( 'plate' === $type || 'still' === $type ) {
				$plate = $provider->plate( $side, $view );
				if ( 'still' === $type ) {
					$data = $provider->snapshot( $side );
					header( 'Content-Type: text/html; charset=UTF-8' );
					require dirname( __DIR__ ) . '/blocks/skeletal-anatomy-laboratory/static.php';
				} else {
					header( 'Content-Type: image/png' );
					echo $plate; // Verified binary PNG only.
				}
			} elseif ( 'geometry' === $type ) {
				$bytes = $provider->geometry( $side );
				header( 'Content-Type: model/gltf-binary' );
				echo $bytes; // Verified binary GLB only.
			} else {
				wp_send_json( 'practice' === $type ? $provider->practice( $side ) : $provider->snapshot( $side ) );
			}
		} catch ( \Throwable $error ) {
			// Never expose a private path or contract diagnostic to a browser.
			status_header( 503 );
		}
		exit;
	}
}
