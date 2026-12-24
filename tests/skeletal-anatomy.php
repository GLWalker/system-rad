<?php
declare( strict_types=1 );

use SystemRad\Anatomy\HandWrist;
use SystemRad\SkeletalAnatomyLaboratoryModule as Laboratory;

if ( 'cli' !== PHP_SAPI ) {
	exit;
}
define( 'ABSPATH', __DIR__ );
function plugin_dir_path( $file ) {
	return dirname( $file ) . '/';
}
require dirname( __DIR__ ) . '/src/Autoloader.php';
SystemRad\Autoloader::register();

function wp_get_environment_type() { return $GLOBALS['environment']; }
function get_current_user_id() { return $GLOBALS['user']; }
function is_user_logged_in() { return get_current_user_id() > 0; }
function current_user_can( $cap ) { return in_array( $cap, $GLOBALS['caps'], true ); }
function expect_result( bool $actual, bool $expected ): void {
	if ( $actual !== $expected ) {
		throw new RuntimeException( 'Unexpected laboratory access decision.' );
	}
}

$environment = 'local';
$user        = 42;
$caps        = [ 'manage_options', 'edit_pages' ];
expect_result( Laboratory::allowed(), false );
define( 'SYSTEM_RAD_ANATOMY_ENABLED', 'off' !== $argv[1] );
define( 'SYSTEM_RAD_ANATOMY_OWNER', 42 );
expect_result( Laboratory::allowed(), false );

$root = sys_get_temp_dir() . '/sr-' . bin2hex( random_bytes( 12 ) );
if ( ! mkdir( $root, 0700 ) ) {
	throw new RuntimeException( 'Cannot create synthetic fixture.' );
}
try {
	$manifest = '{"version":1}';
	file_put_contents( $root . '/manifest.json', $manifest );
	define( 'SYSTEM_RAD_ANATOMY_DIR', realpath( $root ) );
	define( 'SYSTEM_RAD_ANATOMY_MANIFEST', hash( 'sha256', $manifest ) );
	expect_result( Laboratory::allowed(), SYSTEM_RAD_ANATOMY_ENABLED );
	$environment = 'production';
	expect_result( Laboratory::allowed(), false );
	$environment = 'development';
	expect_result( Laboratory::allowed(), SYSTEM_RAD_ANATOMY_ENABLED );
	foreach ( [ 0, 43 ] as $user ) {
		expect_result( Laboratory::allowed(), false );
	}
	$user = 42;
	foreach ( [ [], [ 'manage_options' ], [ 'edit_pages' ] ] as $caps ) {
		expect_result( Laboratory::allowed(), false );
	}
	$_SERVER['DOCUMENT_ROOT'] = $root;
	expect_result( HandWrist::private_directory( SYSTEM_RAD_ANATOMY_DIR ), false );
	unset( $_SERVER['DOCUMENT_ROOT'] );
	try {
		new HandWrist( SYSTEM_RAD_ANATOMY_DIR, str_repeat( '0', 64 ) );
		throw new RuntimeException( 'Accepted an untrusted manifest.' );
	} catch ( UnexpectedValueException $expected ) {
		// Rejected before data loading.
	}
} finally {
	unlink( $root . '/manifest.json' );
	rmdir( $root );
}

foreach ( [ 'catalog/right', 'practice/left', 'geometry/right', 'plate/right/radial', 'still/left/ulnar' ] as $key ) {
	expect_result( HandWrist::valid_request( $key ), true );
}
foreach ( [ '', 'catalog/both', 'geometry/../right', 'geometry/%2e%2e', 'practice/left/x', 'master/right', 'plate/right/ap', "still/left/dorsal\n", 'pairs.json' ] as $key ) {
	expect_result( HandWrist::valid_request( $key ), false );
}
