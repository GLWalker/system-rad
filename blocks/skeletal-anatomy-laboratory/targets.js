import {cross,dot,unit} from './renderer.js'
const check=b=>{if(!b)throw Error('Unverified attachment')}
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
const equal=(a,b)=>vector(a)&&vector(b)&&a.every((v,i)=>Math.abs(v-b[i])<1e-7)
const diff=(a,b)=>a.map((v,i)=>v-b[i])
const vertex=(m,i)=>Array.from(m.v.slice(i*3,i*3+3))
function triangle(m,t){
 check(Number.isInteger(t)&&t>=0&&t*3+2<m.f.length)
 const v=Array.from(m.f.slice(t*3,t*3+3),i=>vertex(m,i))
 check(v.every(vector))
 const normal=cross(diff(v[1],v[0]),diff(v[2],v[0]))
 check(Math.hypot(...normal)>1e-13)
 return {v,normal:unit(normal)}
}
// Independent trusted context, including the reviewed parent or dedicated joint geometry.
export function attach(a,b,m){
 check(a.version===1&&a.frame==='frame.gltf'&&a.pose==='retained.1'&&a.rule==='opaque-interior.1')
 for(const k of ['kind','target','parent','side','revision','sha','node','mesh','primitive','topology','frame','pose','view','rule','evidence','review'])
  check(b[k]!=null&&a[k]===b[k])
 check(m.id===a.parent&&a.uncertainty?.length>0&&a.evidence.length>0)
 check(['bone','landmark','surface','joint'].includes(a.kind))
 if(a.kind==='bone')check(a.target===a.parent&&a.shape==='point')
 else check(a.review==='reviewed-spatial'&&a.target!==a.parent)
 if(a.kind==='joint')check(b.dedicated===true&&b.participants.length>=2&&JSON.stringify(a.participants)===JSON.stringify(b.participants))
 if(a.shape==='patch'){
  check(a.kind!=='bone'&&a.boundary&&a.boundary===b.boundary&&a.faces.length>0&&new Set(a.faces).size===a.faces.length)
  check(JSON.stringify(a.faces)===JSON.stringify(b.faces))
  for(const t of a.faces)triangle(m,t)
  return {contains:t=>a.faces.includes(t)}
 }
 check(a.shape==='point'&&a.kind!=='surface')
 const {v,normal}=triangle(m,a.triangle),w=a.weights
 check(vector(w)&&w.every(x=>x>=0&&x<=1)&&Math.abs(w[0]+w[1]+w[2]-1)<1e-9&&equal(normal,a.normal))
 const p=[0,1,2].map(j=>w.reduce((s,x,i)=>s+x*v[i][j],0))
 check(equal(a.lps,[1000*p[0],-1000*p[2],1000*p[1]]))
 check(equal(p,[a.lps[0]/1000,a.lps[2]/1000,-a.lps[1]/1000]))
 return p
}
export function resolve(a,data,meshes){
 const item=data.items.find(i=>i.id===a.target),mesh=meshes.find(i=>i.id===a.parent)
 check(item&&mesh&&['palmar','dorsal'].includes(a.view))
 const b={...item,kind:'bone',target:item.id,parent:item.id,side:data.side,frame:'frame.gltf',pose:'retained.1',view:a.view,rule:'opaque-interior.1',evidence:'m4-depth.1/'+item.topology+'/'+a.view,review:'technical-only'}
 return {a,item,mesh,p:attach(a,b,mesh)}
}
// A matching part ID alone does not exclude occlusion by a nearer face of the same part.
export function front(m,p,eye){
 const {v,f}=m
 for(let i=0;i<f.length;i+=3){
  const a=vertex(m,f[i]),u=diff(vertex(m,f[i+1]),a),w=diff(vertex(m,f[i+2]),a)
  const h=cross(eye,w),det=dot(u,h)
  if(Math.abs(det)<1e-14)continue
  const s=diff(p,a),x=dot(s,h)/det
  if(x<0||x>1)continue
  const q=cross(s,u),y=dot(eye,q)/det
  if(y>=0&&x+y<=1&&dot(w,q)/det>1e-7)return false
 }
 return true
}
export function project(t,{matrix,cam,canvas,gpu,side,view,solo,enabled}){
 if(!enabled||side!==t.a.side||view!==t.a.view||cam.rotated||solo||!matrix)return null
 const [u,v,z]=matrix.map(row=>dot(row,t.p)+row[3])
 if(![u,v,z].every(n=>Math.abs(n)<1))return null
 const fx=(1+u)/2,fy=(1-v)/2,box=canvas.getBoundingClientRect()
 const x=fx*box.width,y=fy*box.height
 if(Math.min(x,y,box.width-x,box.height-y)<12||Math.abs(dot(cam.e,t.a.normal))<.35)return null
 if(!front(t.mesh,t.p,cam.e)||gpu.region(box.left+x,box.top+y,2.5).id!==t.item.id)return null
 return [fx,fy]
}

// These centroids locate an instructional region between two independently bound
// bone ends. They never qualify a joint surface, landmark or physical space.
export function jointTargets(registry,data,meshes){
 check(registry.version===1&&registry.side===data.side&&registry.revision==='trial.1')
 const targets=[]
 for(const item of registry.items){
  if(item.status!=='technical-only')continue
  const a=item.attachment
  check(item.scope==='individual'&&item.participants.length===2&&new Set(item.participants).size===2)
  check(a.rule==='opposed-ends.1'&&a.frame==='frame.gltf'&&a.pose==='retained.1'&&a.anchors.length===2)
  check(item.views.length&&item.views.every(v=>v==='dorsal'||v==='palmar'))
  const ends=a.anchors.map(({parent,vertices,topology},i)=>{
   const bone=data.items.find(b=>b.id===parent),mesh=meshes.find(m=>m.id===parent)
   check(parent===item.participants[i]&&mesh&&bone&&bone.topology===topology)
   check(bone.sha===registry.sha&&bone.revision===registry.revision)
   check(vertices.length>=5&&new Set(vertices).size===vertices.length)
   const center=[0,0,0]
   for(const n of vertices){
    check(Number.isInteger(n)&&n>=0&&3*n+2<mesh.v.length)
    for(let k=0;k<3;k++)center[k]+=mesh.v[3*n+k]/vertices.length
   }
   check(vector(center))
   return center
  })
  const p=ends[0].map((v,i)=>(v+ends[1][i])/2)
  targets.push({item,p,a:{side:data.side,kind:'joint',view:item.views[targets.length%item.views.length]}})
 }
 return targets
}

function footprint(t,s){
 if(!s.enabled||s.cam.rotated||!s.matrix||s.side!==t.a.side||!t.item.views.includes(s.view))return null
 const [u,v,z]=s.matrix.map(row=>dot(row,t.p)+row[3])
 if(![u,v,z].every(n=>Math.abs(n)<1))return null
 const {width,height}=s.canvas.getBoundingClientRect(),x=(1+u)*width/2,y=(1-v)*height/2
 const scale=Math.hypot(...s.matrix[1].slice(0,3))*height/2
 const r=Math.min(15,scale*.005)
 if(r<4||Math.min(x,y,width-x,height-y)<Math.max(12,r))return null
 return {x,y,r,t}
}
export function jointPosition(t,s){
 const f=footprint(t,s)
 if(!f||!s.gpu.interfaceVisible(f.x,f.y,f.r,t.item.participants))return null
 const box=s.canvas.getBoundingClientRect()
 return [f.x/box.width,f.y/box.height]
}
export function jointPick(x,y,s){
 const box=s.canvas.getBoundingClientRect(),matches=[]
 for(const t of s.targets){
  const f=footprint(t,s)
  if(!f)continue
  const distance=Math.hypot(x-box.left-f.x,y-box.top-f.y)
  if(distance<=f.r+2)matches.push({t,distance,r:f.r})
 }
 if(!matches.length)return {status:'unsupported'}
 const {t,distance,r}=matches[0]
 if(matches.length!==1||distance>r)return {status:'ambiguous'}
 const pos=jointPosition(t,s)
 return pos?{id:t.item.id,pos}:{status:'unsupported'}
}
