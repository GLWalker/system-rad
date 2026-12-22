import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, test } from 'node:test';

const directory = await mkdtemp( join( tmpdir(), 'system-rad-magnetic-test-' ) );
after( () => rm( directory, { recursive: true, force: true } ) );
for ( const file of [ 'field.js', 'model.js' ] ) {
	const source = await readFile( new URL( `../blocks/magnetic-field-laboratory/${ file }`, import.meta.url ), 'utf8' );
	await writeFile( join( directory, file.replace( '.js', '.mjs' ) ), source.replace( './field.js', './field.mjs' ) );
}
const { add, scale, rotate, magnitude, toLocal, toWorld, rectangularField, composedField, measure, teslaToMillitesla, teslaToGauss, centimetres } =
	await import( pathToFileURL( join( directory, 'field.mjs' ) ) );
const { dimensions, initialState, observations, fieldLines, sourceFor } =
	await import( pathToFileURL( join( directory, 'model.mjs' ) ) );
const source = { ...dimensions, center: { x: 0, y: 0 }, strength: 1, angle: 0 };
const close = ( actual, expected, tolerance = 1e-12 ) => assert.ok(
	Math.abs( actual - expected ) <= tolerance, `${ actual } not within ${ tolerance } of ${ expected }`
);
const error = ( a, b ) => magnitude( add( a, scale( b, -1 ) ) );

// Independent midpoint quadrature on both faces. This deliberately does not use the evaluator's corner expressions.
function quadrature( point, count ) {
	const { halfLength: a, halfWidth: b, halfDepth: c } = source;
	let x = 0, y = 0, z = 0;
	const dy = 2 * b / count;
	const dz = 2 * c / count;
	for ( const sign of [ -1, 1 ] ) {
		const dx = point.x - sign * a;
		for ( let i = 0; i < count; i++ ) {
			const sy = point.y - ( -b + ( i + .5 ) * dy );
			for ( let j = 0; j < count; j++ ) {
				const sz = ( point.z ?? 0 ) - ( -c + ( j + .5 ) * dz );
				const weight = sign * dy * dz / ( dx * dx + sy * sy + sz * sz ) ** 1.5;
				x += dx * weight;
				y += sy * weight;
				z += sz * weight;
			}
		}
	}
	return { x, y, z };
}

test( 'SI conversions and right-handed physical coordinates', () => {
	assert.equal( teslaToMillitesla( .002 ), 2 );
	assert.equal( teslaToGauss( .002 ), 20 );
	assert.equal( teslaToGauss( 1 ), 10000 );
	assert.equal( centimetres( .12 ), 12 );
	assert.deepEqual( add( { x: 1, y: 2 }, { x: 2, y: -3, z: 4 } ), { x: 3, y: -1, z: 4 } );
	const turned = rotate( { x: 1, y: 0, z: 4 }, Math.PI / 2 );
	close( turned.x, 0 );
	close( turned.y, 1 );
	close( turned.z, 4 );
	const point = { x: .2, y: -.11, z: .015 };
	const shifted = { ...source, center: { x: .04, y: -.02, z: .01 }, angle: 1.412 };
	close( error( toWorld( toLocal( point, shifted ), shifted ), point ), 0 );
} );

test( 'finite field agrees with independently integrated faces, including the near field and 3D points', () => {
	for ( const point of [
		{ x: .069, y: 0 }, { x: .0605, y: .016, z: .012 }, { x: .056, y: .025 },
		{ x: 0, y: .025 }, { x: -.09, y: .044, z: .018 }, { x: .06, y: .018, z: .035 }
	] ) {
		const expected = rectangularField( point, source );
		const coarse = error( quadrature( point, 96 ), expected );
		const fine = error( quadrature( point, 768 ), expected );
		assert.ok( fine < coarse / 20 );
		assert.ok( fine / magnitude( expected ) < 1e-5, JSON.stringify( { point, fine } ) );
	}
} );

test( 'orientation, polarity, superposition and linear response to strength', () => {
	const quarter = { ...source, angle: Math.PI / 2 };
	assert.ok( rectangularField( { x: .07, y: 0 }, source ).x > 0 );
	assert.ok( rectangularField( { x: -.07, y: 0 }, source ).x > 0 );
	assert.ok( rectangularField( { x: 0, y: .07 }, source ).x < 0 );
	assert.ok( rectangularField( { x: 0, y: .07 }, quarter ).y > 0 );
	const point = { x: .09, y: .03 };
	const field = rectangularField( point, source );
	close( error( rectangularField( rotate( point, quarter.angle ), quarter ), rotate( field, quarter.angle ) ), 0 );
	close( error( rectangularField( point, { ...source, strength: 2 } ), scale( field, 2 ) ), 0 );
	close( magnitude( composedField( point, [ source, { ...source, angle: Math.PI } ] ) ), 0 );
	close( error( composedField( point, [ source, quarter ] ), add( field, rectangularField( point, quarter ) ) ), 0 );
} );

test( 'far field converges to the independent point-dipole expression', () => {
	const volume = 8 * source.halfLength * source.halfWidth * source.halfDepth;
	const relativeError = distance => {
		const unit = { x: .6, y: .8, z: 0 };
		const point = scale( unit, distance );
		const dipole = scale( add( scale( unit, 3 * unit.x ), { x: -1, y: 0 } ), volume / distance ** 3 );
		return error( rectangularField( point, source ), dipole ) / magnitude( dipole );
	};
	assert.ok( relativeError( 3 ) < 5e-4 );
	assert.ok( relativeError( 3 ) < relativeError( 1.5 ) / 3.9 );
} );

test( 'unavailable and near-zero readings have no heading', () => {
	for ( const point of [ { x: 0, y: 0 }, { x: .06, y: 0 }, { x: 0, y: .018 }, { x: 101, y: 0 }, { x: NaN, y: 0 } ] ) {
		assert.equal( rectangularField( point, source ), null );
	}
	assert.equal( rectangularField( { x: .08, y: 0 }, { ...source, strength: -1 } ), null );
	assert.equal( measure( null ).status, 'unavailable' );
	assert.deepEqual( measure( rectangularField( { x: .08, y: 0 }, { ...source, strength: 0 } ) ), {
		status: 'no-heading', heading: null, magnitude: 0
	} );
	assert.equal( measure( { x: 1e-10, y: 0 } ).heading, null );
	assert.equal( measure( { x: 0, y: 0, z: 2 } ).heading, null );
} );

test( 'field lines, compass and probe follow the same external field and independent initial state', () => {
	const first = initialState();
	const second = initialState();
	first.magnet.x = .015;
	first.angle = 38;
	first.compass = { ...first.probe };
	const current = sourceFor( first );
	const reading = observations( first, current );
	assert.deepEqual( reading.probe, reading.compass );
	assert.deepEqual( reading.probe, measure( rectangularField( first.probe, current ) ) );
	const lines = fieldLines( current );
	assert.equal( lines.length, 14 );
	assert.ok( lines.every( line => line.length > 4 && line.length <= 961 ) );
	for ( const line of lines ) {
		for ( let i = 1; i < line.length; i++ ) {
			const start = line[ i - 1 ];
			const end = line[ i ];
			const mid = scale( add( start, end ), .5 );
			const field = rectangularField( mid, current );
			assert.ok( field && field.x * ( end.x - start.x ) + field.y * ( end.y - start.y ) > 0 );
		}
	}
	assert.equal( second.magnet.x, 0 );
	assert.equal( second.angle, 180 );
	assert.deepEqual( second, initialState() );
} );
