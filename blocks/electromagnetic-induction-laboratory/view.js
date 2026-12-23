import { initialState, current, wireAt, airCoil, BACKGROUND, NULL_FIELD } from './model.js';
import { signedScale, rangeFor, vectorPath, graphCursor, profilePath, percentOfScale } from './instruments.js';
import { wireStep, coilStep, directionCue } from './challenges.js';
import { bench } from './bench.js';

const fixed = ( value, places ) => Number( value.toFixed( places ) ).toString();
const signed = ( value, places ) => ( value > 0 && Number( value.toFixed( places ) ) ? '+' : '' ) + fixed( value, places );
const micro = n => signed( n * 1e6, 3 );
const milli = n => `${ signed( n * 1e3, 6 ) } mT`;
const degrees = angle => `${ ( Math.round( angle * 1800 / Math.PI ) + 3600 ) % 3600 / 10 }°`;
const vector = point => `(${ micro( point.x ) }, ${ micro( point.y ) }) µT`;

function reading( point ) {
	if ( ! point ) {
		return 'On or inside wire';
	}
	if ( point.magnitude <= NULL_FIELD ) {
		return ( point.magnitude ? '≈0' : '0' ) + ' µT · no defined heading';
	}
	return `${ fixed( point.magnitude * 1e6, 3 ) } µT · ${ degrees( point.heading ) }`;
}

function setup( panel ) {
	const mode = panel.dataset.mode;
	const wire = mode === 'wire';
	const scale = wire ? 5200 : 1400;
	const find = key => panel.querySelector( `[data-${ key }]` );
	const fields = Object.fromEntries( Array.from( panel.querySelectorAll( '[data-input]' ), el => [ el.dataset.input, el ] ) );
	const power = find( 'power' );
	const stage = find( 'stage' );
	const draw = bench( panel );
	let state = initialState( mode );
	let drag;
	let frame = null;
	const labels = panel.querySelector( '.sr-em__instruments' ).dataset;
	const meter = signedScale( panel );
	const vectors = [ ...panel.querySelectorAll( '[data-vector]' ) ];
	const challenge = find( 'challenge' );
	const reduced = matchMedia( '(prefers-reduced-motion: reduce)' );
	let motion = false;
	function stopMotion() {
		if ( motion ) {
			panel.getAnimations( { subtree: true } ).forEach( animation => animation.cancel() );
			motion = false;
		}
	}
	const stopGraph = wire ? null : graphCursor( find( 'plot' ), fields.x, cm => {
		state.x = Math.round( cm * 10 ) / 1000;
		schedule();
	}, announce );
	let profileKey;
	let range = 3;
	let saved;
	let attempt;
	let action;
	const progress = find( 'progress' );
	const messages = JSON.parse( progress.dataset.messages );

	function updateTask( next ) {
		if ( next.message !== attempt.message ) {
			progress.textContent = messages[ next.message ];
			progress.toggleAttribute( 'data-complete', Boolean( next.complete ) );
		}
		attempt = next;
	}

	function resetExperiment() {
		state = initialState( mode );
		if ( saved ) {
			state.power = true;
			attempt = {};
		}
	}

	challenge.addEventListener( 'click', () => {
		release();
		if ( saved ) {
			( { state, range } = saved );
			saved = null;
			attempt = null;
			progress.textContent = '';
			progress.removeAttribute( 'data-complete' );
		} else {
			saved = { state, range };
			resetExperiment();
		}
		challenge.setAttribute( 'aria-pressed', String( Boolean( saved ) ) );
		challenge.firstElementChild.hidden = Boolean( saved );
		challenge.lastElementChild.hidden = ! saved;
		find( 'task' ).hidden = ! saved;
		find( 'task' ).querySelector( 'details' ).open = false;
		schedule();
		announce();
	} );

	function restart() {
		release();
		resetExperiment();
		schedule();
		announce();
	}
	find( 'again' ).addEventListener( 'click', restart );

	const write = ( key, text ) => {
		const node = panel.querySelector( `[data-read="${ key }"]` );
		node.textContent = text;
	};

	function sync() {
		for ( const [ key, el ] of Object.entries( fields ) ) {
			if ( el.type === 'range' ) {
				el.value = fixed( state[ key ] * ( el.dataset.unit === ' cm' ? 100 : 1 ), 1 );
				const label = el.value + el.dataset.unit;
				el.setAttribute( 'aria-valuetext', label );
				panel.querySelector( `[data-value="${ key }"]` ).textContent = label;
			} else if ( key === 'iron' ) {
				el.value = state.iron ? 'iron' : 'air';
			} else {
				el.checked = state[ key ];
			}
		}
		if ( wire ) {
			fields.cx.disabled = fields.cy.disabled = ! state.compass;
			fields.px.disabled = fields.py.disabled = ! state.probe;
		}
	}

	function wireDisplay( amps, bg, compass, probe ) {
		find( 'set' ).textContent = signed( state.amps * state.polarity, 1 ) + ' A';
		meter( amps, 5, signed( amps, 1 ) + ' A', motion );
		find( 'bearing' ).textContent = ! state.compass ? labels.hidden : ! compass ? labels.masked :
			compass.heading === null ? ( amps && bg ? labels.cancelled : labels.absent ) : degrees( compass.heading );
		const active = state.probe && probe;
		const cancelled = Boolean( active && amps && bg && probe.wire.y < 0 && probe.magnitude <= NULL_FIELD );
		find( 'position' ).textContent = state.probe ? `(${ fixed( state.px * 100, 1 ) }, ${ fixed( state.py * 100, 1 ) }) cm` : '';
		find( 'result' ).textContent = ! state.probe ? labels.hidden : ! probe ? labels.masked :
			probe.heading === null ? ( cancelled ? '≈0 µT · ' + labels.cancelled : '0 µT · ' + labels.absent ) : reading( probe );
		const cue = find( 'direction' );
		cue.toggleAttribute( 'hidden', true );
		find( 'vectors' ).toggleAttribute( 'inert', ! active );
		if ( ! active ) {
			find( 'scale' ).textContent = '—';
			for ( const node of vectors ) {
				node.querySelector( '[data-arrow]' ).removeAttribute( 'd' );
				node.querySelector( 'b' ).textContent = '—';
			}
		} else {
			const parts = [ probe.wire, { x: 0, y: bg }, probe.total ];
			// The same scale before and after reversal makes cancellation a direct comparison.
			const range = rangeFor( Math.max( 50, ( Math.hypot( probe.wire.x, probe.wire.y ) + bg ) * 1e6 ) );
			const angle = directionCue( probe, range * 1e-6 );
			if ( angle !== null ) {
				cue.style.transform = `rotate(${ angle }rad)`;
				cue.removeAttribute( 'hidden' );
			}
			find( 'scale' ).textContent = labels.ring + ' = ' + range + ' µT';
			parts.forEach( ( point, index ) => {
				const size = Math.hypot( point.x, point.y );
				const node = vectors[ index ];
				node.querySelector( '[data-arrow]' ).setAttribute( 'd', size > NULL_FIELD ? vectorPath( point.x, point.y, range * 1e-6 ) : '' );
				node.querySelector( 'b' ).textContent = size > NULL_FIELD ? fixed( size * 1e6, 2 ) + ' µT' : '0 µT';
			} );
		}
		if ( saved ) {
			const maximum = Number( fields.amps.max );
			const limit = wireAt( state.px, 0, maximum );
			updateTask( wireStep( attempt, state, amps, probe, cancelled, limit && limit.magnitude + NULL_FIELD >= bg, maximum, action ) );
		}
	}

	function paintWire( amps ) {
		const bg = state.background ? BACKGROUND : 0;
		const compass = wireAt( state.cx, state.cy, amps, bg );
		const probe = wireAt( state.px, state.py, amps, bg );
		const direction = state.polarity > 0 ? 'out of screen' : 'into screen';
		find( 'current' ).textContent = amps ?
			`Conventional current · ${ signed( amps, 1 ) } A ${ direction } (${ amps > 0 ? '•' : '×' })` :
			`Conventional current · 0 A (○) · set ${ direction }`;
		write( 'compass', state.compass ? reading( compass ) : 'Hidden' );
		write( 'total', state.probe ? reading( probe ) : 'Hidden' );
		write( 'wire', ! state.probe ? 'Hidden' : ! probe ? 'On or inside wire' :
			reading( { magnitude: Math.hypot( probe.wire.x, probe.wire.y ), heading: Math.atan2( probe.wire.y, probe.wire.x ) } ) );
		const baseline = state.background ? 'The compass includes the assumed 20 µT upward reference.' : 'The reference field is off.';
		const field = amps ? `The wire field curls ${ amps > 0 ? 'counterclockwise' : 'clockwise' }.${ state.lines ? ' Circles show the wire alone.' : '' }` :
			state.power ? 'The set current is zero. Raise it to test the compass.' : 'Power is off. Switch on the wire to test the compass.';
		find( 'legend' ).textContent = `${ field } ${ baseline }`;
		const substitution = ( label, item, x, y ) => {
			const place = `${ label } at (${ fixed( x, 3 ) }, ${ fixed( y, 3 ) }) m`;
			if ( ! item ) {
				return place + ' · outside the exterior model';
			}
			return `${ place } · r = ${ fixed( item.r, 5 ) } m\nBwire = ${ vector( item.wire ) } · Btotal = ${ vector( item.total ) }`;
		};
		find( 'math' ).textContent = [
			`I = ${ signed( amps, 1 ) } A · Bref = ${ micro( bg ) } µT`,
			state.compass && substitution( 'Compass', compass, state.cx, state.cy ),
			state.probe && substitution( 'Probe', probe, state.px, state.py )
		].filter( Boolean ).join( '\n' );
		wireDisplay( amps, bg, compass, probe );
		draw( state, amps, compass, motion );
	}

	function coilDisplay( amps, result ) {
		const { turns, length, radius, x, iron } = state;
		const key = [ turns, length, radius, amps ].join();
		const plot = find( 'plot' );
		const field = result.axis * 1e3;
		const ratio = result.center ? Math.abs( result.axis / result.center ) : null;
		if ( key !== profileKey ) {
			profileKey = key;
			if ( amps ) {
				range = rangeFor( Math.abs( result.center ) * 1e3 );
			}
			const sample = position => airCoil( { turns, length, radius, x: position }, amps ).axis * 1e3;
			const path = profilePath( sample, range, -.22, .001, 441, 384, scale );
			find( 'curve' ).setAttribute( 'd', path );
			find( 'area' ).setAttribute( 'd', path + 'V50H76Z' );
			find( 'high' ).textContent = '+' + range;
			find( 'low' ).textContent = '−' + range;
			find( 'half' ).setAttribute( 'd', 'M76 ' + percentOfScale( -result.center * 500, range ) + 'H692' );
		}
		find( 'half' ).toggleAttribute( 'hidden', ! saved || ! amps || iron );
		for ( const node of panel.querySelectorAll( '[data-reference]' ) ) {
			node.hidden = ! iron;
		}
		meter( field, range, milli( result.axis ), motion );
		find( 'cursor' ).style.left = percentOfScale( x, .22 ) + '%';
		find( 'cursor' ).style.setProperty( '--em-y', percentOfScale( -field, range ) + '%' );
		find( 'position' ).textContent = 'x = ' + signed( x * 100, 1 ) + ' cm';
		find( 'percent' ).textContent = ratio === null ? labels.off : fixed( 100 * ratio, 1 ) + '% ' + labels.center;
		plot.setAttribute( 'aria-valuenow', fixed( x * 100, 1 ) );
		plot.setAttribute( 'aria-valuetext', [ find( 'position' ).textContent, iron && find( 'reference' ).textContent, milli( result.axis ), find( 'percent' ).textContent ].filter( Boolean ).join( ', ' ) );
		if ( saved ) {
			updateTask( coilStep( attempt, state, amps, result, ratio, action ) );
		}
	}

	function paintCoil( amps ) {
		const { turns, length, radius, x, iron, polarity } = state;
		const result = airCoil( state, amps );
		const sense = polarity > 0 ? 'counterclockwise' : 'clockwise';
		find( 'current' ).textContent = `Conventional current · ${ signed( amps, 1 ) } A · ${ amps ? '' : 'set ' }${ sense } at right end`;
		write( 'axis', milli( result.axis ) );
		panel.querySelector( 'dt' ).textContent = iron ? 'Air-core reference at probe' : 'Air-core Bₓ at probe';
		write( 'poles', ! amps ? 'No driven poles' : amps > 0 ? 'South / North' : 'North / South' );
		write( 'density', `${ fixed( result.density, 1 ) } m⁻¹` );
		const core = iron ? 'Soft iron can strengthen the field. The field reading is the air-core reference. Residual magnetization is neglected.' :
			'The probe reads the signed axial field in air. Positive Bₓ points right.';
		find( 'legend' ).textContent = core + ( amps && state.lines ? ' Blue paths show field direction only. Dark arrows follow the current.' : '' );
		find( 'math' ).textContent = [
			`Air reference · N = ${ turns } · I = ${ signed( amps, 1 ) } A · L = ${ fixed( length, 3 ) } m · R = ${ fixed( radius, 3 ) } m`,
			`Bₓ(${ fixed( x, 3 ) } m) = μ₀ × ${ turns } × (${ signed( amps, 1 ) }) × [g(${ fixed( x + length / 2, 5 ) }) − g(${ fixed( x - length / 2, 5 ) })] / ${ fixed( 2 * length, 4 ) } = ${ milli( result.axis ) }`,
			`Finite center = ${ milli( result.center ) } · Long-coil estimate = ${ milli( result.long ) }`
		].join( '\n' );
		coilDisplay( amps, result );
		draw( state, amps, null, motion );
	}

	function paint() {
		frame = null;
		if ( reduced.matches || document.hidden || panel.hidden ) {
			stopMotion();
		} else {
			motion = true;
		}
		sync();
		power.textContent = state.power ? 'Power on' : 'Power off';
		power.setAttribute( 'aria-checked', String( state.power ) );
		( wire ? paintWire : paintCoil )( current( state ) );
	}

	function schedule( key ) {
		// A coalesced move and current change cannot prove a stationary comparison.
		action = frame === null || action === key ? key : null;
		if ( frame === null ) {
			frame = requestAnimationFrame( paint );
		}
	}

	function flush() {
		if ( frame !== null ) {
			cancelAnimationFrame( frame );
			paint();
		}
	}

	function announce() {
		flush();
		const text = [ find( 'current' ), ...panel.querySelectorAll( 'dt, dd' ),
			...( wire ? [] : [ find( 'percent' ) ] )
		].map( node => node.textContent ).join( '. ' );
		if ( find( 'status' ).textContent !== text ) {
			find( 'status' ).textContent = text;
		}
	}

	panel.addEventListener( 'input', ( { target } ) => {
		const key = target.dataset.input;
		if ( ! key ) {
			return;
		}
		if ( target.type === 'range' ) {
			state[ key ] = target.valueAsNumber / ( target.dataset.unit === ' cm' ? 100 : 1 );
		} else {
			state[ key ] = key === 'iron' ? target.value === 'iron' : target.checked;
		}
		schedule( key );
	} );
	panel.addEventListener( 'change', announce );
	for ( const [ button, key ] of [ [ power, 'power' ], [ find( 'reverse' ), 'polarity' ] ] ) {
		button.addEventListener( 'click', () => {
			state[ key ] = key === 'power' ? ! state.power : -state.polarity;
			schedule( key );
			announce();
		} );
	}

	const locate = event => new DOMPoint( event.clientX, event.clientY ).matrixTransform( stage.getScreenCTM().inverse() );
	stage.addEventListener( 'pointerdown', event => {
		const instrument = event.target.closest( '[data-drag]' )?.dataset.drag;
		if ( ! instrument || drag || event.button !== 0 ) {
			return;
		}
		const x = wire ? instrument[ 0 ] + 'x' : 'x';
		const y = instrument[ 0 ] + 'y';
		const point = locate( event );
		drag = { x, y, id: event.pointerId, dx: state[ x ] - point.x / scale, dy: wire ? state[ y ] + point.y / scale : 0 };
		stage.setPointerCapture( drag.id );
	} );
	stage.addEventListener( 'pointermove', event => {
		if ( drag?.id !== event.pointerId ) {
			return;
		}
		const point = locate( event );
		const constrain = ( key, value ) => {
			const field = fields[ key ];
			state[ key ] = Math.min( Number( field.max ) * 10, Math.max( Number( field.min ) * 10, Math.round( value * 1000 ) ) ) / 1000;
		};
		constrain( drag.x, drag.dx + point.x / scale );
		if ( wire ) {
			constrain( drag.y, drag.dy - point.y / scale );
		}
		schedule();
	} );
	function release() {
		stopGraph?.();
		if ( drag && stage.hasPointerCapture( drag.id ) ) {
			stage.releasePointerCapture( drag.id );
		}
		drag = null;
	}
	stage.addEventListener( 'lostpointercapture', event => {
		if ( drag?.id === event.pointerId ) {
			drag = null;
			announce();
		}
	} );
	paint();
	return {
		leave() {
			release();
			flush();
			stopMotion();
		},
		reset: restart
	};
}

function start( block ) {
	const tabs = [ ...block.querySelectorAll( '[role=tab]' ) ];
	const list = block.querySelector( '[role=tablist]' );
	const reset = block.querySelector( '[data-reset]' );
	const controllers = new Map();
	let active;
	function select( tab ) {
		if ( active === tab ) {
			return;
		}
		if ( active ) {
			controllers.get( active ).leave();
			block.querySelector( '#' + active.getAttribute( 'aria-controls' ) ).hidden = true;
			active.setAttribute( 'aria-selected', 'false' );
			active.tabIndex = -1;
		}
		const panel = block.querySelector( '#' + tab.getAttribute( 'aria-controls' ) );
		panel.hidden = false;
		if ( ! controllers.has( tab ) ) {
			controllers.set( tab, setup( panel ) );
		}
		tab.tabIndex = 0;
		tab.setAttribute( 'aria-selected', 'true' );
		reset.setAttribute( 'aria-label', 'Reset ' + tab.textContent );
		block.querySelector( '[data-mode-title]' ).textContent = tab.textContent;
		active = tab;
	}
	tabs.forEach( tab => tab.addEventListener( 'click', () => select( tab ) ) );
	list.addEventListener( 'keydown', event => {
		const index = tabs.indexOf( event.target );
		const next = { ArrowRight: ( index + 1 ) % tabs.length, ArrowLeft: ( index + tabs.length - 1 ) % tabs.length, Home: 0, End: tabs.length - 1 }[ event.key ];
		if ( index >= 0 && Number.isInteger( next ) ) {
			event.preventDefault();
			select( tabs[ next ] );
			tabs[ next ].focus();
		}
	} );
	reset.addEventListener( 'click', () => controllers.get( active ).reset() );
	select( tabs[ 0 ] );
	block.querySelector( '[data-static]' ).hidden = true;
	list.hidden = reset.hidden = false;
}

document.querySelectorAll( '.sr-em' ).forEach( start );
