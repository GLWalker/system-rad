import {
	defaultAngle, maximumAngle, length, sphereMass, targetMass, gravity, resistance, trackLimit,
	normalizeAngle, toRadians, createPendulumTrial, samplePendulum
} from './pendulum-model.js';

const pivot = { x: 165, y: 42 };
const radius = 140;
const trackScale = 570;
const trackZero = 197;
const degreesPerRadian = 180 / Math.PI;
const number = new Intl.NumberFormat( undefined, { maximumFractionDigits: 5 } );
const reading = new Intl.NumberFormat( undefined, { maximumFractionDigits: 1 } );

function point( angle, arm = radius ) {
	return { x: pivot.x - arm * Math.sin( angle ), y: pivot.y + arm * Math.cos( angle ) };
}

function format( message, ...values ) {
	return message.replace( /%(\d+)\$s/g, ( _, index ) => values[ index - 1 ] );
}

function mark( group, path, position, value ) {
	const ns = 'http://www.w3.org/2000/svg';
	const tick = document.createElementNS( ns, 'path' );
	tick.setAttribute( 'd', path );
	group.append( tick );
	if ( value !== null ) {
		const label = document.createElementNS( ns, 'text' );
		label.setAttribute( 'x', position.x );
		label.setAttribute( 'y', position.y );
		label.textContent = value;
		group.append( label );
	}
}

export function startPendulum( panel, tools ) {
	const find = name => panel.querySelector( `[data-pendulum-${name}]` ) || tools.querySelector( `[data-pendulum-${name}]` );
	const labels = find( 'stage' ).dataset;
	const scene = panel.querySelector( 'svg' );
	const slider = find( 'range' );
	const grip = find( 'drag' );
	const release = find( 'release' );
	const pause = find( 'pause' );
	const status = find( 'status' );
	const distance = find( 'displacement' );
	const sphere = find( 'sphere' );
	const rod = find( 'rod' );
	const target = find( 'target' );
	const pointerMark = find( 'pointer' );
	const angleReadout = find( 'angle' );
	const angleMeasurement = find( 'reading' );
	const elevation = find( 'elevation' );
	const calculations = tools.querySelectorAll( '[data-pendulum-value]' );
	const reduced = matchMedia( '(prefers-reduced-motion: reduce)' );
	const angleLayout = find( 'angle-scale' );
	const track = find( 'track-scale' );
	let trial;
	let phase;
	let elapsed = 0;
	let frame = 0;
	let previous = null;
	let pointer = null;
	let pointerOffset = 0;

	const angleText = angle => format( labels.degrees, number.format( angle ) );
	const cm = value => format( labels.cm, reading.format( value ) );
	const shift = ( node, x, y ) => node.setAttribute( 'transform', `translate(${x} ${y})` );
	const rotate = ( node, degrees ) => node.setAttribute( 'transform', `rotate(${degrees} ${pivot.x} ${pivot.y})` );
	const arcStart = point( 0, 112 );
	const arcEnd = point( toRadians( maximumAngle ), 112 );

	mark( angleLayout, `M ${arcStart.x} ${arcStart.y} A 112 112 0 0 1 ${arcEnd.x} ${arcEnd.y}`, null, null );
	for ( let angle = 0; angle <= maximumAngle; angle += 5 ) {
		const radians = toRadians( angle );
		const major = angle % 15 === 0;
		const from = point( radians, 112 );
		const to = point( radians, major ? 106 : 109 );
		const text = point( radians, 91 );
		mark( angleLayout, `M ${from.x} ${from.y} L ${to.x} ${to.y}`, text, major ? angleText( angle ) : null );
	}
	for ( let centimetres = 0; centimetres <= trackLimit * 100; centimetres += 2.5 ) {
		const x = trackZero + trackScale * centimetres / 100;
		const major = centimetres % 10 === 0;
		mark( track, `M ${x} 210 v ${major ? 7 : 3}`, { x, y: 231 }, major ? number.format( centimetres ) : null );
	}

	function draw() {
		const state = samplePendulum( trial, elapsed );
		const position = point( state.angle );
		const travel = state.displacement * trackScale;
		rotate( rod, state.angle * degreesPerRadian );
		shift( sphere, position.x + travel, position.y );
		shift( target, travel, 0 );
		const text = cm( state.displacement * 100 );
		if ( distance.textContent !== text ) {
			distance.textContent = text;
		}
	}

	function controls() {
		const adjustable = phase === 'ready' || phase === 'finished';
		grip.hidden = phase !== 'ready' && !( phase === 'finished' && trial.angle === 0 );
		slider.disabled = ! adjustable;
		release.setAttribute( 'aria-disabled', String( ! adjustable ) );
		pause.setAttribute( 'aria-disabled', String( adjustable ) );
		pause.setAttribute( 'aria-pressed', String( phase === 'paused' ) );
	}

	function setAngle( value ) {
		const angle = normalizeAngle( value );
		if ( ! trial || trial.angle !== angle ) {
			trial = createPendulumTrial( angle );
			const values = { ...trial, length, sphereMass, targetMass, gravity, resistance };
			calculations.forEach( field => {
				const key = field.dataset.pendulumValue;
				field.textContent = key === 'distanceCm' ? reading.format( trial.distance * 100 ) : number.format( values[key] );
			} );
		}
		phase = 'ready';
		elapsed = 0;
		slider.value = angle;
		slider.setAttribute( 'aria-valuetext', format( labels.angleLabel, number.format( angle ) ) );
		angleReadout.textContent = angleText( angle );
		angleMeasurement.textContent = angleText( angle );
		elevation.textContent = cm( trial.height * 100 );
		rotate( pointerMark, angle );
		const gripPoint = point( trial.radians );
		grip.style.setProperty( '--sr-energy-grip-x', `${gripPoint.x / 520 * 100}%` );
		grip.style.setProperty( '--sr-energy-grip-y', `${gripPoint.y / 248 * 100}%` );
		draw();
		controls();
	}

	function stop() {
		cancelAnimationFrame( frame );
		frame = 0;
		previous = null;
	}

	function finish() {
		stop();
		phase = 'finished';
		elapsed = trial.duration;
		draw();
		controls();
		status.textContent = trial.angle === 0 ? labels.zero
			: format( labels.result, angleText( trial.angle ), distance.textContent );
	}

	function tick( time ) {
		if ( previous !== null ) {
			elapsed += Math.min( ( time - previous ) / 1000, 0.05 ) * 0.48;
		}
		previous = time;
		if ( elapsed >= trial.duration ) {
			finish();
			return;
		}
		draw();
		frame = requestAnimationFrame( tick );
	}

	function endDrag() {
		if ( pointer !== null && grip.hasPointerCapture( pointer ) ) {
			grip.releasePointerCapture( pointer );
		}
		pointer = null;
		delete grip.dataset.dragging;
	}

	function reset() {
		stop();
		endDrag();
		setAngle( defaultAngle );
		status.textContent = labels.ready;
	}

	function pointerAngle( event ) {
		const matrix = scene.getScreenCTM();
		if ( ! matrix ) {
			return null;
		}
		const { x, y } = new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix.inverse() );
		return Math.atan2( pivot.x - x, y - pivot.y ) * degreesPerRadian;
	}

	function ready() {
		status.textContent = labels.ready;
	}

	grip.addEventListener( 'pointerdown', event => {
		const angle = pointerAngle( event );
		if ( angle !== null && pointer === null && event.button === 0 ) {
			pointerOffset = trial.angle - angle;
			pointer = event.pointerId;
			grip.setPointerCapture( pointer );
			grip.dataset.dragging = '';
		}
	} );
	grip.addEventListener( 'pointermove', event => {
		const angle = pointerAngle( event );
		if ( angle !== null && event.pointerId === pointer ) {
			setAngle( angle + pointerOffset );
		}
	} );
	grip.addEventListener( 'lostpointercapture', event => {
		if ( event.pointerId === pointer ) {
			endDrag();
			ready();
		}
	} );

	slider.addEventListener( 'input', () => setAngle( slider.valueAsNumber ) );
	slider.addEventListener( 'change', ready );
	find( 'reset' ).addEventListener( 'click', reset );
	release.addEventListener( 'click', () => {
		if ( release.getAttribute( 'aria-disabled' ) === 'true' ) {
			return;
		}
		endDrag();
		elapsed = 0;
		if ( reduced.matches || ! trial.angle ) {
			finish();
			return;
		}
		phase = 'running';
		draw();
		controls();
		status.textContent = labels.release;
		frame = requestAnimationFrame( tick );
	} );
	pause.addEventListener( 'click', () => {
		if ( phase === 'running' ) {
			stop();
			phase = 'paused';
			status.textContent = labels.pause;
		} else if ( phase === 'paused' ) {
			phase = 'running';
			status.textContent = labels.resume;
			frame = requestAnimationFrame( tick );
		}
		controls();
	} );
	reduced.addEventListener( 'change', () => {
		if ( reduced.matches && ( phase === 'running' || phase === 'paused' ) ) {
			finish();
		}
	} );

	slider.min = 0;
	slider.max = maximumAngle;
	reset();
	return reset;
}
