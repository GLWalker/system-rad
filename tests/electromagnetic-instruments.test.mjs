import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function source( file ) {
	const url = new URL( '../blocks/electromagnetic-induction-laboratory/' + file, import.meta.url );
	return import( 'data:text/javascript;base64,' + ( await readFile( url ) ).toString( 'base64' ) );
}

const { airCoil, wireAt, initialState, BACKGROUND, NULL_FIELD } = await source( 'model.js' );
const { percentOfScale, rangeFor, profilePath, vectorPath } = await source( 'instruments.js' );
const close = ( actual, expected, tolerance = 1e-6 ) => assert.ok( Math.abs( actual - expected ) <= tolerance, actual + ' vs ' + expected );

test( 'signed scale spans both polarities and all selectable finite-coil peaks', () => {
	assert.deepEqual( [ -5, -2, 0, 2, 5 ].map( v => percentOfScale( v, 5 ) ), [ 0, 30, 50, 70, 100 ] );
	for ( const [ peak, expected ] of [ [ .0069, .01 ], [ .0216, .03 ], [ 2.46447, 3 ], [ 84.3, 100 ], [ 250, 300 ] ] ) {
		const limit = rangeFor( peak );
		assert.equal( limit, expected );
		assert.ok( percentOfScale( peak, limit ) <= 100 && percentOfScale( -peak, limit ) >= 0 );
	}
} );

test( 'reticle endpoints share a scale and invert only screen y', () => {
	assert.equal( vectorPath( 0, 0, 50 ), '' );
	for ( const [ x, y, dx, dy ] of [ [ 0, 20, 0, -14.4 ], [ 0, -20, 0, 14.4 ], [ 0, 40, 0, -28.8 ], [ -9.6, 26.4, -6.912, -19.008 ] ] ) {
		const [ a, b ] = vectorPath( x, y, 50 ).split( 'L' )[ 1 ].split( 'm' )[ 0 ].split( ' ' ).map( Number );
		close( a, dx );
		close( b, dy );
	}
} );

test( 'powered cancellation is restored at 3 cm by changing current alone', () => {
	const probe = ( x, amps ) => wireAt( x, 0, amps, BACKGROUND );
	close( probe( .02, 2 ).magnitude * 1e6, 40 );
	assert.ok( probe( .02, -2 ).magnitude <= NULL_FIELD );
	close( probe( .03, -2 ).total.y * 1e6, 20 / 3 );
	assert.ok( probe( .03, -3 ).magnitude <= NULL_FIELD );
	const sample = wireAt( .02, .03, 2, BACKGROUND );
	close( sample.total.x * 1e6, -120 / 13 );
	close( sample.total.y * 1e6, 20 + 80 / 13 );
} );

test( 'profile samples align with every ruler step, reflect on reversal and pass independent checkpoints', () => {
	const curve = amps => profilePath( x => airCoil( { ...initialState( 'coil' ), x }, amps ).axis * 1000,
		3, -.22, .001, 441, 384, 1400 ).slice( 1 ).split( 'L' ).map( point => point.split( ' ' ).map( Number ) );
	const positive = curve( 2 );
	const negative = curve( -2 );
	const zero = curve( 0 );
	assert.equal( positive.length, 441 );
	positive.forEach( ( [ x, y ], i ) => {
		close( x, 76 + i * 1.4 );
		close( y + negative[ i ][ 1 ], 100 );
		close( zero[ i ][ 1 ], 50 );
		close( y, positive[ 440 - i ][ 1 ] );
	} );
	for ( const [ index, expected ] of [ [ 220, 2.464468 ], [ 320, 1.250401 ], [ 420, .02162 ] ] ) {
		close( ( 50 - positive[ index ][ 1 ] ) * .06, expected );
	}
} );

test( 'every selectable coil geometry has a half-strength target on the 1 mm grid', () => {
	for ( let length = 40; length <= 360; length += 5 ) {
		for ( let radius = 10; radius <= 40; radius++ ) {
			const coil = { turns: 200, length: length / 1000, radius: radius / 1000 };
			// Search the positive half only. Reflection gives the matching negative position.
			let found = false;
			for ( let i = 0; i <= 220; i++ ) {
				const { axis, center } = airCoil( { ...coil, x: i / 1000 }, 2 );
				if ( Math.abs( axis / center - .5 ) <= .03 ) {
					found = true;
					break;
				}
			}
			assert.ok( found, [ length, radius ].join( ' / ' ) );
		}
	}
} );
