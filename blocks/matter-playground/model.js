export const particleCount = 48;
export const initialState = Object.freeze( { phase: 'solid', width: 100 } );

// Use the same scattered starting layout every time the experiment resets.
let gasSeed = 247;
function nextGasValue() {
	gasSeed = ( gasSeed * 16807 ) % 2147483647;
	return gasSeed / 2147483647;
}
const gasStart = Array.from( { length: particleCount }, () => ( {
	x: nextGasValue(),
	y: nextGasValue()
} ) );

export function chamberBounds( width ) {
	const span = 360 * width / 100;
	return { left: ( 400 - span ) / 2, top: 22, width: span, height: 214 };
}

function bounce( coordinate ) {
	const cycle = coordinate % 2;
	return cycle < 1 ? cycle : 2 - cycle;
}

export function particlePositions( { phase, width }, seconds ) {
	const bounds = chamberBounds( width );
	const liquidWidth = bounds.width - 32;
	const liquidHeight = 9000 / liquidWidth;
	const columns = Math.floor( liquidWidth / 17 );
	const rows = Math.ceil( particleCount / columns );

	return Array.from( { length: particleCount }, ( _, index ) => {
		const drift = seconds * ( 1.6 + index % 4 * 0.35 ) + index * 1.7;

		if ( phase === 'solid' ) {
			return {
				x: 200 + ( index % 8 - 3.5 ) * 15 + Math.sin( drift ) * 1.2,
				y: 219 - Math.floor( index / 8 ) * 15 + Math.cos( drift ) * 1.2
			};
		}

		if ( phase === 'liquid' ) {
			const row = Math.floor( index / columns );
			const inRow = Math.min( columns, particleCount - row * columns );
			const slot = ( index % columns + 0.5 ) / inRow;
			const lateral = bounce( slot + seconds * ( 0.08 + row * 0.025 ) );

			return {
				x: bounds.left + 16 + lateral * liquidWidth,
				y: 226 - ( row + 0.5 ) * liquidHeight / rows + Math.cos( drift ) * 1.1
			};
		}

		const across = bounce( gasStart[index].x + seconds * ( 0.15 + index % 7 * 0.021 ) );
		const down = bounce( gasStart[index].y + seconds * ( 0.19 + index % 5 * 0.025 ) );

		return {
			x: bounds.left + 9 + across * ( bounds.width - 18 ),
			y: bounds.top + 9 + down * ( bounds.height - 18 )
		};
	} );
}
