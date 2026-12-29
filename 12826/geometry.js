// Revolved profiles, swept elbow and rectangular details in millimetres. Vertex format xyz + normal.
const Shape=(()=>{
 const {PI,sin,cos,hypot,abs,min,max}=Math,tau=2*PI
 const materials=['enamel','brass','rubber','glass','lining','bronze','charcoal','ivory']
 function build(d,detail=1){
  const result=[],N=Math.max(24,Math.round(144*detail))
  const add=(part,mat)=>{const block={part,mat,v:[],f:[]};result.push(block);return block}
  function turn(part,mat,cx,cz,profile,n=N){
    const b=add(part,mat)
    for(let j=0;j<profile.length;j++){
      const [r,y,hard]=profile[j]
      const u=profile[Math.max(j-1,0)],v=profile[Math.min(j+1,profile.length-1)]
      const tangent=(a,z)=>{const dr=z[0]-a[0],dy=z[1]-a[1],len=hypot(dr,dy)||1;return [dy/len,-dr/len]}
      const left=tangent(u,profile[j]),right=tangent(profile[j],v)
      const nx=left[0]+right[0],ny=left[1]+right[1],len=hypot(nx,ny)||1
      for(let k=0;k<n;k++){
        const a=tau*k/n,u=cos(a),v=sin(a)
        b.v.push(cx+r*u,y,cz+r*v,u*nx/len,ny/len,v*nx/len)
        if(j){
          const x=(j-1)*n+k,z=(j-1)*n+(k+1)%n
          if(profile[j-1][0]>0)b.f.push(x,x+n,z)
          if(r>0)b.f.push(z,x+n,z+n)
        }
      }
    }
  }
  function barrel(part,mat,x,z,r,y,h,f=.4,n=N){
   turn(part,mat,x,z,[[0,y],[r-1.4*f,y],[r-f,y],[r,y+f],[r,y+h-f],[r-f,y+h],[r-1.4*f,y+h],[0,y+h]],n)
  }
  function ridges(part,cx,cz,r,y,h,count){
    if(detail<.5)return
    for(let k=0;k<count;k++){
      const phi=tau*k/count
      barrel(part,'bronze',cx+(r-.02)*cos(phi),cz+(r-.02)*sin(phi),.24,y,h,.10,5)
    }
  }
  const x=d.axis,L=d.shadeLip,R=d.shadeRadius,T=d.baseTop,A=d.arcStart,r=d.stemRadius
  barrel(0,'rubber',0,0,d.baseRadius-7,0,4,1)
  turn(0,'enamel',0,0,[[0,3],[84,3],[91,3],[94,4],[95,7],[95,9],[94.4,12],[92,15],[88,18],[80,20.5],[72,T],[66,T],[0,T]])
  barrel(0,'brass',0,0,94.8,5,1.4,.2)
  barrel(0,'bronze',30,29,18,T,1,.3)
  barrel(0,'brass',30,29,15,T+1,8,.65)
  ridges(0,30,29,15,T+2,5.9,45)
  barrel(0,'bronze',30,40,1.25,T+9,.4,.15,12)
  barrel(0,'brass',d.stemX,0,13,T,9,1.2)
  barrel(1,'bronze',d.stemX,0,8,23,11,.5)
  // The bend lies in the X-Y plane. The normal frame follows the tangent.
  const tube=add(1,'brass'),M=Math.max(16,Math.floor(N*.4))
  let rings=[[d.stemX,26,0],[d.stemX,A,0]]
  for(let j=1;j<=M;j++){
    const p=PI*j/(2*M);rings.push([x-d.bendRadius*cos(p),A+d.bendRadius*sin(p),p])
  }
  rings.forEach(([u,v,p],j)=>{
   for(let k=0;k<M;k++){
    const a=tau*k/M,q=cos(a),z=sin(a),dx=q*cos(p),dy=-q*sin(p)
    tube.v.push(u+r*dx,v+r*dy,r*z,dx,dy,z)
    if(j){const o=(j-1)*M+k,l=(j-1)*M+(k+1)%M;tube.f.push(o,o+M,l,l,o+M,l+M)}
   }
  })
  barrel(1,'bronze',x,0,12,A+d.bendRadius-9,23,1)
  barrel(1,'brass',x,0,14,A+d.bendRadius+5,5,.6)
  barrel(2,'charcoal',x,0,81,315,24,2)
  for(let i=0;i<4;i++)barrel(2,'bronze',x,0,85,319+i*5,2,.4)
  turn(2,'glass',x,0,[[0,288],[35,288],[72,288.5],[97,291],[112,295],[120,299],[123,303],[124,310],[121,317],[112,321],[0,321]])
  barrel(2,'brass',x,0,125,313,5,1.2)
  barrel(2,'brass',x,0,9,338,39,1)
  // Hemispheric spun profile with a flat boss at the crown.
  const profile=[]
  for(let j=0;j<=36;j++){
    const u=j*PI/72
    profile.push([R*cos(u),L+(d.crownY-L)*sin(u)])
  }
  profile[36][0]=0
  turn(3,'enamel',x,0,profile)
  turn(3,'lining',x,0,profile.map(([r,y])=>[max(0,r-2),y-1.5]).reverse())
  // The lip is an open annulus.
  turn(3,'brass',x,0,[[R-3,L-.4],[R-3,L-1.5],[R-.6,L-1.5],[R,L-1],[R,L+1],[R-.6,L+1.6],[R-3,L+1.6],[R-3,L-.4]])
  barrel(4,'bronze',x,0,15,d.crownY-1.4,2,.4)
  barrel(4,'brass',x,0,12,d.crownY,d.height-d.crownY,.8)
  ridges(4,x,0,12,d.crownY+1,5.6,40)
  return result
 }
 function quote(d,s){
  return {code:d.code+'-'+d.finishes[s.finish].id+(s.option?'-'+d.option.id:''),finish:d.finishes[s.finish].name,
   kelvin:d.kelvin[s.temp],brightness:s.light,wattsAtFull:d.nominalW,estimatedLumens:Math.round(d.nominalLm*s.light/100),
   accessory:s.option?d.option.name:null,currency:'CNY',amountCents:d.finishes[s.finish].baseCents+(s.option?d.option.cents:0),
   dimensionsMm:{diameter:2*d.shadeRadius,height:d.height,baseDiameter:2*d.baseRadius}}
 }
 function camera(d,s,w,h){
   const a=s.orbit*PI/180,b=s.pitch*PI/180,c=cos(a),z=sin(a),t=sin(b),u=cos(b)
   const basis=[[c,0,-z],[-z*t,u,-c*t],[z*u,t,c*u]]
   const height=d.height+s.split*d.parts.at(-1).raise
   const units=s.zoom*min(h*.682/height,w*(s.split>.1?.53:.72)/(2*d.shadeRadius+16))
   const center=[12,height*.51,0],eye=1250+200*s.split
   const dot=(v,a)=>v[0]*a[0]+v[1]*a[1]+v[2]*a[2]
   function project(v,part=0){
     const p=[v[0]-center[0],v[1]-center[1]+d.parts[part].raise*s.split,v[2]-center[2]]
     const q=basis.map(a=>dot(p,a)),k=eye/(eye-q[2])
     return [w*.5+q[0]*units*k,h*.505-q[1]*units*k,q[2],k*units]
   }
   return {basis,units,center,eye,project}
 }
 return {materials,build,camera,quote}
})()
if(typeof module!=='undefined')module.exports=Shape
