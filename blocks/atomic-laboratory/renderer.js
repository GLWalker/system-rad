import { shellNames } from './model.js';

const tau = Math.PI * 2;

function shellPoint( shell, angle ) {
	const y = Math.sin( angle ) * shell.radius;
	return { x: Math.cos( angle ) * shell.radius, y: y * shell.vertical, z: y * shell.inclination };
}

export function makeRenderer( context, container ) {
	const palette = getComputedStyle( container );
	const ink = palette.color;
	const labelBackground = palette.backgroundColor;
	const sprites = Object.fromEntries( [ 'proton', 'neutron', 'electron' ].map( kind => {
		const canvas = document.createElement( 'canvas' );
		canvas.width = canvas.height = 48;
		const brush = canvas.getContext( '2d' );
		const color = palette.getPropertyValue( '--sr-atomic-' + kind ).trim();
		const fill = brush.createRadialGradient( 15, 13, 1, 24, 24, 24 );
		fill.addColorStop( 0, '#f5fcff' );
		fill.addColorStop( 0.36, color );
		fill.addColorStop( 0.82, color );
		fill.addColorStop( 1, '#203445' );
		brush.fillStyle = fill;
		brush.beginPath();
		brush.arc( 24, 24, 23, 0, tau );
		brush.fill();
		return [ kind, canvas ];
	} ) );

	return function draw( atom, state, width, height ) {
		context.clearRect( 0, 0, width, height );
		const radius = Math.min( width, height ) * 0.40 * state.zoom;
		const sinPitch = Math.sin( state.pitch );
		const cosPitch = Math.cos( state.pitch );
		const sinYaw = Math.sin( state.yaw );
		const cosYaw = Math.cos( state.yaw );
		const project = point => {
			const x = point.x * cosYaw + point.z * sinYaw;
			const rear = point.z * cosYaw - point.x * sinYaw;
			const y = point.y * cosPitch - rear * sinPitch;
			const depth = point.y * sinPitch + rear * cosPitch;
			const scale = radius / ( 1 - depth * 0.17 );
			return { x: width / 2 + x * scale, y: height / 2 + y * scale, depth, scale };
		};

		const particles = atom.nucleus.map( particle => ( { ...project( particle ), kind: particle.kind, size: particle.size, opacity: 1 } ) );
		atom.shells.forEach( ( shell, index ) => {
			const selected = state.selectedShell === index;
			const faded = state.selectedShell >= 0 && ! selected;
			context.beginPath();
			for ( let step = 0; step <= 64; step++ ) {
				const point = project( shellPoint( shell, step * tau / 64 ) );
				if ( step === 0 ) {
					context.moveTo( point.x, point.y );
				} else {
					context.lineTo( point.x, point.y );
				}
			}
			context.strokeStyle = selected ? '#59b6cf' : ink;
			context.globalAlpha = faded ? 0.10 : selected ? 0.9 : 0.26;
			context.lineWidth = selected ? 1.6 : 1;
			context.stroke();

			for ( let electron = 0; electron < shell.electrons; electron++ ) {
				const angle = electron * tau / shell.electrons + index * 0.73 + state.elapsed * ( 0.75 - index * 0.07 );
				particles.push( { ...project( shellPoint( shell, angle ) ), kind: 'electron', size: 0.022, opacity: faded ? 0.25 : 1 } );
			}
		} );

		particles.sort( ( first, second ) => first.depth - second.depth );
		for ( const particle of particles ) {
			const size = Math.max( 1.6, particle.size * particle.scale );
			context.globalAlpha = particle.opacity;
			context.drawImage( sprites[ particle.kind ], particle.x - size, particle.y - size, size * 2, size * 2 );
		}
		context.globalAlpha = 1;

		if ( state.labels ) {
			const x = width - 22;
			const step = Math.min( 22, ( height - 24 ) / atom.shells.length );
			const labels = atom.shells.map( ( shell, index ) => ( {
				anchor: project( shellPoint( shell, 0.72 ) ),
				y: height / 2 + ( index - ( atom.shells.length - 1 ) / 2 ) * step,
			} ) );
			context.strokeStyle = ink;
			context.lineWidth = 1;
			context.globalAlpha = 0.45;
			for ( const { anchor, y } of labels ) {
				context.beginPath();
				context.moveTo( anchor.x, anchor.y );
				context.lineTo( x - 6, y );
				context.stroke();
			}
			context.globalAlpha = 1;
			context.font = '12px monospace';
			context.textBaseline = 'middle';
			labels.forEach( ( { y }, index ) => {
				context.fillStyle = labelBackground;
				context.fillRect( x - 4, y - 8, 15, 16 );
				context.fillStyle = ink;
				context.fillText( shellNames[ index ], x, y );
			} );
		}
	};
}
