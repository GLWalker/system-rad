<?php
declare( strict_types=1 );

use SystemRad\Anatomy\HandWrist;

if ( 'cli' !== PHP_SAPI ) {
	exit;
}
define( 'ABSPATH', __DIR__ );
function plugin_dir_path( $file ) {
	return dirname( $file ) . '/';
}
require dirname( __DIR__ ) . '/src/Autoloader.php';
SystemRad\Autoloader::register();

function current_user_can( $cap ) { return in_array( $cap, $GLOBALS['caps'], true ); }
function wp_is_serving_rest_request() { return false; }
function is_singular( $type ) { return 'page' === $type; }
function get_queried_object_id() { return 123; }
function get_post_status( $id ) { return $GLOBALS['page_status']; }
function get_block_wrapper_attributes() { return ''; }
function esc_html_e( $text ) { echo $text; }
function esc_url( $url ) { return $url; }
function esc_attr( $value ) { return $value; }
function admin_url( $path ) { return $path; }

// The isolated access test has no WordPress block renderer or HTML API.
final class AccessTestDisclosure {
	public static function render( string $html ): string {
		return $html;
	}
}
class_alias( AccessTestDisclosure::class, SystemRad\Disclosure::class );

function renders_lab( string $status ): bool {
	$GLOBALS['page_status'] = $status;
	ob_start();
	require dirname( __DIR__ ) . '/blocks/skeletal-anatomy-laboratory/render.php';
	$html = ob_get_clean();
	return str_contains( $html, 'data-host' ) && str_contains( $html, 'still/right/dorsal' )
		&& str_contains( $html, 'still/left/dorsal' ) && ! str_contains( $html, 'data-start' );
}

function expect_result( bool $actual, bool $expected ): void {
	if ( $actual !== $expected ) {
		throw new RuntimeException( 'Unexpected laboratory access decision.' );
	}
}

$editor = 'editor' === $argv[1];
$caps   = $editor ? [ 'edit_post' ] : [];
expect_result( renders_lab( 'publish' ), true );
expect_result( renders_lab( 'draft' ), $editor );
expect_result( renders_lab( 'private' ), $editor );
expect_result( renders_lab( 'trash' ), false );

$provider = new HandWrist();
foreach ( [ 'left' => 29, 'right' => 29 ] as $side => $count ) {
	expect_result( 29 === count( $provider->snapshot( $side )['items'] ), true );
	expect_result( $count === count( $provider->practice( $side ) ), true );
	expect_result( str_starts_with( $provider->geometry( $side ), 'glTF' ), true );
	foreach ( [ 'dorsal', 'palmar', 'radial', 'ulnar' ] as $view ) {
		expect_result( str_starts_with( $provider->plate( $side, $view ), "\x89PNG" ), true );
	}
}

foreach ( [ 'catalog/right', 'practice/left', 'geometry/right', 'plate/right/radial', 'still/left/ulnar' ] as $key ) {
	expect_result( HandWrist::valid_request( $key ), true );
}
foreach ( [ '', 'catalog/both', 'geometry/../right', 'geometry/%2e%2e', 'practice/left/x', 'master/right', 'plate/right/ap', "still/left/dorsal\n", 'pairs.json' ] as $key ) {
	expect_result( HandWrist::valid_request( $key ), false );
}

$catalog = $provider->joint_catalog();
foreach ( [ 'left', 'right' ] as $side ) {
	$rows = $provider->joints( $side )['items'];
	expect_result( 31 === count( $catalog->region( 'wsfive.anatomy.region.hand-wrist', $side, 'joint' ) ), true );
	expect_result( 14 === count( array_filter( array_column( $rows, 'views' ) ) ), true );
	foreach ( $rows as $row ) {
		$id = $row['id'];
		expect_result( $row['other'] === $catalog->relations( $id, 'counterpart' )[0]['to'], true );
		$parts = array_column( $catalog->relations( $id, 'participant' ), 'to' );
		expect_result( ! array_diff( $row['participants'], $parts ) && count( $parts ) === count( $row['participants'] ), true );
		expect_result( $catalog->eligibility( $id, 'trial', 'trial.1' )['eligible'], false );
		foreach ( [ 'dorsal', 'palmar', 'radial', 'ulnar' ] as $view ) {
			$context = [ 'pose' => 'retained.1', 'view' => $view, 'interaction' => 'touch' ];
			expect_result( $catalog->eligibility( $id, 'trial', 'trial.1', $context )['eligible'], false );
		}
	}
}

$features = $provider->landmark_catalog();
expect_result( HandWrist::valid_request( 'landmarks/both' ), false );
foreach ( [ 'left' => 62, 'right' => 62 ] as $side => $count ) {
	expect_result( HandWrist::valid_request( 'landmarks/' . $side ), true );
	$rows = $provider->landmarks( $side )['items'];
	expect_result( 64 === count( $features->region( 'wsfive.anatomy.region.hand-wrist', $side, 'landmark' ) ), true );
	expect_result( $count === count( array_filter( array_column( $rows, 'views' ) ) ), true );
	foreach ( $rows as $row ) {
		$id = $row['id'];
		expect_result( $row['other'] === $features->relations( $id, 'counterpart' )[0]['to'], true );
		expect_result( $row['parent'] === $features->relations( $id, 'landmark-of' )[0]['to'], true );
		expect_result( $features->eligibility( $id, 'trial', 'trial.1' )['eligible'], false );
		foreach ( [ 'dorsal', 'palmar', 'radial', 'ulnar' ] as $view ) {
			$context = [ 'pose' => 'retained.1', 'view' => $view, 'interaction' => 'touch' ];
			expect_result( $features->eligibility( $id, 'trial', 'trial.1', $context )['eligible'], false );
		}
	}
}
