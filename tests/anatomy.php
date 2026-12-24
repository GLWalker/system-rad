<?php
declare( strict_types=1 );

use SystemRad\Anatomy\Catalog;
use SystemRad\Anatomy\Coordinates;

if ( 'cli' !== PHP_SAPI ) {
	exit;
}
define( 'ABSPATH', __DIR__ );
function plugin_dir_path( $file ) {
	return dirname( $file ) . '/';
}
require dirname( __DIR__ ) . '/src/Autoloader.php';
SystemRad\Autoloader::register();

function check( bool $result, string $case ): void {
	if ( ! $result ) {
		throw new RuntimeException( $case );
	}
	echo "PASS $case\n";
}

function catalog( array $db ): Catalog {
	return new Catalog( static fn() => $db );
}

function rejects( array $db, string $case ): void {
	try {
		catalog( $db );
	} catch ( InvalidArgumentException $exception ) {
		check( true, $case );
		return;
	}
	throw new RuntimeException( 'Accepted ' . $case );
}

$db = require __DIR__ . '/fixtures/anatomy.php';
$c = catalog( $db );
$right = 'alpha.right';
$target = 'mark.right';
$view = [ 'pose' => 'test', 'view' => 'front', 'interaction' => 'touch' ];
switch ( $argv[1] ?? '' ) {
	case 'identity':
		check( [ 'alpha.right', 'beta.right' ] === $c->region( 'area', 'right', 'bone' ), 'sided region' );
		check( 'alpha.left' === $c->relations( $right, 'counterpart' )[0]['to'], 'counterpart' );
		check( 'beta.right' === $c->relations( $right, 'adjacent', true )[0]['from'], 'reciprocal neighbor' );
		$d = $db;
		$d['schema'] = 2;
		rejects( $d, 'unsupported schema' );
		$d = $db;
		array_pop( $d['instances'] );
		rejects( $d, 'missing identity' );
		$d = $db;
		$d['instances'][] = $d['instances'][0];
		rejects( $d, 'duplicate ID' );
		$d = $db;
		$d['instances'][1]['side'] = 'right';
		rejects( $d, 'duplicate sided meaning' );
		$d = $db;
		$d['relations'][4]['to'] = 'beta.right';
		rejects( $d, 'wrong parent' );
		$d = $db;
		$d['relations'][2]['to'] = 'absent';
		rejects( $d, 'orphan' );
		$d = $db;
		array_shift( $d['relations'] );
		rejects( $d, 'one-way counterpart' );
		$d = $db;
		$d['relations'][2]['type'] = $d['relations'][3]['type'] = 'part-of';
		rejects( $d, 'containment cycle' );
		$d = $db;
		foreach ( [ 0, 1 ] as $j ) {
			$term = $d['terms'][ $j ];
			$term['id'] = 'alt.' . $j;
			$term['kind'] = 'synonym';
			$term['label'] = 'shared';
			$d['terms'][] = $term;
		}
		check( 'ambiguous' === catalog( $d )->lookup( 'shared', 'en', 'right' )['status'], 'ambiguous synonym' );
		$d['terms'][5]['verification'] = 'pending';
		check( $right === catalog( $d )->lookup( 'shared', 'en', 'right' )['record']['id'], 'pending synonym filtered' );
		$d['migrations'][] = [
			'id' => 'history.1', 'legacy' => 'old', 'action' => 'alias',
			'successors' => [ $right ], 'version' => '1', 'evidence' => 'test',
		];
		check( $right === catalog( $d )->resolve( 'old' )['record']['id'], 'explicit alias' );
		foreach ( [ 'split', 'merge' ] as $action ) {
			$d['migrations'][0]['action'] = $action;
			check( 'ambiguous' === catalog( $d )->resolve( 'old' )['status'], $action . ' review' );
		}
		$d['migrations'][0]['action'] = 'retire';
		$d['migrations'][0]['successors'] = [];
		check( 'deprecated' === catalog( $d )->resolve( 'old' )['status'], 'retired' );
		$d['migrations'][0]['legacy'] = $right;
		rejects( $d, 'recycled ID' );
		break;

	case 'geometry':
		$p = Coordinates::point( Coordinates::LPS_TO_GLTF, [ 100, 20, 30 ] );
		check( [ .1, .03, -.02 ] === $p && [ 100.0, 20.0, 30.0 ] === Coordinates::point( Coordinates::GLTF_TO_LPS, $p ), 'axis and scale' );
		$a = $c->representation( $right, 'trial', 'v1' )['parts'][0];
		$b = $c->representation( 'alpha.left', 'trial', 'v1' )['parts'][0];
		check( $a['binding']['node'] === $b['binding']['node'] && $a['representation']['hash'] !== $b['representation']['hash'], 'container scopes node' );
		$d = $db;
		$d['representations'][1]['bindings'][0]['instance'] = 'alpha.left';
		rejects( $d, 'swapped side' );
		$d = $db;
		$d['frames'][1]['units'] = 'mm';
		rejects( $d, 'swapped units' );
		$d = $db;
		$d['frames'][1]['toLPS'][0][0] = 1;
		rejects( $d, 'scale applied incorrectly' );
		$d = $db;
		$d['rights'][0]['credit'] = '';
		rejects( $d, 'missing credit' );
		$d = $db;
		$d['sources'][0]['evidence'] = '';
		rejects( $d, 'missing evidence' );
		$d = $db;
		$d['representations'][1]['bindings'][0]['parent'] = 'original.alpha.left';
		rejects( $d, 'wrong parent revision' );
		$d = $db;
		$d['representations'][1]['bindings'][0]['topology'] = hash( 'sha256', 'new mesh' );
		rejects( $d, 'stale anchor' );
		$d = $db;
		$copy = $d['representations'][1];
		$copy['id'] = 'new.copy';
		$copy['revision'] = 'v2';
		$copy['hash'] = hash( 'sha256', 'replacement' );
		$copy['bindings'][0]['topology'] = hash( 'sha256', 'updated' );
		$d['representations'][] = $copy;
		$new = catalog( $d );
		$d['representations'][1]['bindings'][] = [ 'node' => 1, 'mesh' => 1 ] + $d['representations'][1]['bindings'][0];
		check( 2 === count( catalog( $d )->representation( $right, 'trial', 'v1' )['parts'] ), 'multi-part identity' );
		check( $right === $new->representation( $right, 'trial', 'v2' )['parts'][0]['binding']['instance'], 'remesh preserves identity' );
		check( 'unavailable' === $new->representation( $right, 'master', 'v2' )['status'], 'no derivative substitution' );
		check( in_array( 'mark.right:missing_anchor', $new->eligibility( $target, 'trial', 'v2' )['reasons'], true ), 'no anchor inheritance' );
		break;

	case 'eligibility':
		$evaluate = static fn( $data ) => catalog( $data )->eligibility( $target, 'trial', 'v1', $view );
		$pending = $evaluate( $db );
		check( ! $pending['eligible'], 'missing review denies scoring' );
		foreach ( $pending['bases'] as $id => $basis ) {
			foreach ( [ 'technical', 'anatomy', 'rights', 'hq', 'projection' ] as $gate ) {
				$db['reviews'][] = $view + [
					'id' => 'test.' . $id . '.' . $gate, 'target' => $id, 'gate' => $gate,
					'purpose' => 'trial', 'revision' => 'v1', 'use' => 'select', 'basis' => $basis,
					'finding' => 'fixture', 'evidence' => 'synthetic', 'role' => 'test',
					'date' => '2020-01-01', 'decision' => 'approved', 'limitations' => 'synthetic only',
				];
			}
		}
		check( $evaluate( $db )['eligible'], 'exact positive control' );
		$d = $db;
		$d['reviews'] = array_slice( $d['reviews'], 0, 5 );
		check( ! $evaluate( $d )['eligible'], 'no automatic parent approval' );
		$d = $db;
		$d['rights'][0]['annotations'] = 'pending';
		check( in_array( 'mark.right:annotation_rights', $evaluate( $d )['reasons'], true ), 'annotation permission independent' );
		$d = $db;
		$d['rights'][0]['distribution'] = 'pending';
		check( in_array( 'alpha.right:source_restricted', $evaluate( $d )['reasons'], true ), 'distribution permission independent' );
		$d = $db;
		$d['annotations'][] = [ 'id' => 'alternate' ] + $d['annotations'][0];
		check( in_array( 'mark.right:ambiguous_anchor', $evaluate( $d )['reasons'], true ), 'ambiguous spatial evidence' );
		$d = $db;
		$d['instances'] = array_reverse( $d['instances'] );
		check( $evaluate( $d )['eligible'], 'instance order independent' );
		$d['concepts'][1]['definition'] = 'unrelated';
		check( $evaluate( $d )['eligible'], 'unrelated revision preserved' );
		$d['concepts'][0]['definition'] = 'changed';
		check( ! $evaluate( $d )['eligible'], 'dependent definition stale' );
		$d = $db;
		$d['annotations'][0]['points'][0][0] = 0.1;
		check( ! $evaluate( $d )['eligible'], 'changed anchor' );
		$d = $db;
		$d['representations'][1]['hash'] = hash( 'sha256', 'new bytes' );
		check( ! $evaluate( $d )['eligible'], 'changed geometry' );
		foreach ( [ 'pending', 'rejected', 'revoked' ] as $state ) {
			$d = $db;
			$d['reviews'][0]['decision'] = $state;
			check( ! $evaluate( $d )['eligible'], $state );
		}
		$d = $db;
		$d['reviews'][0]['expires'] = '2020-01-02';
		check( ! $evaluate( $d )['eligible'], 'expired' );
		$d = $db;
		$revoked = $db['reviews'][0];
		$revoked['id'] = 'withdrawn';
		$revoked['decision'] = 'revoked';
		$d['reviews'][] = $revoked;
		check( in_array( 'alpha.right:technical:conflict', $evaluate( $d )['reasons'], true ), 'conflict' );
		$d['reviews'][10]['supersedes'] = $db['reviews'][0]['id'];
		check( in_array( 'alpha.right:technical:revoked', $evaluate( $d )['reasons'], true ), 'superseded parent approval' );
		$c = catalog( $db );
		check( ! $c->eligibility( 'alpha.left', 'trial', 'v1', $view )['eligible'], 'wrong side' );
		check( ! $c->eligibility( $target, 'trial', 'v1' )['eligible'], 'wrong use' );
		foreach ( array_keys( $view ) as $key ) {
			check( ! $c->eligibility( $target, 'trial', 'v1', [ $key => 'other' ] + $view )['eligible'], 'wrong ' . $key );
		}
		check( ! $c->eligibility( $target, 'trial', 'v1', [] )['eligible'], 'partial context' );
		break;

	default:
		throw new InvalidArgumentException( 'Unknown test group' );
}
