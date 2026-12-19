import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const block = new URL( '../blocks/atomic-laboratory/', import.meta.url );
const elements = JSON.parse( await readFile( new URL( 'elements.json', block ), 'utf8' ) );
const sources = JSON.parse( await readFile( new URL( 'sources.json', block ), 'utf8' ) );
const reference = new Map(
	( await readFile( new URL( 'atomic-laboratory-reference.tsv', import.meta.url ), 'utf8' ) ).trim().split( '\n' ).slice( 1 ).map( line => {
		const [ z, symbol, isotope, subshells ] = line.split( '\t' );
		return [ Number( z ), { symbol, isotope: Number( isotope ), orbitals: subshells.split( ' ' ) } ];
	} )
);

// Load the browser modules unchanged, including on Node 18.
const modules = await mkdtemp( join( tmpdir(), 'system-rad-atomic-' ) );
after( () => rm( modules, { recursive: true } ) );
await writeFile( join( modules, 'package.json' ), '{"type":"module"}' );
for ( const file of [ 'model.js', 'renderer.js' ] ) {
	await copyFile( new URL( file, block ), join( modules, file ) );
}
const { makeAtom, initialView } = await import( pathToFileURL( join( modules, 'model.js' ) ) );
const { makeRenderer } = await import( pathToFileURL( join( modules, 'renderer.js' ) ) );

// Validate against the published subshell assignments, independently of the
// runtime shell arrays and the formatted UI readout.
const cores = new Map( [ [ '[He]', 2 ], [ '[Ne]', 10 ], [ '[Ar]', 18 ], [ '[Kr]', 36 ], [ '[Xe]', 54 ], [ '[Rn]', 86 ] ] );
const mainGrid = [
	'H - - - - - - - - - - - - - - - - He',
	'Li Be - - - - - - - - - - B C N O F Ne',
	'Na Mg - - - - - - - - - - Al Si P S Cl Ar',
	'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
	'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
	'Cs Ba - Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
	'Fr Ra - Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
];
const detached = [
	'La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu',
	'Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr',
];
const withoutStandardWeight = [
	43, 61, 84, 85, 86, 87, 88, 89, 93, 94, 95, 96, 97, 98, 99, 100, 101,
	102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118,
];

// Record the actual Canvas draw commands, distinguishing the electron sprite
// from the proton and neutron sprites by the color used to create it.
const calls = [];
const labels = [];
const noop = () => {};
const context = {
	beginPath: noop,
	moveTo: noop,
	lineTo: noop,
	stroke: noop,
	fillRect: noop,
	clearRect() {
		calls.length = 0;
		labels.length = 0;
	},
	drawImage( sprite, ...bounds ) {
		calls.push( { kind: sprite.kind, bounds, opacity: this.globalAlpha } );
	},
	fillText( text, x, y ) {
		labels.push( { text, x, y } );
	},
};
globalThis.getComputedStyle = () => ( {
	color: '#fff',
	backgroundColor: '#111',
	getPropertyValue: name => name.replace( '--sr-atomic-', '' ),
} );
globalThis.document = {
	createElement() {
		const sprite = {
			getContext: () => ( {
				createRadialGradient: () => ( {
					addColorStop( offset, color ) {
						if ( offset === 0.36 ) {
							sprite.kind = color;
						}
					},
				} ),
				beginPath: noop,
				arc: noop,
				fill: noop,
			} ),
		};
		return sprite;
	},
};
const draw = makeRenderer( context, {} );

test( 'the dataset and its references cover unique elements 1 through 118', () => {
	const sequence = Array.from( { length: 118 }, ( _, index ) => index + 1 );
	assert.deepEqual( elements.map( ( { z } ) => z ), sequence );
	assert.deepEqual( [ ...reference.keys() ], sequence );
	assert.equal( new Set( elements.map( element => element.symbol ) ).size, 118 );
	assert.equal( new Set( elements.map( element => element.name ) ).size, 118 );
	assert.deepEqual( elements.filter( element => element.weight === null ).map( element => element.z ), withoutStandardWeight );
} );

test( 'all elements occupy the conventional main grid and detached series', () => {
	const positions = new Map( elements.map( element => [ element.symbol, element ] ) );
	mainGrid.forEach( ( line, row ) => {
		line.split( ' ' ).forEach( ( symbol, column ) => {
			if ( symbol !== '-' ) {
				const element = positions.get( symbol );
				assert.deepEqual( [ element.group, element.period ], [ column + 1, row + 1 ], symbol );
				positions.delete( symbol );
			}
		} );
	} );
	detached.forEach( ( line, row ) => {
		const family = row === 0 ? 'lanthanide' : 'actinide';
		const members = elements.filter( element => element.class === family );
		assert.equal( members.map( element => element.symbol ).join( ' ' ), line );
		for ( const element of members ) {
			assert.deepEqual( [ element.group, element.period ], [ null, row + 6 ], element.symbol );
			positions.delete( element.symbol );
		}
	} );
	assert.equal( positions.size, 0 );
} );

test( 'every element has weights or nuclides and traceable configuration evidence', () => {
	for ( const element of elements ) {
		const { z, weight, configurationStatus, sources: keys } = element;
		assert.ok( keys.every( key => sources[ key ]?.label && new URL( sources[ key ].url ).protocol === 'https:' ) );
		assert.equal( new Set( keys ).size, keys.length );
		assert.ok( keys.includes( 'iupac-table' ) && keys.includes( 'acs-families' ) );
		if ( weight !== null ) {
			assert.match( weight, /^(?:\d+\.\d+|\[\d+\.\d+, \d+\.\d+\])$/ );
			assert.ok( keys.includes( 'ciaaw-weights' ) && keys.includes( 'ciaaw-isotopes' ) );
		} else {
			assert.ok( keys.includes( 'iupac-nuclides' ) );
		}
		assert.equal( keys.includes( 'nist-asd' ), z <= 108 );
		assert.equal( keys.includes( 'lawrencium' ), z === 103 );
		assert.equal( keys.includes( 'superheavy-config' ), z >= 104 );
		assert.equal( configurationStatus, z >= 104 ? 'predicted' : z === 103 ? 'supported' : 'reference' );
	}
} );

for ( const element of elements ) {
	test( element.name + ' generates and draws its neutral electron populations', () => {
		const { z } = element;
		const { symbol, isotope, orbitals } = reference.get( z );
		assert.equal( element.symbol, symbol );
		assert.equal( element.isotope, isotope );
		const configuration = element.configuration.normalize( 'NFKC' ).split( ' ' );
		if ( cores.has( configuration[0] ) ) {
			configuration.unshift( ...reference.get( cores.get( configuration.shift() ) ).orbitals );
		}
		assert.deepEqual( configuration.sort(), [ ...orbitals ].sort() );
		const expected = [];
		for ( const orbital of orbitals ) {
			const shell = Number( orbital[0] );
			expected[ shell - 1 ] = ( expected[ shell - 1 ] ?? 0 ) + Number( orbital.slice( 2 ) );
		}
		const atom = makeAtom( element );
		const before = structuredClone( atom );
		const view = { ...initialView, elapsed: 1.8 };
		assert.equal( atom.protons, z );
		assert.equal( atom.neutrons, isotope - z );
		assert.equal( atom.electrons, z );
		assert.deepEqual( atom.shells.map( shell => shell.electrons ), expected );
		draw( atom, view, 580, 400 );
		const electrons = () => calls.filter( call => call.kind === 'electron' );
		assert.equal( electrons().length, z );
		assert.equal( calls.filter( call => call.kind === 'proton' ).length, z );
		assert.equal( calls.filter( call => call.kind === 'neutron' ).length, isotope - z );
		assert.ok( calls.every( call => call.opacity === 1 ) );
		const positions = electrons().map( call => call.bounds );

		expected.forEach( ( count, selectedShell ) => {
			const isolated = {
				...atom,
				shells: atom.shells.map( ( shell, index ) => index === selectedShell ? shell : { ...shell, electrons: 0 } ),
			};
			draw( isolated, view, 580, 400 );
			const shellPositions = electrons().map( call => call.bounds );
			draw( atom, { ...view, selectedShell }, 580, 400 );
			assert.deepEqual( electrons().map( call => call.bounds ), positions );
			const highlighted = electrons().filter( call => call.opacity === 1 );
			assert.equal( highlighted.length, count );
			assert.deepEqual( highlighted.map( call => call.bounds ), shellPositions );
			assert.equal( electrons().filter( call => call.opacity === 0.25 ).length, z - count );
		} );
		draw( atom, view, 580, 400 );
		assert.ok( calls.every( call => call.opacity === 1 ) );
		assert.deepEqual( atom, before );
	} );
}

test( 'tungsten shell labels stay separated at maximum zoom on an edge-on view', () => {
	const tungsten = elements.find( element => element.z === 74 );
	draw( makeAtom( tungsten ), { ...initialView, pitch: Math.PI / 2, yaw: 0, zoom: 1.65, labels: true }, 270, 180 );
	assert.deepEqual( labels.map( label => label.text ), [ 'K', 'L', 'M', 'N', 'O', 'P' ] );
	assert.ok( labels.every( ( label, index ) => label.y >= 8 && label.y <= 172 &&
		( index === 0 || label.y - labels[ index - 1 ].y >= 16 ) ) );
} );
