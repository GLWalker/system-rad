<?php

declare( strict_types=1 );

namespace SystemRad;

use SystemRad\Anatomy\HandWrist;

defined( 'ABSPATH' ) || exit;

final class SkeletalAnatomyLaboratoryModule implements Module {
	public const ACTION = 'system_rad_hand_wrist';

	public static function register(): void {
		register_block_type( dirname( __DIR__ ) . '/blocks/skeletal-anatomy-laboratory' );
		add_action( 'admin_post_nopriv_' . self::ACTION, [ self::class, 'serve' ] );
		add_action( 'admin_post_' . self::ACTION, [ self::class, 'serve' ] );
	}

	public static function serve(): void {
		nocache_headers();
		header( 'Cache-Control: private, no-store, max-age=0' );
		header( 'Cross-Origin-Resource-Policy: same-origin' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Referrer-Policy: no-referrer' );
		header( "Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" );

		// Public, read-only resources. No account, session or mutation.
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' )
			|| 'same-origin' !== ( $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin' ) ) {
			status_header( 403 );
			exit;
		}

		$key = $_POST['resource'] ?? null;
		if ( ! is_string( $key ) || ! HandWrist::valid_request( $key ) ) {
			status_header( 404 );
			exit;
		}

		try {
			$provider = new HandWrist();
			[ $type, $side, $view ] = array_pad( explode( '/', $key ), 3, '' );
			if ( 'plate' === $type || 'still' === $type ) {
				$plate = $provider->plate( $side, $view );
				if ( 'still' === $type ) {
					$data = $provider->snapshot( $side );
					$joints = $provider->joints( $side );
					$landmarks = $provider->landmarks( $side );
					header( 'Content-Type: text/html; charset=UTF-8' );
					require dirname( __DIR__ ) . '/blocks/skeletal-anatomy-laboratory/static.php';
				} else {
					header( 'Content-Type: image/png' );
					echo $plate; // Verified binary PNG only.
				}
			} elseif ( 'landmarks' === $type ) {
				wp_send_json( $provider->landmarks( $side ) );
			} elseif ( 'joints' === $type ) {
				wp_send_json( $provider->joints( $side ) );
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
