import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync( new URL( '../blocks/skeletal-anatomy-laboratory/' + path, import.meta.url ) );
const moduleURL = source => 'data:text/javascript;base64,' + Buffer.from( source ).toString( 'base64' );
const renderer = moduleURL( read( 'renderer.js' ) );
const { decode, preset, matrix } = await import( renderer );
const { resolve, landmarkTargets, jointTargets } = await import( moduleURL( read( 'targets.js' ).toString().replace( './renderer.js', renderer ) ) );

for ( const family of ['shoulder-girdle', 'foot-ankle', 'lower-leg'] ) {
 for ( const side of [ 'right', 'left' ] ) {
  const base = family + '/' + side;
  const geometry = Uint8Array.from( read( base + '.glb' ) ).buffer;
  for ( const [ region, row ] of Object.entries( JSON.parse( read( base + '.json' ) ) ) ) {
   test( region + ' ' + side + ' uses scoped, versioned geometry', async () => {
    const { catalog, practice, landmarks, joints } = row;
    assert.equal( catalog.region, region );
    assert.equal( catalog.side, side );
    const meshes = await decode( geometry, catalog );
    const targets = practice.map( a => resolve( a, catalog, meshes ) );
    for ( const a of practice ) {
     for ( const change of [ { region: 'foreign' }, { side: 'foreign' }, { view: 'foreign' }, { sha: 'stale' } ] ) {
      assert.throws( () => resolve( { ...a, ...change }, catalog, meshes ) );
     }
    }
    for ( const [ registry, bind ] of [ [ landmarks, landmarkTargets ], [ joints, jointTargets ] ] ) {
     const entries = bind( registry, catalog, meshes );
     assert.equal( entries.length, registry.items.filter( i => i.status === 'technical-only' ).length );
     for ( const key of [ 'region', 'side', 'revision' ] ) assert.throws( () => bind( { ...registry, [ key ]: 'other' }, catalog, meshes ) );
     targets.push( ...entries );
    }
    for ( const target of targets ) {
     assert( catalog.views.includes( target.a.view ) );
     const camera = preset( catalog, meshes, target.a.view );
     for ( const aspect of [ 0.8, 1.6 ] ) {
      for ( const axis of matrix( camera, aspect ) ) {
       const coordinate = target.p.reduce( ( sum, x, i ) => sum + x * axis[ i ], axis[ 3 ] );
       assert( Math.abs( coordinate ) < 0.96, target.item.label + ' ' + coordinate );
      }
     }
    }
   } );
  }
 }
}

