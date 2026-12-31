// All light on this page is computed here. No video, no 3D library.
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,9.2,3.7);a*=.5;}return s;}
`;
// The same kind of noise read from a small table: one lookup where the version above needs eight hashes.
const QUICK = NOISE.replace(/float vn\(vec3 p\)[\s\S]*?f\.z\);\}\n/, `uniform sampler2D NZ;
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 u=mod(i.xy+vec2(37.,17.)*i.z,256.)+f.xy;vec2 r=textureLod(NZ,(u+.5)/256.,0.).yx;return mix(r.x,r.y,f.z);}
`);
const HEAD = `#version 300 es
precision highp float;precision highp int;
`;
export const VERT = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;

const COMMON = HEAD + `in vec2 v;out vec4 o;
uniform vec2 R;uniform float T,FL,PX,EXPO;uniform mat3 C;uniform sampler2D SKYT;uniform float SKW;
` + QUICK + `
vec2 h22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
vec3 stars(vec3 d,float seed){
 vec3 a=abs(d);float f;vec2 uv;
 if(a.x>a.y&&a.x>a.z){uv=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){uv=d.xz/a.y;f=d.y>0.?3.:4.;}else{uv=d.xy/a.z;f=d.z>0.?5.:6.;}
 vec3 s=vec3(0);
 for(int i=0;i<2;i++){
  float n=i==0?26.:i==1?62.:130.;
  vec2 g=uv*n+f*37.+seed*91.+float(i)*13.,c=floor(g),r=h22(c),q=h22(c+71.3);
  if(q.x>(i==0?.045:.07))continue;
  float dist=length(fract(g)-(.25+.5*r))/n;
  float mag=pow(q.y,8.)*(i==0?3.2:1.3)+.012;
  float w=max(PX*(.60+.45*pow(q.y,6.)),.00034);
  float k=exp(-dist*dist/(w*w))*min(1.,(w*w>PX*PX*4.)?1.:1.2);
  if(i==0){vec2 v=fract(g);v=min(v,1.-v);k+=.014*mag*exp(-dist*200.)*smoothstep(0.,.22,min(v.x,v.y));}
  s+=mag*k*mix(vec3(1.,.70,.50),vec3(.66,.80,1.),r.y);
 }
 return s;}
// The night sky is a photograph: the ESO panorama of the Milky Way.
vec3 sky(vec3 d,float seed){
 vec3 q=seed<.5?vec3(dot(d,vec3(.80,-.36,.48)),dot(d,vec3(.42,.90,-.03)),dot(d,vec3(-.42,.23,.88))):vec3(dot(d,vec3(-.66,.42,-.62)),dot(d,vec3(.30,.91,.29)),dot(d,vec3(.69,.0,-.73)));
 vec2 u=vec2(atan(q.x,q.z)/6.2831853+.5,.5-asin(clamp(q.y,-1.,1.))/3.1415927);
 vec3 c=textureLod(SKYT,u,max(log2(PX*SKW/6.2831853),0.)).rgb;c*=c;return c*1.15+stars(d,seed)*.8;}
// The ground around the laboratory: five pictures, each closer than the last. e: kilometres east and south; km: size of a pixel there.
uniform float CTK;uniform highp sampler2DArray CTY;
vec4 ground(vec2 e,float km){vec3 c=vec3(0);float a=0.,hw=240.,on=1.3;
 for(int i=0;i<5;i++){float r=mix(max(abs(e.x),abs(e.y)),length(e),.6)/hw,w=smoothstep(1.,.55,r)*smoothstep(on,on*.42,km)*CTK;
  if(w>0.){c=mix(c,textureLod(CTY,vec3(e/hw*.5+.5,float(i)),max(log2(km*1024./hw)-.25,0.)).rgb*1.24,a>0.?w:1.);a=max(a,w);}
  hw=i==0?34.:i==1?5.6:i==2?3.1:1.15;on=i==0?.20:i==1?.030:i==2?.013:.0062;}
 return vec4(c,a);}
// Passing through cloud: thickens and clears in uneven patches.
uniform float MIST;
vec3 cloudy(vec3 c,vec2 p){if(MIST<=0.)return c;float n=vn(vec3(p*2.2+T*.05,T*.10+MIST*2.))*.6+vn(vec3(p*6.,MIST*5.))*.4;float a=clamp(MIST*1.9-.9*(1.-n),0.,1.);return mix(c,mix(vec3(.72,.77,.84),vec3(.93,.94,.95),n),a*a*(3.-2.*a));}
vec3 film(vec3 c){c*=EXPO;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 q=gl_FragCoord.xy/R;c*=1.-.30*pow(length(q-.5)*1.3,2.4);
 return c+(h31(vec3(gl_FragCoord.xy,fract(T)*61.))-.5)*.022;}
vec3 ray(){vec2 p=v;p.x*=R.x/R.y;return normalize(C*vec3(p,FL));}
`;

// Null geodesics of the Ellis wormhole, ds2 = -dt2 + dl2 + (b2 + l2) dOmega2.
// l > 0 is our universe, l < 0 the other one. The camera sits at l = L on the +z axis.
export const HOLE = COMMON + `
uniform float L,B,PORT;uniform vec3 SD;
void main(){
 vec3 d=ray(),n=vec3(0,0,1);
 float p=dot(d,n);vec3 t=d-p*n;float sn=length(t);t/=max(sn,1e-5);
 float l=L,r2=L*L+B*B,h=sqrt(r2)*sn,ph=0.,h2=h*h;
 for(int i=0;i<110;i++){
  float ds=.085*sqrt(r2);
  float pm=p+.5*ds*h2*l/(r2*r2);
  float lm=l+.5*ds*p,rm=lm*lm+B*B;
  ph+=ds*h/rm;
  l+=ds*pm;r2=l*l+B*B;
  p+=ds*h2*lm/(rm*rm);
  if(abs(l)>60.*B&&l*p>0.)break;
 }
 float s=sign(l),r=sqrt(r2);
 vec3 rh=cos(ph)*n+sin(ph)*t,qh=-sin(ph)*n+cos(ph)*t;
 vec3 e=normalize(s*p*rh+h/r*qh);if(l<0.)e.x=-e.x;  // keep left and right through the throat
 vec3 c;
 if(l>0.)c=sky(e,0.);
 else{
  c=sky(e,1.);
  float a=acos(clamp(dot(e,SD),-1.,1.));
  c+=vec3(1.,.62,.36)*(exp(-a*a*9000.)*9.+.010/(a*a*26.+.012)*.32+.05*exp(-a*7.));
 }
 float edge=abs(h-B);
 c+=vec3(.55,.75,.95)*.05*exp(-edge*edge*90./(B*B))*smoothstep(.2,2.,L);
 if(PORT<4.){vec2 p=v;p.x*=R.x/R.y;float r=length(p),w=2.5/R.y,x=r/PORT;vec2 u=p/max(r,1e-4);
  vec2 pad=abs(fract((p+vec2(0.,.1))*2.6)-.5);float seam=smoothstep(.5,.44,max(pad.x,pad.y));
  vec3 wall=(vec3(.0050,.0055,.0075)+vec3(.050,.040,.042)*exp(-max(x-1.2,0.)*1.7))*(.35+.65*seam)*(1.-.5*pow(max(pad.x,pad.y)*2.,4.))*(.8+.4*vn(vec3(p*60.,1.)));
  float ring=smoothstep(1.30,1.27,x),lip=smoothstep(1.,1.07,x);
  vec3 metal=(vec3(.030,.033,.040)+vec3(.20,.13,.10)*pow(max(dot(u,normalize(vec2(-.5,-.85))),0.),3.)*(1.-lip)+vec3(.10,.12,.17)*pow(max(dot(u,normalize(vec2(.35,.93))),0.),4.)*lip);
  float an=atan(p.y,p.x)*12./6.2831853,bo=length(vec2((fract(an)-.5)*.5236*x,x-1.17));metal*=1.-.75*smoothstep(.034,.026,bo);metal+=vec3(.10)*smoothstep(.006,.0,abs(bo-.03))*u.y;
  vec3 in_=mix(wall,metal,ring);
  vec2 g=(p-vec2(0.,-.80))/.045,gc=floor(g);if(abs(gc.x)<9.&&gc.y>=-1.&&gc.y<1.&&PORT<1.6)in_+=mix(vec3(1.,.35,.22),vec3(.35,.85,.95),step(.35,h31(vec3(gc,3.))))*.30*smoothstep(.20,.05,length(fract(g)-.5))*step(.45,h31(vec3(gc,floor(T*.7+h31(vec3(gc,8.))*9.))));
  c=mix(c,in_*smoothstep(.0,.10,PORT),smoothstep(1.-w/PORT,1.+w/PORT,x));}
 o=vec4(film(c),1.);
}`;

// Everything on the far side: a star and a small world, a planet-forming disc, a pulsar, a galaxy, and home.
export const WORLD = COMMON + `
uniform vec3 P;uniform vec4 W;uniform vec2 W2;uniform vec3 SUN;uniform float SPIN;
uniform sampler2D DAY,NGT,LGT,IND,INN,SUNT,MART,SATT,RNG,GALT,CRB;uniform float LODK,LODD,INK,CLD;
// The frame of the city: its surface point is the origin, y up. Measuring from there keeps every metre exact.
uniform vec3 PL;uniform mat3 LF;
const vec3 S0=vec3(0,0,60),D0=vec3(70,-6,95),K0=vec3(-60,8,140),G0=vec3(30,-14,260),E0=vec3(0,0,400);
const vec3 Q0=vec3(-13.5,2.6,51.);
vec2 hit(vec3 ro,vec3 rd,vec3 c,float r){vec3 m=ro-c;float b=dot(m,rd),k=b*b-dot(m,m)+r*r;if(k<0.)return vec2(-1);k=sqrt(k);return vec2(-b-k,-b+k);}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
// distance between a ray and the segment a-b; y is the position along the segment
vec3 seg(vec3 ro,vec3 rd,vec3 a,vec3 b){vec3 u=b-a,w=ro-a;float uu=dot(u,u),ur=dot(u,rd),uw=dot(u,w),rw=dot(rd,w);
 float k=clamp((uw-ur*rw)/max(uu-ur*ur,1e-4),0.,1.);float t=max(dot(a+u*k-ro,rd),0.);return vec3(length(ro+rd*t-a-u*k),k,t);}
vec3 dustNear(vec3 ro,vec3 rd){vec3 s=vec3(0);
 for(int i=0;i<9;i++){float t=1.1+float(i)*1.35;vec3 q=(ro+rd*t)/1.7,c=floor(q);float k=h31(c+11.);if(k>.34)continue;
  vec3 g=(c+.22+.56*vec3(h31(c+1.7),h31(c+5.1),h31(c+9.3)))*1.7-ro;float z=dot(g,rd);if(z<.35)continue;
  float b=length(g-rd*z)/z,w=.0011+.0045/(z*z);
  s+=mix(vec3(.55,.85,.95),vec3(1.,.70,.60),h31(c+3.3))*exp(-b*b/(w*w))*(.10+.30*k)*min(1.,z)*exp(-z*.10)/(1.+w*260.);}
 return s;}
vec2 ball(vec3 n){return vec2(atan(n.x,n.z)/6.2831853+.5,.5-asin(clamp(n.y,-1.,1.))/3.1415927);}
vec4 rings(float r,float lod){float k=(r-9.9)/8.7;return k<0.||k>1.?vec4(0.):textureLod(RNG,vec2(k,.5),lod);}
void main(){
 vec3 d=ray(),c=sky(d,1.),add=dustNear(P,d);float hide=1.;
 // ---- star, 5 units across
 if(W.x>.001){
  vec3 m=S0-P;float tc=dot(m,d),b=length(P+d*tc-S0),R0=5.;vec2 t=hit(P,d,S0,R0);
  vec3 ax=normalize(P+d*tc-S0);
  if(t.x>0.){
   vec3 n=(P+d*t.x-S0)/R0;float mu=max(dot(n,-d),0.);
   vec3 g=n;g.xz=rot(T*.006)*g.xz;vec2 uv=ball(g);float lod=max(log2(t.x*PX/max(mu,.15)*4096./(6.2831853*R0)),0.);
   vec3 k=textureLod(SUNT,uv,lod).rgb;k*=k;float bo=.86+.28*vn(vec3(n*26.+T*.05));k*=bo*(.30+.95*pow(mu,.60))*vec3(1.35,1.12,.95);
   c=mix(c,k,W.x);hide=1.-W.x;
  }
  if(tc>0.){
   float x=max(b-R0,0.),an=fbm(ax*3.6+vec3(0,0,T*.03),4),rayz=pow(fbm(ax*9.+T*.01,3),2.);
   add+=W.x*(vec3(1.,.48,.20)*exp(-x*1.15)*(t.x>0.?.0:.75)+vec3(1.,.55,.32)*(.55+1.6*rayz)*exp(-x*(.20+.42*an))*(t.x>0.?0.:.42));
  }
  // a small world beside it
  vec2 z=hit(P,d,Q0,1.15);
  if(z.x>0.){vec3 n=(P+d*z.x-Q0)/1.15;float li=max(dot(n,normalize(S0-Q0)),0.);
   vec3 g=n;g.xz=rot(.6-T*.01)*g.xz;vec3 m=textureLod(MART,ball(g),max(log2(z.x*PX*2048./(6.2831853*1.15)),0.)).rgb;m*=m;
   c=mix(c,m*li*1.5+vec3(.002),W.x);add*=.12;}
 }
 // ---- Saturn
 if(W.y>.001){
  const float RS=8.;vec3 n=normalize(vec3(.28,.86,-.42)),e1=normalize(cross(n,vec3(0,0,1))),e2=cross(n,e1),sl=normalize(vec3(-.82,.36,-.46));
  vec2 h=hit(P,d,D0,RS);float dn=dot(d,n),tr=dot(D0-P,n)/dn;
  if(h.x>0.){vec3 q=(P+d*h.x-D0)/RS,g=vec3(dot(q,e1),dot(q,n),dot(q,e2));float mu=max(dot(q,-d),0.),li=smoothstep(-.06,1.,dot(q,sl));g.xz=rot(T*.02)*g.xz;
   vec3 k=textureLod(SATT,ball(g),max(log2(h.x*PX/max(mu,.12)*2048./(6.2831853*RS)),0.)).rgb;k*=k;
   vec3 p=q*RS;float ts=-dot(p,n)/dot(sl,n);if(ts>0.)li*=1.-.80*rings(length(p+sl*ts),2.).a;      // the rings throw a shadow on the clouds
   k*=vec3(1.05,.98,.86)*li*(.45+.62*pow(mu,.45))*1.75;c=mix(c,k,W.y);hide=1.-W.y;add*=1.-W.y;}
  if(tr>0.&&(h.x<0.||tr<h.x)){vec3 q=P+d*tr-D0;float r=length(q);
   vec4 k=rings(r,clamp(log2(tr*PX/max(abs(dn),.08)*2048./8.7),0.,7.));
   if(k.a>.003){float b=dot(q,sl),sh=dot(q,q)-b*b;float lit=b>0.?1.:smoothstep(RS*RS*.94,RS*RS*1.05,sh);      // and the planet throws one on the rings
    vec3 col=k.rgb*k.rgb*vec3(1.12,1.02,.90)*(1.9*lit+.015)*(.93+.10*vn(vec3(r*42.,1.,2.)));c=mix(c,col,min(k.a*1.05,1.)*W.y);add*=1.-k.a*W.y;}}
 }
 // ---- pulsar
 if(W.z>.001){
  float a=T*1.15;vec3 ax=normalize(vec3(sin(a)*.78,.62,cos(a)*.78));
  vec3 m=K0-P;float tc=dot(m,d),b=length(P+d*tc-K0);
  for(int i=0;i<2;i++){float sg=i==0?1.:-1.;vec3 z=seg(P,d,K0,K0+ax*sg*46.);float s=z.y*46.;
   float w=.05+s*.034;float g=.55*exp(-z.x*z.x/(w*w))/(.55+s*.24)*smoothstep(1.,.55,z.y);
   float face=pow(max(dot(ax*sg,normalize(P-K0)),0.),14.);
   add+=W.z*vec3(.48,.80,1.)*g*(.95+.35*vn(vec3(s*1.6-T*7.,a,0.)))*(1.+2.*face);
   add+=W.z*vec3(.60,.82,1.)*face*.55*exp(-b*.10);}
  vec3 kn=normalize(vec3(.50,.10,-.86)),kx=normalize(cross(kn,vec3(0,1,0))),ky=cross(kx,kn);float kt=dot(K0-P,kn)/dot(d,kn);
  if(kt>0.){vec3 q=P+d*kt-K0;vec2 p=vec2(dot(q,kx),dot(q,ky))/17.;float r=length(p);if(r<1.){vec3 k=textureLod(CRB,vec2(.5+p.x*.5,.5-p.y*.5),max(log2(kt*PX*2048./34.),0.)).rgb;k*=k;c+=W.z*k*1.25*smoothstep(1.,.72,r)*hide;}}
  if(tc>0.){add+=W.z*(vec3(.80,.92,1.)*exp(-b*b*9.)*4.+vec3(.22,.50,.95)*.05/(b*b*.9+.15));}
  if(false){
   vec3 q=P+d*tc-K0;float sh=length(q*vec3(1.,1.5,1.));float f=fbm(q*.36+T*.02,5);
   add+=W.z*vec3(.62,.16,.30)*exp(-pow((sh-10.5+f*6.)/2.0,2.))*.30*f+W.z*vec3(.10,.34,.46)*exp(-sh*.17)*.16*f;}
 }
 // ---- spiral galaxy
 if(W.w>.001){
  vec3 n=normalize(vec3(.20,.80,-.56)),e1=normalize(cross(n,vec3(0,0,1))),e2=cross(n,e1);
  float dn=dot(d,n),t=dot(G0-P,n)/dn;
  if(t>0.){vec3 q=P+d*t-G0;vec2 p=rot(T*.004)*vec2(dot(q,e1),dot(q,e2))/50.;float r=length(p);
   if(r<1.){vec3 k=textureLod(GALT,vec2(.5+p.x*.5,.5-p.y*.5),max(log2(t*PX/max(abs(dn),.15)*2048./100.),0.)).rgb;k*=k;c=c*(1.-.6*W.w*smoothstep(1.,.3,r))+W.w*k*1.7*smoothstep(1.,.62,r);}}
 }
 // ---- home
 if(W2.x>.001){
  float R0=10.;vec3 m=E0-P;float tc=dot(m,d),b=length(P+d*tc-E0);
  vec3 ld=LF*d;float hb=dot(PL+vec3(0,R0,0),ld),hc=dot(PL,PL)+2.*R0*PL.y,hk=hb*hb-hc;vec2 t=vec2(hk<0.||hb>0.?-1.:hc/(sqrt(max(hk,0.))-hb));
  if(t.x>0.){
   vec3 q=PL+ld*t.x,n=((q+vec3(0,R0,0))/R0)*LF,g=n;g.yz=rot(-.42)*g.yz;g.xz=rot(SPIN)*g.xz;
   vec2 uv=vec2(atan(g.x,g.z)/6.2831853+.5,.5-asin(clamp(g.y,-1.,1.))/3.1415927);
   float foot=t.x*PX/max(dot(n,-d),.12);
   vec3 day=textureLod(DAY,uv,max(log2(max(foot*LODD,1e-4)),0.)).rgb;float nl=textureLod(LGT,uv,max(log2(max(foot*LODK,1e-4)),0.)).r;
   vec2 iu=(uv-vec2(.672222,.277778))/vec2(.1,.2);vec2 ie=smoothstep(vec2(0.),vec2(.05),iu)*smoothstep(vec2(1.),vec2(.95),iu);float im=ie.x*ie.y*INK;
   if(im>0.){float il=max(log2(max(foot*651.9,1e-4))-.35,0.);day=mix(day,textureLod(IND,iu,il).rgb,im);nl=mix(nl,textureLod(INN,iu,il).r,im);}
   float ck=0.;
   if(CTK>0.&&foot<.0022){                           // closer in: Punjab, Chandigarh, its sectors, and Sector 30
    vec4 l=ground(q.xz*637.1,foot*637.1);day=mix(day,l.rgb,l.a);ck=l.a;}
   vec3 nc=vec3(nl);float cl=textureLod(NGT,uv+vec2(T*.0002,0.),max(log2(max(foot*65.2,1e-4)),0.)).r;cl=smoothstep(.12,.95,cl)*CLD*(1.-.55*im)*(1.-ck);
   day*=day;float mu=dot(n,SUN),li=smoothstep(-.10,.32,mu);
   float sea=smoothstep(.02,.07,day.b-day.r)*(1.-ck);vec3 hv=normalize(SUN-d);
   vec3 k=pow(day,vec3(1.12))*1.02*li+sea*vec3(1.,.8,.6)*pow(max(dot(n,hv),0.),60.)*.7*li;
   k=mix(k,vec3(.74,.77,.80)*li,cl*.88);
   k+=vec3(1.,.62,.28)*pow(max(nc.r-.09,0.)*1.2,1.4)*3.2*smoothstep(.12,-.14,mu)*(1.-cl*.5);
   float fr=pow(1.-max(dot(n,-d),0.),2.6);
   k+=vec3(.22,.50,1.)*fr*(.10+1.3*smoothstep(-.25,.4,mu))+vec3(1.,.35,.12)*fr*.5*exp(-pow((mu+.02)/.11,2.));
   c=mix(c,k,W2.x);add*=1.-W2.x;
  }else if(tc>0.){float x=b-R0;vec3 n=normalize(P+d*tc-E0);float mu=dot(n,SUN);
   add+=W2.x*vec3(.25,.52,1.)*exp(-x*4.6)*(.06+.95*smoothstep(-.35,.4,mu));}
 }
 o=vec4(cloudy(film(c+add*1.),(gl_FragCoord.xy-.5*R)/R.y),1.);
}`;

// The ascent. S runs from 0 (dawn on the ground) to 1 (space). Metres near the rocket, kilometres for the planet.
export const LAUNCH = COMMON + `
uniform float S,RY,IGN;uniform vec4 PT;uniform vec3 CP,PR;   // PR: the camera measured from the rocket, so nothing jitters at 600 km
float LIT,HI;uniform vec3 P,SUNL;uniform mat3 M;uniform sampler2D DAY,SGN,TRE;
const float RE=6371.;
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
float cap(vec3 p,float a,float b,float r){p.y-=clamp(p.y,a,b);return length(p)-r;}
float cyl(vec3 p,float a,float b,float r){vec2 d=vec2(length(p.xz)-r,abs(p.y-.5*(a+b))-.5*(b-a));return min(max(d.x,d.y),0.)+length(max(d,0.));}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float ogive(vec3 p){float h=clamp((p.y-44.)/13.,0.,1.);return length(p.xz)-2.5*sqrt(max(1.-h*h*.985,0.));}
int PART;float ID;vec3 Q;
void take(inout float d,float e,float id,vec3 q){if(e<d){d=e;ID=id;Q=q;}}
const vec3 WN=vec3(.4954,.2004,-.8453);           // which way the window faces
float capsule(vec3 p,inout float d){              // base at y = 0
 float r=mix(2.15,.78,clamp(p.y/4.7,0.,1.));float c=max((length(p.xz)-r)*.95,max(-p.y,p.y-4.7));c=min(c,cyl(p,-.35,.12,2.25));c=min(c,cyl(p,4.6,5.1,.55));
 vec3 w=p-vec3(0.,2.45,0.)-WN*1.36;float a=dot(w,WN),b=length(w-WN*a);
 c=min(c,max(abs(b-.80)-.09,abs(a)-.20));
 take(d,c,3.,p);take(d,max(b-.74,abs(a)-.10),5.,vec3(b,a,0.));return d;}
float ship(vec3 p){
 float d=1e5;
 if(PT.w>.5){                                     // under three parachutes, then on the grass
  vec3 q=p-CP;float k=smoothstep(.03,.15,S);vec3 u=q/1.7;float e=1e5;capsule(u,e);d=e*1.7;if(k<.02)return d;
  float a0=atan(q.z,q.x),sec=6.2831853/3.,a1=(floor(a0/sec)+.5)*sec;
  vec3 c=vec3(cos(a1)*7.2,8.+26.*k,sin(a1)*7.2);c.x-=16.*(1.-k);vec3 g=q-c;g.y/=max(k,.12);
  float dome=max(abs(length(g*vec3(1.,1.35,1.))-6.6)-.07,-g.y-.6)*.62;take(d,dome,4.,g);
  vec3 top=vec3(0.,8.4,0.);for(int i=0;i<4;i++){float an=float(i)*1.5708+.6;vec3 rim=c+vec3(cos(an)*6.5,-.4,sin(an)*6.5)-top,h=q-top;float s=clamp(dot(h,rim)/dot(rim,rim),0.,1.);take(d,length(h-rim*s)-.045,6.,q);}
  return d*.9;}
 if(PT.y<1.){vec3 q=p;q.y+=95.*PT.y*PT.y;float e=max(length(q.xz)-2.5,max(5.-q.y,q.y-32.));e=min(e,cyl(q,2.6,5.,1.7));take(d,e*.95,1.,q);}
 take(d,max(length(p.xz)-2.5,max(32.-p.y,p.y-44.)),1.,p);take(d,cyl(p,29.9,32.,1.15),7.,p);
 if(PT.x<1.){vec3 q=p;q.xz=abs(q.xz*mat2(.7071,-.7071,.7071,.7071));if(q.z>q.x)q.xz=q.zx;q.x-=3.75+17.*PT.x;q.y+=46.*PT.x*PT.x;
  q.y-=14.;q.xy=rot(-.75*PT.x)*q.xy;q.y+=14.;
  float g=clamp((q.y-20.)/7.,0.,1.);take(d,max(length(q.xz)-1.25*sqrt(max(1.-g*g*.98,0.)),max(2.5-q.y,q.y-27.))*.7,2.,q);}
 if(PT.z<=0.)take(d,max(ogive(p),max(44.-p.y,p.y-57.))*.72,1.,p);
 else{capsule(p-vec3(0.,44.3,0.),d);
  if(PT.z<1.){vec3 q=p;float sd=dot(p.xz,vec2(.8628,.5056))>0.?1.:-1.;vec2 ax=vec2(.8628,.5056)*sd;float al=dot(q.xz,ax);vec2 ot=q.xz-ax*al;
   al-=10.*PT.z*PT.z+1.2*PT.z;q.y+=16.*PT.z*PT.z;vec2 m=rot(-.85*PT.z)*vec2(al,q.y-44.);al=m.x;q.y=m.y+44.;q.xz=ot+ax*al;
   float o=ogive(q);take(d,max(max(max(o,-o-.16),max(44.-q.y,q.y-57.)),-al)*.72,8.,q);}}
 return d;}
float tower(vec3 p){
 vec3 q=p-vec3(11.,0.,3.);float d=box(q-vec3(0,29.,0),vec3(2.3,29.,2.3));if(d>1.5)return d;
 vec3 e=q;e.y=mod(e.y,4.)-2.;
 float f=max(length(max(vec2(1.95)-abs(q.xz),0.))*0.+min(2.3-abs(q.x),2.3-abs(q.z))-.28,-9.);
 float post=max(max(1.95-abs(q.x),1.95-abs(q.z)),box(q-vec3(0,29.,0),vec3(2.3,29.,2.3)));
 float beam=max(abs(e.y)-.16,d);beam=max(beam,min(1.9-abs(q.x),1.9-abs(q.z))*-1.<0.?-9.:beam);
 float x=abs(abs(e.x)-abs(e.y))-.12;x=max(x*.7,max(d,min(2.05-abs(q.x),2.05-abs(q.z))));
 return min(min(post,max(abs(e.y)-.14,d)),x);}
float mapS(vec3 p){
 if(PART==0)return ship(p);
 float b=tower(p);if(PT.w<.5)b=min(b,box(p-vec3(5.6,41.,1.4),vec3(3.6,.35,.35)));ID=9.;Q=p;return min(b,box(p-vec3(0,.6,0),vec3(13.,1.1,11.)));}
// The CSIR-CSIO main building at Chandigarh: a long concrete slab with ribbon windows, boxes met exactly by the ray.
const vec3 BC=vec3(-66.,0.,-80.);const float BY=.45;
vec2 slab(vec3 o,vec3 r,vec3 lo,vec3 hi,out vec3 n){vec3 iv=1./r,a=(lo-o)*iv,b=(hi-o)*iv,m=min(a,b),x=max(a,b);
 float t0=max(m.x,max(m.y,m.z)),t1=min(x.x,min(x.y,x.z));n=-sign(r)*step(m.yzx,m.xyz)*step(m.zxy,m.xyz);return t0>t1||t1<0.?vec2(1e6):vec2(t0,t1);}
float band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec4 campus(vec3 ro,vec3 rd,vec3 sky0,vec3 bgc,float tmax){            // colour and distance
 float cs=cos(BY),sn=sin(BY);mat2 m=mat2(cs,-sn,sn,cs);vec3 o=ro-BC,r=rd;o.xz=m*o.xz;r.xz=m*r.xz;r+=vec3(equal(r,vec3(0.)))*1e-5;
 vec3 sl=SUNL;sl.xz=m*sl.xz;float best=tmax,id=0.;vec3 n=vec3(0,1,0),k;vec2 h;
 h=slab(o,r,vec3(-64,-.1,-24),vec3(72,34,63),k);if(h.x>tmax)return vec4(bgc,tmax);
 h=slab(o,r,vec3(-62,0,0),vec3(50,22,17),k);if(h.x>0.&&h.x<best){best=h.x;id=1.;n=k;}
 h=slab(o,r,vec3(50,0,-3),vec3(63,26,17),k);if(h.x>0.&&h.x<best){best=h.x;id=2.;n=k;}
 h=slab(o,r,vec3(-62.6,22,-.9),vec3(50,23.2,17.6),k);if(h.x>0.&&h.x<best){best=h.x;id=3.;n=k;}
 h=slab(o,r,vec3(24,4.4,-13),vec3(43,6.1,0),k);if(h.x>0.&&h.x<best){best=h.x;id=4.;n=k;}
 h=slab(o,r,vec3(25,0,-12),vec3(26.4,4.4,-10.6),k);if(h.x>0.&&h.x<best){best=h.x;id=3.;n=k;}
 h=slab(o,r,vec3(40.6,0,-12),vec3(42,4.4,-10.6),k);if(h.x>0.&&h.x<best){best=h.x;id=3.;n=k;}
 h=slab(o,r,vec3(-48,0,46),vec3(70,17,62),k);if(h.x>0.&&h.x<best){best=h.x;id=5.;n=k;}
 h=slab(o,r,vec3(-60,0,-19),vec3(21,1.15,-17.6),k);if(h.x>0.&&h.x<best){best=h.x;id=6.;n=k;}
 h=slab(o,r,vec3(46,0,-19),vec3(62,1.15,-17.6),k);if(h.x>0.&&h.x<best){best=h.x;id=6.;n=k;}
 vec3 col=vec3(0);float w=max(best*PX,.02);
 if(id>.5){
  vec3 p=o+r*best;float u=abs(n.x)>.5?p.z:p.x,fl=4.4,f=mod(p.y,fl),li=max(dot(n,sl),0.);
  vec3 con=(id>1.5&&id<2.5?vec3(.66,.60,.50):vec3(.62,.60,.55))*(.90+.12*vn(vec3(p.xy*.5,p.z*.5))-.09*vn(vec3(u*1.7,p.y*.12,3.)));
  if(id>1.5&&id<2.5)con*=1.-.16*max(1.-band(mod(p.y,2.2),.05,2.15,w),1.-band(mod(u,3.1),.05,3.05,w));      // stone cladding joints
  vec3 amb=mix(vec3(.05,.06,.10),vec3(.36,.38,.46),LIT)*(.75+.25*n.y);
  vec3 sunc=mix(vec3(1.,.66,.42),vec3(1.,.95,.86),HI)*1.35*LIT;
  col=con*(amb+sunc*li);
  if(abs(n.y)<.5&&(id<1.5||id>4.5&&id<5.5)){
   float win=band(f,1.35,4.0,w)*step(p.y,21.8);
   float mu=mod(u,3.),ju=1.-band(mu,.09,2.91,w),cu=mod(u,9.),jc=1.-band(cu,.45,8.55,w);
   vec2 cell=vec2(floor(u/3.),floor(p.y/fl));float rn=h31(vec3(cell,id));
   vec3 rf=reflect(r,n);vec3 gl=mix(vec3(.016,.030,.046),sky0,.05+.14*rn)*(.55+.45*LIT);
   gl*=mix(1.,.55,smoothstep(3.0,4.0,f)*LIT);                                   // shade of the slab above
   gl=mix(gl,vec3(.42,.40,.36)*(amb+.3*sunc*li),.55*step(.72,rn)*band(f,2.2+1.2*fract(rn*7.),4.0,w));  // blinds
   float on=step(.42,fract(rn*13.7))*(1.-LIT*.93);gl+=vec3(1.,.74,.40)*on*(.75+.4*fract(rn*31.))*mix(1.,.6,smoothstep(1.4,4.,f));
   gl=mix(gl,vec3(.30,.30,.29)*(amb+sunc*li),ju);
   float ac=step(.80,fract(rn*5.3))*band(mu,.7,1.9,w)*band(f,1.35,2.15,w);gl=mix(gl,vec3(.55)*(amb+sunc*li),ac);
   vec3 wall=col*(1.-.45*band(f,4.0,4.15,w))*(1.+.12*band(f,1.15,1.35,w));
   col=mix(wall,gl,win*(1.-jc));col*=1.-.30*win*jc;
  }
  if(id>1.5&&id<2.5&&n.z<-.5){float s=band(p.x,54.5,55.7,w)+band(p.x,57.3,58.5,w);col*=1.-.72*s*band(p.y,3.,16.4,w);
   vec2 q=vec2((62.4-p.x)/11.8,1.-(p.y-18.6)/6.4);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 g=textureLod(SGN,vec2(q.x,.5+q.y*.5),max(log2(best*PX*2048./11.8)-.5,0.));col=g.rgb*g.rgb*(.40+.85*LIT);}}
  if(id<1.5&&n.z<-.5){vec2 q=vec2((48.6-p.x)/46.,1.-(p.y-15.4)/6.2);if(q.y>0.&&q.y<1.&&q.x>0.&&q.x<1.){vec4 g=textureLod(SGN,vec2(q.x,.25+q.y*.25),max(log2(best*PX*2048./46.)-.5,0.));col=g.rgb*g.rgb*(.40+.85*LIT);}}
  if(id<1.5&&n.z<-.5&&p.y<4.3&&p.x>27.&&p.x<40.){float g=band(mod(p.x,2.2),.1,2.1,w);col=mix(vec3(.05),vec3(.08,.09,.10)+vec3(1.,.72,.40)*(.10+.5*(1.-LIT)),g);}
  if(id>5.5)col=vec3(.040,.075,.026)*(.45+1.1*vn(p*4.))*(amb+sunc*max(li,.25))*1.8;else col*=.55+.45*smoothstep(0.,3.5,p.y);
 }
 // rooftop letters
 {float t=(3.-o.z)/r.z;vec3 p=o+r*t;vec2 q=vec2((49.-p.x)/47.,1.-(p.y-23.5)/9.);
  if(t>0.&&t<best&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&r.z>0.){float g=textureLod(SGN,vec2(q.x,q.y*.25),max(log2(t*PX*2048./47.)-.5,0.)).a;
   if(g>.02){vec3 lc=mix(vec3(1.5,1.2,.85),vec3(.016,.045,.16),LIT);col=mix(best<tmax?col:bgc,lc,g);id=1.;if(g>.4||best<tmax)best=min(best,t);else best=t;}}}
 return vec4(id>.5?col:bgc,best);}
// Palms and shade trees: painted leaf by leaf beforehand, and always turned to the camera.
vec4 trees(vec3 ro,vec3 rd,vec3 bgc,vec3 haze,float tmax){
 vec3 c=bgc;float best=tmax,hl=length(rd.xz);if(hl<.05||ro.y>160.||ro.y<20.&&(rd.y>.30||rd.y<-.14))return vec4(c,best);vec2 f=rd.xz/hl,r=vec2(-f.y,f.x);
 float cs=cos(BY),sn=sin(BY);float tr=1.;vec3 acc=vec3(0);
 for(int i=0;i<34;i++){float a=float(i),q=fract(a*.618+.13),q2=fract(a*.755+.41);bool palm=i<9;                 // nearest first
  vec2 lp=vec2(47.-a*12.5,-15.5+q*1.2),b=palm?BC.xz+vec2(cs*lp.x-sn*lp.y,sn*lp.x+cs*lp.y):i<23?vec2(26.+(a-9.)*13.5+q*8.,24.+q2*52.):vec2(-150.-(a-23.)*14.,-34.+q2*70.);
  float hgt=palm?11.5+3.5*q:9.5+6.5*q2,hw=palm?hgt*.25:hgt*.52;vec2 w=b-ro.xz;float dt=dot(w,f);if(dt<4.)continue;float x=-dot(w,r);if(abs(x)>hw)continue;
  float t=dt/hl,y=ro.y+rd.y*t;if(t>best+.5||y<-.2||y>hgt)continue;float s=x/hw*(q>.5?-1.:1.)*.5+.5;vec2 uv=vec2(s,1.-(y+.15)/(hgt+.15));float k=floor(q2*3.99);
  uv=palm?vec2((q>.5?.5:.75)+uv.x*.25,uv.y):vec2(mod(k,2.)*.25+uv.x*.25,floor(k*.5)*.5+uv.y*.5);uv=clamp(uv,vec2(.002),vec2(.998));
  vec4 g=textureLod(TRE,uv,clamp(log2(t*PX*1024./(palm?hgt:hgt*2.)),0.,5.));if(g.a<.01)continue;if(palm)g.rgb*=vec3(.74,.86,.80);
  vec3 col=g.rgb*g.rgb*mix(vec3(.10,.12,.20),vec3(1.25,1.10,.98),LIT)*(1.+.35*HI);col=mix(col,haze,1.-exp(-t/1500.));
  acc+=tr*g.a*col;tr*=1.-g.a;if(tr<.03)break;}
 return vec4(acc+c*tr,tr<.5?min(best,900.):best);}
vec3 air(vec3 d,float a,float hy){            // a: how much air is left above us, 1 on the ground
 float e=max(d.y-hy,0.),s=max(dot(d,SUNL),0.);
 float thin=mix(30.,3.4,a),h=exp(-e*thin);
 float near=pow(s,3.)*.75+.25;
 vec3 warm=vec3(1.,.44,.16),rose=vec3(.78,.36,.34),blue=vec3(.13,.27,.52);
 vec3 c=mix(blue*.55,vec3(.035,.075,.19),smoothstep(0.,.75,e))*a;
 c+=h*mix(vec3(.20,.42,.85)*.9,mix(rose,warm,near)*(.34+.85*near),a)*mix(.9,1.,a);
 c+=exp(-e*thin*3.)*warm*near*.55;
 c=mix(c,(vec3(.10,.24,.55)+h*vec3(.42,.46,.46))*mix(.15,1.,a),HI*a);c=c*LIT+(1.-LIT)*vec3(.010,.016,.040)*(.5+h)*a;
 c+=LIT*vec3(1.,.66,.36)*(pow(s,40.)*.35*(.25+.75*a)+pow(s,mix(5000.,900.,a))*2.2);
 return c;}
float sheet(vec2 p){float w=fbm(vec3(p*.35,2.),3);return smoothstep(.47,.80,fbm(vec3(p*.62+w*1.6,T*.006),5));}
void main(){
 LIT=smoothstep(-.24,.06,SUNL.y);HI=smoothstep(.12,.6,SUNL.y);
 vec3 d=ray();float h=max(P.y*.001,.0012),a=exp(-h/9.5);
 float hy=-sqrt(max(h*(2.*RE+h),0.))/(RE+h);
 float night=max(1.-smoothstep(.0,.42,a),(1.-LIT)*smoothstep(-.02,.22,d.y));vec3 c=night>.002?sky(M*d,0.)*night:vec3(0.);vec3 aircol=air(d,a,hy);c+=aircol;
 float tg=1e6;
 float az=atan(d.x,d.z),low=1.-smoothstep(.006,.05,h);
 if(low>0.&&d.y<.045&&d.y>hy-.001){vec3 hz0=air(vec3(d.x,hy+.004,d.z),a,hy);
  float hill=.006+.034*fbm(vec3(az*5.,3.,0.),4)*low;c=mix(c,mix(vec3(.05,.07,.10)*LIT,hz0,.72),smoothstep(hill+.0012,hill-.0012,d.y));
  float tree=hy+(.0035+.0135*fbm(vec3(az*46.,7.,0.),5))*low;c=mix(c,mix(vec3(.018,.026,.014)*LIT,hz0,.30),smoothstep(tree+.0007,tree-.0007,d.y));}
 float bq=d.y*(RE+h),dq=bq*bq-h*(2.*RE+h);
 if(d.y<0.&&dq>0.){                            // the planet
  tg=-bq-sqrt(dq);vec3 g=vec3(P.x*.001,0.,P.z*.001)+d*tg;
  vec2 q=g.xz;
  float field=fbm(vec3(q*9.,1.),4),patchy=fbm(vec3(q*1.7,4.),4);
  vec3 k=mix(vec3(.018,.030,.014),vec3(.075,.070,.030),smoothstep(.35,.7,patchy))*(.55+.9*field);
  float close=1.-smoothstep(.1,1.6,tg);if(close>0.){float t1=fbm(vec3(q*vec2(150.,150.),2.),4),rows=.5+.5*sin(q.x*900.+q.y*260.+t1*5.);k*=mix(1.,.45+1.0*t1+.22*rows*smoothstep(.5,.05,tg),close);if(tg<.10){vec2 b=q*1000.;float pw=tg*1000.*PX/max(-d.y,.03),f1=1.-smoothstep(.05,.35,pw),f2=1.-smoothstep(.015,.10,pw);k*=1.+f1*1.5*(vn(vec3(b*3.1,5.))-.5)+f2*1.7*(vn(vec3(b*13.,8.))-.5);}
   if(tg<.12)k*=mix(1.,.5+vn(vec3(q*vec2(9000.,2600.),1.))*.5+vn(vec3(q*vec2(3100.,1200.),2.))*.6,1.-tg/.12);k=mix(k,vec3(.13,.095,.030),close*smoothstep(.42,.70,fbm(vec3(q*14.,6.),3))*.75);k+=vec3(.16,.08,.02)*close*LIT*pow(t1,2.)*max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(SUNL.x,0.,SUNL.z))),0.);}
  if(tg<.9&&h<.4){vec2 m=g.xz*1000.-BC.xz;float cs=cos(BY),sn=sin(BY);m=mat2(cs,-sn,sn,cs)*m;float w=max(tg*1000.*PX/max(-d.y,.02),.05)*.5;
   float road=band(m.y,-31.,-23.5,w)*band(m.x,-400.,400.,w),drive=band(m.x,29.,38.,w*.3)*band(m.y,-24.,-10.,w),apron=1.-smoothstep(30.,31.,length(g.xz*1000.));
   float path=band(g.x*1000.,-4.,4.,w*.3)*band(g.z*1000.,-70.,0.,w);
   float lawn=band(m.y,-120.,46.,3.)*band(m.x,-130.,120.,3.);k=mix(k,vec3(.040,.066,.018)*(.8+.5*vn(vec3(m*.9,1.)))*(1.+.16*sign(sin(m.x*.785))),lawn*.8);
   float pave=max(max(road,drive),max(apron,path));k=mix(k,vec3(.115,.110,.105)*(.85+.3*vn(vec3(m*2.,2.))),pave);k=mix(k,vec3(.5),band(m.y,-31.4,-31.,w)*.6+band(m.y,-23.5,-23.1,w)*.6);}
  vec4 real=tg>.12&&h<30.?ground(q,tg*PX/max(-d.y,.05)):vec4(0.);real.a*=smoothstep(.12,.5,tg)*(1.-smoothstep(18.,30.,h));k=mix(k,real.rgb*real.rgb*.72,real.a);
  float river=real.a>.5?1.:abs(fbm(vec3(q*.34,8.),4)-.5);k=mix(vec3(.28,.17,.13),k,smoothstep(.0,.012,river));
  float la=.245+g.z/RE,lo=1.385+g.x/(RE*.97);
  vec3 tex=textureLod(DAY,vec2(lo/6.2831853+.5,.5-la/3.1415927),max(log2(tg*PX/9.8),0.)).rgb;tex*=tex;tex*=.62+.76*fbm(vec3(q*.05,3.),5);
  k=mix(k,tex*vec3(1.05,.86,.74)*1.25,smoothstep(3.,26.,h));
  float wide=smoothstep(14.,45.,h);if(wide>0.){float w0=fbm(vec3(q*.006,5.),3),cl=smoothstep(.46,.72,fbm(vec3(q*.014+w0*2.2,T*.004),6));k=mix(k,vec3(.86,.80,.78),cl*wide*.9);}
  k*=mix(.05,1.,LIT)*(1.+HI);
  float hz=1.-exp(-tg/mix(mix(4.5,16.,smoothstep(.05,1.,h)),900.,smoothstep(.5,120.,h)));
  hz*=1.-.42*low;c=mix(k,air(vec3(d.x,hy+.004,d.z),a,hy)*mix(1.,.55,1.-a),hz);
 }
 // cloud sheet at 3.2 km, seen from below and from above
 float dc=(3.2-h)/d.y;
 if(dc>0.&&dc<tg&&dc<170.){vec2 q=vec2(P.x,P.z)*.001+d.xz*dc;float s0=sheet(q),s1=s0>.004?sheet(q+SUNL.xz*.28):0.;
  float up=step(h,3.2);vec3 k=mix(vec3(.90,.62,.50),vec3(.30,.27,.36),clamp(s1*1.15-.05,0.,1.));k+=vec3(1.,.45,.18)*pow(max(dot(d,SUNL),0.),6.)*(.9-.6*s1);
  k=mix(k,k*.8+.08,up);k=mix(k,vec3(dot(k,vec3(.33)))*1.25,HI)*mix(.05,1.,LIT);c=mix(c,mix(k,aircol,1.-exp(-dc/60.)),s0*.92*exp(-dc/95.));}
 // rocket and pad
 float gl=IGN;vec3 fire=vec3(1.,.52,.18);
 float ts=1e6;
 if(P.y<9000.){float lim=tg*1000.;vec4 q=campus(P,d,air(vec3(-d.x,abs(d.y)+.1,-d.z),a,hy),c,min(lim,9000.));float fo=1.-exp(-q.w/5200.);if(q.w<min(lim,9000.)){c=mix(q.rgb,aircol,fo);ts=q.w;}
  if(P.y<400.){q=trees(P,d,c,aircol,min(ts,min(lim*1.02+3.,9000.)));c=q.rgb;}}
 for(int j=0;j<2;j++){
  if(j==1&&RY>=1500.)break;PART=j;bool cap=PT.w>.5;vec3 O=j==0&&!cap?PR:P;
  vec2 bc=j==1?vec2(2.,1.):cap?CP.xz-vec2(3.,0.):vec2(0.),bo=O.xz-bc;
  float br=j==1?18.:cap?18.:5.4+(PT.x<1.?26.*PT.x:0.)+(PT.z<1.?20.*PT.z:0.);
  float lo=j==1?-1.:cap?CP.y-1.:2.-(PT.y<1.?95.*PT.y*PT.y:-27.)-(PT.x<1.?62.*PT.x:0.),hi=j==1?62.:cap?CP.y+44.:60.;
  float ba=max(dot(d.xz,d.xz),1e-6),ob=dot(bo,d.xz),od=ob*ob-ba*(dot(bo,bo)-br*br);if(od<=0.)continue;
  float t=(-ob-sqrt(od))/ba,te=(-ob+sqrt(od))/ba,y0=(lo-O.y)/d.y,y1=(hi-O.y)/d.y;t=max(max(t,min(y0,y1)),0.);te=min(min(te,max(y0,y1)),ts);
  float hit=-1.;for(int i=0;i<96;i++){if(t>te)break;float m=mapS(O+d*t);if(m<.0005*t+.0004){hit=t;break;}t+=m;}
  if(hit<0.||hit>tg*1000.)continue;
  ts=hit;vec3 p=O+d*ts;mapS(p);float id=ID;vec3 q=Q;float ee=clamp(ts*.0006,.004,.05);vec2 e=vec2(1.,-1.)*ee;
  vec3 n=normalize(e.xyy*mapS(p+e.xyy)+e.yyx*mapS(p+e.yyx)+e.yxy*mapS(p+e.yxy)+e.xxx*mapS(p+e.xxx));
  vec3 al=vec3(.16,.15,.15);float gloss=.35;
  if(id<1.5||id>7.5&&id<8.5){al=vec3(.80,.78,.74);
   al=mix(al,vec3(.05,.055,.07),step(abs(q.y-31.),.9)+step(abs(q.y-9.),2.));al=mix(al,vec3(.86,.20,.16),step(abs(q.y-33.4),.5));al*=1.-.25*step(.96,fract(q.y*.21));
   al*=.93+.07*step(.03,abs(fract(atan(q.z,q.x)*1.27324)-.5));if(q.y<5.)al=vec3(.09);if(id>7.5&&dot(n,vec3(q.x,0.,q.z))<0.)al=vec3(.34,.30,.20);}
  else if(id<2.5)al=mix(vec3(.80,.78,.74),vec3(.10,.10,.12),step(q.y,6.));
  else if(id<3.5){al=mix(vec3(.62,.60,.57),vec3(.10,.075,.06),step(q.y,.14));float a=atan(q.z,q.x);al*=.82+.18*smoothstep(.0,.05,abs(fract(a*1.9099)-.5));al*=.85+.15*smoothstep(.0,.05,abs(fract(q.y*.9)-.5));al*=.86+.28*vn(q*9.);if(PT.w>.5)al*=mix(vec3(.40,.30,.24),vec3(1.),smoothstep(.0,3.6,q.y+vn(q*3.)*1.4));}
  else if(id<4.5){float a=atan(q.z,q.x);al=mix(vec3(.90,.40,.12),vec3(.88,.86,.80),step(.5,fract(a*1.9099)));if(dot(n,q)<0.)n=-n;gloss=0.;}
  else if(id<5.5){al=vec3(.004,.0045,.006);gloss=.25*smoothstep(1.2,9.,ts);}
  else if(id<6.5)al=vec3(.5);else if(id<7.5)al=vec3(.12,.11,.11);
  float li=max(dot(n,SUNL),0.),fr=pow(1.-max(dot(n,-d),0.),3.);if(id>3.5&&id<4.5)li=.35*li+.35*max(dot(-n,SUNL),0.)+.2;
  vec3 am=mix(vec3(.05,.07,.12),vec3(.22,.24,.34)*mix(.16,1.,LIT),a)*(.6+.4*n.y);am+=(vec3(.16,.20,.28)*max(.35-n.y*.65,0.)+vec3(.40,.38,.37)*pow(max(dot(n,normalize(-d+vec3(.5,.55,-.1))),0.),1.5))*(1.-a);
  vec3 k=al*(am+mix(vec3(1.,.66,.42),vec3(1.,.95,.86),max(HI,1.-a))*li*1.5*LIT)+fr*air(reflect(d,n),a,hy)*gloss;
  if(id<2.5&&n.y<-.6&&PT.x>0.)k=vec3(.03);
  float fd=length(p-vec3(0,j==0&&!cap?-6.:RY-6.,0));k+=al*fire*gl*max(.25-.75*n.y,0.)*260./(fd*fd+90.);
  c=k;
 }
 // exhaust: tight near the ground, spreading as the air thins
 if(gl>.001){
  float spread=mix(1.,7.,1.-a),len=mix(46.,150.,1.-a);vec3 A=vec3(0,2.4,0),w=PR-A;vec3 u=vec3(0,-1,0);
  float ur=dot(u,d),uw=dot(u,-w)*-1.,rw=dot(d,w);uw=dot(u,w);
  float k=clamp((uw-ur*rw)/max(1.-ur*ur,1e-4),0.,len),t=max(dot(A+u*k-PR,d),0.);
  float b=length(PR+d*t-A-u*k),f=k/len;
  float wd=(1.5+f*5.*spread*.55)*(1.+.12*sin(k*.9-T*38.)*(1.-f));
  float n=vn(vec3(b*.5,k*.16-T*16.,T*3.));
  float g=exp(-b*b/(wd*wd))*pow(1.-f,1.4)*(.75+.5*n);
  float vis=(t<ts?1.:0.);
  c+=gl*vis*(mix(vec3(1.,.36,.10),vec3(1.,.90,.68),smoothstep(.15,.8,g))*g*mix(3.4,1.5,1.-a)+fire*.9*exp(-b*.10)*exp(-f*2.)*mix(.55,.12,1.-a));
 }
 // smoke: rolls out from the pad, then hangs as a column
 if(gl>.001&&RY<5000.){
  float g=clamp((S-.10)/.16,0.,1.);vec3 acc=vec3(0);float tr=1.;
  float sr=16.+130.*g,sa=max(dot(d.xz,d.xz),1e-6),sb=dot(P.xz,d.xz),sd=sb*sb-sa*(dot(P.xz,P.xz)-sr*sr);
  float s0=max((-sb-sqrt(max(sd,0.)))/sa,0.),s1=min((-sb+sqrt(max(sd,0.)))/sa,min(ts,tg*1000.)),yt=(max(RY,7.+34.*g)-P.y)/d.y;
  if(d.y>0.)s1=min(s1,yt);else if(P.y>max(RY,7.+34.*g))s0=max(s0,yt);
  float st=max(s1-s0,0.)/20.,t=s0+st*h31(vec3(gl_FragCoord.xy,fract(T*7.)));
  if(sd>0.&&s1>s0)for(int i=0;i<20;i++){vec3 p=P+d*t;
   float R=16.+130.*g,rr=length(p.xz)/R;
   float roll=smoothstep(1.,.25,rr)*smoothstep((7.+34.*g*(1.-rr*.5)),0.,p.y)*g;
   float cr=5.+g*7.+max(RY-p.y,0.)*.05;float col=smoothstep(cr,cr*.35,length(p.xz+vec2(sin(p.y*.03),cos(p.y*.021))*4.*g))*step(0.,p.y)*smoothstep(RY-6.,RY-45.,p.y);
   float de=max(roll,col*.8);
   if(de>.01){float f=fbm(p*vec3(.055,.05,.055)-vec3(T*.05,T*.34,0.),3)*1.06;de*=smoothstep(.34,.68,f+de*.13);
    float fd=length(p-vec3(0,max(RY-14.,3.),0));
    vec3 k=vec3(.36,.29,.30)*(.55+.55*f)+vec3(.95,.52,.30)*.35*max(dot(normalize(p-vec3(0,8.,0)),SUNL),0.)+fire*gl*300./(fd*fd+260.);
    float al=1.-exp(-de*st*.17);acc+=tr*al*k;tr*=1.-al;if(tr<.03)break;}
   t+=st;}
  c=c*tr+acc;
 }
 // inside the cloud sheet everything goes white for a moment
 float in_=exp(-pow((h-3.2)/.55,2.));float mist=fbm(vec3(gl_FragCoord.xy/R.y*2.2+vec2(0.,h*1.5),T*.1),4);
 c=mix(c,vec3(.80,.62,.56)*(.65+.5*mist),in_*(.72+.5*mist)*.93);
 o=vec4(cloudy(film(c*1.05),(gl_FragCoord.xy-.5*R)/R.y),1.);
}`;
