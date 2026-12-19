export const shellNames = [ 'K', 'L', 'M', 'N', 'O', 'P', 'Q' ];
export const initialView = { pitch: -0.23, yaw: 0.38, zoom: 1, speed: 1, elapsed: 0, selectedShell: -1, labels: false };

export function makeAtom( element ) {
	const protons = element.z;
	const neutrons = element.isotope - protons;
	const count = element.isotope;
	const extent = Math.ceil( Math.cbrt( count ) );
	const lattice = [];
	for ( let x = -extent; x <= extent; x++ ) {
		for ( let y = -extent; y <= extent; y++ ) {
			for ( let z = -extent; z <= extent; z++ ) {
				lattice.push( { x, y, z, distance: x * x + y * y + z * z } );
			}
		}
	}
	lattice.sort( ( left, right ) => left.distance - right.distance );
	const points = lattice.slice( 0, count );
	const normalization = Math.max( 1, Math.sqrt( points.at( -1 ).distance ) );
	const spacing = 0.13 / normalization;
	const nucleus = points.map( ( { x, y, z }, index ) => ( {
		x: x * spacing,
		y: y * spacing,
		z: z * spacing,
		kind: Math.floor( ( index + 1 ) * protons / count ) > Math.floor( index * protons / count ) ? 'proton' : 'neutron',
		size: count === 1 ? 0.044 : spacing * 0.62,
	} ) );

	const shells = element.shells.map( ( electrons, index ) => {
		// These tilted planes separate the guides visually. They are not orbitals.
		const tilt = [ 0.32, -0.28, 0.15, -0.12, 0.09, -0.05, 0 ][ index ];
		return {
			electrons,
			radius: 0.27 + 0.73 * ( index + 1 ) / element.shells.length,
			inclination: Math.sin( tilt ),
			vertical: Math.cos( tilt ),
		};
	} );

	return { protons, neutrons, electrons: protons, nucleus, shells };
}
