import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

for ( const state of [ 'visitor', 'editor' ] ) {
	test( 'Skeletal anatomy access and resource allowlist – ' + state, () => {
		execFileSync( 'php', [ fileURLToPath( new URL( './skeletal-anatomy.php', import.meta.url ) ), state ] );
	} );
}

test( 'Synthetic attachments, invalid dependencies, visibility and occlusion', async () => {
	const read = name => readFileSync( new URL( '../blocks/skeletal-anatomy-laboratory/' + name, import.meta.url ), 'utf8' );
	const moduleURL = code => 'data:text/javascript;base64,' + Buffer.from( code ).toString( 'base64' );
	const renderer = moduleURL( read( 'renderer.js' ) );
	const { attach, front, project } = await import( moduleURL( read( 'targets.js' ).replace( './renderer.js', renderer ) ) );
	const base={version:1,kind:'bone',shape:'point',parent:'fixture.plate',target:'fixture.plate',revision:'mock.1',node:0,primitive:0,mesh:0,sha:'a'.repeat(64),topology:'b'.repeat(64),frame:'frame.gltf',pose:'retained.1',view:'dorsal',rule:'opaque-interior.1',uncertainty:'fixture',review:'technical-only',evidence:'fixture.1',side:'right',triangle:0,normal:[0,0,1],weights:[.5,.25,.25],lps:[250,0,250]}
	const m={id:base.parent,v:[0,0,0,1,0,0,0,1,0,0,0,0],f:[0,1,2,0,3,1]}
	const point={...base,target:'fixture.point',kind:'landmark',review:'reviewed-spatial'}
	const patch={...point,kind:'surface',target:'fixture.surface',shape:'patch',faces:[0],boundary:'explicit face perimeter'}
	const joint={...point,kind:'joint',target:'fixture.joint',participants:['fixture.A','fixture.B'],dedicated:true}
	for(const a of [base,point,patch,joint]){
	 const ok=attach(a,{...a},m)
	 if(a.shape==='patch')assert(ok.contains(0)&&!ok.contains(1))
	 else assert.deepEqual(ok,[.25,.25,0])
	 for(const [k,v] of Object.entries({version:0,side:'left',node:1,mesh:3,sha:'changed',primitive:1,topology:'changed',frame:'bad',pose:'new',revision:'new',evidence:'revoked',review:'pending',view:'palmar',parent:'other',target:'other',rule:'wrong'}))
	  assert.throws(()=>attach({...a,[k]:v},a,m))
	}
	for(const bad of [{weights:[0,0,0]},{weights:[-1,1,1]},{weights:[NaN,0,1]},{triangle:1},{triangle:2},{triangle:-1},{normal:[0,0,-1]},{lps:[250,1,250]}])assert.throws(()=>attach({...base,...bad},base,m))
	for(const a of [{...patch,faces:[1]},{...patch,faces:[2]},{...patch,shape:'point'},{...joint,dedicated:false},{...joint,participants:['fixture.A']}])assert.throws(()=>attach(a,a,m))
	assert.throws(()=>attach({...patch,faces:[]},patch,m))
	assert.deepEqual(attach(point,point,m),[.25,.25,0])
	const both={...m,f:[0,1,2,4,5,6],v:m.v.concat([0,0,.1,1,0,.1,0,1,.1])}
	assert(!front(both,[.25,.25,0],[0,0,1]))
	const ctx={enabled:true,canvas:{getBoundingClientRect:()=>({width:200,height:200,x:0,y:0})},side:'right',view:'dorsal',cam:{e:[0,0,1]},gpu:{region:()=>({id:m.id})},matrix:[[1,0,0,0],[0,1,0,0],[0,0,-1,0]]}
	const t={a:base,item:{id:m.id},mesh:m,p:[.25,.25,0]}
	assert.deepEqual(project(t,ctx),[.625,.375])
	for(const change of [{enabled:false},{solo:true},{view:'ulnar'},{side:'left'},{cam:{rotated:true}},{gpu:{region:()=>({id:'blocking'})}},{matrix:[[1,0,0,2],...ctx.matrix.slice(1)]},{canvas:{getBoundingClientRect:()=>({width:12,height:12})}}])assert.equal(project(t,{...ctx,...change}),null)
	assert.equal(project({...t,mesh:both},ctx),null)
} );

test( 'Joint regions require two bound ends, a clear view and a unique hit', async () => {
	const read = name => readFileSync( new URL( '../blocks/skeletal-anatomy-laboratory/' + name, import.meta.url ), 'utf8' );
	const url = code => 'data:text/javascript;base64,' + Buffer.from( code ).toString( 'base64' );
	const { jointTargets, jointPosition, jointPick } = await import( url( read( 'targets.js' ).replace( './renderer.js', url( read( 'renderer.js' ) ) ) ) );
	const participants = [ 'fixture.a', 'fixture.b' ];
	const anchors = participants.map( parent => ( { parent, topology: parent, vertices: [ 0, 1, 2, 3, 4 ] } ) );
	const row = {
		id: 'fixture.joint', participants, views: [ 'dorsal' ], status: 'technical-only', scope: 'individual',
		attachment: { rule: 'opposed-ends.1', frame: 'frame.gltf', pose: 'retained.1', anchors }
	};
	const registry = { version: 1, side: 'left', sha: 'fixture', revision: 'trial.1', items: [ row ] };
	const data = { side: 'left', items: participants.map( id => ( { id, topology: id, sha: 'fixture', revision: 'trial.1' } ) ) };
	const meshes = participants.map( ( id, i ) => ( { id, v: Array( 5 ).fill( [ 0, i ? .002 : -.002, 0 ] ).flat() } ) );
	const targets = jointTargets( registry, data, meshes );
	const context = {
		targets, side: 'left', enabled: true, view: 'dorsal', cam: {},
		canvas: { getBoundingClientRect: () => ( { width: 400, height: 400, left: 0, top: 0 } ) },
		matrix: [ [ 10, 0, 0, 0 ], [ 0, 10, 0, 0 ], [ 0, 0, -2, 0 ] ],
		gpu: { interfaceVisible: () => true }
	};
	assert.deepEqual( jointPosition( targets[0], context ), [ .5, .5 ] );
	assert.equal( jointPick( 200, 200, context ).id, row.id );
	assert.equal( jointPick( 200, 250, context ).status, 'unsupported' );
	assert.equal( jointPick( 200, 211, context ).status, 'ambiguous' );
	assert.equal( jointPick( 200, 200, { ...context, targets: targets.concat( targets ) } ).status, 'ambiguous' );
	for ( const change of [ { side: 'right' }, { enabled: false }, { view: 'radial' }, { cam: { rotated: true } }, { gpu: { interfaceVisible: () => false } } ] ) {
		assert.equal( jointPick( 200, 200, { ...context, ...change } ).id, undefined );
	}
	for ( const change of [ { side: 'right' }, { sha: 'stale' }, { items: [ { ...row, scope: 'group' } ] } ] ) {
		assert.throws( () => jointTargets( { ...registry, ...change }, data, meshes ) );
	}
	assert.deepEqual( jointTargets( { ...registry, items: [ { ...row, status: 'context-only' } ] }, data, meshes ), [] );
	anchors[0].topology = 'changed';
	assert.throws( () => jointTargets( registry, data, meshes ) );
} );

test( 'Landmarks bind each sided mesh and require a unique local surface pick', async () => {
	const read = name => readFileSync( new URL( '../blocks/skeletal-anatomy-laboratory/' + name, import.meta.url ) );
	const url = code => 'data:text/javascript;base64,' + Buffer.from( code ).toString( 'base64' );
	const renderer = url( read( 'renderer.js' ) );
	const { decode, preset, matrix, dot } = await import( renderer );
	const { landmarkTargets, landmarkPick, landmarkPosition, pinPick } = await import( url( read( 'targets.js' ).toString().replace( './renderer.js', renderer ) ) );
	const pins = [ { id: 'a', u: 10, v: 20 }, { id: 'b', u: 22, v: 20 } ];
	assert.equal( pinPick( 10, 29, pins ).id, 'a' );
	assert.equal( pinPick( 16, 20, pins ).status, 'ambiguous' );
	assert.equal( pinPick( 19, 20, pins ).id, 'b' );
	assert.equal( pinPick( 10, 31, pins ), null );
	assert.equal( pinPick( 10, 20, [] ), null );
	const registry = JSON.parse( read( 'hand-wrist/landmarks.json' ) );
	for ( const side of [ 'right', 'left' ] ) {
		const data = JSON.parse( read( 'hand-wrist/' + side + '.json' ) );
		const meshes = await decode( Uint8Array.from( read( 'hand-wrist/' + side + '.glb' ) ).buffer, data );
		const targets = landmarkTargets( registry[ side ], data, meshes );
		assert.equal( targets.length, 63 );
		assert.equal( targets.filter( t => t.a.contours ).length, 10 );
		for ( const t of targets ) {
			const view = t.a.view, cam = preset( data, meshes, view );
			const s = {
				enabled: true, view, side, targets, cam, matrix: matrix( cam, 1 ), covered: () => false,
				canvas: { getBoundingClientRect: () => ( { left: 0, top: 0, right: 600, bottom: 600, width: 600, height: 600 } ) },
				gpu: { region: () => ( { id: t.mesh.id } ) }
			};
			const xy = landmarkPosition( t, s );
			assert( xy, t.item.label );
			const pick = context => landmarkPick( xy[0] * 600, xy[1] * 600, context );
			assert.equal( pick( s ).id, t.item.id, t.item.label );
			assert.equal( pick( { ...s, targets: [ t, t ] } ).status, 'ambiguous' );
			assert.equal( landmarkPosition( t, { ...s, gpu: { region: () => ( {} ) } } ), null );
			assert.equal( landmarkPosition( t, { ...s, ghost: true }, true ), null );
			assert.equal( landmarkPosition( t, { ...s, solo: true }, true ), null );
			assert.equal( !!landmarkPosition( t, s, true ), t.item.status === 'technical-only' );
			if ( t.a.contours ) {
				const { axis, levels } = t.a.contours;
				const v = t.mesh.v, values = [];
				for ( let i = 0; i < v.length; i += 3 ) values.push( dot( axis, v.subarray( i, i + 3 ) ) * 1000 );
				assert( Math.min( ...values ) < levels[0] && Math.max( ...values ) > levels[1] );
				const other = targets.find( o => o.mesh === t.mesh && !o.a.contours );
				const pos = landmarkPosition( other, s );
				assert( !landmarkPick( pos[0] * 600, pos[1] * 600, { ...s, targets: [ t ] } ).id );
			}
		}
		const row = targets[0].item;
		for ( const change of [ { topology: 'stale' }, { triangle: -1 }, { pose: 'new' }, { weights: [ 1, 1, 1 ] } ] ) {
			const item = { ...row, attachment: { ...row.attachment, ...change } };
			assert.throws( () => landmarkTargets( { ...registry[side], items: [ item ] }, data, meshes ) );
		}
	}
} );
