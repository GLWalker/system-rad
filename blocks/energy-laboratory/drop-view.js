import {
	minimumHeight, maximumHeight, defaultHeight, sphereMass, targetMass, gravity,
	resistance, travelLimit, normalizeHeight, createDrop, sampleDrop
} from './drop-model.js';

const impactY = 183;
const verticalScale = 140;
const trackScale = 510;
const trackZero = 368;
const number = new Intl.NumberFormat( undefined, { maximumFractionDigits: 4 } );
const reading = new Intl.NumberFormat( undefined, { maximumFractionDigits: 1 } );

function substitute( message, ...values ) {
	return message.replace( /%(\d+)\$s/g, ( _, index ) => values[ index - 1 ] );
}

function mark( group, path, x, y, value ) {
	const svg = 'http://www.w3.org/2000/svg';
	const tick = document.createElementNS( svg, 'path' );
	tick.setAttribute( 'd', path );
	group.append( tick );
	if ( value !== null ) {
		const label = document.createElementNS( svg, 'text' );
		label.setAttribute( 'x', x );
		label.setAttribute( 'y', y );
		label.textContent = number.format( value );
		group.append( label );
	}
}

export function startDropTower( panel, tools ) {
	const find = name => panel.querySelector( `[data-drop-${name}]` ) || tools.querySelector( `[data-drop-${name}]` );
	const labels = find( 'stage' ).dataset;
	const scene = panel.querySelector( 'svg' );
	const slider = find( 'range' );
	const grip = find( 'drag' );
	const release = find( 'release' );
	const pause = find( 'pause' );
	const status = find( 'status' );
	const distance = find( 'displacement' );
	const calculations = tools.querySelectorAll( '[data-drop-value]' );
	const sphere = find( 'sphere' );
	const catcher = find( 'catcher' );
	const target = find( 'target' );
	const rack = find( 'rack' );
	const gear = find( 'gear' );
	const carriage = find( 'carriage' );
	const shelf = find( 'shelf' );
	const reduced = matchMedia( '(prefers-reduced-motion: reduce)' );
	let height;
	let trial;
	let phase;
	let elapsed;
	let frame = 0;
	let previous = null;
	let pointer = null;
	let offset = 0;

	const cm = value => substitute( labels.cm, reading.format( value ) );
	const shift = ( node, x, y ) => node.setAttribute( 'transform', `translate(${x} ${y})` );
	const heightScale = find( 'height-scale' );
	const track = find( 'track-scale' );

	for ( let value = 0; value <= maximumHeight; value += 5 ) {
		const y = impactY - verticalScale * value / 100;
		const major = value % 20 === 0;
		mark( heightScale, `M 106 ${y} h ${major ? 13 : 6}`, 80, y + 4, major ? value : null );
	}
	for ( let value = 0; value <= travelLimit * 100; value += 2.5 ) {
		const x = trackZero + trackScale * value / 100;
		const major = value % 10 === 0;
		mark( track, `M ${x} 225 v ${major ? 7 : 3}`, x, 243, major ? value : null );
	}

	function draw() {
		const state = sampleDrop( trial, elapsed );
		const y = impactY - state.elevation * verticalScale;
		const x = state.displacement * trackScale;
		shift( sphere, 0, y );
		shift( catcher, 0, state.displacement * verticalScale );
		shift( target, x, 0 );
		shift( rack, x, 0 );
		gear.setAttribute( 'transform', `rotate(${-state.displacement * verticalScale / 14 * 180 / Math.PI} 217 194)` );
		const result = cm( state.displacement * 100 );
		if ( distance.textContent !== result ) {
			distance.textContent = result;
		}
	}

	function syncControls() {
		const adjustable = phase === 'ready' || phase === 'finished';
		shift( shelf, phase === 'ready' ? 0 : 54, 0 );
		grip.hidden = ! adjustable;
		slider.disabled = ! adjustable;
		release.setAttribute( 'aria-disabled', String( ! adjustable ) );
		pause.setAttribute( 'aria-disabled', String( adjustable ) );
		pause.setAttribute( 'aria-pressed', String( phase === 'paused' ) );
	}

	function setHeight( cmValue ) {
		height = normalizeHeight( cmValue );
		trial = createDrop( height );
		phase = 'ready';
		elapsed = 0;
		slider.value = height;
		slider.setAttribute( 'aria-valuetext', cm( height ) );
		find( 'height' ).textContent = cm( height );
		find( 'elevation' ).textContent = cm( height );
		const y = impactY - trial.height * verticalScale;
		shift( carriage, 0, y );
		grip.style.setProperty( '--sr-energy-grip-y', `${( y + 3.5 ) / 280 * 100}%` );
		const values = {
			...trial, cm: height, mass: sphereMass, targetMass, gravity, resistance,
			distanceCm: reading.format( trial.distance * 100 )
		};
		calculations.forEach( field => {
			const key = field.dataset.dropValue;
			field.textContent = key === 'distanceCm' ? values[ key ] : number.format( values[ key ] );
		} );
		syncControls();
		draw();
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
		syncControls();
		status.textContent = substitute( labels.result, cm( height ), distance.textContent );
	}

	function tick( time ) {
		if ( previous !== null ) {
			elapsed += Math.min( ( time - previous ) / 1000, 0.05 ) * 0.45;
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
		setHeight( defaultHeight );
		status.textContent = labels.ready;
	}

	function svgY( event ) {
		const matrix = scene.getScreenCTM();
		return matrix ? new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix.inverse() ).y : null;
	}

	grip.addEventListener( 'pointerdown', event => {
		const y = svgY( event );
		if ( y !== null && pointer === null && event.button === 0 ) {
			offset = y - ( impactY - trial.height * verticalScale );
			pointer = event.pointerId;
			grip.setPointerCapture( pointer );
			grip.dataset.dragging = '';
		}
	} );
	grip.addEventListener( 'pointermove', event => {
		const y = svgY( event );
		if ( y !== null && event.pointerId === pointer ) {
			setHeight( ( impactY - y + offset ) * 100 / verticalScale );
		}
	} );
	grip.addEventListener( 'lostpointercapture', event => {
		if ( event.pointerId === pointer ) {
			endDrag();
			status.textContent = labels.ready;
		}
	} );

	slider.addEventListener( 'input', () => setHeight( slider.valueAsNumber ) );
	slider.addEventListener( 'change', () => { status.textContent = labels.ready; } );
	find( 'reset' ).addEventListener( 'click', reset );
	release.addEventListener( 'click', () => {
		if ( release.getAttribute( 'aria-disabled' ) === 'true' ) {
			return;
		}
		endDrag();
		elapsed = 0;
		if ( reduced.matches ) {
			finish();
			return;
		}
		phase = 'running';
		syncControls();
		draw();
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
		syncControls();
	} );
	reduced.addEventListener( 'change', () => {
		if ( reduced.matches && ( phase === 'running' || phase === 'paused' ) ) {
			finish();
		}
	} );

	slider.min = minimumHeight;
	slider.max = maximumHeight;
	find( 'mass' ).textContent = substitute( labels.grams, number.format( sphereMass * 1000 ) );
	reset();
	return reset;
}
