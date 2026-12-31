import {edges,grips,adjust,measures,span,center,initial,markerInside} from './field.js'
import {draw,validField} from './overlay.js'

// An illustration owns its history across tab changes. Only geometry is undoable here.
const sessions=new WeakMap()
const copy=structuredClone
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const inside=p=>p.every(n=>Number.isFinite(n)&&n>=0&&n<=1)
const delta=(a,b)=>a.map((n,i)=>n-b[i])
const shifted=(p,d)=>p.map((n,i)=>n+d[i])
function turn(point,pivot,degrees,{width,height}){
 const [x,y]=delta(point,pivot),r=degrees*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
 return shifted(pivot,[x*c-y*s*height/width,y*c+x*s*width/height])
}
export function desk(host,image,url,meta,change,tools){
 host.innerHTML=`<div class="studio"><div><div class="board"><img alt=""><svg id="svg"></svg></div>
 <details><summary>Compare local reference</summary>
 <p>Choose the matching original in this browser. No upload or storage.</p>
 <input id="local" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Private comparison">
 <button id="remove-ref" type="button">Remove reference</button>
 <img id="original" draggable="false" alt="Local comparison" hidden></details></div>
 <aside><div class="buttons"><button id="undo">Undo</button><button id="revert">Revert</button><button id="clear">Clear layers</button></div>
 <div id="tools"></div><div id="selectors"></div>
 <div class="buttons"><button id="reset">Reset Field</button><button id="center">Center Field</button></div>
 <p id="msg" role="status"></p><div id="sliders"></div>
 <details id="advanced"><summary>Advanced Geometry</summary><div id="precision"></div></details>
 <div id="aids"></div></aside></div>`
 const $=id=>host.querySelector('#'+id)
 host.querySelector('img').src=url
 host.querySelector('img').alt=image.alt
 const {width:w,height:h}=image,svg=$('svg')
 const reason=meta.collimation?.reason
 const snapshot=()=>copy({layers:image.layers,collimation:image.collimation,rotation:meta.fieldRotation})
 let data=snapshot(),gesture,active
 if(!sessions.has(image))sessions.set(image,{baseline:copy(data),stack:[]})
 const session=sessions.get(image),{baseline,stack}=session
 const msg=s=>$('msg').textContent=s
 const colors=['#04768f','#cb312b','#7345c9']
 const board=host.querySelector('.board'),ref=$('original')
 $('remove-ref').onclick=()=>{ref.hidden=true;ref.removeAttribute('src');$('local').value=''}
 $('local').onchange=async e=>{
  const file=e.target.files[0]
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))return
  const url=URL.createObjectURL(file)
  try{ref.src=url;await ref.decode();ref.hidden=false}
  catch{ref.hidden=true;msg('Cannot display this reference.')}
  finally{URL.revokeObjectURL(url)}
 }
function el(tag,parent,content,props={}){
 const x=document.createElement(tag)
 if(content)x.textContent=content
 Object.assign(x,props);parent.append(x);return x
}
 board.style.aspectRatio=w+'/'+h
 const flag=(parent,k,label,init=false)=>{
  tools[k]??=init
  const l=el('label',$(parent)),box=el('input',l,'',{type:'checkbox',id:k,checked:tools[k]})
  l.append(' '+label)
  box.onchange=()=>{tools[k]=box.checked;active=null;options();paint()}
 }
 flag('tools','ray','Drag central ray (CR)')
 flag('tools','marker','Drag marker')
 flag('tools','move','Drag light field independently')
 flag('tools','asym','Asymmetric field resizing',data.collimation?.mode==='asymmetric')
 flag('tools','corners','Advanced perspective corners')
 flag('aids','handles','Editing handles',true)
 flag('aids','grid','Alignment grid')
 flag('aids','full','Inspect at intrinsic size')
 $('advanced').open=!!tools.advanced
 $('advanced').ontoggle=()=>{tools.advanced=$('advanced').open}
 function handles(){
  const {field,cr,marker}=data.layers
  return [...(field?grips(field,tools.corners):[]),
   ...(data.collimation?.anchor?[['Plane',data.collimation.anchor,0]]:[]),
   ...(cr?[['CR',cr.target,1]]:[]),...(cr?.start?[['Origin',cr.start,1]]:[]),
   ...(marker?[['Marker',marker.at,2]]:[])]
 }
 function enabled(name){
  if(name==='Marker')return tools.marker
  if(name==='CR'||name==='Origin')return tools.ray
  if(name==='Move'||name==='Plane')return tools.move
  return edges.includes(name)||tools.corners&&name.startsWith('Corner')
 }
 function paint(){
  draw(svg,w,h,data.layers,tools.handles?{}:image.defaults)
  if(!tools.handles)return
  const unit=Math.min(w,h),size=Math.min(unit*.045,Math.max(unit*.012,11*w/Math.max(1,svg.getBoundingClientRect().width)))
  function shape(tag,attrs){
   const node=document.createElementNS(svg.namespaceURI,tag)
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
   svg.append(node)
  }
  const field=data.layers.field
  if(field&&tools.move)shape('polygon',{points:field.map(([x,y])=>[x*w,y*h].join(',')).join(' '),stroke:'#37d7ed','stroke-width':unit*.003,fill:'transparent','data-name':'Move'})
  for(const [name,[x,y],type] of handles()){
   if(!enabled(name))continue
   const r=type===2?Math.max(size,unit*data.layers.marker.size*.64):size
   const attr={fill:colors[type],'fill-opacity':type===2?0:type ? .28 : .86,stroke:gesture?.name===name||active===name?'#ffe647':'white','stroke-width':unit*.004,'data-name':name}
   if(edges.includes(name))shape('rect',{...attr,x:w*x-r,y:h*y-r,width:2*r,height:2*r,rx:r*.38})
   else shape('circle',{...attr,cx:w*x,cy:h*y,r})
  }
 }
 function commit(previous){
  if(same(data,previous))return
  stack.push(previous);if(stack.length>80)stack.shift()
  sync()
 }
 function sync(){
  image.layers=data.layers
  if(data.collimation){
   image.collimation=data.collimation
   meta.collimation={...data.collimation}
   if(reason)meta.collimation.reason=reason
  }else{
   delete image.collimation
   if(reason)meta.collimation={reason}
   else delete meta.collimation
  }
  if(data.rotation)meta.fieldRotation=data.rotation
  else delete meta.fieldRotation
  change(meta)
 }
 function edit(fn){
  msg('');const previous=copy(data)
  fn();commit(previous);options();paint()
 }
 function translate(d,carryRay=false){
  const l=data.layers,next=l.field.map(p=>shifted(p,d)),anchor=data.collimation?.anchor
  if(!validField(next)||anchor&&!inside(shifted(anchor,d)))return msg('Field would exceed the image. Reduce the movement or resize first.')
  l.field=next
  if(anchor)data.collimation.anchor=shifted(anchor,d)
  if(carryRay)l.cr.target=shifted(l.cr.target,d)
  if(data.rotation){
   data.rotation.points=data.rotation.points.map(p=>shifted(p,d))
   if(data.rotation.anchor)data.rotation.anchor=shifted(data.rotation.anchor,d)
  }
 }
 // Keep a fixed zero for each shape. A resize changes the shape in its current orientation.
 function reference(degrees){
  const field=data.layers.field,pivot=center(field),anchor=data.collimation?.anchor
  return {degrees,points:field.map(p=>turn(p,pivot,-degrees,image)),...(anchor?{anchor:turn(anchor,pivot,-degrees,image)}:{})}
 }
 function rotateTo(degrees){
  const ref=data.rotation??reference(0),pivot=center(ref.points)
  const project=p=>degrees===0?[...p]:turn(p,pivot,degrees,image)
  const next=ref.points.map(project),anchor=ref.anchor&&project(ref.anchor)
  if(!validField(next)||anchor&&!inside(anchor))return msg('Rotation would exceed the image bounds.')
  data.layers.field=next
  if(anchor)data.collimation.anchor=anchor
  data.rotation={...ref,degrees}
 }
 function reshape(next){
  if(!validField(next))return msg('Keep a convex field within the image.')
  data.layers.field=next
  if(data.rotation)data.rotation=reference(data.rotation.degrees)
 }
 function apply(name,start,point){
  const l=data.layers,d=delta(point,start)
  if(name==='Move'||name==='Plane')translate(d)
  else if(name==='CR'&&l.field&&!tools.move)translate(d,true)
  else if(edges.includes(name))reshape(adjust(l.field,name,start,point,!tools.asym))
  else if(name.startsWith('Corner')){
   const next=copy(l.field);next[Number(name.split(' ')[1])-1]=point;reshape(next)
  }else{
   const target=handles().find(h=>h[0]===name)?.[1]
   if(target&&inside(shifted(target,d)))target.splice(0,2,...shifted(target,d))
  }
 }
 function coords(e,target=svg){
  const r=target.getBoundingClientRect(),unit=x=>Math.min(1,Math.max(0,x))
  return [unit((e.clientX-r.x)/r.width),unit((e.clientY-r.y)/r.height)]
 }
 // SVG children are replaced while dragging. Cancel native panning only on a live grip.
 svg.addEventListener('touchstart',e=>{
  if(gesture && e.cancelable)e.preventDefault()
 },{passive:false})
 svg.onpointerdown=e=>{
  const name=e.target.dataset.name
  if(!name||!tools.handles||!enabled(name)||gesture||e.button!==0)return
  e.preventDefault();msg('');active=null
  gesture={name,id:e.pointerId,start:coords(e),before:copy(data)}
  svg.setPointerCapture(e.pointerId);e.target.setAttribute('stroke','#ffe647')
 }
 svg.onpointermove=e=>{
  if(gesture?.id!==e.pointerId)return
  data=copy(gesture.before);msg('');apply(gesture.name,gesture.start,coords(e));paint()
 }
 function finish(e){
  if(gesture?.id!==e.pointerId)return
  if(e.type==='pointercancel')data=gesture.before
  else commit(gesture.before)
  gesture=null;options();paint()
 }
 svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=finish
 $('undo').onclick=()=>{if(stack.length){data=stack.pop();sync();msg('');options();paint()}}
 $('revert').onclick=()=>edit(()=>data=copy(baseline))
 $('clear').onclick=()=>edit(()=>data={layers:{shade:45}})
 $('center').onclick=()=>edit(()=>translate(delta(data.layers.cr.target,center(data.layers.field))))
 $('reset').onclick=()=>edit(()=>{
  data.layers.field=copy(baseline.layers.field??session.generated)
  data.collimation=data.layers.cr?copy(baseline.collimation):undefined
  data.rotation=copy(baseline.rotation)
  if(!data.collimation&&data.rotation)delete data.rotation.anchor
 })
 function options(){
  const l=data.layers,selects=$('selectors'),fine=$('precision'),sliders=$('sliders')
  for(const x of [selects,fine,sliders])x.replaceChildren()
  board.classList.toggle('grid-on',tools.grid)
  board.style.width=tools.full?w+'px':''
  board.parentNode.style.overflow=tools.full?'auto':''
  $('undo').disabled=!stack.length
  $('center').disabled=!l.cr||!l.field
  $('reset').disabled=!baseline.layers.field&&!session.generated
  function choice(label,items,current,fn){
   const s=el('select',el('label',selects,label))
   for(const v of items)el('option',s,v,{value:v})
   s.value=current;s.onchange=()=>edit(()=>fn(s.value))
  }
  choice('CR',['off','precision','point','beam'],l.cr?.mode||'off',mode=>{
   if(mode==='off'){
    l.cr=null;delete data.collimation
    if(data.rotation)delete data.rotation.anchor
    return
   }
   l.cr={mode,target:l.cr?.target||(l.field?center(l.field):[.5,.5]),...(mode==='beam'?{start:[.18,.16]}:{})}
  })
  choice('Marker',['off','L','R'],l.marker?.side||'off',side=>l.marker=side==='off'?null:{at:[.2,.22],size:.054,rotation:0,...l.marker,side})
  choice('Field',['off','on'],l.field?'on':'off',mode=>{
   l.field=mode==='off'?null:initial(l.cr?.target||[.5,.5])
   delete data.collimation;delete data.rotation
   if(l.field)session.generated??=copy(l.field)
  })
  function slider(label,min,max,unit,get,set){
   const line=el('label',sliders,label+' '),out=el('output',line,get()+unit)
   const input=el('input',line,'',{type:'range',min,max,value:get()})
   input.setAttribute('aria-label',label)
   let previous
   input.oninput=()=>{
    previous??=copy(data);msg('');set(input.valueAsNumber)
    input.value=get();out.value=get()+unit;paint()
   }
   input.onchange=input.onpointerup=input.onpointercancel=input.onblur=()=>{
    if(!previous)return
    commit(previous);previous=null;$('undo').disabled=!stack.length
    precision()
   }
  }
  slider('Outside shade',0,100,'%',()=>l.shade,n=>l.shade=n)
  if(l.field)slider('Field rotation',-90,90,'°',()=>data.rotation?.degrees??0,rotateTo)
  function precision(){
   fine.replaceChildren()
   const number=(parent,label,value,min,max,step,fn)=>{
    const x=el('input',parent,'',{type:'number',min,max,step,value:+value.toFixed(10)})
    x.setAttribute('aria-label',label)
    x.onchange=()=>{
     if(!Number.isFinite(x.valueAsNumber)){x.value=value;return}
     edit(()=>fn(Math.max(min,Math.min(max,x.valueAsNumber))))
     fine.querySelector('[aria-label="'+label+'"]')?.focus({preventScroll:true})
    }
   }
   if(l.field){
    const dims=measures(l.field,image)
    for(const axis of ['width','height']){
     const label=axis==='width'?'Width (px)':'Height (px)'
     number(el('label',fine,label),label,dims[axis],1,Math.ceil(Math.hypot(w,h)),.01,n=>reshape(span(l.field,image,axis,n)))
    }
    dims.center.forEach((v,i)=>{
     const label='Center '+(i?'y':'x')
     number(el('label',fine,label),label,v,0,1,.00001,n=>translate(i?[0,n-v]:[n-v,0]))
    })
    if(l.marker&&!markerInside(l.field,l.marker,image))el('p',fine,'Check marker clearance at the field edge.')
   }
   for(const [name,p] of handles()){
    if(edges.includes(name))continue
    const line=el('div',fine,'',{className:'line'})
    const btn=el('button',line,name)
    btn.onclick=()=>{active=name;paint()}
    p.forEach((v,i)=>number(line,name+(i?' y':' x'),v,0,1,.001,n=>{
     const q=[...p];q[i]=n;apply(name,p,q)
    }))
   }
   if(l.marker){
    const line=el('div',fine,'Size / °',{className:'line'})
    number(line,'Marker size',l.marker.size,.03,.18,.005,v=>l.marker.size=v)
    number(line,'Marker rotation',l.marker.rotation,-180,180,1,v=>l.marker.rotation=v)
   }
  }
  precision()
 }
 options();paint()
}
