import {renderer,decode,sha,preset,frameBounds,orbit,dot} from './renderer.js?ver=0.2.0'

import {practice} from './practice.js?ver=0.2.0'
import {jointTargets,jointPosition,jointPick} from './targets.js?ver=0.2.0'
const cache=new Map()
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const title=s=>s[0].toUpperCase()+s.slice(1)
const views=['dorsal','palmar','radial','ulnar']
const controls=(items,name)=>items.map(k=>'<button data-'+name+'="'+k+'" aria-pressed="false">'+title(k)+'</button>').join('')
const ui='<div class="bar"><h2 class="lab-title">Hand &amp; Wrist</h2><button data-jump>Find bone</button>'+
'<div class="set subject" role="group" aria-label="Structures"><button data-kind="bones" aria-pressed="true">Bones</button><button data-kind="joints" aria-pressed="false">Joints</button></div>'+
'<div class="set" role="group" aria-label="Side"><span>Side</span>'+controls(['right','left'],'side')+'</div>'+
'<div class="set" role="group" aria-label="Learning mode"><span>Mode</span><button data-explore-mode aria-pressed="true">Explore</button><button data-practice disabled aria-pressed="false">Identify</button></div></div>'+
'<div class="layout"><div class="work"><div class="strip"><div class="set" role="group" aria-label="Reference view">'+controls(views,'view')+'</div><button data-reset>Reset</button></div>'+
'<p class="brief" tabindex="-1" hidden></p><div class="stage"><span class="joint-ring" hidden aria-hidden="true"></span><span class="pin" aria-hidden="true" hidden></span><canvas tabindex="0" aria-label="Hand and wrist. Arrow keys rotate, Shift and arrows pan, plus and minus zoom. Home resets. Tab to controls or use the directory." hidden></canvas><img hidden><span class="badge"></span><span class="orient"></span></div><div class="selection" hidden><strong></strong><div class="set" role="group" aria-label="Bone visibility"><button data-visibility="full">Full assembly</button><button data-visibility="ghost">Ghosted context</button><button data-visibility="solo">Isolated</button></div></div>'+
'<div class="fallback" hidden><p>Static reference only. Use the directory for bone information.</p><button data-retry>Retry 3D</button> <button data-static>Static directory</button></div>'+
'<div class="tools" role="group" aria-label="Camera controls"><button data-mode="rotate" aria-pressed="true">Rotate</button><button data-mode="pan" aria-pressed="false">Pan</button>'+
['Left','Up','Down','Right'].map((x,i)=>'<button data-step="'+x+'" aria-label="Rotate '+x+'" title="Rotate '+x+'">'+'←↑↓→'[i]+'</button>').join('')+
'<button data-zoom="-1" aria-label="Zoom out">−</button><button data-zoom="1" aria-label="Zoom in">+</button><button data-fit>Fit view</button></div>'+
'<p class="guide quiet">Drag to rotate · Pinch or scroll to zoom · Shift + drag to pan · Tap a bone to inspect</p></div>'+
'<aside class="teaching"><div class="info"><h2 tabindex="-1"></h2><p class="meta quiet"></p><ul></ul><p class="limit"></p></div>'+
'<div class="directory"><label><strong>Bone directory</strong><input type="search" placeholder="Find a bone" autocomplete="off"></label><small class="count" aria-live="polite"></small><div class="bones"></div></div></aside>'+
'<aside class="practice" hidden><div class="info"><p class="over scope"></p><div class="set"><button data-form="locate">Locate</button><button data-form="name">Name it</button></div>'+
'<div class="task" hidden><h2 class="prompt" tabindex="-1"></h2><p class="method quiet"></p><div class="choices"></div></div>'+
'<div class="result" hidden><h2 class="outcome" tabindex="-1"></h2><p class="explanation"></p><button class="action" data-next>Next bone</button> <button data-again>Assisted retry</button></div>'+
'<p class="note"></p><div class="commit"><button class="action" data-commit disabled>Submit answer</button><button data-skip>Skip item</button></div>'+
'<button data-reading>Study by text</button></div></aside></div>'+
'<p class="status" role="status" aria-live="polite" aria-atomic="true"></p><details class="source"><summary>Model Info &amp; Data Sources</summary><p>BodyParts3D 4.0 · PART-OF. The publisher reports 99% polygon reduction. Position data use float32 precision with display normals. Original materials are omitted. The distal radius and ulna show the uncapped distal 30% along native Z. Both sides are supplied. Specimen independence is unknown.</p><p>Fixed pose for exploration. Independent anatomical qualification is pending. View changes move the camera only. No clinical projections, validated landmark points or surface boundaries. Wrist context excludes cartilage and the articular disc. No direct ulna–carpus articulation is implied. In Joints, cyan identifies participants. A ring marks an approximate region between bone ends in eligible views. It does not trace cartilage, a joint space or a surface.</p><p class="credit"></p></details>'

function check(data,side){
 if(data.version!==1||data.side!==side||data.items.length!==29)throw Error('Invalid side')
 const ids=new Set(),loc=new Set(),hash=data.items[0].sha
 for(const i of data.items){
  if(!i.id||ids.has(i.id)||i.sha!==hash||i.revision!=='trial.1'||loc.has(i.node)||!Number.isInteger(i.node)||i.node<0||i.node>=29||i.primitive!==0)throw Error('Invalid binding')
  ids.add(i.id);loc.add(i.node)
 }
}
export function mount(root,records){
 root.innerHTML=ui
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)]
 const canvas=$('canvas'),image=$('img'),box=$('.stage'),search=$('input'),live=$('.status')
 const stop=new AbortController(),pointers=new Map()
 let generation=0,loadHandle,disposed=false,gpu,data,meshes,cam,saved,ghost=false,selected=null,side='right',view='dorsal',mode='rotate',pending=false,flat=false,lost=false
 let timing={};let dirty=0,token=null,matrix=null,renderCount=0,colors,tapping=false,origin,listenCount=0
 const listen=(el,type,fn,opts={})=>{el.addEventListener(type,fn,{...opts,signal:stop.signal});listenCount++}
 let actionEpoch=0
 let joints=false,registry=null,targets=[]
 const entries=()=> (joints?registry:data)?.items||[]
 const state=()=>({data,side,meshes,matrix,cam,canvas,gpu,view,joints,targets,solo:!!saved,pending,enabled:!!gpu&&!pending&&!lost&&!flat&&!disposed})
 const exercise=practice(root,state,
  (next,active)=>{
   release();saved=null;ghost=false;selected=null;search.value='';view=next;changeMode(active?'pan':'rotate')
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
  const options=[['Radial','Ulnar',a.radial],['Distal','Proximal',a.distal],['Palmar','Dorsal',a.palmar]]
  const describe=v=>{
   const [pair,s]=options.map(o=>[o,dot(v,[o[2][0],o[2][2],-o[2][1]])]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0]
   return (Math.abs(s)<.99?'≈ ':'')+pair[s>0?0:1]
  }
  $('.orient').textContent='↑ '+describe(cam.up)+'  ·  → '+describe(cam.r)
  $('.badge').textContent=title(side)+' · '+(cam.rotated?'Oblique':title(view))+(saved?' · Isolated':ghost?' · Ghosted':'')
  press('view',cam.rotated?null:view)
 }
 function paint(){
  cancelAnimationFrame(dirty);dirty=0
  if(disposed||!gpu||!cam||flat||lost||pending)return
  const choice=exercise.pendingChoice??selected
  const participants=joints?entries().find(i=>i.id===choice)?.participants:choice
  matrix=gpu.draw(cam,participants,!!saved,colors,ghost&&!exercise.active);renderCount++;axes()
  const ring=$('.joint-ring')
  const target=joints&&selected&&targets.find(t=>t.item.id===selected)
  const pos=target&&jointPosition(target,state())
  ring.hidden=!pos
  if(pos){ring.style.left=pos[0]*100+'%';ring.style.top=pos[1]*100+'%'}
  exercise.refresh()
 }
 function redraw(){if(!dirty&&!disposed)dirty=requestAnimationFrame(paint)}
 function visible(){return saved?meshes.filter(m=>joints?current()?.participants.includes(m.id):m.id===selected):meshes}
 function fit(){return preset(data,visible(),view)}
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
  image.alt=title(side)+' hand and wrist · '+view+' static reference'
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
  if(exercise.active){exercise.leave();selected=null;changeMode('rotate');directory()}
  $('[data-practice]').disabled=true;flat=true;saved=null;ghost=false;canvas.hidden=true;image.hidden=false
  $('.fallback').hidden=false;$('.tools').hidden=$('.guide').hidden=true
  $('.joint-ring').hidden=true;still();inspector();live.textContent=reason
 }
 function inspector(){
  const item=current(),list=$('.info ul')
  $('.selection').hidden=!item||flat
  $('.selection strong').textContent=item?.label||''
  press('visibility',saved?'solo':ghost?'ghost':'full')
  list.replaceChildren()
  $('.info h2').textContent=item?item.label:'Select a bone'
  $('.meta').textContent=title(side)+' · '+(item?item.region+' / '+item.group:'Hand & wrist')
  for(const x of item?.related||[]){
   const li=document.createElement('li');li.textContent=title(x.label)+' · '+(x.type==='joint'?'bony context only':'unverified '+x.type);list.append(li)
  }
  list.hidden=!list.childElementCount
  $('.limit').textContent=item?((item.cropped?'Distal 30% only. ':'')+(item.other?'Counterpart · '+(side==='right'?'Left':'Right')+' '+item.label.toLowerCase()+'. ':'')+(flat?'Directory selection only.':'Bone-level selection only.')):'Use the directory to inspect hidden structures. Each side includes 27 hand bones and two distal forearm segments.'
  if(joints){
   $('.info h2').textContent=item?.label||'Select a joint'
   $('.meta').textContent=item?[title(side),item.group,item.scope,item.classification].join(' · '):title(side)+' · Hand & wrist'
   for(const id of item?.participants||[]){
    const li=document.createElement('li')
    li.textContent=data.items.find(i=>i.id===id).label;list.append(li)
   }
   list.hidden=!item
   $('.limit').textContent=item?item.region+'. '+item.limitation+' '+(item.views.length?'Practice views · '+item.views.join(', '):'Explore only.'):'Choose a joint from the directory or tap a finger joint in dorsal or palmar view. Cyan shows participating bones. The ring indicates the approximate region.'
  }
  all('[data-id]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===selected)))
 }
 function directory(){
  let count=0
  const query=search.value.trim().toLowerCase(),items=entries()
  const forearm=items.filter(i=>i.group==='Forearm').length
  const list=$('.bones');list.replaceChildren()
  for(const group of joints?new Set(items.map(i=>i.group)):['Carpals','Metacarpals','Phalanges','Forearm']){
   const name=group==='Forearm'?'Distal Forearm':group
   const category=items.filter(i=>i.group===group)
   const rows=category.filter(i=>(i.label+' '+name+(joints?' '+i.participants.map(id=>data.items.find(b=>b.id===id).label).join(' '):'')).toLowerCase().includes(query))
   if(!rows.length)continue
   const h=document.createElement('h3');h.textContent=name+' ('+(query?rows.length+' of ':'')+category.length+')';list.append(h)
   for(const i of rows){
    const b=document.createElement('button')
    b.textContent=i.label;b.dataset.id=i.id;b.setAttribute('aria-pressed',String(i.id===selected));list.append(b);count++
   }
  }
  $('.count').textContent=query?count+' of '+items.length+' entries match':joints?items.length+' joint records · '+items.filter(i=>i.views.length).length+' practice regions':(items.length-forearm)+' hand bones · '+forearm+' distal forearm segments'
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
  inspector();redraw()
  if(!viaList){
   const active=$('.bones [aria-pressed=true]')
   if(active)active.parentNode.scrollTop=active.offsetTop-active.parentNode.offsetTop-40
  }
  live.textContent=id?title(side)+' '+current().label+(saved?' isolated':' selected'):'Selection cleared'
 }
 function restore(){
  ghost=false
  if(saved){cam=saved;view=cam.view;saved=null}
 }
 function reference(next,reset=false){
  if(pending||!data)return
  if(reset){release();saved=null;ghost=false;selected=null;search.value='';directory();changeMode('rotate')}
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
  if(exercise.active){exercise.leave();selected=null;saved=null;view='dorsal';changeMode('rotate');inspector()}
  $('[data-practice]').disabled=true
  const seq=++generation,old=current(),wasSolo=!!saved
  loadHandle?.abort();loadHandle=new AbortController()
  const signal=loadHandle.signal
  clearPlate();image.removeAttribute('src');pending=true;release();live.textContent='Loading '+next+' hand…';$('.work').setAttribute('aria-busy','true')
  $('.bones').inert=true
  let snapshot,entry,hash,nextRegistry
  try{
   snapshot=await (await records.get('catalog/'+next,signal)).json()
   check(snapshot,next)
   if(joints)nextRegistry=await (await records.get('joints/'+next,signal)).json()
   hash=snapshot.items[0].sha
   if(disposed||seq!==generation)return
   entry=cache.get(hash)
   if(!entry){
    const bytes=await (await records.get('geometry/'+next,signal)).arrayBuffer()
    // PHP always verifies the container and streams. Repeat on secure origins.
    if(globalThis.crypto?.subtle&&hash!==await sha(bytes))throw Error('Integrity failure')
    const decodeStart=performance.now(),value=await decode(bytes,snapshot)
    decodeMS=performance.now()-decodeStart
    if(disposed||seq!==generation)return
    entry=cache.get(hash)||{value,refs:0}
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
  drop();side=next;data=snapshot;registry=nextRegistry;targets=[];press('side',side)
  const desired=same?old?.id:old?.other
  selected=entries().find(i=>i.id===desired&&(same||i.other===old.id))?.id||null
  saved=null;ghost=ghost&&!!selected;search.value='';directory();inspector()
  if(data){
   const credit=$('.credit')
   credit.replaceChildren(document.createTextNode(data.credit+' '))
   for(let [name,href] of [['Publisher notice',data.notice],['License',data.terms]]){
    const a=document.createElement('a');a.href=href;a.textContent=name;a.rel='noreferrer';credit.append(a,' ')
   }
  }
  if(!entry){gpu?.dispose();gpu=null;fallback('Unable to verify the interactive model. Showing the static reference.');return}
  token=hash;entry.refs++;cache.set(hash,entry);meshes=entry.value
  try{
   if(lost)throw Error('Context unavailable')
   if(joints)targets=jointTargets(registry,data,meshes)
   gpu??=renderer(canvas);gpu.bind(meshes)
   image.hidden=true;canvas.hidden=false;flat=false
   $('.fallback').hidden=true;$('.tools').hidden=$('.guide').hidden=false
   cam=fit()
   if(wasSolo&&selected){saved=cam;cam=fit()}
   paint();inspector();$('[data-practice]').disabled=false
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
 function zoom(f){
  if(!cam||pending||flat)return
  cam.zoom=clamp(cam.zoom*f,.55,8);redraw()
 }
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
   if(joints===(k.kind==='joints'))return
   exercise.leave();release();selected=null;ghost=false;saved=null;view='dorsal';changeMode('rotate')
   joints=k.kind==='joints';press('kind',k.kind)
   root.classList.toggle('joint-mode',joints)
   $('.directory strong').textContent=joints?'Joint directory':'Bone directory'
   search.placeholder=$('[data-jump]').textContent=joints?'Find joint':'Find bone'
   $('[data-next]').textContent=joints?'Next joint':'Next bone'
   $('.selection .set').setAttribute('aria-label',joints?'Participant visibility':'Bone visibility')
   $('.guide').textContent=joints?'Tap a finger joint · Cyan shows participants · Ring shows approximate region':$('.guide').dataset.explore
   $('.joint-ring').hidden=true
   load(side);return
  }
  if(e.detail&&actionEpoch!==exercise.epoch)return
  if(exercise.active&&('commit' in k||'option' in k))paint()
  if(exercise.click(b))return
  if('jump' in k){search.focus();search.scrollIntoView({block:'center'});return}
  if(k.id){
   select(k.id,true)
   if(root.clientWidth<870&&e.detail>0)box.scrollIntoView({block:'center'})
  }
  if(k.view){if(data)reference(k.view);else{view=k.view;still()}}
  if('reset' in k){if(data)reference('dorsal',true);else load(side)}
  if('static' in k&&flat){records.open('still/'+side+'/'+view);return}
  if('retry' in k){if(lost){location.reload()}else load(side)}
  if(k.mode)changeMode(k.mode)
  if(k.step)step(k.step,mode==='pan')
  if(k.zoom)zoom(Math.pow(1.25,Number(k.zoom)))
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
   else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.8:1.25)
   else if(e.key==='Home')reference('dorsal',true)
   else return
   e.preventDefault()
  }
 })
 listen(canvas,'wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.002,-.3,.3)))},{passive:false})
 listen(canvas,'pointerdown',e=>{
  if(pending||e.button!==0||pointers.size>=2)return
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);origin=[e.clientX,e.clientY];tapping=pointers.size===1
 })
 listen(canvas,'pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  const x=e.clientX,y=e.clientY
  if(tapping&&Math.hypot(x-origin[0],y-origin[1])<5)return
  tapping=false
  const other=[...pointers.values()].find(q=>q!==p)
  if(other){
   const dist=(x,y)=>Math.max(2,Math.hypot(x-other[0],y-other[1]))
   zoom(dist(x,y)/dist(...p))
  }
  const dx=(x-p[0])/canvas.clientWidth,dy=(y-p[1])/canvas.clientHeight
  if(other||mode==='pan'||e.shiftKey)move(dx*(other?1:2),dy*(other?1:2),true)
  else move(dx*4,dy*4,false)
  pointers.set(e.pointerId,[x,y])
 })
 listen(canvas,'pointerup',e=>{
  if(!pointers.delete(e.pointerId))return
  if(tapping&&!lost&&!pending&&gpu&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<5){
   paint()
   if(exercise.active)exercise.pick(e.clientX,e.clientY)
   else if(joints){
    const hit=jointPick(e.clientX,e.clientY,state())
    select(hit.id||null)
    if(!hit.id)live.textContent='No distinct joint region here. Try dorsal or palmar view, or use the directory.'
   }else select(gpu.hit(e.clientX,e.clientY))
  }
  tapping=false
 })
 listen(canvas,'pointercancel',release)
 listen(canvas,'lostpointercapture',e=>{if(pointers.has(e.pointerId))release()})
 listen(canvas,'webglcontextlost',e=>{
  e.preventDefault();lost=true;release();gpu?.dispose();gpu=null
  if(!pending)fallback('Graphics context lost. Static reference active.')
 })
 listen(canvas,'webglcontextrestored',()=>{lost=false;if(!pending)load(side)})
 listen(image,'error',()=>{if(flat)live.textContent='Static image unavailable. Use the directory or retry.'})
 const ro=new ResizeObserver(redraw);ro.observe(box)
 const observer=new MutationObserver(palette)
 for(const node of [document.body,document.documentElement])observer.observe(node,{attributes:true,attributeFilter:['class','style']})
 listen(window,'resize',redraw)
 function dispose(){
  if(disposed)return
  clearPlate();exercise.leave();disposed=true;pending=false;generation++;loadHandle?.abort();stop.abort();listenCount=0;ro.disconnect();observer.disconnect()
  cancelAnimationFrame(dirty);dirty=0;release();drop();gpu?.dispose();gpu=null;data=null;root.replaceChildren()
 }
 listen(window,'pagehide',e=>{if(!e.persisted)dispose()})
 palette();load(side)
 return {dispose,rotate:(x,y)=>move(x,y,false),pick:(x,y)=>gpu?.hit(x,y)??null,stats:()=>({timing,side,selected,view,mode,flat,pending,isolated:!!saved,cam,matrix,renderCount,resources:gpu?.stats().resources||0,listenCount,captures:pointers.size,cache:cache.size,observers:disposed?0:2,dirty:!!dirty})}
}
