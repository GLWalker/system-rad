import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, test } from 'node:test';

const directory = await mkdtemp( join( tmpdir(), 'system-rad-magnetic-experiments-' ) );
after( () => rm( directory, { recursive: true, force: true } ) );
const block = new URL( '../blocks/magnetic-field-laboratory/', import.meta.url );
for ( const file of [ 'field', 'model', 'experiments' ] ) {
	const source = await readFile( new URL( `${ file }.js`, block ), 'utf8' );
	await writeFile( join( directory, `${ file }.mjs` ), source.replace( /\.\/(field|model)\.js/g, './$1.mjs' ) );
}
const { composedField, magnitude, measure, rectangularField, traceField } = await import( pathToFileURL( join( directory, 'field.mjs' ) ) );
const { applyField, benchLines, createDomains, domainMoments, historyLimit, netMoment, sweepField, interactionPreset, magneticLoad, materialResponse, separated, squaredFieldGradient } =
	await import( pathToFileURL( join( directory, 'experiments.mjs' ) ) );
const { fieldLines } = await import( pathToFileURL( join( directory, 'model.mjs' ) ) );
const { records, sources } = JSON.parse( await readFile( new URL( 'materials.json', block ), 'utf8' ) );
const close = ( actual, expected, tolerance = 1e-9 ) => assert.ok(
	Math.abs( actual - expected ) <= tolerance, `${ actual } not within ${ tolerance } of ${ expected }`
);

// Direct four-dimensional midpoint integration of signed face-charge pairs.
// This independent benchmark does not call the rectangular field evaluator.
function directLoad( target, source, count ) {
	function facePoints( magnet ) {
		const points = [];
		const c = Math.cos( magnet.angle );
		const s = Math.sin( magnet.angle );
		for ( const side of [ -1, 1 ] ) {
			const x = side * magnet.halfLength;
			for ( let j = 0; j < count; j++ ) {
				const y = magnet.halfWidth * ( 2 * ( j + .5 ) / count - 1 );
				for ( let k = 0; k < count; k++ ) {
					points.push( {
						x: magnet.center.x + c * x - s * y,
						y: magnet.center.y + s * x + c * y,
						z: magnet.halfDepth * ( 2 * ( k + .5 ) / count - 1 ),
						side
					} );
				}
			}
		}
		return points;
	}
	const scale = 4 * source.halfWidth * source.halfDepth * source.strength * target.strength / count ** 4;
	const targetPoints = facePoints( target );
	const sourcePoints = facePoints( source );
	const result = { x: 0, y: 0, torque: 0 };
	for ( const a of targetPoints ) {
		for ( const b of sourcePoints ) {
			const dx = a.x - b.x;
			const dy = a.y - b.y;
			const dz = a.z - b.z;
			const weight = a.side * b.side * scale / Math.hypot( dx, dy, dz ) ** 3;
			result.x += weight * dx;
			result.y += weight * dy;
			result.torque += weight * ( ( a.x - target.center.x ) * dy - ( a.y - target.center.y ) * dx ) / target.halfLength;
		}
	}
	return result;
}

test( 'finite magnets match independent face-pair forces and torque', () => {
	const [ a, b ] = interactionPreset();
	const fixtures = [
		[ b, 20 ],
		[ { ...b, angle: .83, center: { x: .07, y: .038 } }, 20 ],
		[ { ...b, center: { x: .0415, y: 0 } }, 32 ]
	];
	for ( const [ pose, subdivisions ] of fixtures ) {
		const expected = directLoad( pose, a, subdivisions );
		const actual = magneticLoad( pose, a );
		for ( const [ value, target ] of [ [ actual.force.x, expected.x ], [ actual.force.y, expected.y ], [ actual.torque, expected.torque ] ] ) {
			close( value, target, Math.max( 1e-8, Math.abs( target ) * .005 ) );
		}
		const opposite = magneticLoad( a, pose );
		close( actual.force.x, -opposite.force.x, 1e-7 );
		close( actual.force.y, -opposite.force.y, 1e-7 );
	}
} );

test( 'coaxial reversal changes force sign and distance reduces its magnitude', () => {
	const [ a, b ] = interactionPreset();
	const [, flipped ] = interactionPreset( true );
	const closeAttraction = magneticLoad( b, a );
	assert.ok( closeAttraction.force.x < 0 );
	close( closeAttraction.torque, 0 );
	close( magneticLoad( flipped, a ).force.x, -closeAttraction.force.x );
	const further = { ...b, center: { x: .14, y: 0 } };
	assert.ok( magnitude( magneticLoad( further, a ).force ) < magnitude( closeAttraction.force ) );
	assert.equal( magnitude( magneticLoad( b, { ...a, strength: 0 } ).force ), 0 );
} );

test( 'clearance rejects touching, overlapping or rotated near-overlap positions', () => {
	const [ a, b ] = interactionPreset();
	assert.ok( separated( a, b ) );
	assert.ok( ! separated( a, { ...b, center: { x: .035, y: 0 } } ) );
	assert.ok( ! separated( a, { ...b, angle: Math.PI / 2, center: { x: -.06, y: .005 } } ) );
	assert.equal( magneticLoad( a, a ), null );
} );

test( 'probe and in-plane field traces use the superposed field, with symmetry and zero-strength cases', () => {
	const [ a, b ] = interactionPreset();
	const point = { x: 0, y: .08 };
	const upper = composedField( point, [ a, b ] );
	const lower = composedField( { x: 0, y: -point.y }, [ a, b ] );
	close( upper.x, lower.x );
	close( upper.y, 0 );
	close( upper.x, rectangularField( point, a ).x + rectangularField( point, b ).x );
	assert.deepEqual( composedField( point, [ a, { ...b, strength: 0 } ] ), rectangularField( point, a ) );
	for ( const line of benchLines( [ a, b ] ).filter( line => line.length > 4 ) ) {
		const start = line[ 1 ];
		const end = line[ 2 ];
		const field = composedField( start, [ a, b ] );
		assert.ok( ( end.x - start.x ) * field.x + ( end.y - start.y ) * field.y > 0 );
	}
} );

test( 'history, retentivity, reversal and isolation follow the bounded play model', () => {
	const mean = state => domainMoments( state ).reduce( ( sum, moment ) => sum + moment, 0 ) / 8;
	const soft = createDomains();
	const hard = createDomains( 'hard' );
	close( mean( soft ), 0 );
	close( mean( applyField( hard, 1 ) ), 1 );
	const retained = initial => applyField( applyField( initial, 1 ), 0 );
	assert.ok( mean( retained( hard ) ) > mean( retained( soft ) ) );
	close( domainMoments( retained( soft ) )[ 0 ], .04 / .96 );
	assert.ok( mean( applyField( retained( hard ), -.4 ) ) > mean( applyField( retained( soft ), -.4 ) ) );
	close( mean( applyField( retained( hard ), -1 ) ), -1 );
	const negativeRetained = applyField( applyField( hard, -1 ), 0 );
	assert.equal( negativeRetained.lastApplied, -1 );
	close( mean( applyField( negativeRetained, -negativeRetained.lastApplied ) ), 1 );
	assert.deepEqual( retained( hard ), retained( createDomains( 'hard' ) ) );
	close( mean( hard ), 0 );
	assert.notEqual( interactionPreset()[ 0 ].center, interactionPreset()[ 0 ].center );
} );

test( 'catalog links, applicability and elemental identities remain traceable', () => {
	const elements = {
		'soft-iron': [ 26 ], iron: [ 26 ], cobalt: [ 27 ], nickel: [ 28 ], aluminum: [ 13 ],
		platinum: [ 78 ], bismuth: [ 83 ], lead: [ 82 ], water: [ 1, 8 ], beryllium: [ 4 ]
	};
	for ( const [ id, numbers ] of Object.entries( elements ) ) {
		assert.deepEqual( records[ id ].elements, numbers );
	}
	for ( const record of Object.values( records ) ) {
		assert.ok( record.form && record.sources.length );
		for ( const id of record.sources ) {
			assert.equal( new URL( sources[ id ] ).protocol, 'https:' );
		}
		if ( record.domainPreset ) {
			assert.ok( record.limitations && createDomains( record.domainPreset ).memory.length );
		} else {
			assert.ok( record.conditions );
			const drive = materialResponse( record, { x: -4, y: 0 }, 1 ).drive;
			assert.equal( drive, [ 'paramagnetic', 'diamagnetic' ].includes( record.classification ) ? 4 : null );
		}
	}
	assert.deepEqual( records.beryllium.sources, [ 'crc', 'be' ] );
} );

test( 'material selector data covers the journal and preserves correct qualitative direction', () => {
	for ( const name of [ 'iron', 'cobalt', 'nickel' ] ) {
		assert.equal( records[ name ].classification, 'ferromagnetic' );
		assert.equal( materialResponse( records[ name ], { x: -8, y: 0 } ).behavior, 'strong-attraction' );
	}
	for ( const name of [ 'aluminum', 'platinum' ] ) {
		const response = materialResponse( records[ name ], { x: -8, y: 0 } );
		assert.equal( response.behavior, 'weak-attraction' );
		close( response.direction.x, -1 );
	}
	for ( const name of [ 'bismuth', 'lead', 'water', 'beryllium' ] ) {
		const response = materialResponse( records[ name ], { x: -8, y: 0 } );
		assert.equal( response.behavior, 'weak-repulsion' );
		close( response.direction.x, 1 );
	}
	for ( const name of [ 'wood', 'glass', 'rubber' ] ) {
		assert.equal( materialResponse( records[ name ], { x: -8, y: 0 } ).behavior, 'negligible' );
	}
} );

test( 'weak-response drive follows the squared-field gradient and vanishes for uniform or zero field', () => {
	const gradient = squaredFieldGradient( ( { x, y } ) => ( { x: 2 * x, y: 3 * y } ), { x: 2, y: 3 } );
	close( gradient.x, 16 );
	close( gradient.y, 54 );
	const source = interactionPreset()[ 0 ];
	const evaluate = point => rectangularField( point, source );
	const closeGradient = squaredFieldGradient( evaluate, { x: .04, y: 0 } );
	const awayGradient = squaredFieldGradient( evaluate, { x: .16, y: 0 } );
	const reference = magnitude( closeGradient );
	close( materialResponse( records.lead, closeGradient, reference ).drive, 1 );
	assert.ok( materialResponse( records.lead, awayGradient, reference ).drive < 1 );
	for ( const field of [ { x: 1, y: 2 }, { x: 0, y: 0 } ] ) {
		const uniform = squaredFieldGradient( () => field, { x: 1, y: 2 } );
		assert.equal( materialResponse( records.aluminum, uniform, reference ).drive, 0 );
		assert.equal( materialResponse( records.aluminum, uniform, reference ).behavior, 'no-gradient' );
	}
} );

// Independent signed face pairs. Eliminate the two depth coordinates analytically:
// ∫∫(ρ² + (z-z′)²)^(-3/2) dz dz′ = 2D² / [ρ² (√(ρ²+D²)+ρ)].
// Integrate the two remaining widths by composite Simpson quadrature.
function referenceLoad( target, source, divisions ) {
	function samples( bar ) {
		const result = [];
		const sin = Math.sin( bar.angle );
		const cos = Math.cos( bar.angle );
		for ( const sign of [ -1, 1 ] ) {
			for ( let i = 0; i <= divisions; i++ ) {
				const y = i * .036 / divisions - .018;
				const coefficient = i === 0 || i === divisions ? 1 : i % 2 ? 4 : 2;
				result.push( {
					x: bar.center.x + .06 * sign * cos - y * sin,
					y: bar.center.y + .06 * sign * sin + y * cos,
					charge: sign * bar.strength * coefficient * .036 / ( 3 * divisions )
				} );
			}
		}
		return result;
	}
	const from = samples( source );
	const sum = [ 0, 0, 0 ];
	for ( const point of samples( target ) ) {
		for ( const origin of from ) {
			const dx = point.x - origin.x;
			const dy = point.y - origin.y;
			const r2 = dx ** 2 + dy ** 2;
			const kernel = 2 * .03 ** 2 / ( r2 * ( Math.sqrt( r2 + .03 ** 2 ) + Math.sqrt( r2 ) ) );
			const factor = point.charge * origin.charge * kernel / ( .036 * .03 );
			sum[ 0 ] += dx * factor;
			sum[ 1 ] += dy * factor;
			sum[ 2 ] += ( ( point.x - target.center.x ) * dy - ( point.y - target.center.y ) * dx ) * factor / .06;
		}
	}
	return sum;
}

test( 'face-pair convergence, exchange symmetry and total moment across bench geometries', () => {
	// Relative displacement in metres, north angles in degrees, relative strengths.
	const fixtures = [
		[ .17, 0, 0, 0 ], [ .17, 0, 0, 180 ], [ .126, 0, 0, 0 ],
		[ .30, .16, 0, 0 ], [ .15, 0, 0, 0, .45, 1.87 ], [ .14, 0, 0, 90 ],
		[ .15, .036, 26, 115 ], [ .126, .012, 0, 0, 2, 2 ], [ .126, .012, 0, 180 ],
		[ .17, 0, 0, 0, 1, 0 ], [ .17, 0, 0, 0, 0, 0 ], [ .28, .003, 1, 179, .01, .01 ],
		[ 0, .042, 0, 0 ], [ .12, .055, 18, 155 ], [ .084, .045, 0, 90 ], [ .28, 0, 0, 0 ]
	];
	for ( const [ x, y, alpha, beta, strengthA = 1, strengthB = 1 ] of fixtures ) {
		const [ a, b ] = interactionPreset();
		Object.assign( a, { center: { x: -x / 2, y: -y / 2 }, angle: alpha * Math.PI / 180, strength: strengthA } );
		Object.assign( b, { center: { x: x / 2, y: y / 2 }, angle: beta * Math.PI / 180, strength: strengthB } );
		const first = magneticLoad( a, b );
		const second = magneticLoad( b, a );
		const coarse = referenceLoad( b, a, 96 );
		const fine = referenceLoad( b, a, 192 );
		for ( const [ index, actual ] of [ second.force.x, second.force.y, second.torque ].entries() ) {
			const extrapolated = fine[ index ] + ( fine[ index ] - coarse[ index ] ) / 15;
			close( actual, extrapolated, 1e-9 + 1e-7 * Math.abs( extrapolated ) );
		}
		close( first.force.x + second.force.x, 0, 1e-8 );
		close( first.force.y + second.force.y, 0, 1e-8 );
		const orbital = ( x * ( second.force.y - first.force.y ) - y * ( second.force.x - first.force.x ) ) / .12;
		close( orbital + first.torque + second.torque, 0, 1e-8 );
	}
} );

test( 'positive isolated source scaling preserves traced geometry and angular wraparound', () => {
	const [ bar ] = interactionPreset();
	const source = { ...bar, angle: -Math.PI / 180 };
	const point = { x: bar.center.x + .08 * Math.cos( source.angle ), y: .08 * Math.sin( source.angle ) };
	const full = measure( rectangularField( point, source ) );
	close( full.heading, -1 );
	close( measure( rectangularField( point, { ...bar, angle: 359 * Math.PI / 180 } ) ).heading, -1 );
	const reference = fieldLines( source );
	for ( const strength of [ .01, 2 ] ) {
		const changed = { ...source, strength };
		close( measure( rectangularField( point, changed ) ).magnitude, strength * full.magnitude );
		for ( const [ i, path ] of fieldLines( changed ).entries() ) {
			assert.equal( path.length, reference[ i ].length );
			for ( const [ j, vertex ] of path.entries() ) {
				close( vertex.x, reference[ i ][ j ].x, 1e-12 );
				close( vertex.y, reference[ i ][ j ].y, 1e-12 );
			}
		}
	}
} );

test( 'near cancellation leaves no invented compass direction or oscillating trace', () => {
	const pair = interactionPreset( true );
	const evaluate = point => composedField( point, pair );
	assert.equal( measure( evaluate( { x: 0, y: 0 } ) ).heading, null );
	for ( const x of [ -.0001, .0001 ] ) {
		assert.ok( x * evaluate( { x, y: 0 } ).x < 0 );
	}
	const line = traceField( { x: -.0215, y: 0 }, evaluate, () => true, 1, .002 );
	assert.ok( line.length > 5 && line.length < 14 );
	assert.ok( line.every( point => point.x < 0 ) );
} );

test( 'bounded trace records saturation, reversals and minor loops at the actual play thresholds', () => {
	for ( const [ preset, thresholds ] of [
		[ 'soft', [ 4, 6, 8, 10, 12, 14, 16, 18 ] ],
		[ 'hard', [ 26, 30, 34, 38, 42, 44, 46, 48 ] ]
	] ) {
		const history = [];
		let sample = createDomains( preset );
		const move = value => {
			sample = sweepField( sample, value, history );
			return netMoment( sample );
		};
		const remanence = thresholds.reduce( ( sum, r ) => sum + r / ( 100 - r ), 0 ) / 8;
		close( move( 1 ), 1 );
		close( move( 0 ), remanence );
		close( sample.lastApplied, 1 );
		const moment = move( -.45 );
		move( -.22 );
		close( move( -.45 ), moment );
		// A symmetric excursion from negative saturation gives the mirrored branch.
		close( move( -1 ), -1 );
		close( move( .45 ), -moment );
		for ( let cycle = 0; cycle < 5; cycle++ ) {
			close( move( -1 ), -1 );
			close( move( 0 ), -remanence );
			close( move( 1 ), 1 );
			close( move( 0 ), remanence );
		}
		assert.equal( history.length, historyLimit );
		for ( const [ i, point ] of history.entries() ) {
			if ( i ) {
				close( Math.abs( point.field - history[ i - 1 ].field ), .01 );
			}
			assert.ok( Math.abs( point.moment ) <= 1 );
		}
	}
} );

test( 'centered differences converge on the analytical axial derivative at every selectable position', () => {
	function face( distance ) {
		const radius = Math.hypot( distance, .018, .015 );
		const ratio = .018 * .015 / ( distance * radius );
		return {
			field: 4 * Math.atan( ratio ),
			derivative: -4 * ratio * ( 1 / distance + distance / radius ** 2 ) / ( 1 + ratio ** 2 )
		};
	}
	const source = { ...interactionPreset()[ 0 ], center: { x: -.08, y: 0 } };
	for ( let i = 0; i <= 64; i++ ) {
		const point = { x: .04 + .0025 * i, y: 0 };
		const near = face( point.x + .02 );
		const far = face( point.x + .14 );
		const expected = 2 * ( near.field - far.field ) * ( near.derivative - far.derivative );
		const gradient = ( strength, step ) => squaredFieldGradient(
			position => rectangularField( position, { ...source, strength } ), point, step
		);
		const fine = gradient( 1 );
		assert.ok( Math.abs( fine.x / expected - 1 ) < 4e-6 );
		assert.ok( Math.abs( fine.x - expected ) < Math.abs( gradient( 1, .0005 ).x - expected ) / 90 );
		close( fine.y, 0 );
		close( gradient( 2 ).x, 4 * fine.x );
	}
} );
