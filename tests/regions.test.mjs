import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const rows = JSON.parse( execFileSync( 'php', [ fileURLToPath( new URL( 'regions.php', import.meta.url ) ) ], { maxBuffer: 4 * 1024 * 1024 } ) );
const read = name => readFileSync( new URL( '../blocks/skeletal-anatomy-laboratory/' + name, import.meta.url ) );
const moduleURL = code => 'data:text/javascript;base64,' + Buffer.from( code ).toString( 'base64' );

test( 'Region membership is bounded by the editor contract and the source family', () => {
	const names = JSON.parse( read( 'block.json' ) ).attributes.region;
	assert.equal( names.default, 'hand-wrist' );
	assert.deepEqual( Object.keys( rows ), names.enum );
	for ( const region of [ 'fingers', 'thumb', 'hand', 'wrist' ] ) {
		for ( const id in rows[ region ] ) assert.deepEqual( rows[ region ][ id ], rows['hand-wrist'][ id ] );
	}
	for ( const side of [ 'right', 'left' ] ) {
		const distal = 'wsfive.anatomy.joint.distal-radioulnar.' + side;
		assert( rows.forearm[ distal ] && rows['hand-wrist'][ distal ] && ! rows.elbow[ distal ] );
		const id = 'wsfive.anatomy.bone.radius.' + side;
		assert.equal( rows.forearm[ id ].geometry, rows.elbow[ id ].geometry );
		assert.notEqual( rows.forearm[ id ].geometry, rows['hand-wrist'][ id ].geometry );
	}
} );

test( 'Both arm models bind their own anchors and reject stale or foreign targets', async () => {
	const renderer = moduleURL( read( 'renderer.js' ) );
	const { decode } = await import( renderer );
	const { resolve, landmarkTargets, jointTargets } = await import( moduleURL( read( 'targets.js' ).toString().replace( './renderer.js', renderer ) ) );
	for ( const side of [ 'right', 'left' ] ) {
		const base = 'forearm-elbow/' + side;
		const { catalog, practice, landmarks, joints } = JSON.parse( read( base + '.json' ) );
		catalog.region = 'elbow';
		const meshes = await decode( Uint8Array.from( read( base + '.glb' ) ).buffer, catalog );
		for ( const pair of practice ) {
			assert.equal( resolve( pair, catalog, meshes ).item.id, pair.target );
			for ( const change of [ { target: 'unknown' }, { side: 'foreign' }, { view: 'dorsal' }, { topology: 'stale' } ] ) {
				assert.throws( () => resolve( { ...pair, ...change }, catalog, meshes ) );
			}
		}
		for ( const [ registry, bind ] of [ [ landmarks, landmarkTargets ], [ joints, jointTargets ] ] ) {
			const targets = bind( registry, catalog, meshes );
			assert.equal( targets.length, registry.items.filter( i => i.status === 'technical-only' ).length );
			assert.throws( () => bind( { ...registry, side: 'wrong' }, catalog, meshes ) );
			assert.throws( () => bind( registry, { ...catalog, region: 'hand' }, meshes ) );
			for ( const t of targets ) assert( t.item.views.includes( t.a.view ) );
		}
	}
} );
