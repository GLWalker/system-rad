<?php
/**
 * Plugin Name: System Rad
 * Description: Radiographic Sciences — scientific learning engine.
 * Version: 0.3.0
 * Requires at least: 7.0
 * Requires PHP: 8.0
 * Text Domain: system-rad
 * License: GPL-2.0-or-later
 */

declare( strict_types=1 );

defined( 'ABSPATH' ) || exit;

define( 'SYSTEM_RAD_MIN_WP', '7.0' );
define( 'SYSTEM_RAD_MIN_PHP', '8.0' );

if ( ! is_php_version_compatible( SYSTEM_RAD_MIN_PHP ) || ! is_wp_version_compatible( SYSTEM_RAD_MIN_WP ) ) {
	add_action(
		'admin_notices',
		static function (): void {
			echo '<div class="notice notice-error"><p>';
			echo esc_html__( 'System Rad requires WordPress 7.0 or later and PHP 8.0 or later.', 'system-rad' );
			echo '</p></div>';
		}
	);
	return;
}

require_once plugin_dir_path( __FILE__ ) . 'src/Autoloader.php';
\SystemRad\Autoloader::register();

add_action( 'plugins_loaded', array( \SystemRad\Plugin::class, 'boot' ), 0 );
register_activation_hook( __FILE__, [ \SystemRad\PositionStore::class, "activate" ] );
