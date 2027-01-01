import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync( new URL( '../blocks/positioning-laboratory/' + name, import.meta.url ) );
const { pixel, layers, validField } = await import( 'data:text/javascript;base64,' + read( 'overlay.js' ).toString( 'base64' ) );
const field = [ [ .2, .1 ], [ .8, .1 ], [ .95, .9 ], [ .05, .9 ] ];

test( 'Complete upright image maps normalized coordinates across aspect changes', () => {
 for ( const [ w, h ] of [ [ 2400, 1600 ], [ 1600, 2400 ], [ 300, 300 ] ] ) {
  assert.deepEqual( pixel( [ .25, .5 ], w, h ), [ w / 4, h / 2 ] );
  assert.deepEqual( pixel( [ 1, 1 ], w, h ), [ w, h ] );
 }
} );
test( 'Field accepts perspective and rejects inverted, collapsed, crossed or invalid corners', () => {
 assert( validField( field ) );
 for ( const p of [ field.slice().reverse(), [ field[1], field[0], ...field.slice(2) ], [], null, [ field[0], ...field.slice(0,3) ] ] ) assert( !validField( p ) );
 for ( const x of [ NaN, Infinity, -1, 2, null, '0.5' ] ) assert( !validField( [ [x,.1], ...field.slice(1) ] ) );
} );
test( 'Directional geometry does not infer a clinical angle and invalid rays remain absent', () => {
 const cr = { mode: 'beam', start: [ 0, .1 ], target: [ .3, .6 ] };
 assert.deepEqual( layers( { cr } ).cr, cr );
 for ( const start of [ undefined, cr.target, [ -1, 1 ] ] ) assert.equal( layers( { cr: { ...cr, start } } ).cr, null );
 assert.equal( layers( { cr: { ...cr, mode: 'other' } } ).cr, null );
} );
test( 'Independent layer limits and explicit marker side', () => {
 const marker = { side: 'L', at: [ .31, .4 ], rotation: -45, size: .09 };
 for ( const shade of [ 0, 45, 100 ] ) assert.deepEqual( layers( { marker, field, shade } ), { marker, field, shade, cr: null } );
 for ( const d of [ { side: '?' }, { rotation: 200 }, { size: 2 }, { at: [] } ] ) assert.equal( layers( { marker: { ...marker, ...d } } ).marker, null );
 assert.equal( layers( { shade: -1 } ).shade, 45 );
} );
test( 'Native defaults and portable, public-only seed', () => {
 const block = JSON.parse( read( 'block.json' ) ), seed = JSON.parse( read( 'seed.json' ) );
 assert.equal( block.name, 'system-rad/positioning-laboratory' );
 assert.equal( seed.schema, 1 );
 assert.equal( Object.keys( seed.records ).length, 54 );
 const charts = Object.values( seed.records ).flatMap( r => Object.values( r.reference.charts ) );
 assert.equal( charts.length, 72 );
 assert.equal( charts.flatMap( chart => chart.rows ).length, 312 );
 assert( seed.records[block.attributes.projection.default] );
 for ( const [ id, p ] of Object.entries( seed.records ) ) {
  assert.match( id, /^[A-Z]+[0-9]+$/ );
  assert.equal( new Set( p.images.map( i => i.id ) ).size, p.images.length );
  for ( const i of p.images ) {
   assert.equal( i.status, 'approved' );
   assert.match( i.sha256, /^[0-9a-f]{64}$/ );
   assert.doesNotMatch( i.path, /\.\.|:|^\/|private-sources/ );
  }
 }
} );

