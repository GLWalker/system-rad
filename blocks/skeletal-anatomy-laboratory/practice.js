import {resolve,project,jointPosition,jointPick} from './targets.js?ver=0.2.0'
const cap=s=>s[0].toUpperCase()+s.slice(1)
export function practice(root,state,reset,reveal,announce,records,redraw){
 const $=s=>root.querySelector(s),canvas=$('canvas'),panel=$('.practice'),pin=$('.pin'),hint=$('.prompt'),submit=$('[data-commit]')
 const original=canvas.getAttribute('aria-label')
 let pool=[],controller,epoch=0,active=false,form='locate',index=0,q,answer,shown=false,available=false,aim,signature,options=[],retry=false
 function status(s){$('.note').textContent=s;announce(s)}
 function clear(){
  if(form==='locate'&&answer&&!shown)redraw()
  answer=null;aim=null;pin.hidden=true;submit.disabled=true
  for(const button of panel.querySelectorAll('[data-option]'))button.setAttribute('aria-pressed','false')
 }
 function display(){
  root.classList.toggle('identifying',active)
  $('.teaching').hidden=active;panel.hidden=!active
  $('[data-jump]').hidden=active
  $('[data-explore-mode]').setAttribute('aria-pressed',String(!active))
  $('[data-practice]').setAttribute('aria-pressed',String(active))
  canvas.setAttribute('aria-label',active?'Hand and wrist. Use arrow keys to aim in Locate, Space to choose, plus or minus to zoom. Escape exits Identify.':original)
  $('.guide').textContent=active?'Drag to pan · Pinch or scroll to zoom · Changing view ends this item':state().joints?'Tap a finger joint · Cyan shows participants · Ring shows approximate region':$('.guide').dataset.explore
 }
 $('.guide').dataset.explore=$('.guide').textContent
 function leave(){
  if(!active)return
  epoch++;controller?.abort();active=false;q=null;pool=[];shown=false;available=false;options=[];clear();display()
  $('.brief').hidden=true;$('.brief').textContent='';$('.explanation').textContent=''
  $('.choices').replaceChildren();hint.textContent='';$('.note').textContent='';$('.outcome').textContent=''
 }
 function exit(){
  leave();reset('dorsal',false);announce('Practice ended. Explore restored.');$('[data-explore-mode]').focus()
 }
 function showPrompt(){
  $('.task').hidden=false;$('.result').hidden=true;$('.choices').replaceChildren();$('.outcome').textContent=''
  $('.explanation').textContent=''
  for(const b of panel.querySelectorAll('[data-form]'))b.setAttribute('aria-pressed',String(b.dataset.form===form))
  hint.textContent=form==='locate'?'Select the '+q.item.label.toLowerCase()+' on the '+q.a.side+' side.':'Which '+q.a.side+' bone or segment is marked?'
  const joint=q.a.kind==='joint'
  $('.method').textContent=form==='locate'?'Tap inside a bone. Or focus the view, use arrows to aim and Space to choose. Alt + arrows moves one pixel.':'Choose the structure at the dot. It marks a visible bone surface only.'
  if(joint){
   hint.textContent=form==='locate'?'Locate '+q.item.label+' on the '+q.a.side+' hand.':'Which '+q.a.side+' joint is marked?'
   $('.method').textContent=form==='locate'?'Choose the meeting of two bone ends. Use arrows and Space for keyboard selection.':'Name the joint indicated by the ring between bone ends.'
  }
  $('.scope').textContent=retry?'Assisted retry · Unscored':'Practice · Unscored'
  $('.brief').textContent=hint.textContent
  $('.choices').hidden=form!=='name'
  if(form==='name'){
   const others=(joint?pool.map(t=>t.item):state().data.items).filter(i=>i.id!==q.item.id)
   const peers=others.filter(i=>i.group===q.item.group)
   const source=peers.length>=3?peers:others
   const pos=(index*7+3)%source.length
   const distractors=peers.length<3?[...peers,...others.filter(i=>i.group!==q.item.group).slice(0,3-peers.length)]:[0,1,2].map(i=>source[(pos+i)%source.length])
   options=[q.item,...distractors].sort((a,b)=>a.label.localeCompare(b.label))
   for(const [i,o] of options.entries()){
    const b=document.createElement('button')
    b.dataset.option=i;b.textContent=o.label;b.setAttribute('aria-pressed','false');$('.choices').append(b)
   }
  }
  status('Choose a response, then submit.')
 }
 function begin(again=false){
  if(!active||!pool.length)return
  epoch++;clear();available=null;shown=false;signature=null;retry=again
  q=pool[index%pool.length];showPrompt();reset(q.a.view,true)
  $('.brief').hidden=false
  if(root.clientWidth<870){canvas.focus({preventScroll:true});$('.brief').scrollIntoView({block:'start'})}
  else hint.focus({preventScroll:true})
 }
 async function enter(){
  const {data,meshes,side,pending,enabled}=state()
  if(pending||!enabled)return
  const stamp=++epoch;active=true;form='locate';index=0;controller=new AbortController()
  display();$('.task').hidden=$('.result').hidden=true;$('.brief').hidden=true;reset('dorsal',true)
  $('.scope').textContent='Practice · Unscored';status('Checking practice views…')
  try{
   pool=[]
   if(state().joints)pool=state().targets
   else{
   const r=await records.get('practice/'+side,controller.signal)
   if(!r.ok)throw Error()
   const pairs=await r.json()
   if(epoch!==stamp)return
   for(const a of pairs){
    try{pool.push(resolve(a,data,meshes))}catch{continue}
   }
   }
   if(!pool.length)throw Error()
   // Interleave groups without using presentation labels as identity.
   const bins=new Map()
   for(const t of pool){if(!bins.has(t.item.group))bins.set(t.item.group,[]);bins.get(t.item.group).push(t)}
   pool=[]
   while([...bins.values()].some(v=>v.length))for(const bin of bins.values())if(bin.length)pool.push(bin.shift())
   index=Math.min(4,pool.length-1);begin()
  }catch{if(stamp===epoch){exit();announce('Practice unavailable. Use Explore or retry Identify.')}}
 }
 function mark(pos){
  pin.hidden=false;pin.style.left=pos[0]*100+'%';pin.style.top=pos[1]*100+'%'
  pin.classList.toggle('aim',form==='locate')
 }
 function refresh(){
  if(!active||!q||shown)return
  const s=state(),box=canvas.getBoundingClientRect()
  const key=JSON.stringify([s.matrix,box.width,box.height,canvas.width,canvas.height])
  if(signature&&key!==signature&&form==='locate'&&(answer||aim)){clear();status('View changed. Choose again.')}
  signature=key
  const pos=s.joints?jointPosition(q,s):project(q,s)
  if(pos&&[...root.querySelectorAll('.badge,.orient')].some(el=>{
   const b=el.getBoundingClientRect(),x=box.x+box.width*pos[0],y=box.y+box.height*pos[1]
   return x>b.left-10&&x<b.right+10&&y>b.top-10&&y<b.bottom+10
  }))pos.length=0
  const ok=!!pos?.length
  if(!ok){clear();if(available!==false)status('Target unavailable in this framing. Fit view or skip this item.')}
  else{
   if(available===false)status('View restored. Choose a response.')
   if(form==='name')mark(pos)
  }
  available=ok
  for(const b of panel.querySelectorAll('[data-option]'))b.disabled=!ok
 }
 function pick(x,y){
  if(!active||shown||!available||form!=='locate')return
  const s=state(),res=s.joints?jointPick(x,y,s):s.gpu.region(x,y),r=canvas.getBoundingClientRect()
  clear()
  if(!res.id&&s.joints){status(res.status==='ambiguous'?'Ambiguous edge. Choose closer to the joint center.':'No supported meeting of bone ends here. Choose again.');return}
  if(!res.id){status(res.status==='empty'?'Empty space. Select a visible bone.':'Ambiguous edge. Select farther inside one bone.');return}
  aim=res.pos||[(x-r.x)/r.width,(y-r.y)/r.height];mark(aim)
  answer=res.id;redraw();submit.disabled=false;status('Selection ready. Submit or choose again.')
 }
 function commit(){
  if(!q||shown||!answer)return
  refresh()
  if(!available||!answer)return
  const s=state(),choice=(s.joints?pool.map(t=>t.item):s.data.items).find(i=>i.id===answer)
  if(!choice)return
  const ok=answer===q.item.id
  shown=true;pin.hidden=true;$('.task').hidden=true;$('.brief').hidden=true;$('.result').hidden=false
  $('.outcome').textContent=ok?'Correct identification':'Different structure'
  $('.explanation').textContent=(ok?'':'You chose '+choice.label.toLowerCase()+'. ')+cap(q.a.side)+' · '+q.item.label+' belongs to '+q.item.group.toLowerCase()+(q.item.cropped?' (uncapped distal 30% only).':'.')+' The highlighted structure is the requested one.'
  if(s.joints)$('.explanation').textContent=(ok?'':'You chose '+choice.label+'. ')+cap(q.a.side)+' · '+q.item.label+' · '+q.item.group+'. '+q.item.region+'. Cyan shows the participants. The ring indicates the requested region.'
  reveal(q.item.id);status($('.outcome').textContent+'. '+$('.explanation').textContent)
  $('.outcome').focus();if(root.clientWidth<870)canvas.scrollIntoView({block:'start'})
 }
 function click(b){
  const k=b.dataset
  if('exploreMode' in k){if(active)exit();return true}
  if('practice' in k){if(!active)enter();return true}
  if(!active)return false
  if('reading' in k){exit();$('input').focus();announce('Explore the bone directory and inspector as a text alternative. No responses are recorded.');return true}
  if('reset' in k||k.view){exit();return 'reset' in k}
  if(!q)return true
  if(k.form){
   if(k.form!==form){form=k.form;index=q===pool[0]?1:0;begin()}
   return true
  }
  if('next' in k||'skip' in k){index=(index+1)%pool.length;begin();return true}
  if('again' in k&&shown){begin(true);return true}
  if('commit' in k){commit();return true}
  if('option' in k&&form==='name'&&!shown&&available&&b.isConnected){
   answer=options[Number(k.option)].id
   for(const option of panel.querySelectorAll('[data-option]'))option.setAttribute('aria-pressed',String(b===option))
   submit.disabled=false;status('Response ready. Submit or choose again.');return true
  }
  return !('step' in k||'zoom' in k||'fit' in k)
 }
 function key(e){
  if(!active)return false
  if(e.key==='Escape'||(e.target===canvas&&e.key==='Home')){exit();return true}
  if(e.target!==canvas||form!=='locate'||shown||!available||e.shiftKey)return false
  const r=canvas.getBoundingClientRect()
  if(e.key===' '||e.key==='Enter'){if(aim)pick(r.x+r.width*aim[0],r.y+r.height*aim[1]);return true}
  const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!offset)return false
  const prev=aim||[.5,.5];clear()
  aim=prev.map((v,i)=>Math.max(.01,Math.min(.99,v+offset[i]*(e.altKey?1:8)/(i?r.height:r.width))))
  mark(aim);return true
 }
 // A pending Locate choice is independent of the point marker and the submitted reveal.
 return {leave,refresh,pick,click,key,
  get pendingChoice(){return active&&form==='locate'&&!shown?answer:null},
  get active(){return active},get epoch(){return epoch}}
}
