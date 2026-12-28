import {resolve,project,jointPosition,jointPick,landmarkPosition,landmarkPick} from './targets.js?ver=0.8.1'
const cap=s=>s[0].toUpperCase()+s.slice(1)
export function practice(root,state,reset,reveal,announce,records,redraw){
 const $=s=>root.querySelector(s),canvas=$('canvas'),panel=$('.practice'),pin=$('.pin'),hint=$('.prompt')
 const original=canvas.getAttribute('aria-label')
 let pool=[],controller,epoch=0,active=false,form='locate',index=0,q,answer,shown=false,available=false,aim,signature,options=[],retry=false
 function status(s){
  $('.note').textContent=s;announce(s)
 }
 function clear(){
  if(form==='locate'&&answer&&!shown)redraw()
  answer=null;aim=null;pin.hidden=true
  for(const button of panel.querySelectorAll('[data-option]'))button.setAttribute('aria-pressed','false')
 }
 function display(){
  root.classList.toggle('identifying',active)
  $('.teaching').hidden=active;panel.hidden=!active
  $('[data-jump]').hidden=active
  $('[data-explore-mode]').setAttribute('aria-pressed',String(!active))
  $('[data-practice]').setAttribute('aria-pressed',String(active))
  canvas.setAttribute('aria-label',active?state().label+'. Use arrow keys to aim in Locate, Space to choose, use the Zoom slider. Escape exits Identify.':original)
  $('.guide').textContent=active?'Drag to pan · Use the Zoom slider · Changing view ends this item':state().landmarks?'Tap a feature · Zoom for detail · Use the directory for hidden landmarks':state().joints?'Tap a joint · Cyan shows participants · Ring shows approximate region':$('.guide').dataset.explore
 }
 $('.guide').dataset.explore=$('.guide').textContent
 function leave(){
  if(!active)return
  epoch++;controller?.abort();active=false;q=null;pool=[];shown=false;available=false;options=[];clear();display()
  $('.brief').hidden=true;$('.brief').textContent='';$('.explanation').textContent=''
  $('.choices').replaceChildren();hint.textContent='';$('.note').textContent='';$('.outcome').textContent=''
 }
 function exit(){
  leave();reset(state().initial,false);announce('Practice ended. Explore restored.');$('[data-explore-mode]').focus()
 }
 function showPrompt(){
  $('.task').hidden=false;$('.result').hidden=true;$('.choices').replaceChildren();$('.outcome').textContent=''
  $('.explanation').textContent=''
  for(const b of panel.querySelectorAll('[data-form]'))b.setAttribute('aria-pressed',String(b.dataset.form===form))
  hint.textContent=form==='locate'?'Select the '+q.item.label.toLowerCase()+' on the '+q.a.side+' side.':'Which '+q.a.side+' bone or segment is marked?'
  const joint=q.a.kind==='joint'
  $('.method').textContent=form==='locate'?'Tap a bone or aim with the arrow keys and press Space.':'Choose the structure at the dot. It marks a visible bone surface only.'
  if(joint){
   hint.textContent=form==='locate'?'Locate '+q.item.label+' on the '+q.a.side+' '+(state().arm?state().label.toLowerCase():'hand')+'.':'Which '+q.a.side+' joint is marked?'
   $('.method').textContent=form==='locate'?'Choose where the two bones meet. Use arrows and Space for keyboard selection.':'Name the joint indicated by the ring between bone ends.'
  }
  if(state().landmarks){
   hint.textContent=form==='locate'?'Locate '+q.item.label+' on the '+q.a.side+' '+(state().arm?state().label.toLowerCase():'hand')+'.':'Which '+q.a.side+' landmark is indicated?'
   $('.method').textContent=form==='locate'?'Tap a dot or feature. Use arrows to aim and Space to choose.':'Choose the feature indicated by the dot or cyan highlight.'
  }
  $('.scope').textContent=retry?'Assisted retry · Unscored':'Practice · Unscored'
  $('.brief').textContent=hint.textContent
  $('.choices').hidden=form!=='name'
  if(form==='name'){
   const others=(joint||state().landmarks?pool.map(t=>t.item):state().data.items).filter(i=>i.id!==q.item.id)
   const peers=others.filter(i=>i.group===q.item.group)
   const source=peers.length>=3?peers:others
   const pos=Math.floor(Math.random()*source.length)
   const distractors=others.length<=3?others:peers.length<3?[...peers,...others.filter(i=>i.group!==q.item.group).slice(0,3-peers.length)]:[0,1,2].map(i=>source[(pos+i)%source.length])
   options=[q.item,...distractors].sort((a,b)=>a.label.localeCompare(b.label))
   for(const [i,o] of options.entries()){
    const b=document.createElement('button')
    b.dataset.option=i;b.textContent=o.label;b.setAttribute('aria-pressed','false');$('.choices').append(b)
   }
  }
  status('')
 }
 function begin(again=false){
  if(!active||!pool.length)return
  epoch++;clear();available=null;shown=false;signature=null;retry=again
  q=pool[index%pool.length];showPrompt();reset(q.a.view,true)
  $('.brief').hidden=false
  if(root.clientWidth<870){canvas.focus({preventScroll:true});$('.brief').scrollIntoView({block:'start'});announce(hint.textContent)}
  else hint.focus({preventScroll:true})
 }
 async function enter(){
  const {data,meshes,side,pending,enabled}=state()
  if(pending||!enabled)return
  const stamp=++epoch;active=true;form='locate';index=0;controller=new AbortController()
  display();$('.task').hidden=$('.result').hidden=true;$('.brief').hidden=true;reset(state().initial,true)
  $('.scope').textContent='Practice · Unscored';status('Checking practice views…')
  try{
   pool=[]
   if(state().landmarks)pool=state().targets.filter(t=>t.item.status==='technical-only')
   else if(state().joints)pool=state().targets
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
   const single=!!state().data.revision&&pool.length===1
   $('[data-form="name"]').disabled=single
   if(single)form='locate'
   // Mix the next run without making the view or option order signal the answer.
   for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
   }
   index=0;begin()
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
  const pos=s.landmarks?landmarkPosition(q,s,true):s.joints?jointPosition(q,s):project(q,s)
  if(pos&&[...root.querySelectorAll('.badge,.orient')].some(el=>{
   const b=el.getBoundingClientRect(),x=box.x+box.width*pos[0],y=box.y+box.height*pos[1]
   return x>b.left-10&&x<b.right+10&&y>b.top-10&&y<b.bottom+10
  }))pos.length=0
  const ok=!!pos?.length
  if(!ok){clear();if(available!==false)status('Target unavailable in this framing. Fit view or skip this item.')}
  else{
   if(available===false)status('View restored. Try again.')
   if(form==='name')mark(pos)
  }
  if(s.landmarks&&form==='name'&&q.a.contours){
   pin.hidden=true
   if(ok!==available)redraw()
  }
  available=ok
  for(const b of panel.querySelectorAll('[data-option]'))b.disabled=!ok
 }
 function pick(x,y){
  if(!active||shown||!available||form!=='locate')return
  const s=state(),res=s.landmarks?landmarkPick(x,y,s,true):s.joints?jointPick(x,y,s):s.gpu.region(x,y,1),r=canvas.getBoundingClientRect()
  clear()
  if(!res.id&&s.landmarks){status(res.status==='ambiguous'?'Ambiguous edge. Choose again.':'No supported landmark here. Zoom in or choose again.');return}
  if(!res.id&&s.joints){status(res.status==='ambiguous'?'Ambiguous edge. Choose closer to the joint center.':'No supported meeting of bone ends here. Choose again.');return}
  if(!res.id){status(res.status==='empty'?'Empty space. Select a visible bone.':'Ambiguous edge. Select farther inside one bone.');return}
  aim=res.pos||[(x-r.x)/r.width,(y-r.y)/r.height];mark(aim)
  respond(res.id)
 }
 function respond(id){
  if(!q||shown||!available)return
  const s=state()
  const choice=(s.joints||s.landmarks?pool.map(t=>t.item):s.data.items).find(i=>i.id===id)
  if(!choice)return
  if(id===q.item.id){finish(false);return}
  answer=id
  if(form==='name'){
   for(const button of panel.querySelectorAll('[data-option]')){
    button.setAttribute('aria-pressed',String(options[Number(button.dataset.option)].id===id))
   }
  }else redraw()
  status('You chose '+choice.label+'. Try again.')
 }
 function finish(help){
  if(!q||shown)return
  const item=q.item,s=state()
  shown=true;answer=null;aim=null;pin.hidden=true;$('.task').hidden=true;$('.result').hidden=false
  const outcome=help?'Answer shown':'Correct'
  $('.outcome').textContent=outcome+' · '+item.label
  $('.explanation').textContent=cap(q.a.side)+' · '+s.describe(item)
  $('.note').textContent=''
  $('.brief').textContent=$('.outcome').textContent
  if(help&&!available)reset(q.a.view,true)
  reveal(item.id)
  announce($('.outcome').textContent+'. '+$('.explanation').textContent)
  $('.outcome').focus({preventScroll:true})
  if(root.clientWidth<870)canvas.scrollIntoView({block:'start'})
 }
 function click(b){
  const k=b.dataset
  if('exploreMode' in k){if(active)exit();return true}
  if('practice' in k){if(!active)enter();return true}
  if(!active)return false
  if('reading' in k){exit();$('input[type=search]').focus();announce('Explore the directory and inspector as a text alternative. No responses are recorded.');return true}
  if('reset' in k||k.view){exit();return 'reset' in k}
  if(!q)return true
  if(k.form){
   if(k.form!==form){form=k.form;index=(index+1)%pool.length;begin()}
   return true
  }
  if(('next' in k&&shown)||('skip' in k&&!shown)){index=(index+1)%pool.length;begin();return true}
  if('again' in k&&shown){begin(true);return true}
  if('assist' in k){finish(true);return true}
  if('option' in k&&form==='name'&&!shown&&available&&b.isConnected){
   respond(options[Number(k.option)].id);return true
  }
  return !('step' in k||'fit' in k)
 }
 function key(e){
  if(!active)return false
  if(e.key==='Escape'||(e.target===canvas&&e.key==='Home')){exit();return true}
  if(e.target!==canvas||form!=='locate'||shown||!available||e.shiftKey)return false
  const r=canvas.getBoundingClientRect()
  if(e.key===' '||e.key==='Enter'){if(aim&&!e.repeat)pick(r.x+r.width*aim[0],r.y+r.height*aim[1]);return true}
  const offset={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!offset)return false
  const prev=aim||[.5,.5];clear()
  aim=prev.map((v,i)=>Math.max(.01,Math.min(.99,v+offset[i]*(e.altKey?1:8)/(i?r.height:r.width))))
  mark(aim);return true
 }
 // A pending Locate choice is independent of the point marker and the submitted reveal.
 return {leave,refresh,pick,click,key,
  get locating(){return active&&form==='locate'&&!shown},
  get indication(){return active&&form==='name'&&!shown&&available&&q?.a.contours?q.item.id:null},
  get pendingChoice(){return active&&form==='locate'&&!shown?answer:null},
  get active(){return active},get epoch(){return epoch}}
}
