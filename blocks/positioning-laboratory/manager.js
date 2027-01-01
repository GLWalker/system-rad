import {desk} from './desk.js?ver=1.2'
const root=document.querySelector('#sr-manager'),main=root.querySelector('#sr-editor')
const query=new URLSearchParams(location.search),base='admin.php?page=sr-positioning'
let id=query.get('method'),dirty=false,hasDefaults=false,record,rev=0,permissions={},urls={},history=[],active='General',slot=0,film=0
const message=text=>root.querySelector('#sr-message').textContent=text
const changed=()=>{dirty=true;message('Unsaved changes')}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
window.addEventListener('unhandledrejection',e=>message(e.reason.message))
function node(parent,tag,text='',props={}){
 const el=document.createElement(tag)
 el.textContent=text;Object.assign(el,props);parent.append(el);return el
}
const div=(p,className='')=>node(p,'div','',{className})
const button=(p,name,onclick,primary=false)=>node(p,'button',name,{onclick,type:'button',className:'button'+(primary?' button-primary':'')})
const link=(p,text,href)=>node(p,'a',text,{href,className:'button'})
async function api(op,params={},file){
 const body=new FormData()
 body.append('action','sr_position');body.append('token',root.dataset.token)
 body.append('request',JSON.stringify({op,id,...params}))
 if(file)body.append('package',file)
 const res=await fetch(window.ajaxurl,{method:'POST',body})
 if(op==='export'&&res.ok){
  const blob=await res.blob()
  if(params.backup&&(blob.type!=='application/zip'||await blob.slice(-22,-18).text()!=='PK\x05\x06'))throw Error('Incomplete backup. Restore cancelled.')
  const url=URL.createObjectURL(blob)
  const name=params.backup?'positioning-private-before-restore-'+new Date().toISOString().replace(/[:.]/g,'-'):('positioning-'+params.type)
  const a=node(main,'a','',{href:url,download:name+'.zip'})
  a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  message(params.type+' package ready · '+(blob.size/1048576).toFixed(1)+' MB');return
 }
 if(res.status===413)throw Error('The package exceeds this site’s request limit.')
 const result=await res.json()
 if(!result.success)throw Error(result.data||'Request failed. Refresh and check your permissions.')
 return result.data
}
function input(p,label,obj,key,type='text',fn=changed){
 const l=node(p,'label',label)
 const el=node(l,type==='area'?'textarea':'input')
 if(type!=='area')el.type=type
 if(type==='checkbox'){el.checked=!!obj[key];l.prepend(el)}
 else el.value=obj[key]??''
 if(type==='number')el.step='any'
 el.oninput=()=>{obj[key]=type==='checkbox'?el.checked:type==='number'?(el.value===''?null:el.valueAsNumber):el.value;fn(obj[key])}
 return el
}
function select(p,label,items,value,fn){
 const el=node(node(p,'label',label),'select')
 el.setAttribute('aria-label',label)
 for(const x of items){
  const [v,title]=Array.isArray(x)?x:[x,x]
  node(el,'option',title,{value:v})
 }
 el.value=value;el.onchange=()=>fn(el.value);return el
}
function preview(key){
 if(dirty)return message('Save a draft before previewing changes.')
 const tab=window.open('about:blank')
 api('preview',{id:key}).then(url=>tab.location.replace(url)).catch(e=>{tab.close();message(e.message)})
}
async function list(){
 const rows=await api('list')
 message(rows.length+' methods · Draft changes remain private until published.')
 const bar=div(main,'bar')
 link(bar,'Add projection',base+'&method=new')
 button(bar,'Import & export',()=>packages(rows))
 button(bar,'Import Instructions',()=>instructions())
 button(bar,'Import Technical References',()=>instructions(true))
 const filters=div(main,'fields'),state={}
 input(filters,'Find method',state,'text','search',show)
 for(const k of ['division','region','stage']){
  select(filters,k[0].toUpperCase()+k.slice(1),[['','All'],...new Set(rows.map(r=>r[k]))],'',v=>{state[k]=v;show()})
 }
 const table=node(main,'table','',{className:'widefat striped'})
 const head=node(node(table,'thead'),'tr')
 for(const name of ['ID','Projection','Division','Region','Status','Setups / films','Actions'])node(head,'th',name)
 const body=node(table,'tbody')
 function show(){
  body.replaceChildren()
  for(const r of rows.sort((a,b)=>a.sort-b.sort)){
   if(![r.id,r.title].join(' ').toLowerCase().includes((state.text||'').toLowerCase())||['division','region','stage'].some(k=>state[k]&&r[k]!==state[k]))continue
   const tr=node(body,'tr')
   for(const v of [r.id,r.title,r.division,r.region,r.stage,r.images+' / '+r.films+(r.pending?' · '+r.pending+' pending':'')])node(tr,'td',v)
   const actions=node(tr,'td')
   link(actions,'Edit',base+'&method='+r.id)
   button(actions,'Preview',()=>preview(r.id))
  }
 }
 show()
}
async function restoreDefaults(control,bases,all=false,publish=false){
 if(dirty)return message('Save your draft before restoring defaults.')
 const target=all?'all '+Object.keys(bases).length+' bundled projections':id
 if(!confirm(publish?'Restore and publish '+target+' now? A private backup downloads first. Current drafts and publications will be superseded. History and custom projections remain available.':'Restore '+target+' as drafts? A private backup will download first. Keep it offline. Published content, revision history and Media Library files will remain unchanged.'))return
 control.disabled=true
 main.inert=true
 try{
  message('Preparing private backup…')
  await api('export',{type:'Private',backup:true})
  message('Restoring defaults…')
  const count=await api(publish?'defaults-publish':all?'defaults-all':'defaults',{bases,confirmed:true})
  if(!all){
   slot=film=0;scope='';receipt=[]
   await openRecord()
  }
  message(publish?'Restored and published '+count+' projections.':'Defaults restored for '+count+' projection'+(count===1?'':'s')+'. Review drafts before publishing.')
 }catch(e){control.disabled=false;message(e.message)}
 finally{main.inert=false}
}
function instructions(technical=false){
 const op=technical?'technical-import':'instructions'
 main.replaceChildren();link(main,'Methods',base)
 node(main,'h2',technical?'Import Technical References':'Import Instructions')
 message('Choose one or two version 1 files to preview.')
 node(main,'p',technical?'Choose a wsfive.positioning.technical file. Missing items are selected by default. Select replacements individually.':'Only selected general instructions change. Technical factors and illustration overrides stay unchanged. Keep the source files with the receipt.')
 const file=node(node(main,'label','Instruction JSON '),'input','',{type:'file',multiple:true,accept:'.json,application/json'})
 const results=div(main)
 file.onchange=async()=>{
  results.replaceChildren()
  const sources=[...file.files]
  if(!sources.length)return
  if(sources.length>2||sources.some(f=>f.size>131072))return message('Choose up to two JSON files of at most 128 KiB each.')
  file.disabled=true
  try{
   const files=await Promise.all(sources.map(async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())))
   const {proof,records}=await api(op,{files})
   const checks=[],bar=div(results,'bar'),count=node(bar,'span')
   const all=button(bar,'Select all changes',()=>{
    const select=checks.some(c=>!c.checked&&!c.replaceExisting)
    for(const el of checks)el.checked=select&&!el.replaceExisting
    refresh()
   })
   const apply=button(bar,'Create drafts',async()=>{
    const selected={}
    for(const el of checks)if(el.checked)(selected[el.dataset.projection]??=[]).push(el.value)
    file.disabled=apply.disabled=all.disabled=true
    for(const el of checks)el.disabled=true
    try{
     const saved=await api(op,{files,proof,selected})
     results.replaceChildren()
     message(Object.keys(saved.records).length+' drafts saved. Publications unchanged.')
     const receipt=JSON.stringify(saved,null,2)
     node(results,'a','Download import receipt',{href:'data:application/json;charset=utf-8,'+encodeURIComponent(receipt),download:op+'-receipt.json',className:'button'})
     for(const [key,item] of Object.entries(saved.records)){
      const row=div(results,'bar')
      link(row,key+' · draft '+item.draft,base+'&method='+key)
      node(row,'span',item.fields.join(', '))
     }
    }catch(e){results.replaceChildren();message(e.message)}
    finally{file.disabled=false;file.value=''}
   },true)
   function refresh(){
    const n=checks.filter(c=>c.checked).length
    apply.disabled=!n;all.disabled=!checks.length
    all.textContent=checks.some(c=>!c.checked&&!c.replaceExisting)?(technical?'Select missing':'Select all changes'):'Clear selection'
    count.textContent=n+' of '+checks.length+' changes selected'
   }
   let total=0
   for(const [key,entry] of Object.entries(records)){
    const section=node(results,'details')
    total+=entry.rows.length
    node(section,'summary',key+' · '+entry.title+' · revision '+entry.base+' · '+entry.rows.length+' fields')
    const table=node(section,'table','',{className:'widefat striped'})
    const head=node(node(table,'thead'),'tr')
    for(const name of ['Item','Current','Incoming','Decision'])node(head,'th',name)
    const body=node(table,'tbody')
    for(const {key:field,before,parts,status,overrides} of entry.rows){
     const tr=node(body,'tr'),label=groups.Positioning[field]||groups.Technical[field]||groups.Evaluation[field]||parts.label
     node(tr,'th',label,{scope:'row'})
     for(const value of [before,parts]){
      const td=node(tr,'td')
      if(Array.isArray(value))td.textContent=text(value)||'—'
      else{
       node(td,'p',[value.label,value.source,value.variant,value.sid,value.ir,value.grid,value.context].filter(Boolean).join(' · '))
       const range=(a,b)=>a===b?a:a+'–'+b
       for(const r of value.rows){
        const name=value.type==='category'?r[0]:r[0]+' · '+r[1]+' cm'
        const kv=value.type==='category'?range(r[1],r[2]):r[2]
        const mas=value.type==='category'?range(r[3],r[4]):r[3]
        node(td,'div',name+' · '+kv+' '+(value.voltageUnit||'kVp')+' · '+mas+' mAs')
       }
      }
     }
     const cell=node(tr,'td')
     if(status==='Changed'||status==='Replace'){
      const el=node(node(cell,'label',(status==='Replace'?' Replace ':' Update ')+field),'input','',{type:'checkbox',value:field})
      el.replaceExisting=status==='Replace';el.checked=technical&&!el.replaceExisting;el.dataset.projection=key;el.onchange=refresh;checks.push(el)
      if(Array.isArray(parts)&&text(before)===text(parts))node(cell,'p','Same wording, different measurement or text structure.')
     }else node(cell,'span',status)
     if(overrides.length)node(cell,'p','Overrides retained · '+overrides.join(', '))
    }
   }
   refresh()
   message(Object.keys(records).length+' projections · '+total+' fields · '+(checks.length?'Review before creating drafts.':'No eligible changes. No draft created.'))
  }catch(e){file.value='';message(e.message)}
  finally{file.disabled=false}
 }
}
function packages(rows){
 main.replaceChildren();link(main,'Methods',base)
 node(main,'h2','Export datasets')
 node(main,'p','Portable includes published records and cleared images. Private includes revisions and evidence. Keep it offline with the original site media and restricted source archive.')
 const bar=div(main,'bar')
 for(const kind of ['Portable','Private'])button(bar,kind+' ZIP',()=>{message('Preparing download…');return api('export',{type:kind})})
 const bases=Object.fromEntries(rows.filter(r=>r.defaultBase).map(r=>[r.id,r.defaultBase]))
 if(Object.keys(bases).length){
  const reset=button(bar,'Restore All Defaults',()=>restoreDefaults(reset,bases,true))
  const publish=button(bar,'Restore and publish all defaults',()=>restoreDefaults(publish,bases,true,true))
  node(main,'p','Restore All Defaults creates drafts. Restore and publish replaces the active bundled projections immediately. Both preserve history and custom projections.')
 }
 node(main,'h2','Import into drafts')
 node(main,'p','Choose a portable ZIP or legacy Desk registry. Merge keeps current fields and adds missing content. Replace creates a new draft. Nothing publishes here.')
 const file=node(main,'input','',{type:'file',accept:'.zip,.json'})
 const results=div(main)
 file.onchange=async()=>{
  results.replaceChildren()
  const source=file.files[0],report=await api('import',{},source),choices={}
  message('Dry run · '+report.rows.length+' methods. No changes made.')
  const submit=button(results,'Apply selected drafts',async()=>{
   const out=await api('import',{choices,hash:report.hash},source)
   submit.disabled=true;message(out.count+' draft revisions added')
  },true)
  const fields=div(results,'fields')
  for(const r of report.rows){
   choices[r.id]={base:r.base,mode:'skip'}
   select(fields,r.id+' · '+r.status,['skip','merge','replace'],'skip',v=>choices[r.id].mode=v)
  }
 }
}
const groups={
 Positioning:{purpose:'Clinical purpose',safety:'Safety',patient:'Patient',part:'Part position',aid:'Support',rotation:'Rotation',target:'CR center',beam:'CR direction and angle',field:'Collimation',motion:'Breathing / motion',marker:'Marker',detail:'Other important details',cautions:'Cautions'},
 Technical:{sid:'SID',oid:'OID',ir:'IR size and orientation',grid:'Grid',aec:'AEC / EI / DI',dependencies:'Dependencies',alternatives:'Alternatives',exceptions:'Exceptions'},
 Evaluation:{profile:'In Profile',coverage:'Minimum anatomy',orientation:'Display convention',top:'Top',bottom:'Bottom',left:'Left',right:'Right',overlap:'Superimposed',clear:'Not superimposed',joints:'Joint spaces',anatomy:'Anatomy demonstrated',alignment:'Rotation and alignment',check:'Image evaluation',notes:'Other notes'}
}
function text(parts=[]){
 return parts.map(x=>typeof x==='string'?x:x.value+(x.max!=null?'–'+x.max:x.width2!=null?' × '+x.width2:'')+(x.unit==='°'?'':' ')+x.unit).join('')
}
let scope='',receipt=[],validationRun=0
const selected=()=>record.images.find(x=>x.id===scope)
const currentVariant=()=>record.reference.variants?.[scope]
function patchVariant(fn){
 const ref=record.reference
 const v=currentVariant()||{sha256:selected().sha256,facts:{}}
 if(Array.isArray(v.facts))v.facts={}
 fn(v)
 if(v.rows&&!Object.keys(v.rows).length)delete v.rows
 if(Object.keys(v.facts).length||v.rows)(ref.variants??={})[scope]=v
 else delete ref.variants?.[scope]
 changed()
}
function instructionScope(p){
 const variants=record.reference.variants||{}
 if(record.images.length<2&&!record.images.some(i=>variants[i.id])){scope='';remember()}
 else select(p,'Instruction scope',[['','General projection instructions'],...record.images.map((i,n)=>[i.id,'Illustration '+(n+1)+' — '+i.caption])],scope,v=>{
  scope=v
  if(v)slot=record.images.findIndex(x=>x.id===v)
  render()
 })
}
function facts(p,labels){
 const grid=div(p,'fields'),base=record.reference.facts
 for(const [k,label] of Object.entries(labels)){
  const cell=div(grid),shared=text(base[k])
  const field=input(cell,label,{v:text(currentVariant()?.facts[k]??base[k])},'v','area',raw=>{
   const value=raw.trim().replace(/\s+/g,' ')
   if(scope)patchVariant(v=>{
    if(value&&value!==shared)v.facts[k]=[value]
    else delete v.facts[k]
   })
   else{
    if(value)base[k]=[value];else delete base[k]
    changed()
   }
   refresh()
   if(active==='Technical')validateChart(p)
  })
  const status=scope&&node(cell,'small')
  const reset=scope&&button(cell,'Use default',()=>{field.value='';field.oninput();field.value=shared})
  function refresh(){
   if(!scope)return
   const own=!!currentVariant()?.facts[k]
   status.textContent=own?'Overridden ':'Inherited'
   reset.hidden=!own
  }
  field.onblur=()=>{if(scope&&!field.value.trim())field.value=shared}
  refresh()
 }
}
function clinical(p){
 const image=selected()||(record.images.length===1?record.images[0]:null)
 if(!image)return
 const key=image.id,meta=record.desk?.[key]||{}
 node(p,'h3','Setup-specific clinical settings')
 const fields=div(p,'fields')
 for(const [k,label] of Object.entries({method:'Named variant',angle:'Clinical angle (degrees)',axis:'Clinical axis',direction:'Clinical beam direction',notes:'Variant notes',evidence:'Variant reference'})){
  const raw=String(meta[k]??image[k]??'')
  const shown=['notes','evidence'].includes(k)?raw.split(/\s+·\s+/).filter(x=>!/(local page\s*#?\d+|migration|rollback|\.json)/i.test(x)).join(' · '):raw
  input(fields,label,{v:shown},'v','text',v=>{
   if(shown!==raw)(meta.originalReferences??={})[k]??=raw
   (record.desk??={})[key]=meta;meta[k]=v
   if(!['notes','evidence'].includes(k))image[k]=v
   changed()
  })
 }
}
async function validateChart(p){
 const run=++validationRun
 if(!record.reference.chart)return
 await new Promise(resolve=>setTimeout(resolve,220))
 if(run!==validationRun||!p.isConnected)return
 const warnings=await api('technique',{record:{reference:record.reference},scope})
 if(run!==validationRun||!p.isConnected)return
 for(const note of p.querySelectorAll('[data-warning]'))note.textContent=warnings.find(x=>x.row===note.dataset.warning)?.message||''
}
function protocols(p){
 const ref=record.reference
 const setups=[['','All illustrations'],...record.images.map(i=>[i.id,i.caption])]
 node(p,'h3','Technical exposure references')
 for(const [id,c] of Object.entries(ref.charts||{})){
  if(scope&&c.variant!==scope)continue
  const box=node(p,'details'),category=c.type==='category'
  box.open=true
  node(box,'summary',c.label||'New chart')
  if(category)node(box,'p','For a single value, enter the same minimum and maximum.')
  const fields=div(box,'fields')
  for(const [key,label] of Object.entries({label:'Title',source:'Source',sid:'SID',ir:'IR',grid:'Grid',context:'Equipment and method notes'}))
   input(fields,label,c,key,key==='context'?'area':'text')
  select(fields,'Applies to',setups,c.variant||'',v=>{c.variant=v;changed()})
  const unit=c.voltageUnit||'kVp'
  select(fields,'Source voltage unit',['kVp','kV'],unit,v=>{c.voltageUnit=v;changed();render()})
  const labels=category?['Patient category','Minimum '+unit,'Maximum '+unit,'Minimum mAs','Maximum mAs']:['Profile','Thickness (cm)',unit,'mAs']
  c.rows.forEach((row,n)=>{
   const line=div(box,'fields')
   labels.forEach((label,j)=>input(line,label,row,j,j>=(category?1:2)?'number':'text'))
   button(line,'Delete row',()=>{if(confirm('Remove this row?')){c.rows.splice(n,1);changed();render()}})
  })
  button(box,'Add row',()=>{c.rows.push(category?['',null,null,null,null]:['','',null,null]);changed();render()})
  button(box,'Delete chart',()=>{if(confirm('Remove this chart and its rows?')){delete ref.charts[id];changed();render()}})
 }
 for(const type of ['category','measured'])button(p,type==='category'?'Add patient category chart':'Add measured thickness chart',()=>{
  if(Array.isArray(ref.charts))ref.charts={}
  const charts=ref.charts??={}
  const rows=type==='category'?['Small Adult','Average Adult','Large Adult','Pediatric'].map(n=>[n,null,null,null,null]):[['','',null,null]]
  charts['chart-'+crypto.getRandomValues(new Uint32Array(3)).join('-')]={type,label:'',variant:scope,rows}
  changed();render()
 })
}
function technique(p){
 const ref=record.reference
 if(!ref.chart){
  if(!scope)button(p,'Add shared thickness chart with row overrides',()=>{ref.chart={label:'',rows:[],rowIds:[]};changed();render()})
  return
 }
 const c=ref.chart,patch=currentVariant()?.rows||{}
 const ids=c.rowIds||c.rows.map((_,i)=>'r'+i)
 const keys=['profile','cm','kvp','mas']
 if(scope)node(p,'p','Shared chart · '+(c.label||'Untitled'))
 else{
  const update=()=>{changed();validateChart(p)}
  input(p,'Chart title / source',c,'label','text',update)
  input(p,'Adjacent grid note with unconfirmed scope',c,'adjacentGridNote','checkbox',update)
 }
 function modify(key,fn){
  patchVariant(v=>{
   if(Array.isArray(v.rows))v.rows={}
   const rows=v.rows??={}
   const row=rows[key]??={}
   fn(row)
   if(!Object.keys(row).length)delete rows[key]
  })
  validateChart(p)
 }
 const entries=[...ids,...Object.keys(patch).filter(k=>patch[k].added&&!ids.includes(k))]
 entries.forEach((key,i)=>{
  const base=c.rows[i]||['','',null,null],own=patch[key]||{}
  const line=div(p,'line')
  line.dataset.row=key
  if(own.omit){
   node(line,'span','Row '+(i+1)+' omitted')
   button(line,'Use default',()=>{modify(key,r=>delete r.omit);render()})
   return
  }
  ;['Profile','Thickness (cm)','kVp','mAs'].forEach((name,j)=>{
   const cell=div(line),k=keys[j]
   const field=input(cell,name,{v:Object.hasOwn(own,k)?own[k]:base[j]},'v',j>1?'number':'text',value=>{
    if(scope){
     modify(key,row=>{if(!own.added&&value===base[j])delete row[k];else row[k]=value})
     state()
    }else{base[j]=value;changed();validateChart(p)}
   })
   const status=scope&&node(cell,'small')
   const reset=scope&&button(cell,'Use default',()=>{modify(key,r=>delete r[k]);field.value=base[j]??'';state()})
   function state(){
    if(!scope)return
    const present=Object.hasOwn(currentVariant()?.rows?.[key]||{},k)
    status.textContent=own.added?'Added':present?'Overridden':'Inherited'
    reset.hidden=!!own.added||!present
   }
   state()
  })
  button(line,scope&&!own.added?'Omit row':'Remove',()=>{
   if(scope)patchVariant(v=>{
    if(own.added)delete v.rows[key]
    else (v.rows??={})[key]={omit:true}
   })
   else{
    c.rowIds=ids;ids.splice(i,1);c.rows.splice(i,1)
    for(const v of Object.values(ref.variants||{}))delete v.rows?.[key]
    changed()
   }
   render()
  })
  node(p,'p','',{className:'sr-warning',role:'status'}).dataset.warning=key
 })
 button(p,'Add named profile',()=>{
  const key='p'+Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
  if(scope)modify(key,r=>r.added=true)
  else{c.rowIds=ids;ids.push(key);c.rows.push(['','',null,null]);changed()}
  render()
 })
 if(!scope)button(p,'Remove chart',()=>{if(confirm('Remove chart and its setup-specific rows from this draft?')){
  delete ref.chart;for(const v of Object.values(ref.variants||{}))delete v.rows
  changed();render()
 }})
 validateChart(p)
}
async function save(op,params={}){
 const snapshot=JSON.stringify(record)
 const {audit,...editorial}=record
 if(!record.region||!record.division)return message('Choose a division and matching region in General.')
 if(!id||!record.title?.trim())return message('Enter a permanent ID and projection title in General.')
 const scroll=window.scrollY
 const reply=await api(op,{base:rev,record:editorial,...params})
 const next=reply.rev??reply
 receipt=reply.warnings||[]
 if(snapshot!==JSON.stringify(record)){
  rev=next;message('Earlier changes saved. Save again for your latest edits.');return
 }
 dirty=false
 if(!rev){
  rev=next;remember();window.history.replaceState(null,'',base+'&method='+id)
 }
 await openRecord()
 window.scrollTo(0,scroll)
 message('Revision '+next+' · '+(op==='restore'?'restored as draft':op)+(reply.first?' · starts with '+reply.first:'')+(receipt.length?' · '+receipt.length+' pending or withheld':''))

}
async function openRecord(){
 const data=await api('open')
 if(!rev){
  const saved=JSON.parse(sessionStorage.getItem(tabKey())||'{}')
  active=saved.active||active;scope=saved.scope||''
  slot=saved.setup?data.record.images.findIndex(i=>i.id===saved.setup):saved.slot||0
  film=saved.filmId?(data.record.reference.films||[]).findIndex(i=>i.id===saved.filmId):saved.film||0
 }
 hasDefaults=data.hasDefaults
 record=data.record
 for(const [obj,k] of [[record,'desk'],[record,'evidence'],[record.reference,'facts'],[record.reference,'variants']]){
  if(Array.isArray(obj[k]))obj[k]={}
 }
 rev=data.rev;history=data.history;permissions=data.permissions||{};urls=data.urls||{}
 slot=Math.max(0,Math.min(slot,record.images.length-1))
 film=Math.max(0,Math.min(film,(record.reference.films?.length||1)-1))
 if(scope&&!selected())scope=''
 message(id+' · '+data.stage+' · revision '+rev+' · active publication '+(data.published||'none'))
 render()
}
let choices
const toolStates=new Map()
const tabKey=()=> 'sr-position-'+id
function remember(){
 if(!rev)return
 sessionStorage.setItem(tabKey(),JSON.stringify({active,scope,setup:record.images[slot]?.id,filmId:record.reference.films?.[film]?.id}))
}
function nextId(prefix){
 if(!prefix)return ''
 const ids=choices.used.filter(x=>x.id.match(/^[A-Z]+/)[0]===prefix)
 return prefix+String(1+Math.max(0,...ids.map(x=>Number(x.id.slice(prefix.length))))).padStart(2,'0')
}
function general(grid){
 const {catalog,used}=choices
 const group=Object.entries(catalog).find(([,v])=>v[0]===record.division)
 const options=Object.values(catalog).map(([name])=>name)
 select(grid,'Division',[['','Select division'],...options],record.division,name=>{
  if(name===record.division)return
  record.division=name;record.region=''
  if(!rev){
   const prefix=Object.keys(catalog).find(k=>catalog[k][0]===name)
   id=nextId(prefix)
   record.sort=10+Math.max(0,...used.map(x=>x.sort))
   if(!custom)record.title=''
  }
  changed();render()
 })
 const regions=Object.keys(group?.[1][1]||{})
 select(grid,'Region',[['','Select region'],...regions],record.region,name=>{
  record.region=name
  if(!rev&&!custom)record.title=suggestions()[0]||''
  changed();render()
 }).disabled=!group
 function suggestions(){
  const taken=new Set(used.filter(x=>x.region===record.region&&x.division===record.division).map(x=>x.title.trim().toLowerCase()))
  return (group?.[1][1][record.region]||[]).filter(title=>!taken.has(title.toLowerCase()))
 }
 input(grid,'Permanent ID',{id},'id','text',v=>{id=v.toUpperCase();changed()}).readOnly=!!rev
 if(!rev){
  const suggestionsList=suggestions()
  const picker=select(grid,'Suggested projection',[...suggestionsList,['','Custom title']],custom?'':record.title,v=>{
   custom=!v;record.title=v;changed();render()
   if(!v)main.querySelector('#method-title').focus()
  })
  picker.disabled=!record.region
 }
 const title=input(grid,'Projection title',record,'title','text',()=>{
  custom=true;changed()
  if(!rev)grid.querySelectorAll('select')[2].value=''
 })
 title.id='method-title'
 input(grid,'Sort order',record,'sort','number')
}
let custom=false
function credits(p,item,isFilm){
 const fields=div(p,'fields')
 for(const [k,label] of Object.entries({caption:'Caption',alt:'Alternative text',credit:'Credit / attribution',source:'Source URL'}))input(fields,label,item,k)
 const licenses=choices.licenses,unknown=Object.keys(licenses)[0],names=Object.keys(licenses)
 if(item.license&&!names.includes(item.license))names.push(item.license)
 const license=select(fields,'License',names,item.license||unknown,v=>{
  if(v===unknown)delete item.license
  else item.license=v
  if(!item.licenseUrl||Object.values(licenses).includes(item.licenseUrl)){
   if(licenses[v])item.licenseUrl=licenses[v]
   else delete item.licenseUrl
  }
  item.distributionHash=''
  distribution.checked=false
  details.value=item.licenseUrl||'';changed();status()
 })
 const details=input(fields,'License URL',item,'licenseUrl')
 if(isFilm)input(fields,'Image Limitations (optional)',item,'limit','area')
 const saved=permissions[item.id]||[]
 const enabled=Object.hasOwn(item,'websiteHash')?item.websiteHash===item.sha256:saved[0]?.[0]
 if(!enabled){
  const enable=button(fields,'Enable this image',()=>{
   item.websiteHash=item.sha256
   enable.remove();changed();status();license.focus()
  })
  enable.id='sr-site-permission'
 }
 const portable=Object.hasOwn(item,'distributionHash')?item.distributionHash===item.sha256:!!saved[1]?.[0]
 const distribution=input(fields,'Include in portable distribution',{v:portable},'v','checkbox',checked=>{
  item.distributionHash=checked?item.sha256:''
  changed()
 })
 license.id='sr-media-license'
 const note=node(p,'p','',{role:'status'})
 function status(){
  const custom=['Other license','Used with permission'].includes(item.license)
  const required=custom||item.license?.startsWith('CC BY')
  const url=x=>{try{return ['http:','https:'].includes(new URL(x).protocol)}catch{return false}}
  details.parentNode.hidden=!custom&&!(item.licenseUrl&&licenses[license.value]!==item.licenseUrl)
  const issues=[]
  if(item.libraryOnly||saved[0]?.[1]?.startsWith('Historical'))issues.push('Historical private-source match. Confirm rights for each use.')
  if(!enabled&&item.websiteHash!==item.sha256)issues.push('Previously withheld. Select Enable this image to include it when publishing.')
  if(!distribution.checked)issues.push('Excluded from portable distribution.')
  if(isFilm||item.managed||item.license||item.portable!==undefined){
   if(!Object.hasOwn(licenses,item.license)||license.value===unknown)issues.push('Choose the applicable license.')
   if(!item.credit?.trim())issues.push(required?'Enter the required credit or attribution.':'Add optional credit if available.')
   if(!url(item.source))issues.push(required?'Enter a valid HTTP or HTTPS source URL.':'Add an optional source URL if available.')
   if(custom&&!url(item.licenseUrl))issues.push('Provide the permission or license URL.')
  }
  note.textContent=issues.join(' ')
 }
 fields.addEventListener('input',status);status()
}

function media(p,isFilm){
 const ref=record.reference
 const items=isFilm?(ref.films??(ref.radiograph?[ref.radiograph]:[])):record.images
 const index=Math.min(isFilm?film:slot,items.length-1),current=items[index]
 const choose=i=>{if(isFilm)film=Math.max(0,i);else slot=Math.max(0,i);render()}
 function update(i){
  if(isFilm){delete ref.radiograph;ref.films=items}
  changed();choose(i)
 }
 function detach(x){
  if(isFilm)return
  for(const [cid,c] of Object.entries(ref.charts||{}))if(c.variant===x.id)delete ref.charts[cid]
  delete record.desk?.[x.id];delete ref.variants?.[x.id]
  if(scope===x.id)scope=''
  if(record.initial===x.id)delete record.initial
  for(const f of ref.films||[])if(f.variant===x.id)delete f.variant
 }
 function pick(replace,slotId){
  if(!rev)return message('Save the new method before attaching media.')
  const picker=wp.media({title:'Choose local artwork or de-identified radiographs',library:{type:'image'},multiple:!replace&&!slotId})
  picker.on('select',async()=>{
   const assets=await api('media',{kind:isFilm?'radiographs':'positioning',attachments:picker.state().get('selection').pluck('id')})
   for(const {image,url} of assets){
    image.websiteHash=image.sha256
    image.distributionHash=''
    if(slotId)image.id=slotId
    if(replace){
     if(current.sha256===image.sha256)return message('Identical image already attached.')
     image.id=current.id
     if(isFilm)image.variant=current.variant
     else{
      const keep=current.width===image.width&&current.height===image.height&&confirm('Matching dimensions. Keep geometry only if you verified matching anatomical registration. Cancel starts a new mapping.')
      if(keep)Object.assign(image,{layers:current.layers,defaults:current.defaults,collimation:current.collimation})
      else if(record.desk?.[key]){
       delete record.desk[key].fieldRotation;delete record.desk[key].collimation
      }
      if(ref.variants?.[key])ref.variants[key].sha256=image.sha256
     }
     items[index]=image
    }else items.push(image)
    urls[image.id]=url
   }
   update(replace?index:items.length-1)
  })
  picker.open()
 }
 const bar=div(p,'bar')
 button(bar,isFilm?'Add radiographs':'Add illustrations',()=>pick(false),true)
 if(!isFilm)for(const pending of record.audit?.slots||[]){
  if(items.some(item=>item.id===pending.id))continue
  const row=div(p,'bar')
  node(row,'span',pending.id+' · '+pending.status+' · '+(pending.caption||pending.title))
  if(pending.art)button(row,'Inspect bundled artwork',async()=>{
   const {image,url}=await api('slot',{slot:pending.id})
   if(!confirm('Attach this unverified illustration to the draft? Check the method, rights and geometry before publishing.'))return
   urls[image.id]=url;items.push(image);update(items.length-1)
  })
  button(row,'Choose artwork',()=>pick(false,pending.id))
 }
 if(!current){node(p,'p','No media attached.');return}
 select(bar,isFilm?'Radiograph':'Illustration',items.map((x,i)=>[i,(i+1)+' · '+x.caption]),index,v=>choose(+v))
 for(const [label,d] of [['Earlier',-1],['Later',1]])button(bar,label,()=>{
  items.splice(index+d,0,...items.splice(index,1));update(index+d)
 }).disabled=!items[index+d]
 button(bar,'Replace',()=>pick(true))
 button(bar,'Detach',()=>{if(confirm('Retire this association, its overrides and any setup-specific charts? Original files and prior revisions remain.')){detach(current);items.splice(index,1);update(0)}})
 const key=current.id
 node(p,'p',key+' · '+current.width+' × '+current.height)
 if(isFilm){
  node(p,'img','',{src:urls[key],alt:current.alt,className:'film'})
  select(p,'Related setup',[['','All illustrations'],...record.images.map(i=>[i.id,i.caption])],current.variant||'',v=>{current.variant=v;changed()})
 }else{
  const opts=div(p,'bar')
  for(const k of ['field','cr','marker']){
   input(opts,'Show '+(k==='cr'?'CR':k),{v:current.defaults?.[k]!==false},'v','checkbox',v=>{(current.defaults??={})[k]=v;changed()})
  }
  const toolKey=key+'-'+current.sha256
  if(!toolStates.has(toolKey))toolStates.set(toolKey,{})
  desk(div(p),current,urls[key],record.desk?.[key]??{collimation:current.collimation,method:current.method,axis:current.axis,angle:current.angle,direction:current.direction},meta=>{(record.desk??={})[key]=meta;changed()},toolStates.get(toolKey))
  button(p,'Edit illustration instructions',()=>{
   scope=key;active='Positioning';render();main.querySelector('.panel').scrollIntoView({block:'start'})
  })
 }
 credits(p,current,isFilm)
}
function render(){
 remember()
 main.replaceChildren()
 const bar=div(main,'bar actions')
 link(bar,'Methods',base)
 node(bar,'strong',id+' · '+record.title)
 button(bar,'Save Draft',()=>save('draft'))
 button(bar,'Preview',()=>preview(id)).disabled=!rev
 button(bar,'Publish Changes',()=>save('published'),true)
 const tabs=div(main,'bar')
 for(const tab of ['General',...Object.keys(groups),'Images & Geometry','Radiographs','Sources','Revisions']){
  button(tabs,tab,()=>{active=tab;render()},active===tab).setAttribute('aria-pressed',active===tab)
 }
 for(const notice of receipt){
  const row=div(main,'sr-warning')
  node(row,'span',(notice.scope||notice.media||'General')+' · '+notice.message+' ')
  button(row,notice.media?'Review media':'Review Technical',()=>{
   if(notice.media){
    const index=record.images.findIndex(i=>i.id===notice.media)
    if(index>=0){slot=index;active='Images & Geometry'}
    else{film=Math.max(0,record.reference.films?.findIndex(i=>i.id===notice.media)??0);active='Radiographs'}
   }else{scope=notice.scope;active='Technical'}
   render()
   if(notice.media){(main.querySelector('#sr-site-permission')||main.querySelector('#sr-media-license'))?.focus();return}
   const line=[...main.querySelectorAll('[data-row]')].find(x=>x.dataset.row===notice.row)
   ;(line?.querySelector('input')||main.querySelector('.panel input,.panel select'))?.focus()
  })
 }
 const p=div(main,'panel'),ref=record.reference
 if(active==='General'){
  const grid=div(p,'fields')
  general(grid)
  select(grid,'Initial illustration',[['','First available'],...record.images.map(x=>[x.id,x.caption])],record.initial||'',v=>{record.initial=v;changed()})

  if(rev){
   if(hasDefaults){
    const reset=button(p,'Restore Projection Defaults',()=>restoreDefaults(reset,{[id]:rev}))
   }
   button(p,'Duplicate as draft',async()=>{
    if(dirty)return message('Save changes before duplicating.')
    const prefix=Object.keys(choices.catalog).find(k=>choices.catalog[k][0]===record.division)
    const key=prompt('New permanent ID',nextId(prefix))?.toUpperCase()
    if(!key)return
    await api('draft',{id:key,base:0,record})
    location.href=base+'&method='+key
   })
   if(history[0].stage!=='archived')button(p,'Archive',()=>{if(!dirty&&confirm('Remove this method from published views?'))return save('archived');if(dirty)message('Save changes before archiving.')})
   else button(p,'Restore as draft',()=>save('restore',{rev}))
  }
 }else if(groups[active]){
  instructionScope(p)
  node(p,'p','Leave unknown fields blank. Record documented N/A explicitly. Reference techniques only.')
  facts(p,groups[active])
  if(active==='Positioning')clinical(p)
  if(active==='Technical'){technique(p);protocols(p)}
 }else if(active==='Images & Geometry'||active==='Radiographs')media(p,active==='Radiographs')
 else if(active==='Sources'){
  const e=record.evidence??={}
  select(p,'Method evidence',['unknown','documented N/A','supported','provisional','conflict','restricted'],e.status||'unknown',v=>{e.status=v;changed()})
  const grid=div(p,'fields')
  for(const [k,name] of Object.entries({positioning:'Positioning references',technique:'Technical references',evaluation:'Evaluation references',notes:'Research notes'})){
   const field=input(grid,name,e,k,'area')
   const sources=record.audit?.fields||[]
   const keys=groups[{positioning:'Positioning',technique:'Technical',evaluation:'Evaluation'}[k]]
   if(keys){
    const refs=[...new Set(sources.filter(row=>Object.hasOwn(keys,row.field)).map(row=>row.source).filter(Boolean))]
    if(refs.length){
     const detail=node(field.parentNode,'details')
     node(detail,'summary','Original references')
     node(detail,'small',refs.filter(x=>!/(migration|rollback|page\s*#?\d{5,}|\b960\d{3}\b)/i.test(x)).join(' · '))
    }
   }
  }
  const original=record.audit?.parity?.[0]
  if(original)node(p,'p',original.status)
  node(p,'p','Image attribution is edited alongside each illustration and radiograph. Original evidence is retained in the private backup.')
 }else{
  const diff=node(p,'pre')
  for(const item of history){
   const row=div(p,'bar')
   node(row,'strong','#'+item.rev+' · '+item.stage+' · '+item.created+' UTC · user '+item.actor)
   button(row,'Compare',async()=>{
    const past=(await api('open',{rev:item.rev})).record,changes=[]
    function compare(path,a,b){
     if(JSON.stringify(a)===JSON.stringify(b))return
     if(a&&b&&typeof a==='object'&&typeof b==='object')for(const k of new Set([...Object.keys(a),...Object.keys(b)]))compare(path+'.'+k,a[k],b[k])
     else changes.push(path+'   '+JSON.stringify(a)+' → '+JSON.stringify(b))
    }
    compare(id,past,record);diff.textContent=changes.join('\n')||'No differences'
   })
   button(row,'Restore as draft',()=>{if(!dirty||confirm('Discard unsaved edits?'))return save('restore',{rev:item.rev})})
  }
 }
}
if(id)choices=await api('choices')
if(!id)list()
else if(id==='new'){
 id='';record={title:'',region:'',division:'',sort:0,images:[],reference:{facts:{}}}
 message('Choose a division and region. Save before attaching images.');render()
}else openRecord()
