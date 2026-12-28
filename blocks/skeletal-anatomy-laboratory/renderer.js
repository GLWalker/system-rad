// The retained GLBs are already in metres. Only camera directions change basis.
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
export const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
export const unit=a=>a.map(x=>x/(Math.hypot(...a)||1))
const vec=([x,y,z])=>[x,z,-y]
const invariant=ok=>{if(!ok)throw Error('Unsupported or inconsistent regional data')}
export async function sha(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
function normals(v,f){
 const a=new Float32Array(v.length)
 for(let i=0;i<f.length;i+=3){
  const [p,q,r]=[f[i]*3,f[i+1]*3,f[i+2]*3]
  invariant(Math.max(p,q,r)<v.length)
  const ab=[0,1,2].map(k=>v[q+k]-v[p+k]),ac=[0,1,2].map(k=>v[r+k]-v[p+k])
  const n=cross(ab,ac)
  for(const offset of [p,q,r])for(let j=0;j<3;j++)a[offset+j]+=n[j]
 }
 for(let i=0;i<a.length;i+=3)a.set(unit(Array.from(a.slice(i,i+3))),i)
 return a
}
export async function decode(buffer,data){
 const dv=new DataView(buffer),u=i=>dv.getUint32(i,true),n=u(12)
 invariant(u(0)===0x46546c67&&u(4)===2&&u(8)===buffer.byteLength&&u(16)===0x4e4f534a&&u(24+n)===0x004e4942&&u(20+n)===buffer.byteLength-28-n)
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)))
 const count=data.meshCount|| (data.items[0].revision==='arm.1'?3:29)
 invariant(j.asset.version==='2.0'&&j.nodes.length===count&&j.meshes.length===count&&new Set(j.scenes[j.scene].nodes).size===count)
 function read(index,position){
  const a=j.accessors[index],b=j.bufferViews[a.bufferView],T=position?Float32Array:Uint32Array
  invariant(!a.sparse&&!b.byteStride&&b.buffer===0&&a.type===(position?'VEC3':'SCALAR')&&a.componentType===(position?5126:5125))
  const count=a.count*(position?3:1)
  invariant(b.byteLength===4*count&&count%3===0&&!a.byteOffset)
  return new T(buffer,n+28+(b.byteOffset||0),count)
 }
 return Promise.all(data.items.map(async item=>{
  const node=j.nodes[item.node]
  invariant(j.scenes[j.scene].nodes.includes(item.node)&&node.mesh===item.mesh&&!node.children&&!node.matrix&&!node.rotation&&!node.scale&&!node.translation)
  const mesh=j.meshes[node.mesh],p=mesh.primitives[item.primitive]
  invariant(mesh.primitives.length===1&&item.primitive===0&&p.mode===4)
  const v=read(p.attributes.POSITION,true),f=read(p.indices,false),both=new Uint8Array(v.byteLength+f.byteLength)
  both.set(new Uint8Array(buffer,v.byteOffset,v.byteLength));both.set(new Uint8Array(buffer,f.byteOffset,f.byteLength),v.byteLength)
  // HandWrist::geometry checks these same streams before serving on local HTTP.
  if(globalThis.crypto?.subtle)invariant(await sha(both)===item.topology)
  return {id:item.id,v,f,n: normals(v,f)}
 }))
}
export function preset(data,meshes,view,aspect){
 const {radial,distal,palmar}=data.axes
 if(data.focus||data.region==='forearm'||data.region==='elbow'){
  const e=unit(vec({dorsal:[0,0,1],plantar:[0,0,-1],anterior:palmar,posterior:[0,1,0],lateral:radial,medial:radial.map(x=>-x)}[view]))
  const up=['dorsal','plantar'].includes(view)?[0,0,1]:[0,1,0],r=unit(cross(up,e))
  if(data.focus&&meshes.length===data.items.length){
   const v=data.focus.flatMap(p=>vec(p).map(x=>x/1000))
   return frameBounds([{v}],{e,r,up,view,rotated:false})
  }
  // Frame the proximal forearm without translating or clipping the meshes.
  const focus=data.region==='elbow'?meshes.map(({v})=>{
   const points=[]
   for(let i=0;i<v.length;i+=3)if(v[i+1]>=.969)points.push(v[i],v[i+1],v[i+2])
   return {v:points}
  }):meshes
  return frameBounds(focus,{e,r,up,view,rotated:false})
 }
 const e=unit(vec({dorsal:palmar.map(x=>-x),palmar,radial,ulnar:radial.map(x=>-x)}[view]))
 const r=unit(cross(vec(distal),e)),up=unit(cross(e,r))
 return frameBounds(meshes,{e,r,up,view,rotated:false})
}
export function frameBounds(meshes,{e,r,up,view,rotated}){
 const axes=[r,up,e],lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x)
 for(const {v} of meshes)for(let i=0;i<v.length;i+=3)for(let k=0;k<3;k++){
  const a=axes[k],x=a[0]*v[i]+a[1]*v[i+1]+a[2]*v[i+2];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)
 }
 const center=axes.reduce((o,a,k)=>add(o,a,(hi[k]+lo[k])/2),[0,0,0])
 return {e,r,up,center,width:hi[0]-lo[0],height:hi[1]-lo[1],zoom:1,pan:[0,0],view,rotated}
}
export function orbit(c,x,y){
 const tilt=(a,b,t)=>add(a.map(v=>v*Math.cos(t)),b,Math.sin(t))
 const e=unit(tilt(c.e,c.r,x)),r=unit(cross(c.up,e))
 c.e=unit(tilt(e,c.up,y));c.r=r;c.up=unit(cross(c.e,r));c.rotated=true
}
export function matrix(c,aspect){
 const h=Math.max(c.height,c.width/aspect)*1.18/c.zoom
 return [c.r,c.up,c.e].map((v,i)=>{
  const k=[2/h/aspect,2/h,-2][i]
  return [...v.map(x=>x*k),-dot(c.center,v)*k+(c.pan[i]||0)]
 })
}
const vert='#version 300 es\n'+
 'layout(location=0)in vec3 p;layout(location=1)in vec3 n;uniform vec4 x,y,z;uniform vec3 axis;out float level;out vec3 N;void main(){level=1000.*dot(axis,p);vec4 q=vec4(p,1.);gl_Position=vec4(dot(q,x),dot(q,y),dot(q,z),1.);N=vec3(dot(n,normalize(x.xyz)),dot(n,normalize(y.xyz)),dot(n,-normalize(z.xyz)));}'
const frag=`#version 300 es
precision highp float;in vec3 N;in float level;uniform vec3 tint;uniform vec4 contour;uniform float code;out vec4 pixel;void main(){vec3 a=normalize(N);if(a.z<0.)a=-a;float d=max(0.,dot(a,normalize(vec3(-.52,.68,.77))));float fill=max(0.,dot(a,normalize(vec3(.8,-.18,.48))));float rim=pow(1.-abs(a.z),3.);vec3 material=tint;
 if(contour.w>0.){
  float d=min(level-contour.x,contour.y-level)/max(.00001,fwidth(level));
  if(contour.w==1.)material=mix(tint,vec3(.22,.96,1.),.82*smoothstep(-.4,.4,d));
  float edge=abs(d)/contour.z;
  material=mix(material,vec3(.015,.24,.30),1.-smoothstep(.85,1.2,edge));
  material=mix(material,vec3(.24,1.,1.),1.-smoothstep(.25,.7,edge));
 }
 pixel=vec4(material*(.37+.58*d+.19*fill)+vec3(.1,.13,.14)*rim,code/255.);}`
const quad='#version 300 es\n'+
 'out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}'
const finish='#version 300 es\n'+
 'precision highp float;uniform sampler2D scene;uniform vec3 base,light,accent;uniform float selected;uniform bool ghost;uniform highp uint members;uniform vec2 pixel;in vec2 uv;out vec4 color;void main(){vec4 a=texture(scene,uv);vec3 bg=mix(base,light,max(0.,1.-1.8*length(uv-.5)));vec3 col=a.a>.001?a.rgb:bg;if(ghost&&(members&(1u<<uint(round(a.a*255.))))==0u)col=mix(bg,col,.28);if(selected>0.&&abs(a.a*255.-selected)>.5){for(int i=0;i<8;i++){float t=float(i)*.785398;if(abs(texture(scene,uv+pixel*vec2(cos(t),sin(t))).a*255.-selected)<.5)col=accent;}}color=vec4(col,1.);}'
export function renderer(canvas){
 const g=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,preserveDrawingBuffer:false})
 if(!g)throw Error('WebGL2 unavailable')
 const lifetime=[],objects=[]
 function own(type,group=lifetime){
  const obj=g['create'+type]();invariant(obj)
  group.push(()=>g['delete'+type](obj));return obj
 }
 const release=group=>{while(group.length)group.pop()()}
 function program(v,f){
  const p=own('Program')
  for(const [type,source] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s)
   g.attachShader(p,s);g.deleteShader(s)
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  return p
 }
 const model=program(vert,frag),display=program(quad,finish)
 const loc=(p,k)=>g.getUniformLocation(p,k)
 const U=Object.fromEntries(['x','y','z','code','tint','axis','contour'].map(k=>[k,loc(model,k)]))
 const A=Object.fromEntries(['base','light','accent','selected','pixel','ghost','members'].map(k=>[k,loc(display,k)]))
 const fb=own('Framebuffer'),tex=own('Texture'),depth=own('Renderbuffer')
 g.bindTexture(g.TEXTURE_2D,tex)
 for(let k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST)
 for(let k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
 g.disable(g.DITHER)
 let items=[],width=0,height=0,ratio=1
 function resize(){
  const box=canvas.getBoundingClientRect()
  ratio=Math.min(2,devicePixelRatio,2000/Math.max(box.width,box.height))
  const w=Math.max(1,Math.round(box.width*ratio)),h=Math.max(1,Math.round(box.height*ratio))
  if(width===w&&height===h)return
  width=canvas.width=w;height=canvas.height=h
  g.viewport(0,0,w,h);g.bindFramebuffer(g.FRAMEBUFFER,fb)
  g.bindTexture(g.TEXTURE_2D,tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
  g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
  g.bindRenderbuffer(g.RENDERBUFFER,depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
  g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth)
  invariant(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE)
 }
 function bind(meshes){
  release(objects)
  items=meshes.map(({id,v,f,n},i)=>{
   const vao=own('VertexArray',objects);g.bindVertexArray(vao)
   for(let [index,a] of [v,n,f].entries()){
    const type=index===2?g.ELEMENT_ARRAY_BUFFER:g.ARRAY_BUFFER
    g.bindBuffer(type,own('Buffer',objects));g.bufferData(type,a,g.STATIC_DRAW)
    if(index!==2){g.enableVertexAttribArray(index);g.vertexAttribPointer(index,3,g.FLOAT,false,0,0)}
   }
   return {id,vao,count:f.length,code:i+1}
  })
  g.bindVertexArray(null)
 }
 function draw(camera,selected,only,colors,ghost=false,landmark=null){
  resize()
  g.bindFramebuffer(g.FRAMEBUFFER,fb);g.enable(g.DEPTH_TEST)
  g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  g.useProgram(model)
  const rows=matrix(camera,width/height)
  rows.forEach((v,i)=>g.uniform4fv(U['xyz'[i]],v))
  // Split depth only in Ghosted. Each layer retains self-occlusion and exact picking IDs.
  // Compositing the nearest context surface once avoids accumulating opacity through back faces.
  if(ghost)g.depthRange(.5,1)
  let mark=0,members=0
  for(let item of items){
   const highlighted=Array.isArray(selected)?selected.includes(item.id):selected===item.id
   if(only&&!highlighted)continue
   if(highlighted){members|=1<<item.code;if(!landmark&&!Array.isArray(selected))mark=item.code;if(ghost)g.depthRange(0,.49)}
   // Shade the original fragments in-place, retaining their lighting, depth and bone IDs.
   const c=highlighted&&landmark?.contours
   if(c)g.uniform3fv(U.axis,c.axis)
   g.uniform4f(U.contour,c?c.levels[0]:0,c?c.levels[1]:0,ratio,c?(landmark.shape==='patch'?1:2):0)
   g.uniform3fv(U.tint,highlighted&&!landmark?[.22,.96,1]:[1,.935,.8])
   g.uniform1f(U.code,item.code);g.bindVertexArray(item.vao);g.drawElements(g.TRIANGLES,item.count,g.UNSIGNED_INT,0)
   if(ghost&&highlighted)g.depthRange(.5,1)
  }
  if(ghost)g.depthRange(0,1)
  g.bindVertexArray(null);g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.DEPTH_TEST)
  g.useProgram(display);g.uniform1ui(A.members,members);g.uniform1i(A.ghost,ghost?1:0);g.uniform1f(A.selected,mark);g.uniform2f(A.pixel,1.65*ratio/width,1.65*ratio/height)
  for(let k of ['base','light','accent'])g.uniform3fv(A[k],colors[k])
  g.drawArrays(g.TRIANGLES,0,3)
  return rows
 }
 function hit(x,y){
  const box=canvas.getBoundingClientRect(),u=Math.floor((x-box.left)*width/box.width),v=height-1-Math.floor((y-box.top)*height/box.height)
  if(u<0||u>=width||v<0||v>=height)return null
  const px=new Uint8Array(4);g.bindFramebuffer(g.FRAMEBUFFER,fb);g.readPixels(u,v,1,1,g.RGBA,g.UNSIGNED_BYTE,px);g.bindFramebuffer(g.FRAMEBUFFER,null)
  return items[px[3]-1]?.id??null
 }
 function region(x,y,radius=1.5){
  const box=canvas.getBoundingClientRect(),sx=width/box.width,sy=height/box.height
  const u=Math.floor((x-box.left)*sx),v=height-1-Math.floor((y-box.top)*sy)
  const rx=Math.max(1,Math.floor(radius*sx)),ry=Math.max(1,Math.floor(radius*sy))
  if(u<rx||v<ry||u+rx>=width||v+ry>=height)return {status:'empty'}
  const px=new Uint8Array((2*rx+1)*(2*ry+1)*4)
  g.bindFramebuffer(g.FRAMEBUFFER,fb)
  g.readPixels(u-rx,v-ry,2*rx+1,2*ry+1,g.RGBA,g.UNSIGNED_BYTE,px)
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  const code=px[3]
  for(let i=7;i<px.length;i+=4)if(px[i]!==code)return {status:'ambiguous'}
  return items[code-1]?{status:'valid',id:items[code-1].id}:{status:'empty'}
 }
 // Read the opaque ID buffer, never the displayed colors or the overlay.
 function interfaceVisible(x,y,r,parents){
  const box=canvas.getBoundingClientRect(),scale=width/box.width
  const n=Math.max(2,Math.round(r*scale)),size=2*n+1
  const u=Math.floor(x*scale)-n,v=height-1-Math.floor(y*height/box.height)-n
  if(u<0||v<0||u+size>width||v+size>height)return false
  const px=new Uint8Array(size*size*4),count=[0,0]
  g.bindFramebuffer(g.FRAMEBUFFER,fb)
  g.readPixels(u,v,size,size,g.RGBA,g.UNSIGNED_BYTE,px)
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  for(let i=3;i<px.length;i+=4){
   if(!px[i])continue
   const slot=parents.indexOf(items[px[i]-1]?.id)
   if(slot<0)return false
   count[slot]++
  }
  return Math.min(...count)>=size*size*.05
 }
 return {bind,hit,region,interfaceVisible,draw,stats:()=>({resources:objects.length+lifetime.length}),dispose(){release(objects);release(lifetime);items=[];g.useProgram(null)}}
}
