import {renderer,decode,sha,preset,frameBounds,orbit,dot} from './renderer.js?ver=0.8.1'

import {practice} from './practice.js?ver=0.8.1'
import {jointTargets,jointPosition,jointPick,landmarkTargets,landmarkPosition,landmarkPick} from './targets.js?ver=0.8.1'
const cache=new Map()
const pendingGeometry=new Map()
// Share immutable mesh data while each block retains its own camera and GPU.
async function regionalGeometry(hash,records,side,snapshot,signal){
 // Reuse an active family's verified buffer, but decode only this region's nodes.
 for(const entry of cache.values()){
  if(entry.hash===hash)return decode(entry.value[0].v.buffer,snapshot)
 }
 if(!pendingGeometry.has(hash)){
  const job=(async()=>{
   const bytes=await (await records.get('geometry/'+side)).arrayBuffer()
   if(globalThis.crypto?.subtle&&hash!==await sha(bytes))throw Error('Integrity failure')
   return bytes
  })().finally(()=>pendingGeometry.delete(hash))
  pendingGeometry.set(hash,job)
 }
 const value=await pendingGeometry.get(hash)
 if(signal.aborted)throw Error('Load cancelled')
 return decode(value,snapshot)
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const title=s=>s[0].toUpperCase()+s.slice(1)
const views=['dorsal','palmar','radial','ulnar']
const controls=(items,name)=>items.map(k=>'<button data-'+name+'="'+k+'" aria-pressed="false">'+title(k)+'</button>').join('')
const ui='<div class="bar"><h2 class="lab-title">Hand &amp; Wrist</h2><button data-jump>Find bone</button>'+
'<div class="set subject" role="group" aria-label="Structures"><button data-kind="bones" aria-pressed="true">Bones</button><button data-kind="joints" aria-pressed="false">Joints</button><button data-kind="landmarks" aria-pressed="false">Landmarks</button></div>'+
'<div class="set" role="group" aria-label="Side"><span>Side</span>'+controls(['right','left'],'side')+'</div>'+
'<div class="set" role="group" aria-label="Learning mode"><span>Mode</span><button data-explore-mode aria-pressed="true">Explore</button><button data-practice disabled aria-pressed="false">Identify</button></div></div>'+
'<div class="layout"><div class="work"><div class="strip"><div class="set" role="group" aria-label="Reference view">'+controls(views,'view')+'</div><button data-reset>Reset</button></div>'+
'<p class="brief" tabindex="-1" hidden></p><div class="stage"><span class="joint-ring" hidden aria-hidden="true"></span><span class="pin" aria-hidden="true" hidden></span><span class="landmark-pin" hidden aria-hidden="true"></span><span class="dots" aria-hidden="true"></span><canvas tabindex="0" aria-label="Hand and wrist. Arrow keys rotate, Shift and arrows pan, use the Zoom slider. Home resets. Tab to controls or use the directory." hidden></canvas><img hidden><span class="badge"></span><span class="orient"></span></div><div class="selection" hidden><strong></strong><span class="location-note" role="status" hidden></span><button data-reference hidden></button><div class="set" role="group" aria-label="Bone visibility"><button data-visibility="full">Full assembly</button><button data-visibility="ghost">Ghosted context</button><button data-visibility="solo">Isolated</button></div></div>'+
'<div class="fallback" hidden><p>Static reference only. Use the directory for bone information.</p><button data-retry>Retry 3D</button> <button data-static>Static directory</button></div>'+
'<div class="tools" role="group" aria-label="Camera controls"><button data-mode="rotate" aria-pressed="true">Rotate</button><button data-mode="pan" aria-pressed="false">Pan</button>'+
['Left','Up','Down','Right'].map((x,i)=>'<button data-step="'+x+'" aria-label="Rotate '+x+'" title="Rotate '+x+'">'+'←↑↓→'[i]+'</button>').join('')+
'<label class="zoom">Zoom<input type="range" min="55" max="800" value="100" aria-label="Zoom" aria-valuetext="100%" disabled><span aria-hidden="true">100%</span></label><button data-fit>Fit view</button></div>'+
'<p class="guide quiet">Drag to rotate · Use the Zoom slider · Shift + drag to pan · Tap a bone to inspect</p></div>'+
'<aside class="teaching"><div class="info"><h2 tabindex="-1"></h2><p class="meta quiet"></p><p class="limit"></p><details hidden><summary>Related anatomy</summary><ul></ul></details></div>'+
'<div class="directory"><label><strong>Bone directory</strong><input type="search" placeholder="Find a bone" autocomplete="off"></label><small class="count" aria-live="polite"></small><div class="bones"></div></div></aside>'+
'<aside class="practice" hidden><div class="info"><p class="over scope"></p><div class="set"><button data-form="locate">Locate</button><button data-form="name">Name it</button></div>'+
'<div class="task" hidden><h2 class="prompt" tabindex="-1"></h2><p class="method quiet"></p><div class="choices"></div></div>'+
'<div class="result" hidden><h2 class="outcome" tabindex="-1"></h2><p class="explanation"></p><button class="action" data-next>Next bone</button> <button data-again>Try again</button></div>'+
'<p class="note"></p><div class="commit"><button data-assist>Show answer</button><button data-skip>Skip item</button></div>'+
'<button data-reading>Study by text</button></div></aside></div>'+
'<p class="status" role="status" aria-live="polite" aria-atomic="true"></p><details class="source"><summary>Model Info &amp; Data Sources</summary><p>BodyParts3D 4.0 · PART-OF. The publisher reports 99% polygon reduction. Position data use float32 precision with display normals. Original materials are omitted. The distal radius and ulna show the uncapped distal 30% along native Z. Both sides are supplied. Specimen independence is unknown.</p><p>Fixed pose for exploration. Independent anatomical qualification is pending. View changes move the camera only. No clinical projections. Pins mark approximate teaching locations on a general model. The model does not support clinical measurement. Cyan marks a local teaching region. Its edges do not establish exact anatomical transitions. Wrist context excludes cartilage and the articular disc. No direct ulna–carpus articulation is implied. In Joints, cyan identifies participants. A ring marks an approximate region between bone ends in eligible views. It does not trace cartilage, a joint space or a surface.</p><p class="credit"></p></details>'

const regions={"humerus": ["shoulder-girdle.1", 5, 5, ["anterior", "posterior", "lateral", "medial"]],
 "shoulder": ["shoulder-girdle.1", 3, 5, ["anterior", "posterior", "lateral", "medial"]],
 "scapula": ["shoulder-girdle.1", 3, 5, ["posterior", "anterior", "lateral", "medial"]],
 "clavicle": ["shoulder-girdle.1", 2, 5, ["anterior", "posterior", "lateral", "medial"]],
 "ac-joints": ["shoulder-girdle.1", 2, 5, ["anterior", "posterior", "lateral", "medial"]],
 "toes": ["foot-ankle.1", 19, 28, ["dorsal", "plantar", "lateral", "medial"]],
 "foot": ["foot-ankle.1", 26, 28, ["dorsal", "plantar", "lateral", "medial"]],
 "calcaneus": ["foot-ankle.1", 3, 28, ["lateral", "medial", "plantar", "posterior"]],
 "ankle": ["foot-ankle.1", 4, 28, ["anterior", "posterior", "medial", "lateral"]],
 "tibia-fibula": ["lower-leg.1", 5, 5, ["anterior", "posterior", "lateral", "medial"]],
 "knee": ["lower-leg.1", 4, 5, ["anterior", "posterior", "lateral", "medial"]]}
function check(data,side,region,arm){
 const spec=regions[region],count=spec?spec[2]:arm?3:29
 if(spec&&(data.revision!==spec[0]||data.meshCount!==count||data.items.length!==spec[1]||JSON.stringify(data.views)!==JSON.stringify(spec[3])))throw Error('Invalid family')
 if((data.region||'hand-wrist')!==region)throw Error('Region mismatch')
 if(data.version!==1||data.side!==side||!data.items.length||data.items.length>count||(!spec&&(arm||region==='hand-wrist')&&data.items.length!==count))throw Error('Invalid side')
 const ids=new Set(),loc=new Set(),hash=data.items[0].sha
 for(const i of data.items){
  if(!i.id||ids.has(i.id)||i.sha!==hash||i.revision!==(spec?spec[0]:arm?'arm.1':'trial.1')||loc.has(i.node)||!Number.isInteger(i.node)||i.node<0||i.node>=count||i.primitive!==0)throw Error('Invalid binding')
  ids.add(i.id);loc.add(i.node)
 }
}
export function mount(root,records){
 const region=root.dataset.region||'hand-wrist',spec=regions[region],arm=!!spec||['forearm','elbow'].includes(region)
 const label=spec?root.dataset.label:region==='hand-wrist'?'Hand & Wrist':title(region)
 const initial=spec?spec[3][0]:arm?'anterior':'dorsal'
 root.innerHTML=ui
 root.querySelector('.lab-title').textContent=label
 if(region!=='hand-wrist'&&!arm){
  root.querySelector('.fallback p').textContent='Static Hand & Wrist overview. Use the '+label+' directory below.'
 }
 if(arm){
  root.querySelector('[aria-label="Reference view"]').innerHTML=controls(spec?spec[3]:['anterior','posterior','lateral','medial'],'view')
  root.querySelector('.source p').textContent=spec?'BodyParts3D 4.0 · Reduced fixed models. Partial bones have open cuts. Camera views show anatomical relationships only. Independent qualification pending.':'BodyParts3D 4.0 · Complete radius and ulna with the distal 83 mm of humerus. Fixed pose, reduced teaching meshes. The cut end is open.'
  root.querySelector('.source p:nth-of-type(2)').textContent='Pins and joint rings indicate approximate teaching locations. No cartilage, clinical measurement, simulated projections or formal scoring.'
 }
 if(region!=='hand-wrist'){
  const c=root.querySelector('canvas')
  c.setAttribute('aria-label',c.getAttribute('aria-label').replace('Hand and wrist',label))
 }
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)]
 const canvas=$('canvas'),image=$('img'),box=$('.stage'),search=$('input[type=search]'),slider=$('input[type=range]'),percent=$('.zoom span'),live=$('.status')
 const stop=new AbortController(),pointers=new Map()
 let generation=0,loadHandle,disposed=false,gpu,data,meshes,cam,saved,ghost=false,selected=null,side='right',view=initial,mode='rotate',pending=false,flat=false,lost=false
 let timing={};let dirty=0,token=null,matrix=null,renderCount=0,colors,tapping=false,origin,listenCount=0
 const listen=(el,type,fn,opts={})=>{el.addEventListener(type,fn,{...opts,signal:stop.signal});listenCount++}
 let actionEpoch=0
 let joints=false,landmarks=false,registry=null,targets=[],pins=[],pinFrame,autoSolo=false
 const dots=$('.dots')
 function describe(item){
  if(landmarks)return data.items.find(b=>b.id===item.parent).label+' · '+item.region
  if(joints)return item.region+'.'
  if(arm)return item.region
  const digit=['I','II','III','IV','V'].indexOf(item.label.split(' ').pop())
  if(digit>=0)return ['Thumb','Index finger','Middle finger','Ring finger','Little finger'][digit]+' · '+item.group
  if(item.cropped)return item.label.includes('radius')?'Forearm · Thumb side of the wrist':'Forearm · Little-finger side of the wrist'
  if(item.group==='Carpals')return 'Wrist · '+(['Scaphoid','Lunate','Triquetrum','Pisiform'].includes(item.label)?'Proximal carpal row':'Distal carpal row')
  return item.region+' · '+item.group
 }
 const entries=()=> (joints||landmarks?registry:data)?.items||[]
 const covered=(x,y)=>all('.badge,.orient').some(el=>{
  const r=el.getBoundingClientRect()
  return x>r.left-8&&x<r.right+8&&y>r.top-8&&y<r.bottom+8
 })
 const state=()=>({describe,initial,label,arm,pins,data,side,meshes,matrix,cam,canvas,gpu,view,joints,landmarks,ghost,covered,targets,solo:!!saved,pending,enabled:!!gpu&&!pending&&!lost&&!flat&&!disposed})
 const exercise=practice(root,state,
  (next,active)=>{
   release();saved=null;autoSolo=false;ghost=false;selected=null;search.value='';view=next;changeMode(active?'pan':'rotate')
   if(active){$('.bones').replaceChildren();$('.info h2').textContent='';$('.info ul').replaceChildren();$('.limit').textContent='';$('.meta').textContent='';$('.selection strong').textContent='';$('.selection').hidden=true}
   else{directory();inspector()}
   cam=fit();paint()
  },id=>{selected=id;paint()},msg=>{live.textContent=msg},records,redraw)
 const press=(key,x)=>all('[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',String(x===b.dataset[key])))
 const current=()=>entries().find(i=>i.id===selected)
 function palette(){
  const get=k=>{
   const swatch=document.createElement('span')
   swatch.style.color='var('+k+')';root.append(swatch)
   const css=getComputedStyle(swatch).color;swatch.remove()
   const t=document.createElement('canvas').getContext('2d');t.fillStyle=css;t.fillRect(0,0,1,1)
   return [...t.getImageData(0,0,1,1).data.slice(0,3)].map(x=>x/255)
  }
  const base=get('--bg'),ink=get('--ink')
  colors={base,light:base.map((v,i)=>v*.88+ink[i]*.12),accent:get('--aqua')}
  redraw()
 }
 function axes(){
  if(!cam)return
  const a=data.axes
  const options=arm?[['Lateral','Medial',a.radial],spec?['Inferior','Superior',a.distal]:['Distal','Proximal',a.distal],['Anterior','Posterior',a.palmar]]:[['Radial','Ulnar',a.radial],['Distal','Proximal',a.distal],['Palmar','Dorsal',a.palmar]]
  const describe=v=>{
   const [pair,s]=options.map(o=>[o,dot(v,[o[2][0],o[2][2],-o[2][1]])]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0]
   return (Math.abs(s)<.99?'≈ ':'')+pair[s>0?0:1]
  }
  $('.orient').textContent='↑ '+describe(cam.up)+'  ·  → '+describe(cam.r)
  $('.badge').textContent=title(side)+' · '+(cam.rotated?'Oblique':title(view))+(saved?' · Isolated':ghost?' · Ghosted':'')
  press('view',cam.rotated?null:view)
 }
 // These dots are a neutral map of visible choices, independent of the prompt.
 function pinMap(){
  const show=landmarks&&(!exercise.active||exercise.locating)&&!cam.rotated&&!ghost&&!saved
  const key=show?JSON.stringify([side,view,matrix,canvas.width,canvas.height,exercise.locating]):null
  if(key===pinFrame)return
  pinFrame=key;pins=[];dots.replaceChildren()
  if(!show)return
  const s=state(),rect=canvas.getBoundingClientRect(),fragment=document.createDocumentFragment()
  for(const t of targets){
   if(t.a.view!==view||!t.item.views.length)continue
   const pos=landmarkPosition(t,s,exercise.locating)
   if(!pos)continue
   const u=pos[0]*rect.width,v=pos[1]*rect.height
   pins.push({id:t.item.id,pos,u,v})
   const dot=document.createElement('i')
   dot.style.left=pos[0]*100+'%';dot.style.top=pos[1]*100+'%'
   fragment.append(dot)
  }
  dots.append(fragment)
 }
 function paint(){
  cancelAnimationFrame(dirty);dirty=0
  if(disposed||!gpu||!cam||flat||lost||pending)return
  const level=Math.round(cam.zoom*100)
  if(slider.valueAsNumber!==level||percent.textContent!==level+'%'){
   slider.value=level
   percent.textContent=level+'%'
   slider.setAttribute('aria-valuetext',level+'%')
  }
  const choice=exercise.pendingChoice??exercise.indication??selected
  const feature=landmarks&&entries().find(i=>i.id===choice)
  const participants=joints?entries().find(i=>i.id===choice)?.participants:choice
  matrix=gpu.draw(cam,feature?.parent??participants,!!saved,colors,ghost&&!exercise.active,feature?(feature.attachment||{}):null);renderCount++;axes()
  pinMap()
  const dot=$('.landmark-pin')
  const point=feature?.attachment?.shape==='point'&&selected&&targets.find(t=>t.item.id===selected)
  const anchor=point&&landmarkPosition(point,state())
  dot.hidden=!anchor
  if(anchor){dot.style.left=anchor[0]*100+'%';dot.style.top=anchor[1]*100+'%'}
  if(landmarks&&!exercise.active){
   const note=$('.location-note')
   const message=point&&!anchor?'Point hidden in this view.':''
   if(note.textContent!==message)note.textContent=message
   note.hidden=!message
  }
  const ring=$('.joint-ring')
  const target=joints&&selected&&targets.find(t=>t.item.id===selected)
  const pos=target&&jointPosition(target,state())
  ring.hidden=!pos
  if(pos){ring.style.left=pos[0]*100+'%';ring.style.top=pos[1]*100+'%'}
  exercise.refresh()
 }
 function redraw(){if(!dirty&&!disposed)dirty=requestAnimationFrame(paint)}
 function visible(){return saved?meshes.filter(m=>joints?current()?.participants.includes(m.id):m.id===(landmarks?current()?.parent:selected)):meshes}
 function fit(){
  const c=preset(data,visible(),view)
  // Leave clearance for the orientation badges above narrow isolated bones.
  if(saved&&landmarks&&canvas.clientWidth<500)c.zoom=.8
  return c
 }
 let plateRequest,plateURL
 function clearPlate(){
  plateRequest?.abort()
  if(plateURL)URL.revokeObjectURL(plateURL)
  plateURL=null
 }
 async function still(){
  clearPlate()
  plateRequest=new AbortController()
  const {signal}=plateRequest
  image.removeAttribute('src')
  image.alt=title(side)+' '+label+' · '+view+' static reference'
  $('.badge').textContent=title(side)+' · '+title(view)+' · Static';$('.orient').textContent=''
  press('view',view)
  try{
   const response=await records.get('plate/'+side+'/'+view,signal)
   const blob=await response.blob()
   if(signal.aborted||disposed)return
   if(blob.type!=='image/png')throw Error('Unavailable plate')
   plateURL=URL.createObjectURL(blob);image.src=plateURL
  }catch{if(!signal.aborted)live.textContent='Static image unavailable. Use the directory or retry.'}
 }
 function fallback(reason){
  dots.replaceChildren();pins=[];pinFrame=null
  if(exercise.active){exercise.leave();selected=null;changeMode('rotate');directory()}
  $('[data-practice]').disabled=true;flat=true;saved=null;autoSolo=false;ghost=false;canvas.hidden=true;image.hidden=false
  if(landmarks)directory()
  $('.fallback').hidden=false;$('.tools').hidden=$('.guide').hidden=true
  $('.landmark-pin').hidden=$('.joint-ring').hidden=true;still();inspector();live.textContent=reason
 }
 function inspector(){
  const item=current(),list=$('.info ul')
  $('.selection').hidden=!item||flat
  $('.selection strong').textContent=item?item.label:''
  press('visibility',saved?'solo':ghost?'ghost':'full')
  list.replaceChildren()
  $('.info h2').textContent=item?item.label:'Select a bone'
  $('.meta').textContent=title(side)+' · '+(item?describe(item):label)
  for(const x of item?.related||[]){
   const li=document.createElement('li')
   li.textContent=title(x.label)+' · '+(x.type==='joint'?'bony context only':'unverified '+x.type)
   list.append(li)
  }
  list.parentElement.hidden=!list.childElementCount
  list.parentElement.open=false
  $('.limit').textContent=item?(item.cropped?(spec?'Partial segment only.':'Distal segment only.'):''):'Tap a bone or choose one from the directory.'
  if(joints){
   $('.info h2').textContent=item?.label||'Select a joint'
   $('.limit').textContent=item?item.classification+' · '+item.participants.map(id=>data.items.find(i=>i.id===id).label).join(', '):region==='wrist'?'Choose a joint from the directory. Wrist joints are for context only.':'Tap where two bones meet. Cyan shows the bones that participate.'
  }
  const ref=$('[data-reference]')
  ref.hidden=!landmarks||!item?.attachment||flat
  ref.textContent=ref.hidden?'':'Fit '+item.attachment.view+' view'
  if(!landmarks||!item?.attachment||flat)$('.location-note').hidden=true
  if(landmarks){
   if(item&&!item.attachment)$('.selection strong').textContent=item.label+' · Text only'
   $('.info h2').textContent=item?.label||'Select a landmark'
   $('.limit').textContent=flat?'Text only. The static plate has no landmark markers.':!item?'Tap a dot or choose a feature. Orange marks a location and cyan shows a region.':!item.attachment?'Text only. '+item.limitation:!item.views.length?item.limitation:''
  }
  all('[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===selected)))
 }
 function directory(){
  let count=0
  const query=search.value.trim().toLowerCase(),items=entries()
  const forearm=items.filter(i=>i.group==='Forearm').length
  const list=$('.bones');list.replaceChildren()
  for(const group of arm||joints||landmarks?new Set(items.map(i=>i.group)):['Carpals','Metacarpals','Phalanges','Forearm']){
   const name=!arm&&group==='Forearm'?'Distal Forearm':group
   const category=items.filter(i=>i.group===group)
   const rows=category.filter(i=>(i.label+' '+name+(landmarks?' '+i.region+' '+data.items.find(b=>b.id===i.parent).label:joints?' '+i.participants.map(id=>data.items.find(b=>b.id===id).label).join(' '):'')).toLowerCase().includes(query))
   if(!rows.length)continue
   const h=document.createElement('h3');h.textContent=name+' ('+(query?rows.length+' of ':'')+category.length+')';list.append(h)
   for(const i of rows){
    const b=document.createElement('button')
    b.textContent=i.label
    if(landmarks){
     const tag=document.createElement('span')
     tag.className='feature-type'
     tag.textContent=flat||!i.attachment?'Text only':i.attachment.shape==='point'?'Point':'Patch'
     b.append(tag)
    }
    b.dataset.id=i.id;b.setAttribute('aria-pressed',String(i.id===selected));list.append(b);count++
   }
  }
  $('.count').textContent=query?count+' of '+items.length+' entries match':landmarks&&flat?items.length+' landmarks · Text only':landmarks?items.length+' landmarks · '+items.filter(i=>i.views.length).length+' practice targets':joints?items.length+' joint records · '+items.filter(i=>i.views.length).length+' practice regions':spec?items.length+' bones and segments':arm?items.length+' bones · distal humerus segment only':(items.length-forearm)+' hand bones · '+forearm+' distal forearm segments'
 }
 function showSelection(){
  const item=current()
  if(!item||flat||!cam)return
  const a=item.attachment
  if(autoSolo&&saved&&a?.view!=='ulnar')restore()
  if(landmarks&&!a)return
  // The notch faces the head of the ulna. Expose it only as an Explore aid.
  if(landmarks&&a.view==='ulnar'&&!saved){saved=cam;ghost=false;autoSolo=true}
  view=landmarks?a.view:joints?(item.views.includes(view)?view:item.views[0]||initial):item.reference
  cam=fit()
 }
 function select(id,viaList=false){
  if(pending||!data)return
  if(id&&!entries().some(x=>x.id===id))return
  selected=id
  if(!id)ghost=false
  if(saved){
   if(!id)restore()
   else if(viaList)cam=fit()
  }
  if(viaList){
   showSelection()
  }else if(id&&search.value){
   search.value='';directory()
  }
  inspector();redraw()
  if(!viaList){
   const active=$('.bones [aria-pressed=true]')
   if(active)active.parentNode.scrollTop=active.offsetTop-active.parentNode.offsetTop-40
  }
  live.textContent=id?title(side)+' '+current().label+(saved?' · Isolated':''):'Selection cleared'
 }
 function restore(){
  autoSolo=false
  ghost=false
  if(saved){cam=saved;view=cam.view;saved=null}
 }
 function reference(next,reset=false){
  if(pending||!data)return
  if(reset){release();saved=null;autoSolo=false;ghost=false;selected=null;search.value='';directory();changeMode('rotate')}
  view=next
  if(flat)still();else cam=fit()
  inspector();redraw()
  live.textContent=title(side)+' · '+title(view)+(reset?' · Full assembly, selection cleared':' view')
 }
 function release(){
  for(const key of pointers.keys())if(canvas.hasPointerCapture(key))canvas.releasePointerCapture(key)
  pointers.clear();tapping=false
 }
 function drop(){
  if(token){
   const entry=cache.get(token)
   if(entry&&!--entry.refs)cache.delete(token)
   token=null
  }
  meshes=null
 }
 async function load(next){
  const start=performance.now();let decodeMS=0
  if(exercise.active){exercise.leave();selected=null;saved=null;autoSolo=false;view=initial;changeMode('rotate');inspector()}
  slider.disabled=true
  $('[data-practice]').disabled=true
  const seq=++generation,old=current(),wasSolo=!!saved,automatic=autoSolo
  loadHandle?.abort();loadHandle=new AbortController()
  const signal=loadHandle.signal
  clearPlate();image.removeAttribute('src');pending=true;release();live.textContent='Loading '+next+' '+label+'…';$('.work').setAttribute('aria-busy','true')
  $('.bones').inert=true
  let snapshot,entry,hash,nextRegistry
  try{
   snapshot=await (await records.get('catalog/'+next,signal)).json()
   check(snapshot,next,region,arm)
   if(landmarks)nextRegistry=await (await records.get('landmarks/'+next,signal)).json()
   if(joints)nextRegistry=await (await records.get('joints/'+next,signal)).json()
   hash=snapshot.items[0].sha
   if(disposed||seq!==generation)return
   const cacheKey=hash+(arm&&!spec?'':region)
   entry=cache.get(cacheKey)
   if(!entry&&arm){
    const value=await regionalGeometry(hash,records,next,snapshot,signal)
    if(disposed||seq!==generation)return
    entry=cache.get(cacheKey)||{value,refs:0,hash}
   }else if(!entry){
    const bytes=await (await records.get('geometry/'+next,signal)).arrayBuffer()
    // PHP always verifies the container and streams. Repeat on secure origins.
    if(globalThis.crypto?.subtle&&hash!==await sha(bytes))throw Error('Integrity failure')
    const decodeStart=performance.now(),value=await decode(bytes,snapshot)
    decodeMS=performance.now()-decodeStart
    if(disposed||seq!==generation)return
    entry=cache.get(cacheKey)||{value,refs:0}
   }
   if(entry.value.some((v,i)=>v.id!==snapshot.items[i].id))throw Error('Unknown binding')
  }catch(e){
   if(disposed||seq!==generation)return
   entry=null
   if(!snapshot||!hash)snapshot=null
  }
  if(disposed||seq!==generation)return
  pending=false;$('.work').setAttribute('aria-busy','false');$('.bones').inert=false
  const same=side===next
  pinFrame=null;drop();side=next;data=snapshot;registry=nextRegistry;targets=[];press('side',side)
  const desired=same?old?.id:old?.other
  selected=entries().find(i=>i.id===desired&&(same||i.other===old.id))?.id||null
  saved=null;autoSolo=false;ghost=ghost&&!!selected;search.value='';directory();inspector()
  if(data){
   const credit=$('.credit')
   credit.replaceChildren(document.createTextNode(data.credit+' '))
   for(let [name,href] of [['Publisher notice',data.notice],['License',data.terms]]){
    const a=document.createElement('a');a.href=href;a.textContent=name;a.rel='noreferrer';credit.append(a,' ')
   }
  }
  if(!entry){gpu?.dispose();gpu=null;fallback('Unable to verify the interactive model. Showing the static reference.');return}
  token=hash+(arm&&!spec?'':region);entry.refs++;cache.set(token,entry);meshes=entry.value
  try{
   if(lost)throw Error('Context unavailable')
   if(landmarks)targets=landmarkTargets(registry,data,meshes)
   if(joints)targets=jointTargets(registry,data,meshes)
   gpu??=renderer(canvas);gpu.bind(meshes)
   const restored=flat
   slider.disabled=false
   image.hidden=true;canvas.hidden=false;flat=false
   if(landmarks&&restored)directory()
   $('.fallback').hidden=true;$('.tools').hidden=$('.guide').hidden=false
   cam=fit()
   if(wasSolo&&selected){saved=cam;cam=fit();autoSolo=automatic}
   if(selected)showSelection()
   paint();inspector();$('[data-practice]').disabled=(joints||landmarks)&&!targets.some(t=>t.item.views.length)
   if(proximity)manageGraphics()
   timing={decodeMS,loadMS:performance.now()-start}
   live.textContent=title(side)+' · '+(selected?current().label+(saved?' isolated':' selected'):old?'No counterpart available. Selection cleared.':'Directory ready')
  }catch{gpu?.dispose();gpu=null;fallback('3D rendering is unavailable. Static reference active.')}
 }
 function changeMode(next){
  mode=next;press('mode',mode)
  for(const b of all('[data-step]')){b.title=title(mode)+' '+b.dataset.step;b.setAttribute('aria-label',b.title)}
 }
 function move(x,y,pan){
  if(!cam||pending||flat)return
  if(pan){
   cam.pan[0]=clamp(cam.pan[0]+x,-.85,.85)
   cam.pan[1]=clamp(cam.pan[1]-y,-.85,.85)
  }else orbit(cam,x,-y)
  redraw()
 }
 listen(slider,'input',()=>{
  if(!cam||pending||flat)return
  cam.zoom=slider.valueAsNumber/100
  redraw()
 })
 function step(k,pan){
  let [x,y]={Left:[-1,0],Right:[1,0],Up:[0,-1],Down:[0,1]}[k]
  move(x*.19,y*.19,pan)
 }
 listen(search,'input',directory)
 listen(root,'pointerdown',()=>{actionEpoch=exercise.epoch})
 listen(root,'click',e=>{
  const b=e.target.closest('button');if(!b)return
  const k=b.dataset
  if(k.side){load(k.side);return}
  if(pending)return
  if(k.kind){
   if(k.kind===(landmarks?'landmarks':joints?'joints':'bones'))return
   exercise.leave();release();selected=null;ghost=false;saved=null;autoSolo=false;view=initial;changeMode('rotate')
   landmarks=k.kind==='landmarks';joints=k.kind==='joints';press('kind',k.kind)
   root.classList.toggle('landmark-mode',landmarks)
   root.classList.toggle('joint-mode',joints)
   $('.directory strong').textContent=landmarks?'Landmark directory':joints?'Joint directory':'Bone directory'
   search.placeholder=$('[data-jump]').textContent=landmarks?'Find landmark':joints?'Find joint':'Find bone'
   $('[data-next]').textContent=landmarks?'Next landmark':joints?'Next joint':'Next bone'
   $('.selection .set').setAttribute('aria-label',landmarks?'Parent bone visibility':joints?'Participant visibility':'Bone visibility')
   $('.guide').textContent=landmarks?'Tap a dot or feature · Drag to rotate · Use the Zoom slider':joints?(region==='wrist'?'Choose a wrist relationship in the directory':'Tap a joint · Cyan shows participants · Ring shows approximate region'):$('.guide').dataset.explore
   $('.landmark-pin').hidden=$('.joint-ring').hidden=true
   load(side);return
  }
  if(e.detail&&actionEpoch!==exercise.epoch)return
  if(exercise.active&&'option' in k)paint()
  if(exercise.click(b))return
  if('jump' in k){search.focus();search.scrollIntoView({block:'center'});return}
  if(k.id){
   select(k.id,true)
   if(root.clientWidth<870&&e.detail>0){
    const textOnly=landmarks&&(!current()?.attachment||flat)
    const destination=textOnly?$('.teaching .info'):$('.selection')
    destination.scrollIntoView({block:textOnly?'start':'end'})
   }
  }
  if('reference' in k&&landmarks&&current()?.attachment&&!flat){
   showSelection();inspector();redraw()
   live.textContent=current().label+' · '+title(view)+' view fitted'
  }
  if(k.view){if(data)reference(k.view);else{view=k.view;still()}}
  if('reset' in k){if(data)reference(initial,true);else load(side)}
  if('static' in k&&flat){records.open('still/'+side+'/'+view);return}
  if('retry' in k){if(lost){location.reload()}else load(side)}
  if(k.mode)changeMode(k.mode)
  if(k.step)step(k.step,mode==='pan')
  if('fit' in k&&cam&&!flat){cam=frameBounds(visible(),cam);redraw()}
  if(k.visibility&&selected&&!flat&&!exercise.active){
   if(k.visibility==='solo'){
    if(!saved){ghost=false;saved=cam;cam=fit()}
   }else{
    restore();ghost=k.visibility==='ghost'
   }
   inspector();redraw();live.textContent=current().label+' · '+b.textContent
  }
 })
 listen(root,'keydown',e=>{
  if(exercise.key(e)){e.preventDefault();return}
  if(e.key==='Escape'){release();if(saved||ghost){restore();inspector();redraw();live.textContent='Assembly restored'}return}
  if(e.target.dataset.id||e.target===search){
   const buttons=all('[data-id]'),i=buttons.indexOf(e.target)
   if(['ArrowDown','ArrowUp'].includes(e.key)&&buttons.length){
    e.preventDefault();buttons[clamp(i+(e.key==='ArrowUp'?-1:1),0,buttons.length-1)].focus()
   }
  }else if(e.target===canvas){
   if(e.key.startsWith('Arrow'))step(e.key.slice(5),e.shiftKey||mode==='pan')
   else if(e.key==='Home')reference(initial,true)
   else return
   e.preventDefault()
  }
 })
 listen(canvas,'pointerdown',e=>{
  if(pending||e.button!==0)return
  if(pointers.size||!e.isPrimary){release();return}
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);origin=[e.clientX,e.clientY];tapping=pointers.size===1
 })
 listen(canvas,'pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  const x=e.clientX,y=e.clientY
  if(tapping){
   const xTravel=Math.abs(x-origin[0]),yTravel=Math.abs(y-origin[1])
   if(Math.hypot(xTravel,yTravel)<5)return
   // Reserve vertical starts for scrolling, even before native pointercancel.
   if(e.pointerType==='touch'&&yTravel>=xTravel){release();return}
   tapping=false
  }
  const dx=(x-p[0])/canvas.clientWidth,dy=(y-p[1])/canvas.clientHeight
  if(mode==='pan'||e.shiftKey)move(dx*2,dy*2,true)
  else move(dx*4,dy*4,false)
  pointers.set(e.pointerId,[x,y])
 })
 listen(canvas,'pointerup',e=>{
  if(!pointers.delete(e.pointerId))return
  if(tapping&&!lost&&!pending&&gpu&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<5){
   paint()
   if(exercise.active)exercise.pick(e.clientX,e.clientY)
   else if(landmarks){
    const hit=landmarkPick(e.clientX,e.clientY,state())
    if(hit.id)select(hit.id)
    else live.textContent='No distinct landmark here. Zoom in or use the directory.'
   }else if(joints){
    const hit=jointPick(e.clientX,e.clientY,state())
    select(hit.id||null)
    if(!hit.id)live.textContent='No distinct joint region here. Use the directory to find an available view.'
   }else select(gpu.hit(e.clientX,e.clientY))
  }
  tapping=false
 })
 listen(canvas,'pointercancel',release)
 listen(canvas,'lostpointercapture',e=>{if(pointers.has(e.pointerId))release()})
 // Long pages can exceed the browser's simultaneous WebGL context limit.
 // Retain each mount's model, camera and exercise while its GPU is parked.
 let distant=false,parked=null,restoring=false
 function manageGraphics(){
  if(disposed||pending||flat)return
  if(distant&&gpu&&!lost&&!parked){
   const extension=canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
   if(!extension)return
   parked=extension
   gpu.dispose();gpu=null
   extension.loseContext()
  }else if(!distant&&parked&&lost&&!restoring){
   restoring=true
   parked.restoreContext()
  }
 }
 const proximity=typeof IntersectionObserver==='function'&&document.querySelectorAll('.sr-hand-wrist').length>8&&new IntersectionObserver(([entry])=>{
  distant=!entry.isIntersecting
  manageGraphics()
 },{rootMargin:'1600px'})
 if(proximity)proximity.observe(root)
 listen(canvas,'webglcontextlost',e=>{
  e.preventDefault();lost=true;release();gpu?.dispose();gpu=null
  if(parked){setTimeout(manageGraphics,0);return}
  if(!pending)fallback('Graphics context lost. Static reference active.')
 })
 listen(canvas,'webglcontextrestored',()=>{
  lost=false
  if(!parked){if(!pending)load(side);return}
  parked=null;restoring=false
  if(disposed||pending||flat)return
  try{gpu=renderer(canvas);gpu.bind(meshes);paint();manageGraphics()}
  catch{gpu?.dispose();gpu=null;fallback('Unable to restore graphics. Static reference active.')}
 })
 listen(image,'error',()=>{if(flat)live.textContent='Static image unavailable. Use the directory or retry.'})
 const ro=new ResizeObserver(redraw);ro.observe(box)
 const observer=new MutationObserver(palette)
 for(const node of [document.body,document.documentElement])observer.observe(node,{attributes:true,attributeFilter:['class','style']})
 listen(window,'resize',redraw)
 function dispose(){
  if(disposed)return
  if(proximity)proximity.disconnect()
  clearPlate();exercise.leave();disposed=true;pending=false;generation++;loadHandle?.abort();stop.abort();listenCount=0;ro.disconnect();observer.disconnect()
  cancelAnimationFrame(dirty);dirty=0;release();drop();gpu?.dispose();gpu=null;data=null;root.replaceChildren()
 }
 listen(window,'pagehide',e=>{if(!e.persisted)dispose()})
 palette();load(side)
 return {dispose,rotate:(x,y)=>move(x,y,false),pick:(x,y)=>gpu?.hit(x,y)??null,stats:()=>({timing,side,selected,view,mode,flat,pending,isolated:!!saved,cam,matrix,renderCount,resources:gpu?.stats().resources||0,listenCount,captures:pointers.size,cache:cache.size,observers:disposed?0:2,dirty:!!dirty})}
}
