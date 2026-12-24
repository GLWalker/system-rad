<?php
declare( strict_types=1 );

use SystemRad\Anatomy\Coordinates;

if ( 'cli' !== PHP_SAPI || ! defined( 'ABSPATH' ) ) {
	exit;
}

// Synthetic labels, evidence, objects and review scope only.
$db = [
	'schema' => 1,
	'versions' => array_fill_keys( [ 'content', 'terminology', 'geometry', 'transforms', 'annotations' ], '1' ),
	'concepts' => [],
	'instances' => [],
	'terms' => [],
	'relations' => [],
	'annotations' => [],
	'reviews' => [],
	'migrations' => [],
	'sources' => [],
	'representations' => [],
	'rights' => [
		[
			'id' => 'license.test', 'publisher' => 'fixture', 'release' => 'v1', 'lineage' => 'synthetic',
			'license' => 'test', 'uri' => 'https://example.invalid/license', 'credit' => 'synthetic',
			'evidence' => 'fixture', 'reviewer' => 'fixture', 'evaluation' => 'permitted',
			'distribution' => 'permitted', 'terminology' => 'permitted', 'annotations' => 'permitted',
		],
	],
	'frames' => [
		[
			'id' => 'patient', 'units' => 'mm', 'basis' => 'LPS', 'origin' => 'test',
			'toLPS' => Coordinates::IDENTITY, 'fromLPS' => Coordinates::IDENTITY,
		],
		[
			'id' => 'transfer', 'units' => 'm', 'basis' => 'glTF', 'origin' => 'test',
			'toLPS' => Coordinates::GLTF_TO_LPS, 'fromLPS' => Coordinates::LPS_TO_GLTF,
		],
	],
];
foreach ( [ 'alpha' => 'bone', 'beta' => 'bone', 'mark' => 'landmark', 'area' => 'region' ] as $name => $category ) {
	$concept = [
		'id' => $name, 'category' => $category, 'label' => $name,
		'definition' => 'synthetic.1', 'lifecycle' => 'active',
	];
	if ( 'mark' === $name ) {
		$concept['parent'] = 'alpha';
	}
	$db['concepts'][] = $concept;
	$db['terms'][] = [
		'id' => 'label.' . $name, 'concept' => $name, 'label' => $name, 'kind' => 'preferred',
		'language' => 'en', 'authority' => 'fixture', 'edition' => '1', 'citation' => 'test',
		'verification' => 'verified', 'reuse' => 'permitted',
	];
}
foreach ( [ 'alpha.right', 'alpha.left', 'beta.right', 'mark.right' ] as $id ) {
	[ $concept, $side ] = explode( '.', $id );
	$db['instances'][] = [
		'id' => $id, 'concept' => $concept, 'side' => $side, 'regions' => [ 'area' ], 'missing' => [],
	];
	if ( 'mark' === $concept ) {
		continue;
	}
	$hash = hash( 'sha256', $id );
	$db['sources'][] = [
		'id' => 'source.' . $id, 'instance' => $id, 'rights' => 'license.test', 'member' => $id,
		'url' => 'https://example.invalid/test', 'retrieved' => '2020-01-01', 'hash' => $hash,
		'evidence' => 'fixture', 'presence' => 'present', 'specimen' => 'synthetic', 'variant' => 'test',
	];
	$binding = [
		'instance' => $id, 'source' => 'source.' . $id, 'object' => $id,
		'world' => Coordinates::IDENTITY, 'bounds' => [ [ 0, 0, 0 ], [ 1, 1, 1 ] ],
	];
	$db['representations'][] = [
		'id' => 'original.' . $id, 'purpose' => 'master', 'revision' => 'v1', 'format' => 'OBJ',
		'frame' => 'patient', 'hash' => $hash, 'bindings' => [ $binding ], 'changes' => 'none',
	];
	$db['representations'][] = [
		'id' => 'copy.' . $id, 'purpose' => 'trial', 'revision' => 'v1', 'format' => 'GLB',
		'frame' => 'transfer', 'hash' => hash( 'sha256', 'copy.' . $id ), 'changes' => 'fixture',
		'bindings' => [
			$binding + [
				'parent' => 'original.' . $id, 'node' => 0, 'mesh' => 0, 'primitive' => 0,
				'topology' => hash( 'sha256', 'triangles.' . $id ),
			],
		],
	];
}
foreach ( [
	[ 'counterpart', 'alpha.right', 'alpha.left' ], [ 'counterpart', 'alpha.left', 'alpha.right' ],
	[ 'adjacent', 'alpha.right', 'beta.right' ], [ 'adjacent', 'beta.right', 'alpha.right' ],
	[ 'landmark-of', 'mark.right', 'alpha.right' ],
] as $n => [ $type, $from, $to ] ) {
	$db['relations'][] = compact( 'type', 'from', 'to' ) + [
		'id' => 'edge.' . $n, 'review' => 'verified', 'evidence' => 'test', 'scope' => 'fixture',
	];
}
$db['annotations'][] = [
	'id' => 'anchor.1', 'instance' => 'mark.right', 'parent' => 'alpha.right',
	'representation' => 'copy.alpha.right', 'topology' => hash( 'sha256', 'triangles.alpha.right' ),
	'frame' => 'transfer', 'kind' => 'point', 'points' => [ [ 0, 0, 0 ] ],
	'uncertainty' => 0.01, 'reviewer' => 'test', 'evidence' => 'synthetic', 'reuse' => 'permitted',
];
return $db;
