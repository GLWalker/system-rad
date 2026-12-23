import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const url = new URL( '../blocks/electromagnetic-induction-laboratory/model.js', import.meta.url );
const { wireAt, airCoil, initialState, current, BACKGROUND, MU0, NULL_FIELD } =
	await import( 'data:text/javascript;base64,' + ( await readFile( url ) ).toString( 'base64' ) );
const close = ( actual, expected, abs = 1e-15, rel = 2e-9 ) =>
	assert.ok( Math.abs( actual - expected ) <= abs + rel * Math.abs( expected ), [ actual, expected ].join( ' vs ' ) );

test( 'B1 · wire direction, reversal and inverse radial distance', () => {
	for ( const sign of [ -1, 1 ] ) {
		for ( const [ x, y, bx, by ] of [
			[ .02, 0, 0, 20 ], [ .04, 0, 0, 10 ], [ 0, .02, -20, 0 ],
			[ -.02, 0, 0, -20 ], [ 0, -.02, 20, 0 ], [ .03, .04, -6.4, 4.8 ]
		] ) {
			const point = wireAt( x, y, 2 * sign );
			close( point.wire.x, bx * sign * 1e-6 );
			close( point.wire.y, by * sign * 1e-6 );
			close( x * point.total.x + y * point.total.y, 0 );
		}
	}
} );

test( 'B1 · superposition, matched cancellation and near-null are distinct', () => {
	for ( const sign of [ -1, 1 ] ) {
		const above = wireAt( 0, .02, sign * 2, BACKGROUND );
		close( above.magnitude, Math.sqrt( 2 ) * 20e-6 );
		close( above.heading, Math.PI * ( sign > 0 ? 3 : 1 ) / 4 );
	}
	const near = wireAt( .02, 0, -2, 20e-6 );
	assert.ok( near.magnitude > 0 && near.magnitude < 1e-12 );
	assert.equal( near.heading, null );
	const exact = wireAt( .02, 0, -2, -near.wire.y );
	assert.equal( exact.magnitude, 0 );
	assert.equal( exact.heading, null );
	assert.equal( NULL_FIELD, 1e-12 );
	assert.equal( wireAt( .02, 0, 0, NULL_FIELD ).heading, null );
	close( wireAt( .02, 0, 0, NULL_FIELD * 2 ).heading, Math.PI / 2 );
} );

test( 'power retains the signed setting and reference, with independent defaults', () => {
	const state = initialState( 'wire' );
	assert.equal( current( state ), 0 );
	close( wireAt( state.cx, state.cy, 0, BACKGROUND ).heading, Math.PI / 2 );
	assert.equal( wireAt( .02, 0, 0 ).heading, null );
	state.polarity = -1;
	state.amps = 3.5;
	assert.equal( current( state ), 0 );
	state.power = true;
	assert.equal( current( state ), -3.5 );
	assert.equal( initialState( 'wire' ).amps, 2 );
	assert.equal( current( initialState( 'coil' ) ), 2 );
} );

test( 'exclude the 4 mm wire and reject invalid samples and dimensions', () => {
	for ( const args of [ [ 0, 0, 0 ], [ .004, 0, 2 ], [ .0024, .0032, 2 ], [ 0, -.003, -2 ], [ NaN, .1, 2 ], [ .1, 0, Infinity ], [ .1, 0, 1, NaN ] ] ) {
		assert.equal( wireAt( ...args ), null );
	}
	assert.ok( wireAt( .004001, 0, 2 ) );
	for ( const bad of [ { radius: 0 }, { length: 0 }, { radius: -1 }, { turns: 2.5 }, { turns: 0 }, { x: NaN } ] ) {
		assert.equal( airCoil( { ...initialState( 'coil' ), ...bad }, 2 ), null );
	}
	assert.equal( airCoil( initialState( 'coil' ), Infinity ), null );
} );

test( 'B2 · given rounded finite and long-coil benchmarks in mT', () => {
	const coil = initialState( 'coil' );
	const field = airCoil( coil, 2 );
	close( field.density, 1000 );
	close( 1000 * field.center, 2.46447, .000005, 0 );
	close( 1000 * field.long, 2.51327, .000005, 0 );
	for ( const side of [ -1, 1 ] ) {
		close( 1000 * airCoil( { ...coil, x: side * .1 }, 2 ).axis, 1.25040, .000005, 0 );
		close( 1000 * airCoil( { ...coil, x: side * .2 }, 2 ).axis, .021620, .0000005, 0 );
	}
} );

// Composite Simpson integration of the Biot–Savart field of a single loop
// distributed uniformly along the winding. No production end-point expression.
function loops( { turns, length, radius, x }, amps, steps ) {
	let sum = 0;
	for ( let i = 0; i <= steps; i++ ) {
		const distance = x - length * ( i / steps - .5 );
		const kernel = radius ** 2 / ( radius ** 2 + distance ** 2 ) ** 1.5;
		sum += kernel * ( i === 0 || i === steps ? 1 : i % 2 ? 4 : 2 );
	}
	return 1.25663706e-6 * amps * turns * sum / ( 6 * steps );
}

test( 'B2 · independent loop integration across geometry and travel limits', () => {
	close( MU0, 1.25663706e-6 );
	for ( const length of [ .04, .2, .36 ] ) {
		for ( const radius of [ .01, .02, .04 ] ) {
			for ( const x of [ -.22, -length / 2, 0, length / 4, length / 2, .2, .22 ] ) {
				const coil = { length, radius, x, turns: 200 };
				const reference = loops( coil, 2, 4096 );
				close( loops( coil, 2, 2048 ), reference, 1e-14, 1e-8 );
				close( airCoil( coil, 2 ).axis, reference, 1e-14, 1e-9 );
			}
		}
	}
} );

test( 'B2 · signed reversal, linearity, symmetry, long-coil limit and core isolation', () => {
	const coil = initialState( 'coil' );
	const field = airCoil( coil, 2 );
	close( field.axis, field.center );
	close( airCoil( coil, 0 ).axis, 0 );
	close( airCoil( coil, -2 ).axis, -field.axis );
	close( airCoil( coil, 4 ).axis, 2 * field.axis );
	close( airCoil( { ...coil, turns: 400 }, 2 ).axis, 2 * field.axis );
	close( airCoil( { ...coil, x: -.17 }, 2 ).axis, airCoil( { ...coil, x: .17 }, 2 ).axis );
	const longer = airCoil( { ...coil, length: .4 }, 2 );
	close( longer.long, field.long / 2 );
	assert.ok( longer.center > field.center / 2 && longer.center < field.center );
	const limit = airCoil( { ...coil, length: 40 }, 2 );
	close( limit.center, limit.long, 1e-15, 6e-7 );
	assert.deepEqual( airCoil( { ...coil, iron: true }, 2 ), field );
} );
