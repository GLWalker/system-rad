import { initialState, particleCount, particlePositions } from './model.js';
import { projectChamber, startingBounds } from './projection.js';

function startPlayground( playground ) {
	const controls = playground.querySelector( '[data-sr-controls]' );
	const states = playground.querySelector( '[data-sr-states]' );
	const actions = playground.querySelector( '[data-sr-actions]' );
	const modelInfo = playground.querySelector( '.sr-matter-details' );
	const chamber = playground.querySelector( '[data-sr-chamber]' );
	const clip = playground.querySelector( '[data-sr-clip]' );
	const scene = playground.querySelector( '.sr-matter-scene' );
	const wall = playground.querySelector( '[data-sr-wall]' );
	const dragTarget = playground.querySelector( '[data-sr-drag-target]' );
	const rod = playground.querySelector( '[data-sr-rod]' );
	const particles = playground.querySelector( '[data-sr-particles]' );
	const widthInput = controls.querySelector( '[data-sr-width]' );
	const widthValue = controls.querySelector( '[data-sr-width-value]' );
	const volume = playground.querySelector( '[data-sr-volume]' );
	const volumeMeter = playground.querySelector( '[data-sr-volume-meter]' );
	const density = playground.querySelector( '[data-sr-density]' );
	const resizeStatus = controls.querySelector( '[data-sr-resize-status]' );
	const motionButton = actions.querySelector( '[data-sr-motion]' );
	const notes = playground.querySelectorAll( '[data-sr-note]' );
	const motionPreference = window.matchMedia( '(prefers-reduced-motion: reduce)' );
	const volumeFormat = new Intl.NumberFormat( undefined, { style: 'percent' } );
	const densityFormat = new Intl.NumberFormat( undefined, { maximumFractionDigits: 2 } );
	const state = { ...initialState };
	const rodEnd = Number( rod.getAttribute( 'x' ) ) + Number( rod.getAttribute( 'width' ) );
	const sceneWidth = scene.viewBox.baseVal.width;
	let projection = projectChamber( state );
	let drag = null;
	let elapsed = 0;
	let previousFrame = null;
	let animationFrame = 0;
	let stillFrame = 0;
	let paused = motionPreference.matches;
	let visible = false;

	const dots = Array.from( { length: particleCount }, () => {
		const dot = document.createElementNS( 'http://www.w3.org/2000/svg', 'circle' );
		dot.setAttribute( 'r', '4' );
		particles.append( dot );
		return dot;
	} );
	playground.querySelector( '[data-sr-count]' ).textContent = particleCount;

	function draw() {
		particlePositions( state, elapsed ).forEach( ( { x, y }, index ) => {
			dots[index].setAttribute( 'cx', x + projection.particleOffset );
			dots[index].setAttribute( 'cy', y );
		} );
	}

	function tick( now ) {
		if ( previousFrame !== null ) {
			elapsed += Math.min( now - previousFrame, 50 ) / 1000;
		}
		previousFrame = now;
		draw();
		animationFrame = requestAnimationFrame( tick );
	}

	function refreshStillFrame() {
		if ( ! animationFrame && ! stillFrame ) {
			stillFrame = requestAnimationFrame( () => {
				stillFrame = 0;
				draw();
			} );
		}
	}

	function updateMotion() {
		motionButton.setAttribute( 'aria-pressed', String( paused ) );
		if ( paused || ! visible ) {
			cancelAnimationFrame( animationFrame );
			animationFrame = 0;
			previousFrame = null;
		} else if ( ! animationFrame ) {
			animationFrame = requestAnimationFrame( tick );
		}
	}

	function updateWidth() {
		projection = projectChamber( state );
		const { right, width } = projection;
		const ratio = state.width / initialState.width;
		const widthText = volumeFormat.format( ratio );
		chamber.setAttribute( 'width', width );
		clip.setAttribute( 'width', width );
		wall.setAttribute( 'transform', `translate(${right} 0)` );
		rod.setAttribute( 'x', right + 8 );
		rod.setAttribute( 'width', rodEnd - right - 8 );
		dragTarget.style.setProperty( '--sr-matter-grip-center', `${( right + 14.5 ) / sceneWidth * 100}%` );
		widthInput.value = state.width;
		widthValue.textContent = widthText;
		widthInput.setAttribute( 'aria-valuetext', widthText );
		volume.textContent = widthText;
		volumeMeter.value = state.width;
		density.textContent = `${densityFormat.format( 1 / ratio )}×`;
		refreshStillFrame();
	}

	function updatePhase() {
		projection = projectChamber( state );
		playground.dataset.srPhase = state.phase;
		notes.forEach( ( note ) => {
			note.hidden = note.dataset.srNote !== state.phase;
		} );
		refreshStillFrame();
	}

	function setWidth( requestedWidth ) {
		const width = Math.max( Number( widthInput.min ), Math.min( Number( widthInput.max ), Math.round( requestedWidth ) ) );
		if ( width !== state.width ) {
			state.width = width;
			updateWidth();
		}
	}

	function announceResize() {
		resizeStatus.textContent = `${volume.previousElementSibling.textContent}: ${volume.textContent}. ${density.previousElementSibling.textContent}: ${density.textContent}.`;
	}

	states.addEventListener( 'change', ( event ) => {
		state.phase = event.target.value;
		updatePhase();
	} );
	modelInfo.addEventListener( 'keydown', ( event ) => {
		if ( event.key === 'Escape' && modelInfo.open ) {
			modelInfo.open = false;
		}
	} );
	modelInfo.addEventListener( 'focusout', ( event ) => {
		if ( event.relatedTarget && ! modelInfo.contains( event.relatedTarget ) ) {
			modelInfo.open = false;
		}
	} );
	widthInput.addEventListener( 'input', () => setWidth( widthInput.valueAsNumber ) );
	widthInput.addEventListener( 'change', announceResize );
	dragTarget.addEventListener( 'pointerdown', ( event ) => {
		if ( drag || event.button !== 0 ) {
			return;
		}
		const transform = scene.getScreenCTM()?.inverse();
		if ( ! transform ) {
			return;
		}
		const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( transform );
		drag = { pointerId: event.pointerId, transform, offset: point.x - projection.right };
		dragTarget.setPointerCapture( event.pointerId );
		dragTarget.dataset.srDragging = '';
	} );
	dragTarget.addEventListener( 'pointermove', ( event ) => {
		if ( drag?.pointerId === event.pointerId ) {
			const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( drag.transform );
			const requestedSpan = point.x - drag.offset - startingBounds.left;
			setWidth( requestedSpan / startingBounds.width * initialState.width );
		}
	} );
	dragTarget.addEventListener( 'lostpointercapture', ( event ) => {
		if ( drag?.pointerId === event.pointerId ) {
			drag = null;
			delete dragTarget.dataset.srDragging;
			announceResize();
		}
	} );
	actions.querySelector( '[data-sr-reset]' ).addEventListener( 'click', () => {
		Object.assign( state, initialState );
		states.querySelector( 'input[value="solid"]' ).checked = true;
		elapsed = 0;
		previousFrame = null;
		updateWidth();
		updatePhase();
		announceResize();
	} );
	motionButton.addEventListener( 'click', () => {
		paused = ! paused;
		updateMotion();
	} );
	motionPreference.addEventListener( 'change', ( event ) => {
		paused = event.matches;
		updateMotion();
	} );
	new IntersectionObserver( ( [entry] ) => {
		visible = entry.isIntersecting;
		updateMotion();
	} ).observe( scene );
	updateWidth();
	updatePhase();
	updateMotion();
	states.hidden = false;
	actions.hidden = false;
	controls.hidden = false;
	playground.querySelector( '[data-sr-workspace]' ).hidden = false;
	playground.querySelector( '[data-sr-fallback]' ).hidden = true;
}

document.querySelectorAll( '.sr-matter' ).forEach( startPlayground );
