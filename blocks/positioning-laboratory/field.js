// A homography reconstructs the calibrated unit rectangle from the four saved
// corners. All ordinary edits operate on that rectangle in its own plane.
import {validField} from './overlay.js'
const sub=([a,b],[x,y])=>[a-x,b-y]
const cross=([x,y],[a,b])=>x*b-y*a
const mid=([x,y],[a,b])=>[(x+a)/2,(y+b)/2]
const fit=p=>p&&validField(p)&&p.every(q=>q.every(Number.isFinite))
export const edges=['Top','Right','Bottom','Left']
export function plane([a,b,c,d]){
 const u=sub(b,c),v=sub(d,c),w=sub(sub(a,b),sub(d,c))
 const det=cross(u,v),g=cross(w,v)/det,h=cross(u,w)/det
 const x=sub(b,a).map(n=>n*(1+g)),y=sub(d,a).map(n=>n*(1+h))
 function project(s,t){
  const z=1+g*s+h*t
  return z>1e-10?a.map((n,i)=>n+(s*x[i]+t*y[i])/z):[NaN,NaN]
 }
 function inverse(point){
  const r=sub(point,a),i=sub(x,r.map(n=>n*g)),j=sub(y,r.map(n=>n*h))
  const denom=cross(i,j)
  return [cross(r,j)/denom,cross(i,r)/denom]
 }
 return {project,inverse}
}
const rect=(project,[l,t,r,b])=>[project(l,t),project(r,t),project(r,b),project(l,b)]
function limit(field,map){
 const to=map(1)
 if(fit(to))return to
 let lo=0,hi=1,last=field
 for(let i=0;i<36;i++){
  const f=(lo+hi)/2,p=map(f)
  if(fit(p)){last=p;lo=f}else hi=f
 }
 return last
}
export function adjust(field,name,from,to,paired=false){
 const {project,inverse}=plane(field)
 const [dx,dy]=sub(inverse(to),inverse(from))
 if(!Number.isFinite(dx+dy))return field
 const i=edges.indexOf(name)
 const delta=[0,0,0,0]
 if(i<0){
  if(name!=='Move')return field
  delta.splice(0,4,dx,dy,dx,dy)
 }else{
  const k=(i+1)%4
  delta[k]=i%2?dx:dy
  if(paired)delta[(k+2)%4]=-delta[k]
 }
 return limit(field,t=>{
  const box=delta.map((n,j)=>t*n+(j>1?1:0))
  if(box[2]-box[0]<.0001||box[3]-box[1]<.0001)return null
  return rect(project,box)
 })
}
export function measures(field,{width,height}){
 const {project}=plane(field)
 const length=(p,q)=>Math.hypot((p[0]-q[0])*width,(p[1]-q[1])*height)
 return {center:project(.5,.5),width:length(project(0,.5),project(1,.5)),height:length(project(.5,0),project(.5,1))}
}
export function span(field,image,axis,pixels){
 if(!(pixels>0&&Number.isFinite(pixels)))return field
 const {project}=plane(field)
 const dims=measures(field,image)
 // Solve for the symmetric in-plane fraction whose projected midline
 // has the requested length in intrinsic image pixels.
 let lo=0,hi=Math.max(1,pixels/dims[axis])*2,best=field
 for(let i=0;i<42;i++){
  const scale=(lo+hi)/2,s=(1-scale)/2
  const box=axis==='width'?[s,0,1-s,1]:[0,s,1,1-s]
  const p=rect(project,box)
  if(!fit(p)){
   if(scale>1)hi=scale
   else lo=scale
  }else if(measures(p,image)[axis]>pixels){hi=scale;best=p}
  else{lo=scale;best=p}
 }
 return best
}
export function grips(field,advanced){
 const handles=field.map((p,i)=>[edges[i],mid(p,field[(i+1)%4]),0])
 if(advanced)field.forEach((p,i)=>handles.push(['Corner '+(i+1),p,0]))
 return handles
}


// The center is the projection of the unit rectangle's diagonal intersection.
export const center=f=>plane(f).project(.5,.5)
export const aligned=(f,p)=>Math.hypot(...sub(center(f),p))<1e-8
export function recenter(f,anchor,cover=true){
 const {project,inverse}=plane(f),[x,y]=inverse(anchor)
 const a=.5+(cover?Math.abs(x-.5):0),b=.5+(cover?Math.abs(y-.5):0)
 const next=rect(project,[x-a,y-b,x+a,y+b])
 return fit(next)&&aligned(next,anchor)?next:null
}
export function rotate(f,image,degrees){
 const [cx,cy]=center(f),{width:w,height:h}=image
 const t=degrees*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 const next=f.map(([x,y])=>[cx+c*(x-cx)-s*(y-cy)*h/w,cy+s*(x-cx)*w/h+c*(y-cy)])
 return fit(next)?next:null
}
export function initial([x,y]){
 const a=Math.min(.35,x,1-x),b=Math.min(.35,y,1-y)
 const f=[[x-a,y-b],[x+a,y-b],[x+a,y+b],[x-a,y+b]]
 return fit(f)?f:null
}
export function markerInside(f,m,{width:w,height:h}){
 const {inverse}=plane(f),t=m.rotation*Math.PI/180,u=Math.min(w,h)*m.size
 return [-.395,.395].every(i=>[-.515,.515].every(j=>inverse([
  m.at[0]+u*(i*Math.cos(t)-j*Math.sin(t))/w,
  m.at[1]+u*(i*Math.sin(t)+j*Math.cos(t))/h
 ]).every(n=>n>=0&&n<=1)))
}
