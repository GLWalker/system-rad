// Coordinates describe the complete, upright illustration. No clinical angles are derived here.
const within=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>within(n,0,1))
export function validField(p){
 if(!Array.isArray(p)||p.length!==4||!p.every(point))return false
 return p.every(([x,y],i)=>{
  const [a,b]=p[(i+1)%4],[c,d]=p[(i+2)%4]
  return (a-x)*(d-y)-(b-y)*(c-x)>0.00001
 })
}
export function layers(value){
 const {field,cr,marker,shade}=value||{}
 const ray=point(cr?.target)&&(['precision','point'].includes(cr.mode)||
  (cr.mode==='beam'&&point(cr.start)&&Math.hypot(cr.start[0]-cr.target[0],cr.start[1]-cr.target[1])>.015))
 const side=point(marker?.at)&&['L','R'].includes(marker.side)&&within(marker.size,.03,.18)&&within(marker.rotation,-180,180)
 return {field:validField(field)?field:null,cr:ray?cr:null,marker:side?marker:null,shade:within(shade,0,100)?shade:45}
}
export const pixel=([x,y],w,h)=>[x*w,y*h]
export function draw(svg,w,h,geometry,prefs={}){
 svg.replaceChildren()
 svg.setAttribute('viewBox','0 0 '+w+' '+h)
 const {field,cr,marker,shade}=layers(geometry)
 const opacity=within(prefs.shade,0,100)?prefs.shade:shade
 const map=p=>pixel(p,w,h)
 const unit=Math.min(w,h),red='#e10e15'
 function add(tag,attrs,parent=svg){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  parent.append(el);return el
 }
 if(field&&prefs.field!==false&&opacity>0){
  add('path',{d:'M0 0H'+w+'V'+h+'H0Z M'+field.map(map).join(' L')+'Z',fill:'#000','fill-rule':'evenodd',opacity:opacity/100})
 }
 if(marker&&prefs.marker!==false){
  const m=add('g',{transform:'translate('+map(marker.at)+') rotate('+marker.rotation+') scale('+unit*marker.size/100+')'})
  add('rect',{x:-38,y:-50,width:76,height:100,rx:7,fill:'#152332',stroke:'white','stroke-width':3},m)
  add('text',{x:0,y:27,'text-anchor':'middle',fill:'white','font-family':'system-ui','font-weight':750,'font-size':78},m).textContent=marker.side
 }
 if(!cr||prefs.cr===false)return
 const [x,y]=map(cr.target)
 const g=add('g',{transform:'translate('+x+' '+y+')',fill:'none',stroke:red})
 const u=unit/400
 if(cr.mode==='beam'){
  const [a,b]=map(cr.start),length=Math.hypot(y-b,x-a)
  const angle=Math.atan2(y-b,x-a)*180/Math.PI
  const t=Math.min(12*u,length*.35)
  add('path',{d:'M'+(-length)+' 0H'+(-t*.7),transform:'rotate('+angle+')','stroke-width':2*u},g)
  add('path',{d:'M0 0L-1 -.38V.38Z',transform:'rotate('+angle+') scale('+t+')',fill:red,stroke:'none'},g)
 }else if(cr.mode==='point'){
  add('circle',{r:3.8*u,fill:red,stroke:'white','stroke-width':u},g)
 }else{
  // A white hairline keeps the split arms legible over dark supports.
  for(const [stroke,width] of [['white',2.9],[red,1.65]]){
   const group=add('g',{transform:'scale('+u+')',stroke,'stroke-width':width},g)
   add('path',{d:'M-20 0H-6M6 0H20M0 -20V-6M0 6V20'},group)
   add('circle',{r:3},group)
  }
 }
}

