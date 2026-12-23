import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function source( file ) {
	const url = new URL( '../blocks/electromagnetic-induction-laboratory/' + file, import.meta.url );
	return import( 'data:text/javascript;base64,' + ( await readFile( url ) ).toString( 'base64' ) );
}

const { airCoil, wireAt, current, initialState, BACKGROUND, NULL_FIELD } = await source( 'model.js' );
const { wireStep, coilStep, directionCue } = await source( 'challenges.js' );

function wire( attempt, changes = {}, action = 'px' ) {
	const state = { ...initialState( 'wire' ), power: true, polarity: -1, ...changes };
	const amps = current( state );
	const sample = wireAt( state.px, state.py, amps, state.background ? BACKGROUND : 0 );
	const opposing = sample && sample.wire.y < 0 && sample.magnitude <= NULL_FIELD;
	return wireStep( attempt, state, amps, sample, opposing, Math.abs( state.px ) <= .05, 5, action );
}

function coil( attempt, changes = {}, action = 'x' ) {
	const state = { ...initialState( 'coil' ), x: .1, ...changes };
	const amps = current( state );
	const result = airCoil( state, amps );
	return coilStep( attempt, state, amps, result, Math.abs( result.axis / result.center ), action );
}

test( 'wire needs a new measurable location followed by stationary current adjustment', () => {
	const first = wire( {} );
	assert.equal( first.message, 'farther' );
	const point = wire( first, { px: .03 } );
	assert.equal( point.message, 'adjust' );
	const answer = { px: .03, amps: 3, cx: .01, cy: -.02 };
	for ( const action of [ 'px', 'probe', 'background', 'power', null, undefined ] ) {
		assert.ok( ! wire( point, answer, action ).complete );
	}
	const win = wire( point, answer, 'amps' );
	assert.equal( win.message, 'increased' );
	assert.equal( wire( win, { power: false } ), win );
	assert.ok( ! wire( point, { px: .04, amps: 4 }, 'amps' ).complete );
	const moved = wire( point, { px: .047 } );
	assert.ok( wire( moved, { px: .047, amps: 4.7 }, 'amps' ).complete );
} );

test( 'wire invalid samples, masking, returning and changing position alone cannot finish', () => {
	const first = wire( {} );
	const point = wire( first, { px: .03 } );
	for ( const changes of [ {}, { power: false }, { amps: 0 }, { background: false }, { probe: false },
		{ px: .004 }, { px: 0 }, { px: .03, py: .001 }, { px: .051 }, { px: -.03 } ] ) {
		const invalid = wire( point, changes );
		assert.ok( ! invalid.complete && ! invalid.point );
		assert.ok( ! wire( invalid, { px: .03, amps: 3 }, 'amps' ).complete );
	}
	assert.equal( wire( first, { px: .06 } ).message, 'range' );
	assert.equal( wire( first, { py: -.01 } ).message, 'horizontal' );
	assert.equal( wire( first, { px: .03, amps: 3 } ).message, 'move' );
} );

test( 'maximum current prompts a closer balance on either side', () => {
	for ( const sign of [ -1, 1 ] ) {
		const state = { px: .05 * sign, amps: 5, polarity: -sign };
		const first = wire( {}, state );
		assert.equal( first.message, 'closer' );
		state.px = .03 * sign;
		const closer = wire( first, state );
		assert.equal( closer.message, 'reduce' );
		assert.equal( wire( closer, { ...state, amps: 3 }, 'amps' ).message, 'decreased' );
	}
} );

test( 'short-resultant cue follows arbitrary headings and disappears at a null or outside the model', () => {
	const range = 50e-6;
	assert.equal( directionCue( wireAt( .03, 0, -2, BACKGROUND ), range ), -Math.PI / 2 );
	const sample = wireAt( .03, .003, -2, BACKGROUND );
	assert.equal( directionCue( sample, range ), -Math.atan2( sample.total.y, sample.total.x ) );
	for ( const value of [ null, wireAt( .02, 0, 0 ), wireAt( .02, 0, -2, BACKGROUND ), wireAt( .02, 0, 2, BACKGROUND ) ] ) {
		assert.equal( directionCue( value, range ), null );
	}
} );

test( 'half strength requires a field sign change at the same position, current magnitude and geometry', () => {
	const first = coil( {} );
	assert.equal( first.message, 'reverse' );
	assert.ok( ! coil( first, {}, 'polarity' ).complete );
	for ( const changes of [ { x: -.1 }, { turns: 201 }, { length: .205 }, { radius: .021 }, { amps: 3 },
		{ iron: true }, { power: false }, { amps: 0 } ] ) {
		assert.ok( ! coil( first, { ...changes, polarity: -1 }, 'polarity' ).complete );
	}
	assert.ok( ! coil( first, { polarity: -1 }, 'x' ).complete );
	const reversed = coil( first, { polarity: -1 }, 'polarity' );
	assert.equal( reversed.message, 'reversed' );
	assert.equal( coil( reversed, { iron: true, power: false } ), reversed );
} );

test( 'zero breaks comparison, a changed setup can establish a fresh one, attempts are independent', () => {
	const original = coil( {} );
	const zero = coil( original, { amps: 0 }, 'amps' );
	assert.ok( ! coil( zero, { polarity: -1 }, 'polarity' ).complete );
	const changed = coil( original, { turns: 500, amps: 4, x: -.1 } );
	assert.ok( coil( changed, { turns: 500, amps: 4, x: -.1, polarity: -1 }, 'polarity' ).complete );
	assert.ok( ! original.complete );
	assert.ok( ! coil( {}, { polarity: -1 }, 'polarity' ).complete );
} );
