// SI units. Screen right is +x, up is +y and toward the viewer is +z.
export const MU0 = 1.25663706e-6;
export const WIRE_RADIUS = .004;
export const BACKGROUND = 20e-6;
export const NULL_FIELD = 1e-12;

export function initialState( mode ) {
	const common = { power: false, polarity: 1, amps: 2, lines: true };
	return mode === 'wire' ? {
		...common, background: true, compass: true, probe: true,
		cx: 0, cy: .02, px: .02, py: 0
	} : {
		...common, power: true, turns: 200, length: .2, radius: .02, x: 0, iron: false
	};
}

export function current( state ) {
	return state.power && state.amps ? state.polarity * state.amps : 0;
}

// Keep the signed physical components even when the total has no reliable heading.
export function wireAt( x, y, amps, background = 0 ) {
	const r = Math.hypot( x, y );
	if ( ! [ x, y, amps, background, r ].every( Number.isFinite ) || r <= WIRE_RADIUS + 1e-12 ) {
		return null;
	}
	const factor = MU0 * amps / ( 2 * Math.PI * r * r );
	const wire = { x: -factor * y, y: factor * x };
	const total = { x: wire.x, y: wire.y + background };
	const magnitude = Math.hypot( total.x, total.y );
	const heading = magnitude <= NULL_FIELD ? null : Math.atan2( total.y, total.x );
	return { r, wire, total, magnitude, heading };
}

// A uniformly distributed sheet of circular turns. Axis only, air reference only.
export function airCoil( { turns, length, radius, x }, amps ) {
	if ( ! [ length, radius, x, amps ].every( Number.isFinite ) ||
		! Number.isSafeInteger( turns ) || turns < 1 || length <= 0 || radius <= 0 ) {
		return null;
	}
	const g = u => u / Math.hypot( radius, u );
	const density = turns / length;
	const long = MU0 * density * amps;
	const center = MU0 * turns * amps / Math.hypot( length, 2 * radius );
	const axis = long * ( g( x + length / 2 ) - g( x - length / 2 ) ) / 2;
	return { density, long, center, axis };
}
