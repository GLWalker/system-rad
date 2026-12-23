import { wireAt } from './model.js';
import { rotateNeedle } from './instruments.js';

const svg = ( tag, attrs ) => {
	const node = document.createElementNS( 'http://www.w3.org/2000/svg', tag );
	for ( const [ name, value ] of Object.entries( attrs ) ) {
		node.setAttribute( name, value );
	}
	return node;
};

const move = ( x, y ) => `translate(${ x } ${ y })`;
const show = ( node, on ) => node.toggleAttribute( 'hidden', ! on );
const stroke = ( d, name ) => svg( 'path', { d, class: 'sr-em__' + name } );
const head = ( x, y, angle, name = 'field' ) => {
	const tip = stroke( 'M-10-6 0 0-10 6', name );
	tip.setAttribute( 'transform', `${ move( x, y ) } rotate(${ angle })` );
	return tip;
};

// Each wire-field arrow is tangent to its own circle. Positive current curls CCW.
function rings( layer, sign ) {
	const fragment = document.createDocumentFragment();
	if ( sign ) {
		for ( const r of [ 52, 104, 156, 208, 260, 312 ] ) {
			fragment.append( svg( 'circle', { cx: 384, cy: 250, r, class: 'sr-em__field' } ) );
			for ( let a = 30; a < 360; a += 60 ) {
				const theta = a * Math.PI / 180;
				fragment.append( head( 384 + r * Math.cos( theta ), 250 + r * Math.sin( theta ), a - 90 * sign ) );
			}
		}
	}
	layer.replaceChildren( fragment );
}

// Trace copies stay in their own depth layer, behind the bore or in front of it.
// The left lead runs from the coil to the source in path order, opposite +I.
function traceCurrent( find, sign ) {
	const highlights = [];
	const leads = find( 'leads' );
	const highlight = ( path, direction, delay, duration ) => {
		const mark = svg( 'path', {
			d: path.getAttribute( 'd' ), class: 'sr-em__trace', pathLength: 1,
			'stroke-width': Math.min( 5, +( path.getAttribute( 'stroke-width' ) || 6 ) * .65 )
		} );
		path.parentNode.append( mark );
		const offsets = direction > 0 ? [ .32, -1 ] : [ -1, .32 ];
		highlights.push( mark.animate( offsets.map( offset => ( { strokeDashoffset: String( offset ), opacity: 1 } ) ),
			{ delay, duration, easing: 'linear' } ) );
	};
	highlight( leads.children[ sign > 0 ? 0 : 1 ], -1, 0, 220 );
	const back = [ ...find( 'rear' ).children ];
	const face = [ ...find( 'front' ).children ];
	back.forEach( ( path, index ) => {
		const delay = 200 + 360 * ( sign > 0 ? index : back.length - 1 - index ) / back.length;
		highlight( face[ index * 2 + 1 ], sign, delay + ( sign > 0 ? 0 : 110 ), 125 );
		highlight( path, sign, delay + ( sign > 0 ? 110 : 0 ), 125 );
	} );
	highlight( leads.children[ sign > 0 ? 1 : 0 ], 1, 760, 220 );
	return highlights;
}

function wind( panel, find, state, sign ) {
	const half = state.length * 700;
	const radius = state.radius * 1400;
	const left = 384 - half;
	const right = 384 + half;
	const metal = `url(#${ panel.id }-steel)`;
	const copper = `url(#${ panel.id }-copper)`;
	const count = Math.min( state.turns, Math.round( half / 4 ), Math.round( 8 + Math.sqrt( state.turns ) ) );
	const pitch = 2 * half / count;
	const width = Math.min( pitch * .58, 12 );
	const layer = find( 'bore' );
	const [ tube, end ] = layer.children;
	for ( const [ key, value ] of Object.entries( {
		x: left - 24, y: 251 - radius, width: 2 * half + 48, height: 2 * radius - 2,
		fill: state.iron ? metal : 'none'
	} ) ) {
		tube.setAttribute( key, value );
	}
	end.setAttribute( 'cx', right + 24 );
	end.setAttribute( 'cy', 250 );
	end.setAttribute( 'rx', 7 );
	end.setAttribute( 'ry', radius - 1 );
	end.setAttribute( 'fill', state.iron ? '#70808b' : 'var(--em-base)' );

	const rear = document.createDocumentFragment();
	const front = document.createDocumentFragment();
	for ( let i = 0; i < count; i++ ) {
		const x = left + pitch * i;
		const top = 250 - radius;
		const bottom = 250 + radius;
		const back = `M${ x + pitch / 2 } ${ bottom }c-10 0 ${ pitch / 2 - 10 } ${ -2 * radius } ${ pitch / 2 } ${ -2 * radius }`;
		const face = `M${ x } ${ top }c10 0 ${ pitch / 2 + 10 } ${ 2 * radius } ${ pitch / 2 } ${ 2 * radius }`;
		rear.append( svg( 'path', { d: back, fill: 'none', stroke: '#783a27', 'stroke-linecap': 'round', 'stroke-width': width } ) );
		front.append( svg( 'path', { d: face, fill: 'none', stroke: '#562917', 'stroke-linecap': 'round', 'stroke-width': width + 2 } ),
			svg( 'path', { d: face, fill: 'none', stroke: copper, 'stroke-linecap': 'round', 'stroke-width': width } ) );
	}
	find( 'rear' ).replaceChildren( rear );
	find( 'front' ).replaceChildren( front );
	const leads = find( 'leads' ).children;
	leads[ 0 ].setAttribute( 'd', `M${ left } ${ 250 + radius }V380Q${ left } 395 ${ left - 19 } 395H65Q55 395 55 405V422` );
	leads[ 1 ].setAttribute( 'd', `M${ right } ${ 250 + radius }V385Q${ right } 402 ${ right - 18 } 402H148Q127 402 127 414V425` );

	const ends = [ ...find( 'poles' ).children ];
	show( find( 'poles' ), sign );
	for ( const [ index, node ] of ends.entries() ) {
		const north = index === Number( sign > 0 );
		node.setAttribute( 'transform', move( index ? right + 51 : left - 51, 201 ) );
		node.querySelector( 'circle' ).setAttribute( 'fill', north ? '#a63c2c' : '#344f64' );
		node.querySelector( 'text' ).textContent = sign ? ( north ? 'N' : 'S' ) : '';
	}

	const interior = find( 'interior' );
	interior.replaceChildren();
	const paths = document.createDocumentFragment();
	if ( sign && state.lines ) {
		for ( const side of [ -1, 1 ] ) {
			for ( const arc of [ 0, 1 ] ) {
				const h = side < 0 ? 112 + arc * 50 : radius + 14 + arc * 20;
				const y = 250 + side * h;
				const extent = half + 70 + arc * 27;
				paths.append( stroke( `M${ right + 24 } 250 C${ 384 + extent } 250 ${ 384 + extent } ${ y } 384 ${ y } S${ 384 - extent } 250 ${ left - 24 } 250`, 'field' ),
					head( 384, y, sign > 0 ? 180 : 0 ) );
			}
		}
		interior.append( stroke( `M${ left - 24 } 250H${ right + 24 }`, 'field' ),
			head( 384 - half * .68, 250, sign > 0 ? 0 : 180 ), head( 384 + half * .68, 250, sign > 0 ? 0 : 180 ) );
	}
	find( 'return' ).replaceChildren( paths );
	const flow = find( 'flow' );
	flow.replaceChildren();
	if ( sign ) {
		// Looking from +z, a positive winding carries current downward on its front.
		for ( const x of [ left + pitch * .25 + 7, right - pitch * .75 + 7 ] ) {
			flow.append( stroke( `M${ x } ${ 250 - sign * 12 }v${ sign * 24 }`, 'turn' ),
				head( x, 250 + sign * 12, sign * 90, 'turn' ) );
		}
	}
	const endCurrent = find( 'end-current' );
	endCurrent.setAttribute( 'd', sign ? `M${ 23 * sign } 0A23 23 0 0 ${ sign > 0 ? 0 : 1 } 0 -23l${ 8 * sign } -5M0 -23l${ 8 * sign } 5` : '' );
	find( 'end' ).querySelector( 'text' ).textContent = sign ? ( sign > 0 ? 'N' : 'S' ) : '–';
	find( 'end-label' ).textContent = sign ? ( sign > 0 ? 'CCW' : 'CW' ) : 'Off';
	find( 'core' ).textContent = state.iron ? 'Soft iron' : 'Air core';
	find( 'count' ).textContent = `${ count } of ${ state.turns } turns drawn`;
}

export function bench( panel ) {
	const stage = panel.querySelector( '[data-stage]' );
	const find = key => stage.querySelector( `[data-${ key }]` );
	const probe = stage.querySelector( '[data-drag="probe"]' );
	const wire = panel.dataset.mode === 'wire';
	let last;
	let lastAmps;
	let highlights = [];
	if ( ! wire ) {
		const axis = find( 'axis' );
		axis.append( svg( 'rect', { x: 54, y: 347, width: 686, height: 45, rx: 4, class: 'sr-em__bed' } ), stroke( 'M76 355H692', 'rule' ) );
		for ( let i = -20; i <= 20; i++ ) {
			const x = 384 + 14 * i;
			axis.append( stroke( `M${ x } 355v${ i % 5 ? 5 : 11 }`, 'rule' ) );
			if ( ! ( i % 10 ) ) {
				const label = svg( 'text', { x, y: 385, 'text-anchor': 'middle' } );
				label.textContent = i;
				axis.append( label );
			}
		}
		const unit = svg( 'text', { x: 709, y: 385, 'text-anchor': 'middle' } );
		unit.textContent = 'cm';
		axis.append( unit );
	}
	return ( state, amps, compass, motion ) => {
		const sign = Math.sign( amps );
		if ( wire ) {
			const dial = stage.querySelector( '[data-drag="compass"]' );
			dial.setAttribute( 'transform', move( 384 + 5200 * state.cx, 250 - 5200 * state.cy ) );
			probe.setAttribute( 'transform', move( 384 + 5200 * state.px, 250 - 5200 * state.py ) );
			show( dial, state.compass );
			show( probe, state.probe );
			show( find( 'dot' ), sign > 0 );
			show( find( 'cross' ), sign < 0 );
			show( find( 'zero' ), ! sign );
			show( find( 'background' ), state.background );
			const needle = find( 'needle' );
			show( needle, compass?.heading != null );
			rotateNeedle( needle, compass?.heading == null ? null : -compass.heading * 180 / Math.PI, motion && state.compass );
			if ( last !== sign ) {
				rings( find( 'rings' ), sign );
				last = sign;
			}
			if ( amps && amps !== lastAmps ) {
				for ( const ring of find( 'rings' ).querySelectorAll( 'circle' ) ) {
					const radius = ring.r.baseVal.value / 5200;
					const local = wireAt( radius, 0, amps ).magnitude;
					const opacity = .3 + .7 * Math.sqrt( local / 100e-6 );
					ring.style.opacity = opacity;
					let arrow = ring.nextElementSibling;
					while ( arrow?.localName === 'path' ) {
						arrow.style.opacity = opacity;
						arrow = arrow.nextElementSibling;
					}
				}
			}
			show( find( 'rings' ), state.lines );
		} else {
			const key = [ state.turns, state.length, state.radius, state.iron, state.lines, sign ].join();
			if ( last !== key ) {
				// Detached SVG paths can keep playing until their delays expire.
				for ( const animation of highlights ) {
					animation.cancel();
					animation.effect.target.remove();
				}
				wind( panel, find, state, sign );
				highlights = motion && sign && Math.sign( lastAmps ) !== sign ? traceCurrent( find, sign ) : [];
				last = key;
			}
			find( 'meter' ).textContent = `${ amps > 0 ? '+' : '' }${ amps.toFixed( 1 ) } A`;
			probe.setAttribute( 'transform', move( 384 + 1400 * state.x, 250 ) );
		}
		lastAmps = amps;
	};
}
