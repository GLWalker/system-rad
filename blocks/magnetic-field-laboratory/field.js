/** Exterior magnetostatics in metres. Laboratory +x is right, +y is up, +z faces the observer. */
export const centimetres = metres => metres * 100;
export const teslaToMillitesla = tesla => tesla * 1e3;
export const teslaToGauss = tesla => tesla * 1e4;
export const radians = degrees => degrees * Math.PI / 180;
export const magnitude = ( { x, y, z = 0 } ) => Math.hypot( x, y, z );
export const add = ( a, b ) => ( { x: a.x + b.x, y: a.y + b.y, z: ( a.z ?? 0 ) + ( b.z ?? 0 ) } );
export const scale = ( v, k ) => ( { x: v.x * k, y: v.y * k, z: ( v.z ?? 0 ) * k } );
export const rotate = ( { x, y, z = 0 }, angle ) => ( {
	x: x * Math.cos( angle ) - y * Math.sin( angle ),
	y: x * Math.sin( angle ) + y * Math.cos( angle ),
	z
} );

const finite = point => point && Number.isFinite( point.x ) && Number.isFinite( point.y ) && Number.isFinite( point.z ?? 0 );
const edgeTolerance = 1e-10;
export const minimumHeadingField = 1e-9;

export function toLocal( point, source ) {
	return rotate( add( point, scale( source.center, -1 ) ), -source.angle );
}

export function toWorld( point, source ) {
	return add( rotate( point, source.angle ), source.center );
}

function lineIntegral( lo, hi, radius ) {
	// On the extension of a face edge both bounds have the same nonzero sign.
	if ( radius === 0 ) {
		return Math.sign( lo ) * Math.log( Math.abs( hi / lo ) );
	}
	return Math.asinh( hi / radius ) - Math.asinh( lo / radius );
}

/** Integral of (r-r')/|r-r'|³ over a rectangular face normal to +x. */
function face( d, y, z, halfWidth, halfDepth ) {
	const u0 = y - halfWidth;
	const u1 = y + halfWidth;
	const v0 = z - halfDepth;
	const v1 = z + halfDepth;
	const distance = Math.abs( d );
	const corner = ( u, v ) => Math.atan2( u * v, distance * Math.hypot( d, u, v ) );
	return {
		x: d === 0 ? 0 : Math.sign( d ) * ( corner( u1, v1 ) - corner( u0, v1 ) - corner( u1, v0 ) + corner( u0, v0 ) ),
		y: lineIntegral( v0, v1, Math.hypot( d, u0 ) ) - lineIntegral( v0, v1, Math.hypot( d, u1 ) ),
		z: lineIntegral( u0, u1, Math.hypot( d, v0 ) ) - lineIntegral( u0, u1, Math.hypot( d, v1 ) )
	};
}

/**
 * Uniform rectangular source. Angle measures +x to N, counterclockwise.
 * Returns B / [μ₀ Mref / (4π)], or null at the surface, inside, or outside the evaluation domain.
 * Source dimensions are half extents, strength is M/Mref. No dimensional Mref is assumed.
 */
export function rectangularField( point, source ) {
	if ( ! finite( point ) || ! finite( source?.center ) || ! Number.isFinite( source.angle ) ||
		! Number.isFinite( source.strength ) || source.strength < 0 ||
		! [ source.halfLength, source.halfWidth, source.halfDepth ].every( extent => Number.isFinite( extent ) && extent > edgeTolerance ) ) {
		return null;
	}
	const { x, y, z } = toLocal( point, source );
	const { halfLength: a, halfWidth: b, halfDepth: c, strength } = source;
	if ( magnitude( { x, y, z } ) > 100 || ( Math.abs( x ) <= a + edgeTolerance && Math.abs( y ) <= b + edgeTolerance && Math.abs( z ) <= c + edgeTolerance ) ) {
		return null;
	}
	const north = face( x - a, y, z, b, c );
	const south = face( x + a, y, z, b, c );
	return rotate( scale( add( north, scale( south, -1 ) ), strength ), source.angle );
}

export function composedField( point, sources ) {
	if ( ! finite( point ) ) {
		return null;
	}
	let total = { x: 0, y: 0, z: 0 };
	for ( const source of sources ) {
		const field = rectangularField( point, source );
		if ( ! field ) {
			return null;
		}
		total = add( total, field );
	}
	return total;
}

export function measure( field ) {
	if ( ! finite( field ) ) {
		return { status: 'unavailable', magnitude: null, heading: null };
	}
	const strength = magnitude( field );
	const horizontal = Math.hypot( field.x, field.y );
	return {
		status: horizontal < minimumHeadingField ? 'no-heading' : 'valid',
		magnitude: strength,
		heading: horizontal < minimumHeadingField ? null : Math.atan2( field.y, field.x ) * 180 / Math.PI
	};
}

/** Trace the normalized in-plane field with a midpoint step and a fixed work limit. */
export function traceField( seed, evaluate, contains, direction = 1, step = .0016, limit = 480 ) {
	const points = [ seed ];
	const tangent = point => {
		const field = evaluate( point );
		if ( ! field ) {
			return null;
		}
		const length = Math.hypot( field.x, field.y );
		return length < minimumHeadingField ? null : scale( { x: field.x, y: field.y }, direction * step / length );
	};
	for ( let i = 0; i < limit; i++ ) {
		const point = points.at( -1 );
		const start = tangent( point );
		if ( ! start ) {
			break;
		}
		const slope = tangent( add( point, scale( start, .5 ) ) );
		// A step across a cancellation point can reverse the tangent and retrace forever.
		if ( ! slope || start.x * slope.x + start.y * slope.y <= 0 ) {
			break;
		}
		const next = add( point, slope );
		const arrival = contains( next ) && tangent( next );
		if ( ! arrival || slope.x * arrival.x + slope.y * arrival.y <= 0 ) {
			break;
		}
		points.push( next );
	}
	return points;
}
