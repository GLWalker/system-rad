<?php
declare( strict_types=1 );

use SystemRad\Anatomy\Regional;

if ( PHP_SAPI !== 'cli' ) {
	exit;
}
define( 'ABSPATH', __DIR__ );
function plugin_dir_path( $file ) {
	return dirname( $file ) . '/';
}
require dirname( __DIR__ ) . '/src/Autoloader.php';
SystemRad\Autoloader::register();

function demand( bool $ok ): void {
	if ( ! $ok ) {
		throw new RuntimeException( 'Invalid regional record or membership.' );
	}
}

foreach ( [ [ 'elbow', 'plate/left/dorsal' ], [ 'wrist', 'plate/left/anterior' ], [ 'unknown', 'catalog/right' ],
	[ 'forearm', 'landmarks/both' ], [ 'elbow', 'geometry/../right' ], [ 'thumb', 'practice/%2e%2e' ] ] as $invalid ) {
	demand( ! Regional::accepts( ...$invalid ) );
}
$report = [];
foreach ( Regional::LABELS as $region => $label ) {
	$provider = new Regional( $region );
	foreach ( [ 'left', 'right' ] as $side ) {
		$catalog = $provider->snapshot( $side );
		$ids = array_column( $catalog['items'], 'id' );
		$practice = $provider->practice( $side );
		demand( array_column( $practice, 'target' ) !== [] && ! array_diff( array_column( $practice, 'target' ), $ids ) );
		$hash = hash( 'sha256', $provider->geometry( $side ) );
		$arm = Regional::arm( $region );
		$views = $arm ? [ 'anterior', 'posterior', 'lateral', 'medial' ] : [ 'dorsal', 'palmar', 'radial', 'ulnar' ];
		foreach ( $views as $view ) {
			demand( Regional::accepts( $region, "still/$side/$view" ) );
			demand( str_starts_with( $provider->plate( $side, $view ), "\x89PNG" ) );
		}
		$rows = [ 'bones' => $catalog['items'], 'joints' => $provider->joints( $side )['items'], 'landmarks' => $provider->landmarks( $side )['items'] ];
		foreach ( $rows as $type => $items ) {
			foreach ( $items as $item ) {
				$id = $item['id'];
				demand( str_ends_with( $id, ".$side" ) && ! isset( $report[ $region ][ $id ] ) );
				if ( 'bones' === $type ) {
					demand( $item['sha'] === $hash );
				} else {
					demand( ! array_diff( $item['participants'] ?? [ $item['parent'] ], $ids ) );
					demand( ! array_diff( $item['views'], $views ) );
					demand( (bool) $item['views'] === ( 'technical-only' === $item['status'] ) );
				}
				$report[ $region ][ $id ] = $item + [ 'category' => $type, 'side' => $side, 'geometry' => $hash ];
			}
		}
	}
	foreach ( $report[ $region ] as $id => $record ) {
		demand( $report[ $region ][ $record['other'] ]['other'] === $id );
	}
}
echo json_encode( $report, JSON_THROW_ON_ERROR );
