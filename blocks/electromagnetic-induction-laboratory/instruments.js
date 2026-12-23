// Linear, center-zero scales. Change range with the source, never with probe position.
export function rangeFor( peak ) {
	if ( ! peak ) {
		return 1;
	}
	const unit = 10 ** Math.floor( Math.log10( peak ) );
	return Number( ( unit * [ 1, 2, 3, 5, 10 ].find( step => step * unit >= peak ) ).toPrecision( 4 ) );
}

export const percentOfScale = ( value, range ) => 50 + 50 * value / range;

// Only ask the browser for an intermediate pose when interrupting an active sweep.
const sweeps = new WeakMap();

// The held position is always the measurement. Only the short visual interpolation moves.
export function rotateNeedle( needle, angle, motion ) {
	const prior = needle.getAttribute( 'transform' );
	const next = angle === null ? null : `rotate(${ angle })`;
	if ( next === prior ) {
		return;
	}
	const sweep = sweeps.get( needle );
	let from;
	if ( prior && next && motion ) {
		from = parseFloat( prior.slice( 7 ) );
		if ( sweep?.playState === 'running' ) {
			const matrix = new DOMMatrix( getComputedStyle( needle ).transform );
			from = Math.atan2( matrix.b, matrix.a ) * 180 / Math.PI;
		}
	}
	sweep?.cancel();
	if ( ! next ) {
		needle.removeAttribute( 'transform' );
		return;
	}
	needle.setAttribute( 'transform', next );
	if ( from !== undefined ) {
		const delta = ( angle - from + 540 ) % 360 - 180;
		sweeps.set( needle, needle.animate( [ from, from + delta ].map( a => ( { transform: `rotate(${ a }deg)` } ) ),
			{ duration: 210, easing: 'ease-out' } ) );
	}
}

export function signedScale( root ) {
	const pointer = root.querySelector( '[data-pointer]' );
	const display = root.querySelector( '[data-signed]' );
	let lastRange;
	return ( value, range, text, motion ) => {
		const left = percentOfScale( value, range ) + '%';
		if ( left !== pointer.style.left ) {
			const sweep = sweeps.get( pointer );
			const from = sweep?.playState === 'running' ? getComputedStyle( pointer ).left : pointer.style.left;
			sweep?.cancel();
			pointer.style.left = left;
			if ( motion && range === lastRange && from ) {
				sweeps.set( pointer, pointer.animate( { left: [ from, left ] }, { duration: 160, easing: 'ease-out' } ) );
			}
		}
		if ( range !== lastRange ) {
			root.querySelector( '[data-minus]' ).textContent = '−' + range;
			root.querySelector( '[data-plus]' ).textContent = '+' + range;
			lastRange = range;
		}
		display.textContent = text;
	};
}

// All three reticles have a 36-unit radius and the same origin and scale.
export function vectorPath( x, y, range ) {
	const length = Math.hypot( x, y );
	if ( ! length ) {
		return '';
	}
	const dx = x / length;
	const dy = -y / length;
	const tip = 36 * length / range;
	const head = Math.min( 7, tip * .55 );
	const point = ( u, v ) => `${ dx * u - dy * v } ${ dy * u + dx * v }`;
	return `M0 0L${ point( tip, 0 ) }m${ point( -head, head * .55 ) }l${ point( head, -head * .55 ) }l${ point( -head, -head * .55 ) }`;
}

// Each sample is one reachable slider step, including both endpoints.
export function profilePath( sample, range, start, step, count, origin, scale ) {
	let path = '';
	for ( let i = 0; i < count; i++ ) {
		const x = start + i * step;
		const y = percentOfScale( -sample( x ), range );
		path += ( i ? 'L' : 'M' ) + ( origin + x * scale ).toFixed( 2 ) + ' ' + y.toFixed( 5 );
	}
	return path;
}

export function graphCursor( plot, field, move, commit ) {
	let drag;
	const set = x => move( Math.max( +field.min, Math.min( +field.max, Math.round( x / field.step ) * field.step ) ) );
	const locate = event => {
		const rect = plot.getBoundingClientRect();
		const span = +field.max - field.min;
		set( +field.min + span * ( event.clientX - rect.left ) / rect.width );
	};
	plot.addEventListener( 'pointerdown', event => {
		if ( event.button === 0 && ! drag ) {
			drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
			plot.setPointerCapture( drag.id );
		}
	} );
	plot.addEventListener( 'pointermove', event => {
		if ( event.pointerId === drag?.id ) {
			const dx = Math.abs( event.clientX - drag.x );
			if ( drag.moved || ( dx >= 3 && dx > Math.abs( event.clientY - drag.y ) ) ) {
				drag.moved = true;
				locate( event );
			}
		}
	} );
	plot.addEventListener( 'pointerup', event => {
		if ( event.pointerId === drag?.id ) {
			locate( event );
			drag = null;
			commit();
		}
	} );
	plot.addEventListener( 'lostpointercapture', () => { drag = null; } );
	plot.addEventListener( 'keydown', event => {
		const x = field.valueAsNumber;
		const step = +field.step;
		const next = { ArrowLeft: x - step, ArrowRight: x + step, ArrowDown: x - step, ArrowUp: x + step,
			Home: +field.min, End: +field.max, PageUp: x + 1, PageDown: x - 1 }[ event.key ];
		if ( Number.isFinite( next ) ) {
			event.preventDefault();
			set( next );
			commit();
		}
	} );
	return () => {
		if ( drag && plot.hasPointerCapture( drag.id ) ) {
			plot.releasePointerCapture( drag.id );
		}
		drag = null;
	};
}
