function Studio(d,model,table,forceSoftware=false){
 const rgb=color=>color.slice(1).match(/../g).map(h=>parseInt(h,16)/255)
 const groupColors=['', '#cc9f63','#38332f','#fdf7e8','#ece4d8','#8e6942','#464038','#f7f3da']
 const gl=forceSoftware?null:model.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true})
 const mesh=Shape.build(d,gl?1:.32),W=model,H=table,base=table.getContext('2d')
 let program,cache={},buffers=[]
 const vertex=`#version 300 es
 layout(location=0) in vec3 xyz;
 layout(location=1) in vec3 normal;
 uniform mat3 rot;
 uniform vec3 center;
 uniform vec2 ratio;
 uniform float raise;
 uniform float eye;
 out vec3 N;out vec3 V;out vec3 P;
 void main(){
   P=xyz+vec3(0.,raise,0.);
   vec3 q=rot*(P-center);
   float p=1.-q.z/eye;
   gl_Position=vec4(q.xy*ratio-vec2(0.,.01*p),-q.z/1000.,p);
   N=rot*normal;V=vec3(0.,0.,eye)-q;
 }`
 const fragment=`#version 300 es
 precision highp float;
 in vec3 N;in vec3 V;in vec3 P;
 uniform vec3 paint;uniform vec3 tint;
 uniform int material;uniform int part;
 uniform float power;uniform float dusk;uniform float split;uniform float focus;
 out vec4 result;
 float band(float x,float w){return exp(-x*x/(w*w));}
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))))-.5;}
 void main(){
  vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
  float lam=max(0.,dot(n,normalize(vec3(-.86,.97,.64))));
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.6);
  float fill=max(0.,dot(n,normalize(vec3(.24,.57,-.94))));
  bool brass=material==1||material==5;
  float ambient=mix(1.,.46,dusk);
  float noise=grain(gl_FragCoord.xy);
  vec3 col=paint*(.41+.66*lam+.20*fill+.12*n.y)*ambient;
  float refl=band(r.x+.65,.28)*smoothstep(-.35,.48,r.y);
  float softbox=band(r.x-.75,.13)*(.36+.64*max(0.,r.y));
  float spec=pow(max(0.,dot(r,normalize(vec3(-.68,.62,.28)))),13.);
  if(brass){
    float stripe=.6+.45*band(r.x+.57,.18)+.20*band(r.x-.48,.09)+.22*sin(5.*r.x+.56)+.14*cos(r.x*13.);
    col=paint*(stripe+.22*n.y+.27*lam+.27*rim)*ambient;
    col+=vec3(1.,.93,.79)*(.25*refl+.27*spec+.27*softbox+.2*band(r.x+.25,.073))*ambient;
    col+=(noise*.022+.012*sin(72.*P.y))*ambient;
  }else{
    col+=vec3(.92,.94,1.)*(.057*refl+.048*softbox+.127*spec+.17*rim)*ambient;
    col+=noise*.019*ambient;
  }
  float lit=power*(.92+.36*dusk);
  float cone=exp(-.00004*dot(P.xz-vec2(24.,0.),P.xz-vec2(24.,0.)));
  if(material==3){
    float facing=clamp(dot(n,v),0.,1.);
    vec3 milk=vec3(.66,.665,.62)*ambient*(.84+.16*lam);
    vec3 glow=mix(tint,vec3(1.),.15+facing*.45);
    col=mix(milk,glow,clamp(lit*1.55,0.,1.))+lit*.073;
  }else if(material==4){col=mix(col,tint*vec3(1.,.93,.85),min(1.,lit*.86));}
  else if(part<2){
    float nearLamp=clamp(P.y/280.,0.,1.);
    col+=tint*lit*cone*(.10+.27*nearLamp)*(.5+.5*n.y+.42*rim);
    if(part==0){
      float ao=exp(-.008*dot(P.xz-vec2(-60.,0.),P.xz-vec2(-60.,0.)));
      float ao2=exp(-.0038*dot(P.xz-vec2(30.,29.),P.xz-vec2(30.,29.)));
      col*=1.-.58*(ao+ao2);
    }
  }
  if(part==3&&material==0)col*=1.-.30*exp(-.0025*dot(P.xz-vec2(24.,0.),P.xz-vec2(24.,0.)))*(1.-split);
  if(focus<0.)col*=vec3(.67,.68,.70);
  if(focus>0.)col+=vec3(.95,.58,.19)*(.11+.25*rim);
  result=vec4(col,1.);
 }`
 function setup(){
  const compile=(type,src)=>{
   const sh=gl.createShader(type)
   gl.shaderSource(sh,src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   return sh
  }
  program=gl.createProgram()
  gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
  buffers=mesh.map((b)=>{
    const vao=gl.createVertexArray();gl.bindVertexArray(vao)
    const store=(target,values)=>{gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,values,gl.STATIC_DRAW)}
    store(gl.ARRAY_BUFFER,new Float32Array(b.v));store(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(b.f))
    for(let k=0;k<2;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,24,12*k)}
    return vao
  })
  cache={}
 }
 if(gl){setup();model.addEventListener('webglcontextlost',e=>e.preventDefault())
 model.addEventListener('webglcontextrestored',()=>{setup();window.dispatchEvent(new Event('resize'))})}
 const uniform=k=>cache[k]||(cache[k]=gl.getUniformLocation(program,k))
 function hardware(s,cam,w,h){
  gl.viewport(0,0,model.width,model.height);gl.clearColor(0,0,0,0)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const f=(k,v)=>gl.uniform1f(uniform(k),v)
  const i=(k,v)=>gl.uniform1i(uniform(k),v)
  const vector=(k,t)=>gl.uniform3fv(uniform(k),t)
  const [a,b,c]=cam.basis
  gl.uniformMatrix3fv(uniform('rot'),false,a.flatMap((x,j)=>[x,b[j],c[j]]))
  vector('center',cam.center);gl.uniform2f(uniform('ratio'),2*cam.units/w,2*cam.units/h)
  f('eye',cam.eye);f('power',s.light/100);f('dusk',s.night?1:0)
  f('split',s.split);vector('tint',rgb(d.glow[s.temp]))
  mesh.forEach((q,k)=>{
   const m=Shape.materials.indexOf(q.mat)
   f('raise',d.parts[q.part].raise*s.split);f('focus',s.focus===null?0:s.focus===q.part?1:-1)
   i('material',m);i('part',q.part)
   vector('paint',rgb(groupColors[m]||d.finishes[s.finish].color))
   gl.bindVertexArray(buffers[k]);gl.drawElements(gl.TRIANGLES,q.f.length,gl.UNSIGNED_SHORT,0)
  })
  gl.bindVertexArray(null)
 }
 let pixels=null,zbuffer=null
 function software(s,cam,w,h){
  const g=model.getContext('2d'),width=model.width,height=model.height,sx=width/w,sy=height/h
  if(!pixels||width!==pixels.width||height!==pixels.height){
   pixels=g.createImageData(width,height);zbuffer=new Float32Array(width*height)
  }
  zbuffer.fill(-Infinity);pixels.data.fill(0)
  const out=pixels.data,tint=rgb(d.glow[s.temp]),power=s.light*.01,ambient=s.night?.52:1
  for(const b of mesh){
   const pos=[],m=Shape.materials.indexOf(b.mat),base=rgb(groupColors[m]||d.finishes[s.finish].color)
   const selected=s.focus===null||s.focus===b.part?1:.61
   for(let j=0;j<b.v.length;j+=6){
    const [u,v,z]=cam.project(b.v.slice(j,j+3),b.part)
    const [a,q,c]=cam.basis.map(p=>p[0]*b.v[j+3]+p[1]*b.v[j+4]+p[2]*b.v[j+5])
    let lit=.45+.62*Math.max(0,-.58*a+.64*q+.50*c)+.12*q
    if(m===1||m===5)lit=.81+.2*Math.cos(a*7)+.40*Math.max(0,Math.cos(a*18))+.23*q
    const color=base.map((v,idx)=>Math.min(255,255*selected*(v*lit*ambient+(m===3?.92:m===4?.45:b.part<2?.09:0)*power*tint[idx])))
    pos.push([u*sx,v*sy,1/(cam.eye-z),...color])
   }
   for(let j=0;j<b.f.length;j+=3){
    const a=pos[b.f[j]],q=pos[b.f[j+1]],r=pos[b.f[j+2]]
    const x0=Math.max(0,Math.floor(Math.min(a[0],q[0],r[0]))),x1=Math.min(width-1,Math.ceil(Math.max(a[0],q[0],r[0])))
    const y0=Math.max(0,Math.floor(Math.min(a[1],q[1],r[1]))),y1=Math.min(height-1,Math.ceil(Math.max(a[1],q[1],r[1])))
    const den=(q[1]-r[1])*(a[0]-r[0])+(r[0]-q[0])*(a[1]-r[1])
    if(Math.abs(den)<1.e-8)continue
    const ax=(q[1]-r[1])/den,ay=(r[0]-q[0])/den,bx=(r[1]-a[1])/den,by=(a[0]-r[0])/den
    for(let y=y0;y<=y1;y++){
     let e=ax*(x0+.5-r[0])+ay*(y+.5-r[1]),f=bx*(x0+.5-r[0])+by*(y+.5-r[1])
     for(let x=x0;x<=x1;x++,e+=ax,f+=bx){
      const t=1-e-f
      if(e<0||f<0||t<0)continue
      const i=y*width+x,z=e*a[2]+f*q[2]+t*r[2]
      if(z<=zbuffer[i])continue
      zbuffer[i]=z
      for(let k=0;k<3;k++)out[4*i+k]=(e*a[k+3]*a[2]+f*q[k+3]*q[2]+t*r[k+3]*r[2])/z
      out[4*i+3]=255
     }
    }
   }
  }
  g.putImageData(pixels,0,0)
 }
 function desk(s,cam,w,h){
   const c=base
   c.setTransform(table.width/w,0,0,table.height/h,0,0)
   c.clearRect(0,0,w,h)
   const [x,y,,k]=cam.project([0,0,0]),tint=d.glow[s.temp],v=s.light/100
   const soft=(x,y,a,b,col,opacity,core=0)=>{
     c.save();c.translate(x,y);c.scale(a,b)
     const grad=c.createRadialGradient(0,0,0,0,0,1)
     grad.addColorStop(0,col);if(core>0)grad.addColorStop(core,col);grad.addColorStop(1,col+'00')
     c.fillStyle=grad;c.globalAlpha=opacity;c.fillRect(-1,-1,2,2);c.restore()
   }
   if(s.pitch<0)return
   const yRatio=Math.max(.13,Math.sin(s.pitch*Math.PI/180)+.134)
   const glow=cam.project([d.axis,0,0])
   soft(glow[0],glow[1],342*k,224*k*yRatio,tint,v*(s.night?.51:.46),.15)
   soft(x+54*k,y+3*k,178*k,99*k*yRatio,'#251b10',.26,.26)
   soft(x+14*k,y,113*k,103*k*yRatio,'#190f07',.59,.65)
   soft(x,y,92*k,90*k*yRatio,'#1b0f08',.47,.81)
   const head=cam.project([d.axis,295,0],2)
   soft(head[0],head[1],224*head[3],131*head[3],tint,v*(s.night?.42:.23))
 }
 function draw(s,w,h){
   const cam=Shape.camera(d,s,w,h),ratio=gl?Math.min(devicePixelRatio||1,2):Math.min(1.5,1400/Math.max(w,h))
   for(const c of [model,table]){
     if(c.width!==Math.round(w*ratio)||c.height!==Math.round(h*ratio)){c.width=Math.round(w*ratio);c.height=Math.round(h*ratio)}
   }
   desk(s,cam,w,h)
   if(gl)hardware(s,cam,w,h);else software(s,cam,w,h)
   return cam
 }
 return {draw,renderer:gl?'WebGL 2':'Canvas 2D',triangles:mesh.reduce((n,q)=>n+q.f.length/3,0)}
}
