import { measure, radians, rectangularField, toWorld, traceField } from './field.js';

export const workspace = Object.freeze( { x: .24, y: .145 } );
export const dimensions = Object.freeze( { halfLength: .06, halfWidth: .018, halfDepth: .015 } );

export function initialState() {
	return {
		magnet: { x: 0, y: 0 },
		compass: { x: -.075, y: .064 },
		probe: { x: .103, y: .059 },
		angle: 180,
		strength: 100,
		lines: true,
		showCompass: true,
		showProbe: true
	};
}

export function sourceFor( state ) {
	return { ...dimensions, center: state.magnet, angle: radians( state.angle ), strength: state.strength / 100 };
}

export function observations( state, source = sourceFor( state ) ) {
	const evaluate = point => rectangularField( point, source );
	return { compass: measure( evaluate( state.compass ) ), probe: measure( evaluate( state.probe ) ), field: evaluate( state.probe ) };
}

export function fieldLines( source ) {
	const evaluate = point => rectangularField( point, source );
	// Continue beyond the viewport so the return portions of wider loops are visible when clipped.
	const inside = ( { x, y } ) => Math.abs( x ) < workspace.x + .2 && Math.abs( y ) < workspace.y + .2;
	const offsets = [ .033, .057, .087, .124, .18, .27 ];
	const seeds = offsets.flatMap( offset => [ { x: 0, y: offset }, { x: 0, y: -offset } ] );
	seeds.push( { x: dimensions.halfLength + .008, y: 0 }, { x: -dimensions.halfLength - .008, y: 0 } );
	return seeds.map( local => {
		const seed = toWorld( local, source );
		const backward = traceField( seed, evaluate, inside, -1 );
		const forward = traceField( seed, evaluate, inside );
		return backward.reverse().concat( forward.slice( 1 ) );
	} );
}
