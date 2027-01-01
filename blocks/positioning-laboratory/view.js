import {draw,layers} from './overlay.js?ver=0.1.0'

// A disabled endpoint loses browser focus. Keep keyboard users in this stepper.
function endpoints(prev,next,index,total){
 const active=document.activeElement
 prev.disabled=index===0
 next.disabled=index===total-1
 if(active===prev&&prev.disabled)next.focus({preventScroll:true})
 if(active===next&&next.disabled)prev.focus({preventScroll:true})
}

export function mount(root,{images,initial,onVariant}){
 if(!Array.isArray(images)||!images.length)return
 let index=Math.max(0,images.findIndex(v=>v.id===initial)),prefs={},epoch=0
 root.innerHTML=`
  <div class="pos-bar"><div class="pos-switches" role="group" aria-label="Illustration layers"></div>
  <div class="pos-actions">
  <button type="button" data-reset>Reset</button></div></div>
  <figure class="pos-stage wp-block-image is-style-rounded"><div class="pos-frame"></div></figure>
  <p class="pos-caption" role="status"></p>
  <div class="pos-nav"><button type="button" data-prev aria-label="Previous illustration">‹</button>
  <div class="pos-views"></div><button type="button" data-next aria-label="Next illustration">›</button></div>
  <p class="pos-note">Illustrative light field only. Shading does not represent exposure or dose.</p>`
 const $=q=>root.querySelector(q),frame=$('.pos-frame'),nav=$('.pos-nav'),strip=$('.pos-views'),controls=$('.pos-switches')
 let svg,current
 const paint=()=>{if(svg)draw(svg,current.width,current.height,current.layers,prefs)}
 function settings(){
  const data=layers(current.layers)
  controls.replaceChildren()
  for(const [key,name] of [['field','Light field'],['cr','Central ray'],['marker','Marker']]){
   if(!data[key])continue
   const btn=document.createElement('button')
   btn.type='button';btn.textContent=name
   btn.setAttribute('aria-pressed',String(prefs[key]!==false))
   btn.onclick=()=>{
    prefs[key]=prefs[key]===false
    btn.setAttribute('aria-pressed',String(prefs[key]))
    if(key==='field')controls.querySelector('label').hidden=!prefs.field
    paint()
   }
   controls.append(btn)
  }
  if(data.field){
   const label=document.createElement('label')
   label.innerHTML='Shade <input type="range" min="0" max="100" aria-label="Outside-field shading"><span></span>'
   const slider=label.querySelector('input')
   label.hidden=prefs.field===false
   slider.value=prefs.shade??data.shade
   function read(){
    const text=slider.value+'%'
    label.querySelector('span').textContent=text;slider.setAttribute('aria-valuetext',text)
   }
   read();slider.oninput=()=>{prefs.shade=slider.valueAsNumber;read();paint()}
   controls.append(label)
  }
  $('.pos-note').hidden=!data.field
  $('[data-reset]').hidden=!controls.childElementCount
 }
 function show(i){
  if(!images[i])return
  const ticket=++epoch
  index=i
  endpoints($('[data-prev]'),$('[data-next]'),index,images.length)
  current=images[index]
  if(current.defaults||images.some(i=>i.defaults))prefs={...current.defaults}
  onVariant?.(index)
  const {url,alt,width,height,caption}=current
  const text=(images.length>1?(index+1)+' / '+images.length+' · ':'')+caption
  $('.pos-caption').textContent=text
  const img=new Image()
  svg=null;frame.replaceChildren(img);controls.replaceChildren()
  $('[data-reset]').hidden=$('.pos-note').hidden=true
  frame.style.aspectRatio=width+' / '+height
  img.alt=alt
  const fail=()=>{if(ticket===epoch){frame.replaceChildren();$('.pos-caption').textContent=text+' · Illustration unavailable. '+alt}}
  img.onerror=fail
  img.onload=()=>{
   if(ticket!==epoch)return
   if(img.naturalWidth!==width||img.naturalHeight!==height)return fail()
   svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.setAttribute('aria-hidden','true')
   frame.append(svg);settings();paint()
  }
  // On secure origins verify the actual response as well as the server-side file.
  if(current.sha256&&globalThis.crypto?.subtle){
   const expected=current.sha256
   fetch(url,{mode:'same-origin',redirect:'error'}).then(async response=>{
    if(!response.ok)throw Error()
    const blob=await response.blob()
    const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
    if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==expected)throw Error()
    if(ticket!==epoch)return
    const src=URL.createObjectURL(blob)
    const release=()=>URL.revokeObjectURL(src)
    img.addEventListener('load',release,{once:true})
    img.addEventListener('error',release,{once:true})
    img.src=src
   }).catch(fail)
  }else img.src=url
  Array.from(strip.children).forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===index)))
 }
 nav.hidden=images.length<2
 if(!nav.hidden)images.forEach((v,i)=>{
  const btn=document.createElement('button')
  btn.type='button';btn.setAttribute('aria-label','View '+(i+1)+' · '+v.caption)
  if(v.thumbnail){
   const thumb=new Image();thumb.alt='';thumb.loading='lazy';thumb.src=v.thumbnail
   btn.append(thumb)
  }
  btn.append(String(i+1));btn.onclick=()=>show(i);strip.append(btn)
 })
 $('[data-prev]').onclick=()=>show(index-1)
 $('[data-next]').onclick=()=>show(index+1)
 $('[data-reset]').onclick=()=>{prefs={...current.defaults};settings();paint()}
 show(index)
}

function prepareFilm(film){
 const img=film.querySelector('img')
 if(!img)return
 img.onerror=()=>{
  const group=film.closest('.pos-films')
  film.remove()
  if(group&&!group.childElementCount)group.remove()
 }
 if(!window.HTMLDialogElement?.prototype.showModal)return
 const trigger=document.createElement('button')
 trigger.type='button'
 trigger.className='pos-enlarge'
 trigger.setAttribute('aria-haspopup','dialog')
 img.replaceWith(trigger)
 trigger.append(img,'Enlarge radiograph')
 trigger.onclick=()=>{
  const dialog=document.createElement('dialog')
  dialog.className='pos-lightbox'
  dialog.setAttribute('aria-label',img.alt||'Radiograph')
  dialog.innerHTML=`
   <div class="pos-actions"><button type="button" data-size>Actual size</button>
   <button type="button" autofocus data-close>Close</button></div>
   <div class="pos-screen"></div>`
  const screen=dialog.querySelector('.pos-screen'),size=dialog.querySelector('[data-size]')
  const full=img.cloneNode()
  full.loading='eager'
  screen.append(full)
  dialog.querySelector('[data-close]').onclick=()=>dialog.close()
  dialog.onclose=()=>{dialog.remove();trigger.focus({preventScroll:true})}
  size.onclick=()=>{
   const actual=screen.classList.toggle('pos-actual')
   size.textContent=actual?'Fit to screen':'Actual size'
   screen.tabIndex=actual?0:-1
   if(actual)screen.focus()
  }
  film.closest('.sr-position').append(dialog)
  dialog.showModal()
  size.hidden=img.naturalWidth>0&&full.clientWidth>=img.naturalWidth
 }
}

// The server sends only permitted rows in curriculum order, including pending methods.
function browse(root,{allowed,catalog,projection,initial}){
 if(!Array.isArray(allowed)||!allowed.length||new Set(allowed).size!==allowed.length||
    !Array.isArray(catalog)||allowed.length!==catalog.length||
    !catalog.every((r,i)=>typeof r.id==='string'&&/^[A-Z]+[0-9]+$/.test(r.id)&&r.id===allowed[i]&&
     Array.isArray(r.images)&&new Set(r.images.map(v=>v.id)).size===r.images.length))return
 const header=document.createElement('div'),layout=document.createElement('div')
 layout.className='pos-layout'
 const multiple=catalog.length>1
 header.className=multiple?'pos-browse':'pos-heading'
 header.innerHTML=multiple?`
  <div class="pos-step">
   <button type="button" aria-label="Previous projection">‹</button>
   <span role="status"></span>
   <button type="button" aria-label="Next projection">›</button>
  </div>
  <h2 class="wp-block-heading"></h2>
  <select aria-label="Projection"></select>`:'<h2 class="wp-block-heading"></h2>'
 const title=header.querySelector('h2'),method=header.querySelector('select')
 const [prev,next]=header.querySelectorAll('button')
 const progress=header.querySelector('[role=status]')
 const start=Math.max(0,allowed.indexOf(projection))
 const templates=new Map(Array.from(root.querySelectorAll(':scope > template[data-method]'),t=>[t.dataset.method+'/'+t.dataset.setup,t]))
 let index
 function choose(i){
  const row=catalog[i]
  if(!row)return
  index=i
  title.textContent=row.heading
  if(multiple){
   method.value=row.id
   endpoints(prev,next,i,catalog.length)
   progress.textContent=(i+1)+' of '+catalog.length
  }
  // Detach the whole viewer so a late image load can only paint its own frame.
  const instance=document.createElement('div')
  instance.className='pos-visual'
  layout.replaceChildren(instance)
  let techniques
  function onVariant(index){
   const key=row.id+'/'+(row.images[index]?.id||'')
   const content=templates.get(key)?.content.cloneNode(true)
   const info=content?.querySelector('.pos-info')
   const expanded=techniques?.open
   techniques=content?.querySelector('.pos-techniques')
   if(techniques&&expanded)techniques.open=true
   instance.querySelector('.pos-view-credit')?.remove()
   const credit=content?.querySelector('.pos-view-credit')
   if(credit)instance.append(credit)
   layout.querySelector('.pos-info')?.remove()
   while(layout.nextElementSibling)layout.nextElementSibling.remove()
   if(info)layout.append(info)
   if(content)root.append(content)
   root.querySelectorAll('.pos-film').forEach(prepareFilm)
  }
  if(row.images.length){
   mount(instance,{images:row.images,initial:i===start?initial:row.first,onVariant})
  }else{
   onVariant(-1)
   const note=document.createElement('p')
   note.className='pos-caption'
   note.textContent=row.pending?'Illustration pending for this projection.':'Illustration could not be verified.'
   instance.append(note)
  }
 }
 if(multiple){
  let group
  for(const row of catalog){
   if(group?.label!==row.group){
    group=document.createElement('optgroup')
    group.label=row.group
    method.append(group)
   }
   group.append(new Option(row.title+(row.pending?' (pending)':''),row.id))
  }
  method.onchange=()=>choose(allowed.indexOf(method.value))
  prev.onclick=()=>choose(index-1)
  next.onclick=()=>choose(index+1)
 }
 // Follow Energy's disclosure behavior across dynamically replaced setups.
 root.addEventListener('keydown',event=>{
  const disclosure=event.target.closest('.sr-disclosure[open],.pos-film figcaption details[open]')
  if(disclosure&&event.key==='Escape'){
   disclosure.open=false
   disclosure.querySelector('summary').focus()
  }
 })
 // Closing an inline panel on pointer-down would move the target before click.
 root.addEventListener('focusin',event=>{
  const disclosure=event.relatedTarget?.closest?.('.sr-disclosure[open],.pos-film figcaption details[open]')
  if(!disclosure||!root.contains(disclosure)||disclosure.contains(event.target))return
  if(!event.target.matches(':focus-visible'))return
  if(disclosure.classList.contains('pos-techniques')&&event.target.closest('.pos-nav'))return
  disclosure.open=false
 })
 root.replaceChildren(header,layout)
 choose(start)
}

function init(root){
 if(root.dataset.bound)return
 try{
  const data=JSON.parse(root.dataset.positioning)
  browse(root,data)
  root.dataset.bound='1'
 }catch{ /* Keep the server-rendered reading alternative. */ }
}
function scan(el){
 if(el.nodeType!==1)return
 if(el.matches('[data-positioning]'))init(el)
 el.querySelectorAll('[data-positioning]').forEach(init)
}
scan(document.body)
new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(scan))).observe(document.body,{childList:true,subtree:true})

