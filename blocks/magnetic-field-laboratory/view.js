import { installExperiments } from './experiment-view.js';
import { centimetres } from './field.js';
import { fieldLines, initialState, observations, sourceFor } from './model.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const pixelsPerMetre = 1500;
const origin = { x: 384, y: 240 };
const number = new Intl.NumberFormat( undefined, { maximumFractionDigits: 3 } );
const smallNumber = new Intl.NumberFormat( undefined, { notation: 'scientific', maximumSignificantDigits: 3 } );
const formatField = value => ( value !== 0 && Math.abs( value ) < .001 ? smallNumber : number ).format( value || 0 );
const coordinate = new Intl.NumberFormat( undefined, { maximumFractionDigits: 1 } );
const rounded = value => Math.round( value * 10 ) / 10 || 0;
const bounded = ( value, min, max ) => Math.min( max, Math.max( min, value ) );
const screen = ( { x, y } ) => ( { x: origin.x + x * pixelsPerMetre, y: origin.y - y * pixelsPerMetre } );
const position = ( { x, y } ) => `translate(${ x } ${ y })`;

function path( className, commands ) {
	const node = document.createElementNS( svgNamespace, 'path' );
	node.setAttribute( 'class', className );
	node.setAttribute( 'd', commands );
	return node;
}

function drawLines( layer, source ) {
	const fragment = document.createDocumentFragment();
	for ( const line of fieldLines( source ) ) {
		if ( line.length < 3 ) {
			continue;
		}
		const points = line.map( screen );
		const commands = points.map( ( point, i ) => `${ i === 0 ? 'M' : 'L' }${ point.x.toFixed( 2 ) },${ point.y.toFixed( 2 ) }` ).join( '' );
		const arrows = [];
		// Sample ordered points so the arrowheads always follow the traced field.
		for ( let i = Math.min( 25, Math.floor( points.length / 2 ) ); i < points.length - 1; i += 80 ) {
			const tip = points[ i ];
			const previous = points[ i - 1 ];
			const angle = Math.atan2( tip.y - previous.y, tip.x - previous.x );
			const wing = delta => `${ ( tip.x - 7 * Math.cos( angle + delta ) ).toFixed( 2 ) },${ ( tip.y - 7 * Math.sin( angle + delta ) ).toFixed( 2 ) }`;
			arrows.push( `M${ wing( -.48 ) }L${ tip.x.toFixed( 2 ) },${ tip.y.toFixed( 2 ) }L${ wing( .48 ) }` );
		}
		fragment.append( path( 'sr-magnetic__field', commands ), path( 'sr-magnetic__arrows', arrows.join( '' ) ) );
	}
	layer.replaceChildren( fragment );
}

function start( block ) {
	const find = name => block.querySelector( `[data-mf-${ name }]` );
	const indexed = attribute => Object.fromEntries( Array.from(
		block.querySelectorAll( `[data-mf-${ attribute }]` ),
		node => [ node.getAttribute( `data-mf-${ attribute }` ), node ]
	) );
	const stage = find( 'stage' );
	const layer = find( 'lines' );
	const reset = find( 'reset' );
	const needle = find( 'needle' );
	const inputs = indexed( 'input' );
	const values = indexed( 'value' );
	const outputs = indexed( 'output' );
	const handles = indexed( 'drag' );
	const editors = indexed( 'position' );
	const labels = block.dataset;
	let state = initialState();
	let drag = null;
	let frame = null;
	let fieldKey = '';
	let lastReading = '';

	function formatHeading( reading ) {
		if ( reading.status === 'unavailable' ) {
			return labels.unavailable;
		}
		return reading.heading === null ? labels.noHeading : `${ coordinate.format( ( rounded( reading.heading ) + 360 ) % 360 ) }°`;
	}

	function paint() {
		if ( frame !== null ) {
			cancelAnimationFrame( frame );
			frame = null;
		}
		const source = sourceFor( state );
		const transform = `${ position( screen( state.magnet ) ) } rotate(${ -state.angle })`;
		handles.magnet.setAttribute( 'transform', transform );
		handles.rotate.setAttribute( 'transform', transform );
		find( 's' ).setAttribute( 'transform', `rotate(${ state.angle } -45 0)` );
		find( 'n' ).setAttribute( 'transform', `rotate(${ state.angle } 45 0)` );
		handles.compass.setAttribute( 'transform', position( screen( state.compass ) ) );
		handles.probe.setAttribute( 'transform', position( screen( state.probe ) ) );
		handles.compass.classList.toggle( 'is-hidden', ! state.showCompass );
		handles.probe.classList.toggle( 'is-hidden', ! state.showProbe );
		editors.compass.disabled = ! state.showCompass;
		editors.probe.disabled = ! state.showProbe;
		layer.classList.toggle( 'is-hidden', ! state.lines );
		const nextKey = `${ state.magnet.x },${ state.magnet.y },${ state.angle },${ state.strength > 0 }`;
		if ( state.lines && fieldKey !== nextKey ) {
			drawLines( layer, source );
			fieldKey = nextKey;
		}

		const { probe, compass, field } = observations( state, source );
		needle.classList.toggle( 'is-hidden', compass.heading === null );
		if ( compass.heading !== null ) {
			needle.setAttribute( 'transform', `rotate(${ -compass.heading })` );
		}
		values.magnitude.textContent = ! state.showProbe ? '—' : probe.magnitude === null ? labels.unavailable : formatField( probe.magnitude );
		values.heading.textContent = state.showProbe ? formatHeading( probe ) : '—';
		values.compass.textContent = state.showCompass ? formatHeading( compass ) : '—';
		values.position.textContent = state.showProbe ? `${ coordinate.format( centimetres( state.probe.x ) ) }, ${ coordinate.format( centimetres( state.probe.y ) ) } cm` : '—';
		values.components.textContent = state.showProbe && field ? `${ formatField( field.x ) }, ${ formatField( field.y ) }` : '—';
		outputs.strength.textContent = `${ state.strength }%`;
		outputs.angle.textContent = `${ state.angle }°`;
		inputs.strength.setAttribute( 'aria-valuetext', outputs.strength.textContent );
		inputs.angle.setAttribute( 'aria-valuetext', outputs.angle.textContent );
	}

	function paintSoon() {
		if ( frame !== null ) {
			return;
		}
		frame = requestAnimationFrame( () => {
			frame = null;
			paint();
		} );
	}

	function announce() {
		const reading = `${ labels.probeReading } ${ values.magnitude.textContent }. ${ labels.probeHeading } ${ values.heading.textContent }. ${ labels.compassHeading } ${ values.compass.textContent }.`;
		if ( reading !== lastReading ) {
			find( 'announcement' ).textContent = reading;
			lastReading = reading;
		}
	}

	function syncInputs() {
		for ( const [ key, input ] of Object.entries( inputs ) ) {
			if ( input.type === 'checkbox' ) {
				input.checked = state[ key ];
			} else {
				input.value = state[ key ];
			}
		}
		for ( const [ instrument, editor ] of Object.entries( editors ) ) {
			for ( const input of editor.querySelectorAll( '[data-mf-axis]' ) ) {
				input.value = rounded( centimetres( state[ instrument ][ input.dataset.mfAxis ] ) );
			}
		}
	}

	for ( const [ key, input ] of Object.entries( inputs ) ) {
		input.addEventListener( 'input', () => {
			state[ key ] = input.type === 'checkbox' ? input.checked : input.valueAsNumber;
			paintSoon();
		} );
		input.addEventListener( 'change', () => {
			paint();
			announce();
		} );
	}

	for ( const [ key, editor ] of Object.entries( editors ) ) {
		for ( const input of editor.querySelectorAll( '[data-mf-axis]' ) ) {
			input.addEventListener( 'change', () => {
				if ( Number.isFinite( input.valueAsNumber ) ) {
					state[ key ][ input.dataset.mfAxis ] = rounded( bounded( input.valueAsNumber, Number( input.min ), Number( input.max ) ) ) / 100;
				}
				input.value = rounded( centimetres( state[ key ][ input.dataset.mfAxis ] ) );
				paint();
				announce();
			} );
		}
	}

	function getPoint( event ) {
		const matrix = stage.getScreenCTM();
		if ( ! matrix ) {
			return null;
		}
		const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix.inverse() );
		return { x: ( point.x - origin.x ) / pixelsPerMetre, y: ( origin.y - point.y ) / pixelsPerMetre };
	}

	function pointerAngle( point ) {
		return Math.atan2( point.y - state.magnet.y, point.x - state.magnet.x ) * 180 / Math.PI;
	}

	stage.addEventListener( 'pointerdown', event => {
		const handle = event.target.closest( '[data-mf-drag]' );
		if ( drag || ! handle || event.button !== 0 ) {
			return;
		}
		const point = getPoint( event );
		if ( ! point ) {
			return;
		}
		const key = handle.dataset.mfDrag;
		drag = { id: event.pointerId, key, point, initial: state[ key ], angleOffset: state.angle - pointerAngle( point ) };
		stage.setPointerCapture( event.pointerId );
		stage.classList.add( 'is-dragging' );
	} );

	stage.addEventListener( 'pointermove', event => {
		if ( drag?.id !== event.pointerId ) {
			return;
		}
		const point = getPoint( event );
		if ( ! point ) {
			return;
		}
		const { key, initial } = drag;
		if ( key === 'rotate' ) {
			state.angle = ( ( Math.round( pointerAngle( point ) + drag.angleOffset ) % 360 ) + 360 ) % 360;
		} else {
			const limits = Array.from( editors[ key ].querySelectorAll( '[data-mf-axis]' ) );
			state[ key ] = Object.fromEntries( limits.map( input => {
				const axis = input.dataset.mfAxis;
				const value = centimetres( initial[ axis ] + point[ axis ] - drag.point[ axis ] );
				return [ axis, rounded( bounded( value, Number( input.min ), Number( input.max ) ) ) / 100 ];
			} ) );
		}
		syncInputs();
		paintSoon();
	} );

	function finishDrag( event ) {
		if ( drag?.id !== event.pointerId ) {
			return;
		}
		drag = null;
		stage.classList.remove( 'is-dragging' );
		paint();
		announce();
	}
	stage.addEventListener( 'pointerup', finishDrag );
	stage.addEventListener( 'pointercancel', finishDrag );
	stage.addEventListener( 'lostpointercapture', finishDrag );
	function resetExplorer() {
		if ( drag && stage.hasPointerCapture( drag.id ) ) {
			stage.releasePointerCapture( drag.id );
		}
		drag = null;
		stage.classList.remove( 'is-dragging' );
		state = initialState();
		syncInputs();
		paint();
		announce();
	}

	reset.hidden = false;
	find( 'controls' ).hidden = false;
	find( 'static' ).hidden = true;
	handles.rotate.removeAttribute( 'hidden' );
	needle.removeAttribute( 'hidden' );
	syncInputs();
	paint();
	installExperiments( block, {
		reset: resetExplorer,
		leave() {
			if ( frame !== null ) {
				paint();
			}
		}
	} );
}

document.querySelectorAll( '.sr-magnetic' ).forEach( start );
