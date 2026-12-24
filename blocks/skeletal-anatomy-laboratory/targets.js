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
