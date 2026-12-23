import { composedField, magnitude, measure, rectangularField } from './field.js';
import { dimensions } from './model.js';
import { netMoment, sweepField, benchLines, createDomains, domainMoments, interactionPreset, magneticLoad, materialResponse, positionMagnet, separated, squaredFieldGradient } from './experiments.js';

const svgNS = 'http://www.w3.org/2000/svg';
const coords = point => [ 384 + point.x * 1500, 240 - point.y * 1500 ];
const degrees = angle => ( ( Math.round( angle * 180 / Math.PI ) % 360 ) + 360 ) % 360;
const heading = angle => angle === null ? 'No defined heading' : `${ ( Math.round( angle ) + 360 ) % 360 }°`;
const clamp = ( value, min, max ) => Math.min( max, Math.max( min, value ) );
const number = new Intl.NumberFormat( undefined, { maximumSignificantDigits: 3 } );
const format = value => Math.abs( value ) < 1e-10 ? '0' : number.format( value );
const percent = value => `${ format( value * 100 ) }%`;
const formatTorque = value => Math.abs( value ) < 1e-8 ? '0' : `${ format( Math.abs( value ) ) } ${ value > 0 ? 'CCW' : 'CW' }`;

function svg( tag, attributes ) {
	const node = document.createElementNS( svgNS, tag );
	for ( const [ key, value ] of Object.entries( attributes ) ) {
		node.setAttribute( key, value );
	}
	return node;
}

function renderLines( layer, sources ) {
	const fragment = document.createDocumentFragment();
	for ( const line of benchLines( sources ) ) {
		if ( line.length < 3 ) {
			continue;
		}
		const points = line.map( coords );
		const commands = points.map( ( [ x, y ], i ) => `${ i ? 'L' : 'M' }${ x.toFixed( 1 ) },${ y.toFixed( 1 ) }` ).join( '' );
		fragment.append( svg( 'path', { class: 'sr-magnetic__field', d: commands } ) );
		const arrows = [];
		for ( let i = Math.min( 22, Math.floor( points.length / 2 ) ); i < points.length - 1; i += 45 ) {
			const [ x, y ] = points[ i ];
			const [ a, b ] = points[ i - 1 ];
			const angle = Math.atan2( y - b, x - a );
			const wing = delta => `${ x - 8 * Math.cos( angle + delta ) },${ y - 8 * Math.sin( angle + delta ) }`;
			arrows.push( `M${ wing( -.48 ) }L${ x },${ y }L${ wing( .48 ) }` );
		}
		fragment.append( svg( 'path', { class: 'sr-magnetic__arrows', d: arrows.join( '' ) } ) );
	}
	layer.replaceChildren( fragment );
}

function vectorPath( point, vector, length ) {
	const strength = magnitude( vector );
	if ( strength < 1e-9 ) {
		return '';
	}
	const [ x, y ] = coords( point );
	return `M${ x },${ y }l${ vector.x / strength * length },${ -vector.y / strength * length }`;
}

function place( node, point, angle = 0 ) {
	node.setAttribute( 'transform', `translate(${ coords( point ).join( ' ' ) }) rotate(${ -angle })` );
	for ( const pole of node.querySelectorAll( '[data-m2-pole], .sr-magnetic-m2__label' ) ) {
		pole.setAttribute( 'transform', `rotate(${ angle } ${ pole.getAttribute( 'x' ) || 0 } ${ pole.getAttribute( 'y' ) || 0 })` );
	}
}

const materialSource = { ...dimensions, center: { x: -.08, y: 0 }, angle: 0, strength: 1 };
const materialReference = magnitude( squaredFieldGradient(
	point => rectangularField( point, materialSource ), { x: .04, y: 0 }
) );

const interactionDefaults = () => ( {
	sources: interactionPreset(),
	compass: { x: -.08, y: .07 },
	probe: { x: .05, y: .08 }
} );

function initialize( panel ) {
	const mode = panel.dataset.mfPanel;
	const stage = panel.querySelector( '[data-m2-stage]' );
	const inputs = Object.fromEntries( Array.from( panel.querySelectorAll( '[data-m2-input]' ), input => [ input.dataset.m2Input, input ] ) );
	const readouts = Object.fromEntries( Array.from( panel.querySelectorAll( '[data-m2-reading]' ), node => [ node.dataset.m2Reading, node ] ) );
	const objects = Object.fromEntries( Array.from( panel.querySelectorAll( '[data-m2-object]' ), node => [ node.dataset.m2Object, node ] ) );
	const lines = panel.querySelector( '[data-m2-lines]' );
	const indicators = panel.querySelector( '[data-m2-indicators]' );
	const status = panel.querySelector( '[data-m2-status]' );
	const marker = `url(#${ panel.id.replace( /-panel$/, '' ) }-arrow)`;
	const record = () => JSON.parse( inputs.material.selectedOptions[ 0 ].dataset.record );
	const domainLayer = panel.querySelector( '[data-m2-domains]' );
	let interaction = mode === 'interaction' ? interactionDefaults() : null;
	let domains;
	let lineKey = '';
	let loadKey = '';
	let loads = [];
	let drag = null;
	let frame = null;
	let presetPoles = false;
	const domainArrows = [];
	const history = [];

	function clearTrace() {
		history.length = 0;
		history.push( { field: domains.field, moment: netMoment( domains ) } );
	}

	function newSample( field = 0 ) {
		domains = createDomains( record().domainPreset );
		clearTrace();
		domains = sweepField( domains, field, history );
	}

	function drawHistory( mean ) {
		const points = history.map( ( { field, moment } ) =>
			`${ ( 172 + 132 * field ).toFixed( 2 ) },${ ( 77 - 60 * moment ).toFixed( 2 ) }`
		);
		panel.querySelector( '[data-m2-trace]' ).setAttribute( 'points', points.join( ' ' ) );
		const current = panel.querySelector( '[data-m2-point]' );
		current.setAttribute( 'cx', 172 + 132 * domains.field );
		current.setAttribute( 'cy', 77 - 60 * mean );
		const zeroes = history.filter( point => point.field === 0 );
		const retained = zeroes.slice( -2 ).map( point => percent( point.moment ) );
		const description = [
			`Field H ${ percent( domains.field ) } · Magnetization M ${ percent( mean ) }.`
		];
		if ( retained.length && history.length > 1 ) {
			description.push( `Recent M at zero field: ${ retained.join( ', ' ) }.` );
		}
		panel.querySelector( '[data-m2-description]' ).textContent = description.join( ' ' );
	}

	function announce( message ) {
		if ( status.textContent !== message ) {
			status.textContent = message;
		}
	}

	function sync( key, value ) {
		inputs[ key ].value = value;
		const output = panel.querySelector( `[data-m2-output="${ key }"]` );
		if ( output ) {
			const displayed = `${ inputs[ key ].value }${ inputs[ key ].dataset.unit }`;
			output.textContent = displayed;
			inputs[ key ].setAttribute( 'aria-valuetext', displayed );
		}
	}

	function syncInteraction() {
		for ( const [ index, magnet ] of interaction.sources.entries() ) {
			const key = index ? 'b' : 'a';
			sync( `${ key }-x`, magnet.center.x * 100 );
			sync( `${ key }-y`, magnet.center.y * 100 );
			sync( `${ key }-angle`, degrees( magnet.angle ) );
			sync( `${ key }-strength`, Math.round( magnet.strength * 100 ) );
		}
		for ( const key of [ 'compass', 'probe' ] ) {
			sync( `${ key }-x`, interaction[ key ].x * 100 );
			sync( `${ key }-y`, interaction[ key ].y * 100 );
		}
	}

	function setArrangement( distance ) {
		const [ a, b ] = interactionPreset( presetPoles );
		const [ oldA, oldB ] = interaction.sources;
		interaction.sources = [
			{ ...a, center: { x: -distance / 200, y: 0 }, strength: oldA.strength },
			{ ...b, center: { x: distance / 200, y: 0 }, strength: oldB.strength }
		];
	}

	function plot( sources ) {
		lines.classList.toggle( 'is-hidden', ! inputs.lines.checked );
		const scale = Math.max( ...sources.map( source => source.strength ) ) || 1;
		const next = JSON.stringify( sources.map( source => [ source.center, source.angle, Number( ( source.strength / scale ).toFixed( 9 ) ) ] ) );
		if ( inputs.lines.checked && next !== lineKey ) {
			renderLines( lines, sources );
			lineKey = next;
		}
	}

	function arrow( path, gradient = false ) {
		return svg( 'path', {
			d: path, 'marker-end': marker,
			class: gradient ? 'sr-magnetic-m2__gradient' : 'sr-magnetic-m2__indicator'
		} );
	}

	function paintInteraction() {
		const [ a, b ] = interaction.sources;
		plot( interaction.sources );
		place( objects.a, a.center, degrees( a.angle ) );
		place( objects.b, b.center, degrees( b.angle ) );
		const probe = measure( composedField( interaction.probe, interaction.sources ) );
		const compass = measure( composedField( interaction.compass, interaction.sources ) );
		for ( const key of [ 'compass', 'probe' ] ) {
			place( objects[ key ], interaction[ key ] );
			objects[ key ].classList.toggle( 'is-hidden', ! inputs[ key ].checked );
			inputs[ `${ key }-x` ].disabled = ! inputs[ key ].checked;
			inputs[ `${ key }-y` ].disabled = ! inputs[ key ].checked;
		}
		const needle = panel.querySelector( '[data-m2-needle]' );
		needle.classList.toggle( 'is-hidden', compass.heading === null );
		needle.setAttribute( 'transform', `rotate(${ -compass.heading })` );
		readouts.probe.textContent = ! inputs.probe.checked ? '—' : probe.magnitude === null ?
			'At or inside magnet' : `${ format( probe.magnitude ) } / ${ heading( probe.heading ) }`;
		readouts.compass.textContent = ! inputs.compass.checked ? '—' : compass.magnitude === null ?
			'At or inside magnet' : heading( compass.heading );
		const distance = 100 * Math.hypot( a.center.x - b.center.x, a.center.y - b.center.y );
		readouts.separation.textContent = `${ distance.toFixed( 2 ).replace( /(\.\d)0$/, '$1' ) } cm`;
		readouts.orientation.textContent = `${ degrees( b.angle - a.angle ) }° B from A`;

		const nextLoad = JSON.stringify( interaction.sources );
		if ( nextLoad !== loadKey ) {
			loads = [ magneticLoad( a, b ), magneticLoad( b, a ) ];
			loadKey = nextLoad;
		}
		const forceB = loads[ 1 ].force;
		readouts.force.textContent = magnitude( forceB ) < 1e-9 ? '0' :
			`${ format( magnitude( forceB ) ) } / ${ heading( measure( forceB ).heading ) }`;
		readouts.torque.textContent = loads.map( item => formatTorque( item.torque ) ).join( ' / ' );
		const arrows = [];
		if ( inputs.loads.checked ) {
			for ( const [ index, { force, torque } ] of loads.entries() ) {
				const { center } = interaction.sources[ index ];
				const [ x, y ] = coords( center );
				const length = 48;
				arrows.push( arrow( vectorPath( { x: center.x, y: center.y - .03 }, force, length ) ) );
				if ( Math.abs( torque ) >= 1e-8 ) {
					const sweep = torque > 0 ? 0 : 1;
					const start = x + ( sweep ? -32 : 32 );
					const end = x + ( sweep ? 32 : -32 );
					arrows.push( arrow( `M${ start } ${ y - 32 }A45 45 0 0 ${ sweep } ${ end } ${ y - 32 }` ) );
				}
			}
		}
		indicators.replaceChildren( ...arrows );
	}

	function paintDomains() {
		const moments = domainMoments( domains );
		const mean = netMoment( domains );
		drawHistory( mean );
		const balanced = Math.abs( mean ) < 1e-12;
		const direction = balanced ? 'Balanced' : mean > 0 ? 'Right →' : '← Left';
		const caption = readouts[ 'domain-caption' ];
		const text = domains.field ? caption.dataset.applied : balanced ? caption.dataset.balanced : caption.dataset.retained;
		if ( caption.textContent !== text ) {
			caption.textContent = text;
		}
		readouts.magnetization.textContent = percent( mean );
		readouts.direction.textContent = direction;
		readouts.retained.textContent = domains.field ? 'Remove field to measure' : percent( mean );
		const material = record();
		readouts[ 'material-description' ].textContent = `${ material.form }. ${ material.limitations }`;
		if ( ! domainArrows.length ) {
			for ( let row = 0; row < 2; row++ ) {
				for ( let column = 0; column < 8; column++ ) {
					const x = 177 + column * 58;
					const y = 139 + row * 88;
					const cell = svg( 'path', { d: `M${ x - 27 } ${ y - 36 }h48l8 36-8 36h-48l-7-36Z`, class: 'sr-magnetic-m2__domain' } );
					const group = svg( 'g', { transform: `translate(${ x } ${ y })` } );
					const pointer = arrow( 'M-16 0H17' );
					domainArrows.push( pointer );
					group.append( pointer );
					domainLayer.append( cell, group );
				}
			}
		}
		for ( const [ index, pointer ] of domainArrows.entries() ) {
			const column = index % 8;
			const flipped = ( index < 8 ) === ( column % 2 === 0 );
			pointer.setAttribute( 'transform', `rotate(${ Math.acos( moments[ column ] ) * 180 / Math.PI * ( flipped ? 1 : -1 ) })` );
		}
		const length = domains.field ? Math.sign( domains.field ) * ( 20 + 88 * Math.abs( domains.field ) ) : 0;
		const applied = stage.querySelector( '[data-m2-applied]' );
		applied.setAttribute( 'd', length ? `M${ 384 - length / 2 } 318h${ length }` : '' );
	}

	function paintMaterials() {
		const source = { ...materialSource, strength: Number( inputs.strength.value ) / 100 };
		const point = { x: Number( inputs.position.value ) / 100, y: 0 };
		const sample = record();
		const evaluate = position => rectangularField( position, source );
		const gradient = squaredFieldGradient( evaluate, point );
		const response = materialResponse( sample, gradient, materialReference );
		plot( [ source ] );
		place( objects.a, source.center );
		place( objects.sample, point );
		const classification = {
			ferromagnetic: 'Ferromagnetic', paramagnetic: 'Paramagnetic', diamagnetic: 'Diamagnetic', practical: 'Nonmagnetic (practical)'
		};
		const behavior = {
			'strong-attraction': 'Strong attraction',
			'weak-attraction': 'Weak attraction',
			'weak-repulsion': 'Weak repulsion',
			negligible: 'Practically negligible',
			'no-gradient': 'No induced force here'
		};
		readouts.classification.textContent = classification[ sample.classification ];
		readouts.response.textContent = behavior[ response.behavior ];
		readouts.field.textContent = format( magnitude( evaluate( point ) ) );
		readouts.gradient.textContent = `${ format( magnitude( gradient ) ) } m⁻¹`;
		readouts.drive.textContent = response.drive === null ? '—' : `${ format( response.drive * 100 ) }%`;
		readouts[ 'material-description' ].textContent = [ sample.form + '.', sample.conditions, sample.limitations ].filter( Boolean ).join( ' ' );
		const arrows = [];
		if ( inputs.gradient.checked ) {
			arrows.push( arrow( vectorPath( { x: point.x, y: -.035 }, gradient, 58 ), true ) );
		}
		if ( inputs.response.checked ) {
			arrows.push( arrow( vectorPath( { x: point.x, y: .03 }, response.direction, 58 ) ) );
		}
		indicators.replaceChildren( ...arrows );
	}

	const paint = { interaction: paintInteraction, domains: paintDomains, materials: paintMaterials }[ mode ];

	function moveMagnet( key, x, y, angle, strength ) {
		const index = key === 'a' ? 0 : 1;
		const changed = positionMagnet( interaction.sources[ index ], x, y, angle );
		changed.strength = strength;
		if ( ! separated( changed, interaction.sources[ 1 - index ] ) ) {
			return false;
		}
		interaction.sources[ index ] = changed;
		return true;
	}

	function update( event ) {
		const key = event.target.dataset.m2Input;
		if ( ! key ) {
			return;
		}
		const value = Number( event.target.value );
		if ( mode === 'interaction' && key === 'separation' ) {
			setArrangement( value );
			syncInteraction();
		} else if ( mode === 'interaction' && /^[ab]-/.test( key ) ) {
			const magnet = key[ 0 ];
			const read = suffix => Number( inputs[ `${ magnet }-${ suffix }` ].value );
			const accepted = moveMagnet( magnet, read( 'x' ), read( 'y' ), read( 'angle' ), read( 'strength' ) / 100 );
			if ( ! accepted ) {
				syncInteraction();
				announce( 'The magnets need at least 6 mm of clearance on a separating axis.' );
			} else {
				announce( '' );
			}
		} else if ( mode === 'interaction' && /^(compass|probe)-/.test( key ) ) {
			const [ object, axis ] = key.split( '-' );
			interaction[ object ][ axis ] = value / 100;
		} else if ( mode === 'domains' && key === 'field' ) {
			domains = sweepField( domains, value / 100, history );
		} else if ( mode === 'domains' && key === 'material' ) {
			newSample( domains.field );
		}
		if ( event.target.type === 'range' ) {
			sync( key, event.target.value );
		}
		refresh();
	}

	function refresh() {
		if ( frame === null ) {
			frame = requestAnimationFrame( () => {
				frame = null;
				if ( ! panel.hidden ) {
					paint();
				}
			} );
		}
	}

	function reset() {
		if ( frame !== null ) {
			cancelAnimationFrame( frame );
			frame = null;
		}
		if ( drag && stage.hasPointerCapture( drag.id ) ) {
			stage.releasePointerCapture( drag.id );
		}
		drag = null;
		stage.classList.remove( 'is-dragging' );
		announce( '' );
		for ( const [ key, input ] of Object.entries( inputs ) ) {
			if ( input.type === 'checkbox' ) {
				input.checked = input.defaultChecked;
			} else if ( input.type === 'range' ) {
				sync( key, input.defaultValue );
			} else {
				input.selectedIndex = 0;
			}
		}
		if ( mode === 'interaction' ) {
			interaction = interactionDefaults();
			presetPoles = false;
			syncInteraction();
		} else if ( mode === 'domains' ) {
			newSample();
		}
		paint();
	}

	panel.addEventListener( 'input', update );
	panel.addEventListener( 'click', event => {
		const action = event.target.closest( '[data-m2-action]' )?.dataset.m2Action;
		if ( action === 'attract' || action === 'repel' ) {
			presetPoles = action === 'repel';
			sync( 'separation', 17 );
			setArrangement( 17 );
			syncInteraction();
			refresh();
		} else if ( mode === 'domains' && action ) {
			if ( action === 'clear' ) {
				clearTrace();
				announce( 'Trace cleared. The sample keeps its magnetization.' );
			} else if ( action === 'demagnetize' ) {
				newSample();
				announce( 'Sample demagnetized.' );
			} else {
				const targets = action === 'cycle' ? [ 1, -1, 1, 0 ] : [ action === 'remove' ? 0 : -domains.lastApplied ];
				for ( const target of targets ) {
					domains = sweepField( domains, target, history );
				}
				announce( `Applied field ${ percent( domains.field ) }. Net magnetization ${ percent( netMoment( domains ) ) }.` );
			}
			sync( 'field', domains.field * 100 );
			refresh();
		}
	} );

	function pointerPosition( event ) {
		const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( stage.getScreenCTM().inverse() );
		return { x: ( point.x - 384 ) / 15, y: ( 240 - point.y ) / 15 };
	}

	stage.addEventListener( 'pointerdown', event => {
		const key = event.target.closest( '[data-m2-drag]' )?.dataset.m2Drag;
		if ( ! key || drag || event.button !== 0 ) {
			return;
		}
		const origin = pointerPosition( event );
		const center = key === 'sample' ? { x: Number( inputs.position.value ) / 100, y: 0 } :
			interaction[ key ] || interaction.sources[ key === 'a' ? 0 : 1 ].center;
		drag = { key, id: event.pointerId, dx: center.x * 100 - origin.x, dy: center.y * 100 - origin.y };
		stage.setPointerCapture( event.pointerId );
		stage.classList.add( 'is-dragging' );
	} );
	stage.addEventListener( 'pointermove', event => {
		if ( drag?.id !== event.pointerId ) {
			return;
		}
		const pointer = pointerPosition( event );
		const x = Math.round( 4 * ( pointer.x + drag.dx ) ) / 4;
		const y = Math.round( 4 * ( pointer.y + drag.dy ) ) / 4;
		const key = drag.key;
		if ( key === 'sample' ) {
			sync( 'position', clamp( x, 4, 20 ) );
		} else if ( key === 'a' || key === 'b' ) {
			const magnet = interaction.sources[ key === 'a' ? 0 : 1 ];
			moveMagnet( key, clamp( x, -15, 15 ), clamp( y, -8, 8 ), degrees( magnet.angle ), magnet.strength );
			syncInteraction();
		} else {
			interaction[ key ] = { x: clamp( x, -20, 20 ) / 100, y: clamp( y, -11, 11 ) / 100 };
			syncInteraction();
		}
		refresh();
	} );
	stage.addEventListener( 'lostpointercapture', event => {
		if ( drag?.id === event.pointerId ) {
			drag = null;
			stage.classList.remove( 'is-dragging' );
		}
	} );

	reset();
	function leave() {
		if ( frame !== null ) {
			cancelAnimationFrame( frame );
			frame = null;
			paint();
		}
	}
	return { reset, leave };
}

export function installExperiments( block, explorerController ) {
	const tabs = block.querySelector( '[data-mf-tabs]' );
	const buttons = Array.from( tabs.querySelectorAll( '[role=tab]' ) );
	const panels = new Map( buttons.map( tab => [ tab, block.querySelector( `#${ tab.getAttribute( 'aria-controls' ) }` ) ] ) );
	const controllers = new Map( [ [ buttons[ 0 ], explorerController ] ] );
	const explorer = panels.get( buttons[ 0 ] );
	explorer.setAttribute( 'role', 'tabpanel' );
	explorer.setAttribute( 'aria-labelledby', buttons[ 0 ].id );
	explorer.tabIndex = 0;
	const resetButton = block.querySelector( '[data-mf-reset]' );
	const modeTitle = block.querySelector( '.sr-magnetic__header p' );
	let selected = buttons[ 0 ];

	function activate( next ) {
		if ( next === selected ) {
			return;
		}
		controllers.get( selected ).leave();
		panels.get( selected ).hidden = true;
		selected.setAttribute( 'aria-selected', 'false' );
		selected.tabIndex = -1;

		const panel = panels.get( next );
		panel.hidden = false;
		if ( ! controllers.has( next ) ) {
			controllers.set( next, initialize( panel ) );
		}
		next.setAttribute( 'aria-selected', 'true' );
		next.tabIndex = 0;
		resetButton.setAttribute( 'aria-label', `Reset ${ next.textContent }` );
		modeTitle.textContent = next.textContent;
		selected = next;
	}

	tabs.addEventListener( 'click', event => {
		const tab = event.target.closest( '[role=tab]' );
		if ( tab ) {
			activate( tab );
		}
	} );
	tabs.addEventListener( 'keydown', event => {
		const index = buttons.indexOf( event.target );
		const keyIndex = {
			ArrowRight: ( index + 1 ) % buttons.length,
			ArrowLeft: ( index - 1 + buttons.length ) % buttons.length,
			Home: 0,
			End: buttons.length - 1
		}[ event.key ];
		if ( index < 0 || ! Number.isInteger( keyIndex ) ) {
			return;
		}
		event.preventDefault();
		activate( buttons[ keyIndex ] );
		buttons[ keyIndex ].focus();
	} );
	resetButton.setAttribute( 'aria-label', `Reset ${ selected.textContent }` );
	resetButton.addEventListener( 'click', () => controllers.get( selected ).reset() );
	tabs.hidden = false;
}
