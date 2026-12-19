import { initialView, makeAtom, shellNames } from './model.js';
import { makeRenderer } from './renderer.js';
import { mountExploration } from './exploration.js';

function boot( root ) {
	const get = selector => root.querySelector( selector );
	const { elements, classes, configurationNotes } = JSON.parse( get( '[data-atomic-data]' ).textContent );
	const search = get( '[data-search]' );
	const input = search.querySelector( 'input' );
	const status = get( '[data-search-status]' );
	const table = get( '.sr-atomic__scroll' );
	const tiles = new Map( Array.from( root.querySelectorAll( '[data-element]' ), tile => [ Number( tile.dataset.element ), tile ] ) );
	const inspectEducation = mountExploration( root, tiles );
	const positions = elements.map( element => {
		const { style } = tiles.get( element.z );
		return { element, column: Number( style.gridColumnStart ), row: Number( style.gridRowStart ) };
	} );
	const axes = root.querySelectorAll( '[data-group], [data-period]' );
	const infoToggle = get( '[data-model-info-toggle]' );
	const info = get( '[data-model-info]' );
	info.hidden = true;
	infoToggle.hidden = false;
	infoToggle.addEventListener( 'click', () => {
		info.hidden = ! info.hidden;
		infoToggle.setAttribute( 'aria-expanded', String( ! info.hidden ) );
	} );
	const details = Object.fromEntries( Array.from( root.querySelectorAll( '[data-detail]' ), detail => [ detail.dataset.detail, detail ] ) );
	const viewer = get( '[data-viewer]' );
	const canvas = get( '[data-canvas]' );
	const context = canvas.getContext( '2d' );
	const shell = get( '[data-shell]' );
	const shellNote = get( '[data-shell-note]' );
	const zoom = get( '[data-zoom]' );
	const speed = get( '[data-speed]' );
	const pause = get( '[data-pause]' );
	const reduceMotion = matchMedia( '(prefers-reduced-motion: reduce)' );
	const view = { ...initialView };
	let selected = elements.find( element => element.symbol === 'W' );
	let atom;
	let matches = elements;
	let paused = reduceMotion.matches;
	let visible = true;
	let frame = 0;
	let previous = 0;
	let width = 0;
	let height = 0;
	const draw = context ? makeRenderer( context, root ) : null;

	function requestDraw() {
		if ( draw && visible && ! document.hidden && ! frame ) {
			frame = requestAnimationFrame( tick );
		}
	}

	function tick( time ) {
		frame = 0;
		if ( ! visible || document.hidden || ! width || ! height ) {
			previous = 0;
			return;
		}
		if ( ! paused && previous ) {
			view.elapsed += Math.min( ( time - previous ) / 1000, 0.05 ) * view.speed;
		}
		previous = paused ? 0 : time;
		draw( atom, view, width, height );
		if ( ! paused ) {
			requestDraw();
		}
	}

	function updateShellNote() {
		const index = view.selectedShell;
		shellNote.textContent = index < 0
			? 'Showing ' + atom.shells.length + ( atom.shells.length === 1 ? ' occupied shell.' : ' occupied shells.' )
			: shellNames[ index ] + ' shell · n = ' + ( index + 1 ) + ' · ' + atom.shells[ index ].electrons + ' of ' + ( 2 * ( index + 1 ) ** 2 ) + ' possible electrons.';
	}

	function selectElement( element ) {
		const previousTile = tiles.get( selected.z );
		previousTile.setAttribute( 'aria-pressed', 'false' );
		previousTile.tabIndex = -1;
		selected = element;
		atom = makeAtom( selected );
		view.selectedShell = -1;
		view.elapsed = 0;
		const values = {
			symbol: selected.symbol,
			name: selected.name,
			number: selected.z,
			classification: classes[ selected.class ],
			position: ( selected.group ?? '—' ) + ' · ' + selected.period,
			weight: selected.weight ?? '',
			massNumber: selected.weight === null ? '[' + selected.isotope + ']' : '',
			isotope: selected.symbol + '-' + selected.isotope,
			particles: [ atom.protons, atom.neutrons, atom.electrons ].join( ' · ' ),
			configuration: [ selected.configuration, configurationNotes[ selected.configurationStatus ] ].filter( Boolean ).join( ' · ' ),
			shells: selected.shells.join( '–' ),
			kEdge: selected.kEdge ? selected.kEdge + ' keV' : '',
		};
		for ( const [ key, value ] of Object.entries( values ) ) {
			details[ key ].textContent = value;
		}
		for ( const property of [ 'weight', 'massNumber', 'kEdge' ] ) {
			details[ property ].parentElement.hidden = ! values[ property ];
		}
		inspectEducation( selected );
		const tile = tiles.get( selected.z );
		tile.setAttribute( 'aria-pressed', 'true' );
		tile.tabIndex = 0;
		for ( const axis of axes ) {
			axis.classList.toggle( 'is-active', Number( axis.dataset.group ) === selected.group || Number( axis.dataset.period ) === selected.period );
		}
		shell.replaceChildren(
			new Option( 'All shells', '-1' ),
			...atom.shells.map( ( _, index ) => new Option( shellNames[ index ] + ' · n = ' + ( index + 1 ), index ) )
		);
		updateShellNote();
		requestDraw();
	}

	function focusElement( element ) {
		const tile = tiles.get( element.z );
		tile.focus( { preventScroll: true } );
		const viewport = table.getBoundingClientRect();
		const bounds = tile.getBoundingClientRect();
		const inset = 3;
		table.scrollLeft += Math.min( 0, bounds.left - viewport.left - inset ) + Math.max( 0, bounds.right - viewport.right + inset );
		selectElement( element );
	}

	for ( const position of positions ) {
		const { element } = position;
		const tile = tiles.get( element.z );
		tile.disabled = false;
		tile.tabIndex = -1;
		tile.addEventListener( 'click', () => selectElement( element ) );
		tile.addEventListener( 'keydown', event => {
			const direction = { ArrowRight: [ 'column', 1 ], ArrowLeft: [ 'column', -1 ], ArrowDown: [ 'row', 1 ], ArrowUp: [ 'row', -1 ] }[ event.key ];
			if ( ! direction ) {
				return;
			}
			event.preventDefault();
			const [ axis, sign ] = direction;
			const other = axis === 'column' ? 'row' : 'column';
			const next = positions
				.filter( candidate => candidate[ other ] === position[ other ] && ( candidate[ axis ] - position[ axis ] ) * sign > 0 )
				.sort( ( first, second ) => sign * ( first[ axis ] - second[ axis ] ) )[0];
			if ( next ) {
				focusElement( next.element );
			}
		} );
	}
	search.hidden = false;
	input.addEventListener( 'input', () => {
		const term = input.value.trim().toLowerCase();
		matches = elements.filter( element => String( element.z ) === term || element.symbol.toLowerCase().startsWith( term ) || element.name.toLowerCase().includes( term ) );
		for ( const element of elements ) {
			tiles.get( element.z ).classList.toggle( 'is-match', Boolean( term ) && matches.includes( element ) );
		}
		status.hidden = ! term;
		status.textContent = matches.length === 1 ? '1 matching element' : matches.length + ' matching elements';
	} );
	search.addEventListener( 'submit', event => {
		event.preventDefault();
		const term = input.value.trim().toLowerCase();
		const match = matches.find( element => [ String( element.z ), element.name.toLowerCase(), element.symbol.toLowerCase() ].includes( term ) );
		if ( match || ( term && matches.length ) ) {
			focusElement( match || matches[0] );
		}
	} );

	selectElement( selected );
	if ( ! draw ) {
		return;
	}
	viewer.hidden = false;

	function setPaused( value ) {
		paused = value;
		previous = 0;
		pause.textContent = paused ? 'Resume' : 'Pause';
		pause.setAttribute( 'aria-label', paused ? 'Resume electron motion' : 'Pause electron motion' );
		requestDraw();
	}

	function setZoom( value ) {
		view.zoom = Math.max( Number( zoom.min ), Math.min( Number( zoom.max ), value ) );
		zoom.value = view.zoom;
		get( '[data-zoom-value]' ).textContent = Number( view.zoom.toFixed( 2 ) ) + '×';
		requestDraw();
	}

	function rotate( x, y ) {
		view.yaw += x;
		view.pitch = Math.max( -1.5, Math.min( 1.5, view.pitch + y ) );
		requestDraw();
	}

	function resize() {
		( { width, height } = canvas.getBoundingClientRect() );
		const ratio = Math.min( window.devicePixelRatio || 1, 2 );
		canvas.width = Math.round( width * ratio );
		canvas.height = Math.round( height * ratio );
		context.setTransform( ratio, 0, 0, ratio, 0, 0 );
		requestDraw();
	}
	new ResizeObserver( resize ).observe( canvas );
	if ( 'IntersectionObserver' in window ) {
		new IntersectionObserver( ( [ entry ] ) => {
			visible = entry.isIntersecting;
			previous = 0;
			requestDraw();
		} ).observe( canvas );
	}
	document.addEventListener( 'visibilitychange', () => {
		previous = 0;
		requestDraw();
	} );
	reduceMotion.addEventListener( 'change', () => {
		if ( reduceMotion.matches ) {
			setPaused( true );
		}
	} );
	setPaused( paused );
	pause.addEventListener( 'click', () => setPaused( ! paused ) );
	zoom.addEventListener( 'input', () => setZoom( Number( zoom.value ) ) );
	speed.addEventListener( 'input', () => {
		view.speed = Number( speed.value );
		get( '[data-speed-value]' ).textContent = view.speed + '×';
	} );
	get( '[data-labels]' ).addEventListener( 'change', event => {
		view.labels = event.target.checked;
		requestDraw();
	} );
	shell.addEventListener( 'change', () => {
		view.selectedShell = Number( shell.value );
		updateShellNote();
		requestDraw();
	} );
	get( '[data-reset]' ).addEventListener( 'click', () => {
		Object.assign( view, initialView );
		speed.value = view.speed;
		shell.value = view.selectedShell;
		get( '[data-speed-value]' ).textContent = view.speed + '×';
		get( '[data-labels]' ).checked = view.labels;
		setZoom( view.zoom );
		updateShellNote();
	} );

	canvas.addEventListener( 'keydown', event => {
		const turns = { ArrowLeft: [ -0.12, 0 ], ArrowRight: [ 0.12, 0 ], ArrowUp: [ 0, -0.12 ], ArrowDown: [ 0, 0.12 ] };
		if ( turns[ event.key ] ) {
			event.preventDefault();
			rotate( ...turns[ event.key ] );
		} else if ( [ '+', '=', '-' ].includes( event.key ) ) {
			event.preventDefault();
			setZoom( view.zoom + ( event.key === '-' ? -0.1 : 0.1 ) );
		}
	} );

	const pointers = new Map();
	const distance = () => {
		const [ first, second ] = pointers.values();
		return Math.hypot( first.clientX - second.clientX, first.clientY - second.clientY );
	};
	canvas.addEventListener( 'pointerdown', event => {
		if ( event.button === 0 && pointers.size < 2 ) {
			pointers.set( event.pointerId, event );
			canvas.setPointerCapture( event.pointerId );
		}
	} );
	canvas.addEventListener( 'pointermove', event => {
		const last = pointers.get( event.pointerId );
		if ( ! last ) {
			return;
		}
		const pinch = pointers.size === 2;
		const before = pinch ? distance() : 0;
		pointers.set( event.pointerId, event );
		if ( pinch && before > 0 ) {
			setZoom( view.zoom + ( distance() - before ) * 0.01 );
		} else {
			rotate( ( event.clientX - last.clientX ) * 0.009, ( event.clientY - last.clientY ) * 0.009 );
		}
	} );
	for ( const type of [ 'pointerup', 'pointercancel', 'lostpointercapture' ] ) {
		canvas.addEventListener( type, event => pointers.delete( event.pointerId ) );
	}
}

document.querySelectorAll( '[data-sr-atomic]' ).forEach( boot );
