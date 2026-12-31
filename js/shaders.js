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
uniform vec2 R;uniform float T,FL,PX,EXPO;uniform mat3 C;uniform samplerCube SA,SB;
` + NOISE + `
vec2 h22(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
vec3 stars(vec3 d,float seed){
 vec3 a=abs(d);float f;vec2 uv;
 if(a.x>a.y&&a.x>a.z){uv=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){uv=d.xz/a.y;f=d.y>0.?3.:4.;}else{uv=d.xy/a.z;f=d.z>0.?5.:6.;}
 vec3 s=vec3(0);
 for(int i=0;i<3;i++){
  float n=i==0?26.:i==1?62.:130.;
  vec2 g=uv*n+f*37.+seed*91.+float(i)*13.,c=floor(g),r=h22(c),q=h22(c+71.3);
  if(q.x>(i==0?.09:i==1?.13:.16))continue;
  float dist=length(fract(g)-(.25+.5*r))/n;
  float mag=pow(q.y,8.)*(i==0?3.2:1.3)+.012;
  float w=max(PX*(.72+.55*pow(q.y,6.)),.0006);
  float k=exp(-dist*dist/(w*w))*min(1.,(w*w>PX*PX*4.)?1.:1.2);
  if(i==0)k+=.018*mag*exp(-dist*170.);
  s+=mag*k*mix(vec3(1.,.70,.50),vec3(.66,.80,1.),r.y);
 }
 return s;}
vec3 sky(samplerCube S,vec3 d,float seed){vec3 c=textureLod(S,d,0.).rgb;c*=c;return c*c*2.1+c*.30+stars(d,seed);}
vec3 film(vec3 c){c*=EXPO;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 q=gl_FragCoord.xy/R;c*=1.-.30*pow(length(q-.5)*1.3,2.4);
 return c+(h31(vec3(gl_FragCoord.xy,fract(T)*61.))-.5)*.022;}
vec3 ray(){vec2 p=v;p.x*=R.x/R.y;return normalize(C*vec3(p,FL));}
`;

// Null geodesics of the Ellis wormhole, ds2 = -dt2 + dl2 + (b2 + l2) dOmega2.
// l > 0 is our universe, l < 0 the other one. The camera sits at l = L on the +z axis.
export const HOLE = COMMON + `
uniform float L,B;uniform vec3 SD;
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
 o=vec4(film(c),1.);
}`;

// Everything on the far side: a star with its red line, a planet-forming disc, a pulsar, a galaxy, and home.
export const WORLD = COMMON + `
uniform vec3 P;uniform vec4 W;uniform vec2 W2;uniform vec3 SUN;uniform float SPIN;
uniform sampler2D DAY,NGT;
const vec3 S0=vec3(0,0,60),D0=vec3(70,-6,95),K0=vec3(-60,8,140),G0=vec3(30,-14,260),E0=vec3(0,0,400);
const vec3 Q0=vec3(-13.5,2.6,51.);
vec2 hit(vec3 ro,vec3 rd,vec3 c,float r){vec3 m=ro-c;float b=dot(m,rd),k=b*b-dot(m,m)+r*r;if(k<0.)return vec2(-1);k=sqrt(k);return vec2(-b-k,-b+k);}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
// distance between a ray and the segment a-b; y is the position along the segment
vec3 seg(vec3 ro,vec3 rd,vec3 a,vec3 b){vec3 u=b-a,w=ro-a;float uu=dot(u,u),ur=dot(u,rd),uw=dot(u,w),rw=dot(rd,w);
 float k=clamp((uw-ur*rw)/max(uu-ur*ur,1e-4),0.,1.);float t=max(dot(a+u*k-ro,rd),0.);return vec3(length(ro+rd*t-a-u*k),k,t);}
void main(){
 vec3 d=ray(),c=sky(SB,d,1.),add=vec3(0);float hide=1.;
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
   vec3 day=textureLod(DAY,uv,0.).rgb;vec3 nc=textureLod(NGT,uv,0.).rgb;float cl=textureLod(NGT,uv+vec2(T*.0006,0.),0.).g;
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
