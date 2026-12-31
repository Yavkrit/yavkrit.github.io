// All light on this page is computed here. No video, no 3D library.
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,9.2,3.7);a*=.5;}return s;}
`;
const HEAD = `#version 300 es
precision highp float;precision highp int;
`;
export const VERT = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`;

// One face of a nebula sky. u=0 is our side of the wormhole, u=1 the far side.
export const SKY = HEAD + `in vec2 v;out vec4 o;uniform mat3 F;uniform float u;` + NOISE + `
void main(){
 vec3 d=normalize(F*vec3(v,1.));
 vec3 q=d*2.1+u*40.;
 vec3 w=vec3(fbm(q,5),fbm(q+5.2,5),fbm(q+9.7,5))-.5;
 float n=fbm(q*1.3+w*2.6,8),m=fbm(q*2.9-w*3.1+3.,7);
 vec3 ax=normalize(mix(vec3(.34,.93,.12),vec3(-.5,.62,.6),u));
 float z=dot(d,ax)+(m-.5)*.16;
 float band=exp(-z*z*13.);
 float dust=smoothstep(.40,.66,fbm(q*2.3+w*3.5+21.,8));
 float g=pow(max(n-.30,0.)*2.1,2.2);
 vec3 c;
 if(u<.5){
  c=vec3(.010,.013,.028)+vec3(.09,.12,.22)*g*.6;
  c+=band*(vec3(.42,.30,.23)*(.25+n)*.62+vec3(.55,.20,.12)*g*.55)*(1.-.86*dust);
  c+=vec3(.05,.14,.20)*pow(m,3.)*(1.-band);
 }else{
  c=vec3(.006,.022,.030)+vec3(.03,.26,.28)*g*.75*(.35+m);
  c+=band*(vec3(.12,.40,.42)*(.2+n)*.55+vec3(.62,.20,.26)*pow(g,1.5)*.85)*(1.-.8*dust);
  c+=vec3(.42,.10,.17)*pow(max(m-.42,0.)*2.4,2.4)*.8;
 }
 c+=(h31(vec3(gl_FragCoord.xy,u))-.5)/255.;
 o=vec4(sqrt(max(c,0.)),1.);
}`;

const COMMON = HEAD + `in vec2 v;out vec4 o;
uniform vec2 R;uniform float T,FL,PX,EXPO;uniform vec3 BH;uniform mat3 C;uniform samplerCube SA,SB;
` + NOISE + `
vec2 h22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
vec3 stars(vec3 d,float seed){
 vec3 a=abs(d);float f;vec2 uv;
 if(a.x>a.y&&a.x>a.z){uv=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){uv=d.xz/a.y;f=d.y>0.?3.:4.;}else{uv=d.xy/a.z;f=d.z>0.?5.:6.;}
 vec3 s=vec3(0);
 for(int i=0;i<3;i++){
  float n=i==0?26.:i==1?62.:130.;
  vec2 g=uv*n+f*37.+seed*91.+float(i)*13.,c=floor(g),r=h22(c),q=h22(c+71.3);
  if(q.x>(i==0?.07:i==1?.095:.12))continue;
  float dist=length(fract(g)-(.25+.5*r))/n;
  float mag=pow(q.y,8.)*(i==0?3.2:1.3)+.012;
  float w=max(PX*(.72+.55*pow(q.y,6.)),.0006);
  float k=exp(-dist*dist/(w*w))*min(1.,(w*w>PX*PX*4.)?1.:1.2);
  if(i==0)k+=.018*mag*exp(-dist*170.);
  s+=mag*k*mix(vec3(1.,.70,.50),vec3(.66,.80,1.),r.y);
 }
 return s;}
vec3 sky(samplerCube S,vec3 d,float seed){vec3 c=textureLod(S,d,0.).rgb;c*=c;return c*c*2.1+c*.30+stars(d,seed);}
vec3 hole_(vec3 c){float e=BH.z;if(e<.002)return c;
 vec2 p=v;p.x*=R.x/R.y;p-=BH.xy;p=mat2(.96,.28,-.28,.96)*p;float r=length(p)/e,px=2./R.y/e;if(r>3.)return c;
 c*=smoothstep(.44-px,.44+px,r);
 float an=atan(p.y,p.x),dop=1.+.75*cos(an);
 c+=vec3(1.,.72,.42)*exp(-pow((r-.465)/(.012+px),2.))*1.3*dop;
 float up=smoothstep(.46,.56,r)*exp(-pow(max(r-.56,0.)/.17,2.))*(.55+.45*vn(vec3(r*26.,an*2.,T*.5)));
 c+=vec3(1.,.50,.20)*up*.95*dop*smoothstep(-.5,.4,sin(an));
 vec2 q=vec2(p.x,p.y*7.)/e;float er=length(q),ea=atan(q.y,q.x);
 float dk=smoothstep(.60,.72,er)*(1.-smoothstep(1.25,1.95,er))*(.45+.75*vn(vec3(er*17.,cos(ea-T*1.6/er)*2.5,sin(ea-T*1.6/er)*2.5)));
 dk*=(p.y<0.||r>.45)?1.:0.;
 return c*(1.-.65*dk)+mix(vec3(1.,.42,.14),vec3(1.,.86,.66),smoothstep(1.7,.7,er))*dk*1.15*dop;}
vec3 film(vec3 c){c=hole_(c);c*=EXPO;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 q=gl_FragCoord.xy/R;c*=1.-.30*pow(length(q-.5)*1.3,2.4);
 return c+(h31(vec3(gl_FragCoord.xy,fract(T)*61.))-.5)*.022;}
vec3 ray(){vec2 p=v;p.x*=R.x/R.y;vec2 b=p-BH.xy;p-=b*BH.z*BH.z/max(dot(b,b),BH.z*BH.z*.05+1e-6);return normalize(C*vec3(p,FL));}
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
 if(l>0.)c=sky(SA,e,0.);
 else{
  c=sky(SB,e,1.)*1.25;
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

// Everything on the far side: a star with its red line, a planet-forming disc, a pulsar, a galaxy, and home.
export const WORLD = COMMON + `
uniform vec3 P;uniform vec4 W;uniform vec2 W2;uniform vec3 SUN;uniform float SPIN;
uniform sampler2D DAY,NGT,LGT;uniform float LODK;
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
void main(){
 vec3 d=ray(),c=sky(SB,d,1.),add=dustNear(P,d);float hide=1.;
 // ---- star, 5 units across
 if(W.x>.001){
  vec3 m=S0-P;float tc=dot(m,d),b=length(P+d*tc-S0),R0=5.;vec2 t=hit(P,d,S0,R0);
  vec3 ax=normalize(P+d*tc-S0);
  if(t.x>0.){
   vec3 n=(P+d*t.x-S0)/R0;float mu=max(dot(n,-d),0.);
   vec3 q=n*7.;vec3 w=vec3(vn(q+T*.05),vn(q+7.),vn(q+13.-T*.04))-.5;
   float cell=fbm(n*17.+w*2.2+T*.03,4),big=fbm(n*3.1+w*.9-T*.012,4);
   float vein=1.-abs(2.*fbm(n*9.+w*3.,4)-1.);
   float e=.42+.62*cell+.35*pow(vein,5.)+.7*(big-.45);
   e-=.75*smoothstep(.63,.76,big+.10*cell);
   e*=.35+.65*pow(mu,.55);
   vec3 k=mix(vec3(.62,.07,.01),vec3(1.,.36,.07),smoothstep(.05,.62,e));k=mix(k,vec3(1.,.78,.42),smoothstep(.62,1.25,e));
   c=mix(c,k*max(e,.05)*1.25,W.x);hide=1.-W.x;
  }
  if(tc>0.){
   float x=max(b-R0,0.),an=fbm(ax*3.6+vec3(0,0,T*.03),4),rayz=pow(fbm(ax*9.+T*.01,3),2.);
   add+=W.x*(vec3(1.,.48,.20)*exp(-x*1.15)*(t.x>0.?.0:.75)+vec3(1.,.55,.32)*(.55+1.6*rayz)*exp(-x*(.20+.42*an))*(t.x>0.?0.:.42));
  }
  // the red line: an arc from the pole of the star to a small world
  vec3 a0=S0+vec3(0,R0,0),b0=S0+vec3(-7,13.5,-5);vec3 last=a0;float best=1e3,bk=0.;
  for(int i=1;i<=14;i++){float k=float(i)/14.;vec3 g=mix(mix(a0,b0,k),mix(b0,Q0,k),k);vec3 z=seg(P,d,last,g);
   if(z.x/(1.+.0*z.z)<best&&(t.x<0.||z.z<t.x)){best=z.x;bk=(float(i)-1.+z.y)/14.;}last=g;}
  float wd=mix(.10,.26,bk),fl=.55+.75*vn(vec3(bk*34.-T*1.3,2.,T*.2));
  add+=W.x*vec3(1.,.10,.13)*(exp(-best*best/(wd*wd))*1.35*fl+.05*fl/(best*best*2.4+.12));
  vec2 z=hit(P,d,Q0,1.15);
  if(z.x>0.){vec3 n=(P+d*z.x-Q0)/1.15;float li=max(dot(n,normalize(S0-Q0)),0.);
   float cl=fbm(vec3(n.x*2.,n.y*9.,n.z*2.)+fbm(n*4.,3)*1.7,4);
   c=mix(c,vec3(1.,.80,.55)*li*(.35+.8*cl)+vec3(.9,.12,.12)*pow(max(n.y,0.),3.)*.45,W.x);add*=.12;}
 }
 // ---- planet-forming disc, the way a submillimetre telescope sees one
 if(W.y>.001){
  vec3 n=normalize(vec3(.28,.86,-.42));float dn=dot(d,n),t=dot(D0-P,n)/dn;
  if(t>0.){
   vec3 q=P+d*t-D0,e1=normalize(cross(n,vec3(0,0,1))),e2=cross(n,e1);
   vec2 p=vec2(dot(q,e1),dot(q,e2));float r=length(p),A=atan(p.y,p.x);
   if(r<21.){
    float om=T*.9/pow(r+1.5,1.5);vec2 sp=p*rot(om);
    float tex=fbm(vec3(sp*.55,r*.8),4),fine=fbm(vec3(r*5.,0.,3.),3);
    float g=exp(-r*r/95.)*1.05;
    float gaps=1.;
    gaps*=1.-.93*exp(-pow((r-4.2)/.42,2.));gaps*=1.-.90*exp(-pow((r-7.0)/.62,2.));
    gaps*=1.-.80*exp(-pow((r-9.7)/.38,2.));gaps*=1.-.88*exp(-pow((r-12.6)/.80,2.));gaps*=1.-.7*exp(-pow((r-15.8)/.5,2.));
    float e=g*gaps*(.66+.34*fine+.30*(tex-.5))*smoothstep(21.,16.,r);
    float ang=1.+.10*cos(A-1.);e*=ang;
    vec3 k=mix(vec3(.10,.005,.03),vec3(.78,.11,.07),smoothstep(.0,.34,e));k=mix(k,vec3(1.,.55,.18),smoothstep(.28,.70,e));k=mix(k,vec3(1.,.95,.80),smoothstep(.66,1.15,e));
    float al=smoothstep(0.,.30,e)*.96*W.y;
    c=mix(c,k*e*1.75,al*hide);
    vec2 pl=7.0*vec2(cos(.5-T*.03),sin(.5-T*.03));float pd=length(p-pl);
    add+=W.y*vec3(.75,.88,1.)*(exp(-pd*pd*60.)*1.6+.03*exp(-pd*3.));
   }
  }
  vec3 m=D0-P;float tc=dot(m,d),b=length(P+d*tc-D0);
  if(tc>0.)add+=W.y*vec3(1.,.86,.66)*(exp(-b*b*7.)*2.2+.10/(b*b*2.+.3));
 }
 // ---- pulsar
 if(W.z>.001){
  float a=T*1.15;vec3 ax=normalize(vec3(sin(a)*.78,.62,cos(a)*.78));
  vec3 m=K0-P;float tc=dot(m,d),b=length(P+d*tc-K0);
  for(int i=0;i<2;i++){float sg=i==0?1.:-1.;vec3 z=seg(P,d,K0,K0+ax*sg*46.);float s=z.y*46.;
   float w=.10+s*.075;float g=exp(-z.x*z.x/(w*w))/(.55+s*.24)*smoothstep(1.,.55,z.y);
   float face=pow(max(dot(ax*sg,normalize(P-K0)),0.),14.);
   add+=W.z*vec3(.48,.80,1.)*g*(.95+.35*vn(vec3(s*1.6-T*7.,a,0.)))*(1.+2.*face);
   add+=W.z*vec3(.60,.82,1.)*face*.55*exp(-b*.10);}
  if(tc>0.){add+=W.z*(vec3(.80,.92,1.)*exp(-b*b*2.6)*4.+vec3(.22,.50,.95)*.20/(b*b*.45+.35));
   vec3 q=P+d*tc-K0;float sh=length(q*vec3(1.,1.5,1.));float f=fbm(q*.36+T*.02,5);
   add+=W.z*vec3(.62,.16,.30)*exp(-pow((sh-10.5+f*6.)/2.0,2.))*.30*f+W.z*vec3(.10,.34,.46)*exp(-sh*.17)*.16*f;}
 }
 // ---- spiral galaxy
 if(W.w>.001){
  vec3 n=normalize(vec3(.20,.80,-.56)),e1=normalize(cross(n,vec3(0,0,1))),e2=cross(n,e1);
  float dn=dot(d,n);vec3 sum=vec3(0);
  for(int i=0;i<5;i++){
   float hh=(float(i)-2.)*.55,t=(dot(G0-P,n)+hh)/dn;if(t<0.)continue;
   vec3 q=P+d*t-G0;vec2 p=vec2(dot(q,e1),dot(q,e2));float r=length(p);if(r>62.)continue;
   float A=atan(p.y,p.x)-T*.008,ph=2.*(A-log(r+2.)*2.55);
   float nz=fbm(vec3(p*rot(T*.008)*.16,hh),4),fi=vn(vec3(p*rot(T*.008)*.95,hh*3.));
   float arm=pow(.5+.5*cos(ph+(nz-.5)*3.4),3.2),lane=pow(.5+.5*cos(ph-.95+(nz-.5)*3.),8.);
   float den=exp(-r*.062)*smoothstep(62.,38.,r)*exp(-hh*hh*.8);
   vec3 k=mix(vec3(.42,.60,1.),vec3(1.,.78,.52),exp(-r*.085));
   sum+=den*(k*(.10+arm*(.45+1.1*nz))*(1.-.75*lane)+vec3(1.,.22,.36)*arm*pow(fi,7.)*3.2+vec3(.75,.88,1.)*arm*pow(vn(vec3(p*3.1,hh)),14.)*7.);
  }
  float b=length(cross(P-G0,d));
  add+=W.w*(sum*.52+vec3(1.,.80,.56)*(.95*exp(-b*b*.045)+.26*exp(-b*.20)));
 }
 // ---- home
 if(W2.x>.001){
  float R0=10.;vec3 m=E0-P;float tc=dot(m,d),b=length(P+d*tc-E0);vec2 t=hit(P,d,E0,R0);
  if(t.x>0.){
   vec3 n=(P+d*t.x-E0)/R0,g=n;g.yz=rot(-.42)*g.yz;g.xz=rot(SPIN)*g.xz;
   vec2 uv=vec2(atan(g.x,g.z)/6.2831853+.5,.5-asin(clamp(g.y,-1.,1.))/3.1415927);
   float lod=log2(max(t.x*PX*LODK/max(dot(n,-d),.12),1e-4));vec3 day=textureLod(DAY,uv,max(lod-1.,0.)).rgb;vec3 nc=vec3(textureLod(LGT,uv,max(lod,0.)).r,textureLod(NGT,uv,0.).gb);float cl=textureLod(NGT,uv+vec2(T*.0006,0.),0.).g;
   day*=day;float mu=dot(n,SUN),li=smoothstep(-.10,.32,mu);
   float sea=smoothstep(.0,.10,day.b-day.r);vec3 hv=normalize(SUN-d);
   vec3 k=day*1.7*li+sea*vec3(1.,.8,.6)*pow(max(dot(n,hv),0.),60.)*.7*li;
   k=mix(k,vec3(.95)*li,cl*.62);
   k+=vec3(1.,.62,.28)*pow(max(nc.r-.09,0.)*1.2,1.4)*3.2*smoothstep(.12,-.14,mu)*(1.-cl*.5);
   float fr=pow(1.-max(dot(n,-d),0.),2.6);
   k+=vec3(.22,.50,1.)*fr*(.10+1.3*smoothstep(-.25,.4,mu))+vec3(1.,.35,.12)*fr*.5*exp(-pow((mu+.02)/.11,2.));
   float la=30.708*.0174533,lo=76.80*.0174533;vec3 pin=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));
   float a=acos(clamp(dot(g,pin),-1.,1.)),pu=fract(T*.35);
   float pin1=W2.y*(exp(-a*a*9000.)+exp(-pow((a-pu*.11)/.0045,2.))*(1.-pu));k=mix(k,vec3(1.6,.10,.08),clamp(pin1,0.,1.));
   c=mix(c,k,W2.x);add*=1.-W2.x;
  }else if(tc>0.){float x=b-R0;vec3 n=normalize(P+d*tc-E0);float mu=dot(n,SUN);
   add+=W2.x*vec3(.25,.52,1.)*exp(-x*4.6)*(.06+.95*smoothstep(-.35,.4,mu));}
 }
 o=vec4(film(c+add*1.),1.);
}`;

// The ascent. S runs from 0 (dawn on the ground) to 1 (space). Metres near the rocket, kilometres for the planet.
export const LAUNCH = COMMON + `
uniform float S,RY,IGN;uniform vec4 PT;uniform vec3 CP,PR;   // PR: the camera measured from the rocket, so nothing jitters at 600 km
float LIT,HI;uniform vec3 P,SUNL;uniform mat3 M;uniform sampler2D DAY;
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
 vec3 c=sky(SA,M*d,0.)*max(1.-smoothstep(.0,.42,a),(1.-LIT)*smoothstep(-.02,.22,d.y));vec3 aircol=air(d,a,hy);c+=aircol;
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
  float close=1.-smoothstep(.1,1.6,tg);if(close>0.){float t1=fbm(vec3(q*vec2(150.,150.),2.),4),rows=.5+.5*sin(q.x*900.+q.y*260.+t1*5.);k*=mix(1.,.45+1.0*t1+.22*rows*smoothstep(.5,.05,tg),close);if(tg<.12)k*=mix(1.,.5+vn(vec3(q*vec2(9000.,2600.),1.))*.5+vn(vec3(q*vec2(3100.,1200.),2.))*.6,1.-tg/.12);k=mix(k,vec3(.13,.095,.030),close*smoothstep(.42,.70,fbm(vec3(q*14.,6.),3))*.75);k+=vec3(.16,.08,.02)*close*LIT*pow(t1,2.)*max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(SUNL.x,0.,SUNL.z))),0.);}
  float river=abs(fbm(vec3(q*.34,8.),4)-.5);k=mix(vec3(.28,.17,.13),k,smoothstep(.0,.012,river));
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
 if(dc>0.&&dc<tg&&dc<170.){vec2 q=vec2(P.x,P.z)*.001+d.xz*dc;float s0=sheet(q),s1=sheet(q+SUNL.xz*.28);
  float up=step(h,3.2);vec3 k=mix(vec3(.90,.62,.50),vec3(.30,.27,.36),clamp(s1*1.15-.05,0.,1.));k+=vec3(1.,.45,.18)*pow(max(dot(d,SUNL),0.),6.)*(.9-.6*s1);
  k=mix(k,k*.8+.08,up);k=mix(k,vec3(dot(k,vec3(.33)))*1.25,HI)*mix(.05,1.,LIT);c=mix(c,mix(k,aircol,1.-exp(-dc/60.)),s0*.92*exp(-dc/95.));}
 // rocket and pad
 float gl=IGN;vec3 fire=vec3(1.,.52,.18);
 float ts=1e6;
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
 o=vec4(film(c*1.05),1.);
}`;
