import { startPendulum } from './pendulum-view.js';
import { startDropTower } from './drop-view.js';
import {
	minimumHeight, maximumHeight, defaultHeight, sphereMass, targetMass, gravity, resistance, contactX, trackTravel,
	normalizeHeight, releasePoint, heightAtX, bendPoint, createTrial, sampleTrial
} from './model.js';

const unitsPerMetre = 380;
const originX = 381;
const originY = 216;
const playbackRate = 0.5;
const integer = new Intl.NumberFormat();
const precision = new Intl.NumberFormat( undefined, { maximumFractionDigits: 5 } );
const speed = new Intl.NumberFormat( undefined, { maximumFractionDigits: 3 } );
const decimal = new Intl.NumberFormat( undefined, { maximumFractionDigits: 1 } );

function plot( { x, y } ) {
	return { x: originX + x * unitsPerMetre, y: originY - y * unitsPerMetre };
}

function format( template, ...values ) {
	return template.replace( /%(\d+)\$s/g, ( _, index ) => values[ index - 1 ] );
}

function addMark( group, x, y, major, label ) {
	const ns = 'http://www.w3.org/2000/svg';
	const tick = document.createElementNS( ns, 'path' );
	tick.setAttribute( 'd', `M ${x} ${y} v ${major ? 5 : 3}` );
	group.append( tick );
	if ( label !== undefined ) {
		const text = document.createElementNS( ns, 'text' );
		text.setAttribute( 'x', x );
		text.setAttribute( 'y', y + 15 );
		text.textContent = label;
		group.append( text );
	}
}

function startLab( block, tools ) {
	const find = name => block.querySelector( `[data-energy-${name}]` ) || tools.querySelector( `[data-energy-${name}]` );
	const stage = find( 'stage' );
	const labels = stage.dataset;
	const formatCm = ( value, formatter = decimal ) => format( labels.cm, formatter.format( value ) );
	const scene = block.querySelector( 'svg' );
	const range = find( 'range' );
	const release = find( 'release' );
	const pause = find( 'pause' );
	const dragTarget = find( 'drag' );
	const mass = find( 'mass' );
	const elevation = find( 'elevation' );
	const displacement = find( 'displacement' );
	const heightLabel = find( 'height' );
	const status = find( 'status' );
	const sphere = find( 'sphere' );
	const carriage = find( 'carriage' );
	const target = find( 'target' );
	const calculations = find( 'calculations' );
	const calculationFields = calculations.querySelectorAll( '[data-energy-value]' );
	const reduced = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const settings = { height: defaultHeight, phase: 'ready', elapsed: 0, trial: null };
	let pointerId = null;
	let pointerOffset = 0;
	let animation = 0;
	let previousFrame = null;

	const railPoints = [ releasePoint( maximumHeight ), ...Array.from( { length: 33 }, ( _, i ) => bendPoint( i / 32 ) ), { x: contactX + trackTravel + 0.095, y: 0 } ];
	const rail = railPoints.map( ( point, index ) => {
		const { x, y } = plot( point );
		return `${index ? 'L' : 'M'} ${x} ${y + 11}`;
	} ).join( ' ' );
	block.querySelectorAll( '[data-energy-rail]' ).forEach( path => path.setAttribute( 'd', rail ) );
	for ( let height = minimumHeight; height <= maximumHeight; height += 5 ) {
		const { x, y } = plot( releasePoint( height ) );
		addMark( find( 'heights' ), x, y + 19, height % 10 === 0, height % 10 === 0 ? integer.format( height ) : undefined );
	}
	for ( let cm = 0; cm <= trackTravel * 100; cm += 5 ) {
		const x = plot( { x: contactX + cm / 100, y: 0 } ).x + 25.5;
		addMark( find( 'distance' ), x, originY + 18, cm % 10 === 0, cm % 10 === 0 ? integer.format( cm ) : undefined );
	}

	function move( node, point ) {
		const { x, y } = plot( point );
		node.setAttribute( 'transform', `translate(${x} ${y})` );
	}

	function draw() {
		const ready = settings.phase === 'ready';
		const adjustable = ready || settings.phase === 'finished';
		const start = releasePoint( settings.height );
		const point = ready ? { ...start, displacement: 0 } : sampleTrial( settings.trial, settings.elapsed );
		const handle = plot( start );
		move( sphere, point );
		move( carriage, start );
		move( target, { x: contactX + point.displacement, y: 0 } );
		dragTarget.style.setProperty( '--sr-energy-grip-x', `${100 * ( handle.x - 13 ) / scene.viewBox.baseVal.width}%` );
		dragTarget.style.setProperty( '--sr-energy-grip-y', `${100 * ( handle.y - 10.5 ) / scene.viewBox.baseVal.height}%` );
		dragTarget.hidden = ! adjustable;
		range.disabled = ! adjustable;
		release.setAttribute( 'aria-disabled', String( ! adjustable ) );
		pause.setAttribute( 'aria-disabled', String( adjustable ) );
		pause.setAttribute( 'aria-pressed', String( settings.phase === 'paused' ) );
	}

	function drawReadings() {
		const startText = formatCm( settings.height, integer );
		const distance = settings.trial ? sampleTrial( settings.trial, settings.elapsed ).displacement : 0;
		range.value = settings.height;
		range.setAttribute( 'aria-valuetext', startText );
		heightLabel.textContent = startText;
		elevation.textContent = startText;
		displacement.textContent = formatCm( distance * 100 );
	}

	function drawCalculations() {
		const trial = settings.trial;
		const values = {
			massGrams: integer.format( sphereMass * 1000 ),
			mass: precision.format( sphereMass ),
			targetMass: precision.format( targetMass ),
			heightCm: integer.format( settings.height ),
			height: precision.format( trial.start.y ),
			gravity: precision.format( gravity ),
			force: precision.format( resistance ),
			liftWork: precision.format( trial.liftWork ),
			contactSpeed: speed.format( trial.contactSpeed ),
			joinedSpeed: speed.format( trial.joinedSpeed ),
			targetWork: precision.format( trial.targetWork ),
			distance: precision.format( trial.distance ),
			distanceCm: decimal.format( trial.distance * 100 )
		};
		calculationFields.forEach( field => {
			field.textContent = values[ field.dataset.energyValue ];
		} );
	}

	function announce( message ) {
		status.textContent = message;
	}

	function finish() {
		settings.phase = 'finished';
		settings.elapsed = settings.trial.duration;
		draw();
		drawReadings();
		announce( format( labels.finished, elevation.textContent, displacement.textContent ) );
	}

	function tick( time ) {
		animation = 0;
		if ( previousFrame !== null ) {
			settings.elapsed += Math.min( ( time - previousFrame ) / 1000, 0.05 ) * playbackRate;
		}
		previousFrame = time;
		if ( settings.elapsed >= settings.trial.duration ) {
			finish();
			return;
		}
		const point = sampleTrial( settings.trial, settings.elapsed );
		move( sphere, point );
		move( target, { x: contactX + point.displacement, y: 0 } );
		const distanceText = formatCm( point.displacement * 100 );
		if ( displacement.textContent !== distanceText ) {
			displacement.textContent = distanceText;
		}
		animation = requestAnimationFrame( tick );
	}

	function stopAnimation() {
		cancelAnimationFrame( animation );
		animation = 0;
		previousFrame = null;
	}

	function setHeight( value ) {
		const height = normalizeHeight( value );
		if ( ! settings.trial || settings.height !== height ) {
			settings.trial = createTrial( height );
			settings.height = height;
			drawCalculations();
		}
		settings.phase = 'ready';
		settings.elapsed = 0;
		draw();
		drawReadings();
	}

	function announceHeight() {
		announce( format( labels.ready, elevation.textContent ) );
	}

	function cancelDrag() {
		if ( pointerId !== null && dragTarget.hasPointerCapture( pointerId ) ) {
			dragTarget.releasePointerCapture( pointerId );
		}
		pointerId = null;
		delete dragTarget.dataset.dragging;
	}

	range.addEventListener( 'input', () => setHeight( range.valueAsNumber ) );
	range.addEventListener( 'change', announceHeight );
	dragTarget.addEventListener( 'pointerdown', event => {
		const matrix = scene.getScreenCTM();
		if ( ! matrix || event.button !== 0 || pointerId !== null ) {
			return;
		}
		const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix.inverse() );
		pointerOffset = point.x - plot( releasePoint( settings.height ) ).x;
		pointerId = event.pointerId;
		dragTarget.setPointerCapture( pointerId );
		dragTarget.dataset.dragging = '';
	} );
	dragTarget.addEventListener( 'pointermove', event => {
		const matrix = scene.getScreenCTM();
		if ( matrix && event.pointerId === pointerId ) {
			const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix.inverse() );
			setHeight( heightAtX( ( point.x - pointerOffset - originX ) / unitsPerMetre ) );
		}
	} );
	dragTarget.addEventListener( 'lostpointercapture', event => {
		if ( event.pointerId === pointerId ) {
			cancelDrag();
			announceHeight();
		}
	} );

	release.addEventListener( 'click', () => {
		if ( release.getAttribute( 'aria-disabled' ) === 'true' ) {
			return;
		}
		cancelDrag();
		settings.elapsed = 0;
		settings.phase = 'running';
		if ( reduced.matches ) {
			finish();
			return;
		}
		draw();
		drawReadings();
		announce( labels.released );
		animation = requestAnimationFrame( tick );
	} );

	pause.addEventListener( 'click', () => {
		if ( settings.phase === 'running' ) {
			stopAnimation();
			settings.phase = 'paused';
			announce( labels.paused );
		} else if ( settings.phase === 'paused' ) {
			settings.phase = 'running';
			animation = requestAnimationFrame( tick );
			announce( labels.resumed );
		}
		draw();
	} );

	function reset() {
		cancelDrag();
		stopAnimation();
		setHeight( defaultHeight );
		announceHeight();
	}
	find( 'reset' ).addEventListener( 'click', reset );

	reduced.addEventListener( 'change', () => {
		if ( reduced.matches && ( settings.phase === 'running' || settings.phase === 'paused' ) ) {
			stopAnimation();
			finish();
		}
	} );

	range.min = minimumHeight;
	range.max = maximumHeight;
	mass.textContent = format( labels.grams, integer.format( sphereMass * 1000 ) );
	setHeight( defaultHeight );
	find( 'actions' ).hidden = false;
	calculations.hidden = false;
	stage.hidden = false;
	find( 'fallback' ).hidden = true;
	return reset;
}

function startExperiments( block ) {
	const tabs = [...block.querySelectorAll( '[role="tab"]' )];
	const panels = [...block.querySelectorAll( '[data-energy-panel]' )];
	const tools = [...block.querySelectorAll( '[data-energy-tools]' )];
	const reset = [
		startLab( panels[0], tools[0] ),
		startDropTower( panels[1], tools[1] ),
		startPendulum( panels[2], tools[2] )
	];
	let active = 0;

	block.querySelectorAll( '.sr-disclosure' ).forEach( disclosure => {
		disclosure.addEventListener( 'keydown', event => {
			if ( event.key === 'Escape' && disclosure.open ) {
				disclosure.open = false;
				disclosure.querySelector( 'summary' ).focus();
			}
		} );
		disclosure.addEventListener( 'focusout', event => {
			if ( event.relatedTarget && ! disclosure.contains( event.relatedTarget ) ) {
				disclosure.open = false;
			}
		} );
	} );

	function select( index ) {
		if ( active === index ) {
			return;
		}
		tools[active].querySelectorAll( 'details[open]' ).forEach( disclosure => { disclosure.open = false; } );
		panels[active].hidden = true;
		tools[active].hidden = true;
		reset[active]();
		active = index;
		tabs.forEach( ( tab, position ) => {
			tab.setAttribute( 'aria-selected', String( position === active ) );
			tab.tabIndex = position === active ? 0 : -1;
		} );
		panels[active].hidden = false;
		tools[active].hidden = false;
	}

	tabs.forEach( ( tab, index ) => {
		panels[index].setAttribute( 'role', 'tabpanel' );
		panels[index].setAttribute( 'aria-labelledby', tab.id );
		tab.addEventListener( 'click', () => select( index ) );
		tab.addEventListener( 'keydown', event => {
			const destinations = {
				ArrowLeft: ( index + tabs.length - 1 ) % tabs.length,
				ArrowRight: ( index + 1 ) % tabs.length,
				Home: 0,
				End: tabs.length - 1
			};
			if ( Object.hasOwn( destinations, event.key ) ) {
				event.preventDefault();
				const destination = destinations[ event.key ];
				select( destination );
				tabs[destination].focus();
			}
		} );
	} );
	block.querySelector( '[data-energy-tabs]' ).hidden = false;
}

document.querySelectorAll( '.sr-energy' ).forEach( startExperiments );
