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
