import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const base = new URL( '../blocks/atomic-laboratory/', import.meta.url );
const [ elements, applications, binding, sources, notes ] = await Promise.all(
	[ 'elements', 'applications', 'binding-energies', 'sources', 'element-notes' ].map( async name =>
		JSON.parse( await readFile( new URL( name + '.json', base ), 'utf8' ) ) )
);
const numbers = new Set( elements.map( element => element.z ) );

function assertElements( ids ) {
	assert.ok( ids.length && ids.every( id => numbers.has( id ) ) );
	assert.equal( new Set( ids ).size, ids.length );
}

function assertSource( key ) {
	assert.ok( sources[ key ]?.label );
	assert.equal( new URL( sources[ key ].url ).protocol, 'https:' );
}

test( 'all five chapters have traceable instructor references and the completed Circuit audit', async context => {
	const register = new URL( '../docs/ATOMIC-CURRICULUM-REGISTER.json', import.meta.url );
	const contents = await readFile( register, 'utf8' ).catch( error => {
		if ( error.code === 'ENOENT' ) {
			return null;
		}
		throw error;
	} );
	if ( contents === null ) {
		context.skip( 'The curriculum audit uses a private local register.' );
		return;
	}
	const course = JSON.parse( contents );
	const coverage = new Map( Object.keys( course.chapters ).map( key => [ Number( key ), new Set() ] ) );
	const explicit = new Set();
	const inferred = new Set();
	for ( const record of course.references ) {
		const chapter = course.chapters[ record.chapter ];
		assertElements( record.elements );
		assert.ok( chapter.instructor.includes( record.source ) );
		assert.ok( record.topic && record.locator && record.context );
		assert.ok( [ 'explicit', 'inferred' ].includes( record.relevance ) );
		for ( const z of record.elements ) {
			if ( record.relevance === 'explicit' ) {
				coverage.get( record.chapter ).add( z );
				explicit.add( z );
			} else {
				inferred.add( z );
			}
		}
	}
	assert.deepEqual( [ ...coverage.values() ].map( ids => ids.size ), [ 24, 8, 11, 5, 4 ] );
	assert.equal( explicit.size, 35 );
	assert.deepEqual( inferred, new Set( [ 1, 8, 78 ] ) );
	assert.equal( explicit.has( 1 ), false );
	assert.ok( course.references.filter( record => record.elements.includes( 29 ) ).length > 1 );
	assert.deepEqual( course.chapters[5].missing, [] );
	assert.ok( course.chapters[5].supporting.includes( 'RAD145_Xray_Circuit_Journal_Answered.docx' ) );
} );

test( 'imaging classifications are traceable and include distinct clinical contexts and material forms', () => {
	const categories = new Set();
	const contexts = new Set();
	const ids = new Set();
	for ( const record of applications.records ) {
		assertElements( record.elements );
		assert.ok( applications.categories[ record.category ] && applications.contexts[ record.context ] );
		assert.ok( applications.materialTypes[ record.type ] );
		assert.ok( record.material && record.explanation && record.property && record.sources.length );
		record.sources.forEach( assertSource );
		categories.add( record.category );
		contexts.add( record.context );
		record.elements.forEach( id => ids.add( id ) );
	}
	assert.deepEqual( categories, new Set( Object.keys( applications.categories ) ) );
	assert.deepEqual( contexts, new Set( Object.keys( applications.contexts ) ) );
	assert.equal( ids.size, 21 );
	assert.equal( applications.records.length, 26 );
	assert.deepEqual( new Set( applications.records.filter( record => record.elements.includes( 29 ) ).map( record => record.category ) ),
		new Set( [ 'filter', 'conductor', 'electromagnetic' ] ) );
	assert.ok( applications.records.some( record => record.elements.includes( 43 ) && record.type === 'isotope' && record.material.includes( 'Technetium-99m' ) ) );
} );

test( 'public element notes have scientific references and the curriculum register stays separate', async () => {
	assertElements( Object.keys( notes ).map( Number ) );
	for ( const { text, sources: keys } of Object.values( notes ) ) {
		assert.ok( text && keys.length );
		keys.forEach( assertSource );
	}
	const render = await readFile( new URL( 'render.php', base ), 'utf8' );
	assert.doesNotMatch( render, /curriculum\.json|CURRICULUM-REGISTER|Course Elements|Course references|data-course-coverage/i );
} );

test( 'binding energies preserve subshell identity, source precision and the separate NIST edge', () => {
	assert.equal( binding.quantity, 'electron-binding-energy' );
	assert.equal( binding.unit, 'eV' );
	assert.equal( binding.subshells['L₂'], '2p₁/₂' );
	assert.equal( binding.subshells['L₃'], '2p₃/₂' );
	assert.equal( binding.subshells['M₅'], '3d₅/₂' );
	const entries = Object.entries( binding.elements );
	assertElements( entries.map( ( [ z ] ) => Number( z ) ) );
	assert.equal( entries.length, 12 );
	let count = 0;
	for ( const [ , record ] of entries ) {
		assertSource( record.source );
		for ( const [ key, value ] of Object.entries( record.values ) ) {
			assert.ok( binding.subshells[ key ] );
			assert.match( value.energy, /^\d+(?:\.\d+)?$/ );
			assert.ok( ! value.note || binding.notes[ value.note ] );
			count++;
		}
	}
	assert.equal( count, 92 );
	assert.deepEqual( Object.values( binding.elements[74].values ).map( value => value.energy ),
		[ '69525', '12100', '11544', '10207', '2820', '2575', '2281', '1872', '1809' ] );
	assert.equal( elements.find( element => element.z === 74 ).kEdge, '69.525' );
	assertSource( 'nist-w-edge' );
	assert.notEqual( binding.elements[74].source, 'nist-w-edge' );
	assert.equal( binding.elements[118], undefined );
	assert.equal( binding.elements[13].values['M₁'], undefined );
} );
