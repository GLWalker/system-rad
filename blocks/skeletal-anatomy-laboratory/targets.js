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
 const arm=item?.revision==='arm.1'
 check(item&&mesh&&(!data.revision||a.region===data.region)&&(data.views?data.views.includes(a.view):arm?a.view==='anterior':['palmar','dorsal'].includes(a.view)))
 const b={...item,kind:'bone',target:item.id,parent:item.id,side:data.side,frame:'frame.gltf',pose:'retained.1',view:a.view,rule:'opaque-interior.1',evidence:(data.views?'regional-depth.1/':arm?'arm-depth.1/':'m4-depth.1/')+item.topology+'/'+a.view,review:'technical-only'}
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
 if(!front(t.mesh,t.p,cam.e)||gpu.region(box.left+x,box.top+y,1).id!==t.item.id)return null
 return [fx,fy]
}

// These centroids locate an instructional region between two independently bound
// bone ends. They never qualify a joint surface, landmark or physical space.
export function jointTargets(registry,data,meshes){
 check((!data.revision||registry.region===data.region)&&registry.version===1&&registry.side===data.side&&registry.revision===(data.revision||(['elbow','forearm'].includes(data.region)?'arm.1':'trial.1')))
 const targets=[]
 for(const item of registry.items){
  if(item.status!=='technical-only')continue
  const a=item.attachment
  check(item.scope==='individual'&&item.participants.length===2&&new Set(item.participants).size===2)
  check(a.rule==='opposed-ends.1'&&a.frame==='frame.gltf'&&a.pose==='retained.1'&&a.anchors.length===2)
  check(item.views.length&&item.views.every(v=>data.views?data.views.includes(v):registry.revision==='arm.1'?v==='anterior':v==='dorsal'||v==='palmar'))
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
 const r=Math.min(15,scale*(t.item.small?.003:s.view==='anterior'?.006:.005))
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

// Teaching samples on the retained surface. The anchor is independent of any contour.
export function landmarkTargets(registry,data,meshes){
 check((!data.revision||registry.region===data.region)&&registry.version===1&&registry.side===data.side&&registry.revision===(data.revision||(['elbow','forearm'].includes(data.region)?'arm.1':'trial.1')))
 const targets=[]
 for(const item of registry.items){
  if(item.status==='held'){check(!item.attachment&&!item.views.length);continue}
  const a=item.attachment,b=data.items.find(i=>i.id===item.parent),mesh=meshes.find(m=>m.id===item.parent)
  check(b&&mesh&&item.id!==b.id&&b.sha===registry.sha&&b.revision===registry.revision&&a.topology===b.topology)
  check(a.frame==='frame.gltf'&&a.pose==='retained.1'&&(data.views||(registry.revision==='arm.1'?['anterior','posterior']:['dorsal','palmar','ulnar'])).includes(a.view))
  check(a.view!=='ulnar'||item.status==='explore')
  check(item.status==='technical-only'?item.views.length===1&&item.views[0]===a.view:item.status==='explore'&&!item.views.length)
  const {v,normal}=triangle(mesh,a.triangle),w=a.weights
  check(vector(w)&&w.every(n=>n>0)&&Math.abs(w.reduce((x,y)=>x+y)-1)<1e-9)
  const p=[0,1,2].map(j=>w.reduce((s,x,i)=>s+x*v[i][j],0))
  const c=a.contours
  if(c){
   check(['patch','curve'].includes(a.shape)&&vector(c.axis)&&Math.abs(dot(c.axis,c.axis)-1)<1e-6)
   check(c.levels.length===2&&c.levels.every(Number.isFinite)&&c.levels[0]<c.levels[1])
   check(margin(p,c)>0)
  }else check(a.shape==='point')
  targets.push({item,mesh,p,normal,a:{...a,side:data.side,kind:'landmark'}})
 }
 return targets
}
// The two level curves intersect the actual mesh. Units are millimetres.
function margin(p,{axis,levels}){
 const d=1000*dot(p,axis)
 return Math.min(d-levels[0],levels[1]-d)
}
export function landmarkPosition(t,s,practice=false){
 if(!s.enabled||!s.matrix||s.side!==t.a.side)return null
 if(practice&&(s.solo||s.ghost||s.cam.rotated||!t.item.views.includes(s.view)))return null
 const [u,v,z]=s.matrix.map(row=>dot(row,t.p)+row[3])
 if(![u,v,z].every(n=>Math.abs(n)<1)||Math.abs(dot(s.cam.e,t.normal))<.3)return null
 const box=s.canvas.getBoundingClientRect(),fx=(1+u)/2,fy=(1-v)/2
 const x=box.left+fx*box.width,y=box.top+fy*box.height
 if(Math.min(x-box.left,y-box.top,box.right-x,box.bottom-y)<10)return null
 if(s.covered(x,y)||s.gpu.region(x,y,1).id!==t.mesh.id||!front(t.mesh,t.p,s.cam.e))return null
 return [fx,fy]
}
// Recover the front triangle under an orthographic pick. A parent ID alone never selects a feature.
function surface(mesh,rows,x,y){
 const points=[]
 for(let i=0;i<mesh.v.length/3;i++){
  const p=vertex(mesh,i)
  points.push(rows.map(r=>dot(r,p)+r[3]))
 }
 let depth=Infinity,hit
 for(let i=0;i<mesh.f.length;i+=3){
  const ids=mesh.f.subarray(i,i+3),[a,b,c]=Array.from(ids,n=>points[n])
  const u=diff(b,a),v=diff(c,a),det=u[0]*v[1]-u[1]*v[0]
  if(Math.abs(det)<1e-14)continue
  const s=((x-a[0])*v[1]-(y-a[1])*v[0])/det,h=((y-a[1])*u[0]-(x-a[0])*u[1])/det
  const z=a[2]+s*u[2]+h*v[2]
  if(s<0||h<0||s+h>1||z>=depth)continue
  depth=z
  hit=[0,1,2].map(k=>ids.reduce((n,id,j)=>n+[1-s-h,s,h][j]*mesh.v[id*3+k],0))
 }
 return hit
}
// Uniform visible pins can be selected without identifying the expected answer.
// Keep the hit tolerance separate from both the rendered size and the anatomical extent.
export function pinPick(x,y,pins){
 const near=[]
 for(const {id,pos,u,v} of pins){
  const d=Math.hypot(u-x,v-y)
  if(d<=13)near.push({id,pos,d})
 }
 near.sort((a,b)=>a.d-b.d)
 if(!near.length||near[0].d>10)return null
 if(near[1]&&near[1].d-near[0].d<3)return {status:'ambiguous'}
 return near[0]
}
export function landmarkPick(x,y,s,practice=false){
 const miss={status:'unsupported'},edge={status:'ambiguous'}
 if(!s.enabled||s.covered(x,y))return miss
 if(s.pins?.length){
  const rect=s.canvas.getBoundingClientRect()
  const pick=pinPick(x-rect.left,y-rect.top,s.pins)
  if(pick)return pick
 }
 const hit=s.gpu.region(x,y,1)
 if(!hit.id)return hit.status==='ambiguous'?edge:miss
 const list=s.targets.filter(t=>t.mesh.id===hit.id)
 if(!list.length)return miss
 const b=s.canvas.getBoundingClientRect(),pos=[(x-b.left)/b.width,(y-b.top)/b.height]
 const p=surface(list[0].mesh,s.matrix,2*pos[0]-1,1-2*pos[1])
 if(!p)return miss
 const matches=[]
 for(const t of list){
  const c=t.a.contours
  if(practice||!c){
   if(!landmarkPosition(t,s,practice))continue
  }
  const d=c?margin(p,c):(practice?3:2)-1000*Math.hypot(...diff(p,t.p))
  if(d>=-.25)matches.push({t,d})
 }
 if(!matches.length)return miss
 if(matches.length!==1||matches[0].d<.25)return edge
 return {id:matches[0].t.item.id,pos}
}
