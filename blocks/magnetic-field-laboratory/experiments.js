import { add, composedField, magnitude, radians, rectangularField, rotate, scale, toWorld, traceField } from './field.js';
import { dimensions, workspace } from './model.js';

const dot = ( a, b ) => a.x * b.x + a.y * b.y;
const cross = ( a, b ) => a.x * b.y - a.y * b.x;
const axisFor = angle => rotate( { x: 1, y: 0 }, angle );
const clearance = .006;
const zero = () => ( { x: 0, y: 0, z: 0 } );

export function interactionPreset( repel = false ) {
	return [
		{ ...dimensions, center: { x: -.085, y: 0 }, angle: 0, strength: 1 },
		{ ...dimensions, center: { x: .085, y: 0 }, angle: repel ? Math.PI : 0, strength: 1 }
	];
}

/** Project both rectangles onto each face normal. Require clearance on a separating axis. */
function projectedGap( a, b ) {
	const offset = add( b.center, scale( a.center, -1 ) );
	const axes = [ a, b ].map( source => [ axisFor( source.angle ), axisFor( source.angle + Math.PI / 2 ) ] );
	const radius = ( source, [ x, y ], axis ) => source.halfLength * Math.abs( dot( axis, x ) ) +
		source.halfWidth * Math.abs( dot( axis, y ) );
	return Math.max( ...axes.flat().map( axis => Math.abs( dot( offset, axis ) ) -
		radius( a, axes[ 0 ], axis ) - radius( b, axes[ 1 ], axis ) ) );
}

export function separated( a, b ) {
	return projectedGap( a, b ) >= clearance - 1e-12;
}

// Positive nodes and weights on [-1, 1]. Mirror once, outside the redraw path.
function symmetricRule( pairs ) {
	return pairs.flatMap( ( [ node, weight ] ) => [ [ -node, weight ], [ node, weight ] ] );
}

const order8 = symmetricRule( [
	[ 0.9602898564975363, 0.1012285362903762 ],
	[ 0.7966664774136268, 0.2223810344533745 ],
	[ 0.5255324099163290, 0.3137066458778874 ],
	[ 0.1834346424956498, 0.3626837833783620 ],
] );
const order16 = symmetricRule( [
	[ 0.9894009349916499, 0.0271524594117541 ],
	[ 0.9445750230732326, 0.0622535239386478 ],
	[ 0.8656312023878318, 0.0951585116824929 ],
	[ 0.7554044083550030, 0.1246289712555339 ],
	[ 0.6178762444026438, 0.1495959888165768 ],
	[ 0.4580167776572274, 0.1691565193950026 ],
	[ 0.2816035507792589, 0.1826034150449236 ],
	[ 0.0950125098376374, 0.1894506104550685 ],
] );
const order32 = symmetricRule( [
	[ 0.9972638618494816, 0.0070186100094701 ],
	[ 0.9856115115452684, 0.0162743947309057 ],
	[ 0.9647622555875064, 0.0253920653092621 ],
	[ 0.9349060759377397, 0.0342738629130214 ],
	[ 0.8963211557660521, 0.0428358980222267 ],
	[ 0.8493676137325700, 0.0509980592623762 ],
	[ 0.7944837959679424, 0.0586840934785356 ],
	[ 0.7321821187402897, 0.0658222227763619 ],
	[ 0.6630442669302152, 0.0723457941088486 ],
	[ 0.5877157572407623, 0.0781938957870704 ],
	[ 0.5068999089322294, 0.0833119242269467 ],
	[ 0.4213512761306353, 0.0876520930044037 ],
	[ 0.3318686022821277, 0.0911738786957639 ],
	[ 0.2392873622521371, 0.0938443990808045 ],
	[ 0.1444719615827965, 0.0956387200792748 ],
	[ 0.0483076656877383, 0.0965400885147279 ],
] );

export function magneticLoad( target, source ) {
	const gap = projectedGap( target, source );
	if ( gap < clearance - 1e-12 ) {
		return null;
	}
	if ( ! target.strength || ! source.strength ) {
		return { force: zero(), torque: 0 };
	}
	const rule = gap < .016 ? order32 : gap < .04 ? order16 : order8;
	let force = zero();
	let torque = 0;
	for ( const pole of [ -1, 1 ] ) {
		for ( const [ y, wy ] of rule ) {
			for ( const [ z, wz ] of rule ) {
				const point = toWorld( { x: pole * target.halfLength, y: y * target.halfWidth, z: z * target.halfDepth }, target );
				const arm = add( point, scale( target.center, -1 ) );
				const b = rectangularField( point, source );
				const contribution = scale( b, pole * target.strength * wy * wz / 4 );
				force = add( force, contribution );
				torque += cross( arm, contribution ) / target.halfLength;
			}
		}
	}
	return { force, torque };
}

export function benchLines( sources ) {
	const evaluate = point => composedField( point, sources );
	const contains = point => Math.abs( point.x ) <= workspace.x + .08 && Math.abs( point.y ) <= workspace.y + .08;
	const seeds = [];
	for ( const source of sources ) {
		if ( source.strength === 0 ) {
			continue;
		}
		for ( const side of [ -1, 1 ] ) {
			for ( const y of [ -.92, -.56, 0, .56, .92 ] ) {
				seeds.push( toWorld( { x: side * ( source.halfLength + .0025 ), y: y * source.halfWidth }, source ) );
			}
		}
	}
	return seeds.filter( contains ).map( seed => [
		...traceField( seed, evaluate, contains, -1, .002, 480 ).reverse().slice( 0, -1 ),
		...traceField( seed, evaluate, contains, 1, .002, 480 )
	] );
}

// Dimensionless play operators. Parameters describe these teaching presets only.
const domainThresholds = {
	soft: [ .04, .06, .08, .10, .12, .14, .16, .18 ],
	hard: [ .26, .30, .34, .38, .42, .44, .46, .48 ]
};

export function createDomains( preset = 'soft' ) {
	return { preset, field: 0, lastApplied: 1, memory: domainThresholds[ preset ].map( () => 0 ) };
}

export function applyField( state, field ) {
	field = Math.max( -1, Math.min( 1, field ) );
	const memory = domainThresholds[ state.preset ].map( ( threshold, index ) => {
		const limit = 1 - threshold;
		const played = Math.max( field - threshold, Math.min( field + threshold, state.memory[ index ] ) );
		return Math.max( -limit, Math.min( limit, played ) );
	} );
	return { ...state, field, lastApplied: field || state.lastApplied, memory };
}

export function domainMoments( state ) {
	return state.memory.map( ( value, i ) => value / ( 1 - domainThresholds[ state.preset ][ i ] ) );
}

export function netMoment( state ) {
	const moments = domainMoments( state );
	return moments.reduce( ( total, value ) => total + value, 0 ) / moments.length;
}

// All control steps and play thresholds are exact multiples of 1% of full field.
// Traverse skipped values so fast slider movement records the same switching points.
export const historyLimit = 1001;

export function sweepField( state, target, history ) {
	const start = Math.round( state.field * 100 );
	const end = Math.round( Math.max( -1, Math.min( 1, target ) ) * 100 );
	const step = Math.sign( end - start );
	const lastApplied = state.lastApplied;
	for ( let field = start; field !== end; field += step ) {
		state = applyField( state, ( field + step ) / 100 );
		history.push( { field: state.field, moment: netMoment( state ) } );
	}
	if ( history.length > historyLimit ) {
		history.splice( 0, history.length - historyLimit );
	}
	// Intermediate plotting samples must not replace the user's last field setting.
	return end === 0 ? { ...state, lastApplied } : state;
}

export function squaredFieldGradient( evaluate, point, step = .00005 ) {
	const probes = [
		{ x: step, y: 0 },
		{ x: 0, y: step }
	];
	const components = probes.map( offset => {
		const ahead = evaluate( add( point, offset ) );
		const behind = evaluate( add( point, scale( offset, -1 ) ) );
		return ahead && behind ? ( magnitude( ahead ) ** 2 - magnitude( behind ) ** 2 ) / ( 2 * step ) : null;
	} );
	return components.includes( null ) ? null : { x: components[ 0 ], y: components[ 1 ], z: 0 };
}

export function materialResponse( record, gradient, reference = 1 ) {
	const response = {
		ferromagnetic: [ 'strong-attraction', 1 ],
		paramagnetic: [ 'weak-attraction', 1 ],
		diamagnetic: [ 'weak-repulsion', -1 ],
		practical: [ 'negligible', 0 ]
	};
	const [ behavior, sign ] = response[ record.classification ];
	if ( ! sign ) {
		return { behavior, direction: zero(), drive: null };
	}
	const strength = magnitude( gradient );
	const drive = record.classification === 'ferromagnetic' ? null : strength / reference;
	if ( strength < 1e-9 ) {
		return { behavior: 'no-gradient', direction: zero(), drive };
	}
	return { behavior, direction: scale( gradient, sign / strength ), drive };
}

export function positionMagnet( source, x, y, angle ) {
	return { ...source, center: { x: x / 100, y: y / 100 }, angle: radians( angle ) };
}
