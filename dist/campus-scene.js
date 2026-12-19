/* Original architectural studies. Local +Z faces the player from the east
   end of the course. All five sites use the same kit as the city chapter. */
(()=>{
  "use strict";
  const T=THREE,pi=Math.PI,tau=pi*2;
  function buildCampus(k){
    const {mat,level:l,fixed,live,box,cyl,beam,ball,obj,group,label}=k;
    const i=l.id-8,stone=mat(0xe9dbc1),chalk=mat(0xf1f6fe),brass=mat(0xc6904b),steel=mat(0x526479);
    const dark=mat(0x16283e),glass=mat(0x21465b),shade=mat(0x102036),sun=mat(0xffdb84,true);
    const light=mat(l.hue,true),cold=mat(0x65fff0,true),off=mat(0x334862),hot=mat(0xff6758,true);
    const brick=mat(0xb8462d),jade=mat(0x266258),sea=mat([0x30545f,0x349d9d,0x1c83ae,0x374b68,0x21345a][i]);
    const floor=mat([0xb7856a,0x728e82,0xb4c5cb,0x8f8c9b,0x53648a][i]);
    const grout=mat([0x8d5e4a,0x4d736f,0x7a9fae,0x73627a,0x3a4b6a][i]);
    const origin=group(17,-.21,-1.7);origin.rotation.y=-pi/2;
    // A single triangulated surface keeps folded panels and their normals
    // identical in WebGL and the depth-buffer renderer.
    function face(parent,m,...path){
      const verts=[];
      for(let j=2;j<path.length;j++)verts.push(...path[0],...path[j-1],...path[j]);
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
      m.side=T.DoubleSide;return obj(g,m,0,0,0,parent);
    }
    const hoop=(x,y,z,r,b,m,parent=fixed,arc=tau)=>{
      const o=obj(new T.TorusGeometry(r,b,5,arc===tau?36:18,arc),m,x,y,z,parent);
      o.rotation.x=pi/2;return o;
    };
    function tree(x,z,h,parent=fixed){
      const p=group(x,-.4,z,parent);
      cyl(0,h*.37,0,.096,.22,h*.8,mat(0x5c4539),7,p);
      const green=i===3?[0xc46141,0xf39a48,0xaf5242]:i===4?[0x23536a,0x336883,0x4c6884]:[0x27755b,0x5b9652,0x36876d];
      for(let a=0;a<3;a++){
        const o=obj(new T.DodecahedronGeometry(1),mat(green[a]),(a-1)*.22*h,(a===1?.98:.79)*h,(a-1)*.08*h,p);
        o.scale.set(h*.34,h*.35,h*.34);o.rotation.y=x+a;
      }
    }
    function steps(parent,w,z,n,m){
      for(let j=0;j<n;j++)box(0,-.38+j*.145,z-j*.34,w-j*.24,.46,.75,m,parent);
    }
    const p=origin;
    function mainBuilding(){
      // Brick wings, cool green roofs, shaded arcades and the copper cupola.
      p.scale.y=.91;
      const roof=mat(0x285051),joint=mat(0xe4b08b),glass2=mat(0x365261);
      box(0,3.12,-1,24,6.72,4.5,brick,p);
      box(0,6.69,-.96,24.7,.38,4.92,roof,p);
      for(const y of [.43,3.45,6.38])box(0,y,1.87,24.4,.29,1.68,stone,p);
      for(const s of [-1,1]){
        for(let j=0;j<4;j++){
          const x=s*(3.64+2.24*j);
          for(const y of [.5,3.6]){
            box(x,y+1.13,1.29,1.42,2.19,.1,glass2,p);
            box(x,y+1.1,1.37,.07,2.16,.06,joint,p);box(x,y+1.62,1.37,1.48,.08,.06,joint,p);
            hoop(x,y+1.68,2.36,.98,.137,stone,p,pi).rotation.x=0;
            box(x+s*1.11,y+.94,2.36,.35,2.11,.43,stone,p);
            box(x+s*1.11,y+1.67,2.36,.53,.22,.58,stone,p);
            if(y>1)box(x,y+.32,2.32,2.14,.44,.23,joint,p);
          }
        }
        const end=group(12.39*s,0,0,p);
        box(0,3.33,0,3.25,7,6,brick,end);
        for(const y of [1.88,4.91])for(const x of [-.72,.72]){
          box(x,y,3.07,.91,1.94,.13,glass,end);box(x,y+1,3.15,1.16,.18,.31,stone,end);
        }
        box(0,6.72,0,3.83,.37,6.6,stone,end);
        const peak=cyl(0,7.46,0,.42,2.69,1.32,roof,4,end);peak.rotation.y=pi/4;peak.scale.z=1.33;
      }
      box(0,3.75,1.56,5.51,7.51,4.2,brick,p);
      steps(p,7,5.57,5,stone);
      for(const y of [1.92,5.14])for(const x of [-1.57,0,1.57]){
        box(x,y,3.7,1.21,2.46,.12,shade,p);
        hoop(x,y+.73,3.83,.63,.124,stone,p,pi).rotation.x=0;
        if(y>3)box(x,y,3.79,.06,2.2,.1,sun,p);
      }
      for(const y of [.63,3.44,6.79,7.56])box(0,y,3.82,6.34,.28,.92,stone,p);
      for(const x of [-2.58,-.82,.82,2.58]){
        cyl(x,3.57,4.1,.17,.22,6,stone,10,p);
        for(const y of [.84,3.21,6.48])box(x,y,4.1,.55,.33,.55,chalk,p);
      }
      face(p,stone,[-3.33,7.64,4.26],[3.33,7.64,4.26],[0,9.07,4.26]);
      face(p,brick,[-2.59,7.8,4.29],[2.59,7.8,4.29],[0,8.83,4.29]);
      box(0,9.18,1.68,3.51,3.12,3.5,brick,p);
      for(const x of [-1.62,1.62])box(x,9.13,3.53,.33,3.05,.34,stone,p);
      for(const y of [8.63,10.74])box(0,y,1.68,4.1,.24,4.1,stone,p);
      const clock=group(0,9.64,3.68,p);
      cyl(0,0,0,.87,.87,.14,chalk,32,clock).rotation.x=pi/2;
      hoop(0,0,.1,.88,.095,brass,clock).rotation.x=0;
      for(let j=0;j<12;j++){
        const t=group(0,0,.105,clock);t.rotation.z=j*pi/6;box(0,.68,0,.06,.16,.05,dark,t);
      }
      beam(0,0,.14,.49,.34,.14,.08,dark,clock);beam(0,0,.14,-.33,.27,.14,.09,dark,clock);
      ball(0,10.84,1.7,2,1.97,2,roof,p);
      cyl(0,12.89,1.7,.39,.52,.89,stone,8,p);
      cyl(0,13.79,1.7,.01,.55,1,roof,8,p);ball(0,14.38,1.7,.14,.14,.14,sun,p);
      for(const s of [-1,1])for(const x of [5,9,15])tree(x*s,4.1,3.1+x*.13,p);
    }
    function harmony(){
      // Low canopy at the vanishing edge of a reflecting pool. A second,
      // blue-green structure below the water line is broken up by ripples.
      p.position.x=21.65;p.position.z=-2;
      const tile=mat(0x454a48),umber=mat(0x594539),mist=mat(0x6ba69c);
      for(let j=-5;j<=5;j++){
        const h=3.3+1.8*Math.sin(j*1.6)+.8*(j%2);
        const m=obj(new T.IcosahedronGeometry(1,1),mat(j%2?0x397671:0x629b84),j*8,-1.52,-16-3*Math.cos(j),p);
        m.scale.set(10,h,7);
      }
      box(0,.02,0,15.28,.46,6.2,stone,p);steps(p,10,4.51,3,stone);
      for(const u of [-1,1]){
        for(const z of [-1.14,1.58]){
          box(u*4.65,2.19,z,.64,4.54,.67,umber,p);
          box(u*4.65,2.21,z+.35,.21,4,.05,stone,p);
          box(u*4.65,4.18,z,1.17,.23,1,tile,p);
        }
        box(0,4.38,u*1.55,13.38,.29,.36,umber,p);
        box(u*4.65,4.45,0,.45,.3,6,umber,p);
        for(let j=0;j<4;j++)tree(u*(7.81+j*2),.31+(j%2)*2,5.3+(j%3),p);
        for(let j=0;j<8;j++){
          const a=j*13.97+u;
          ball(u*(6.43+j*.76),.12,3.86+Math.cos(a),1.03,.42+.46*Math.abs(Math.sin(a)),.83,j%2?tile:jade,p);
        }
      }
      for(let j=-9;j<=9;j++)box(j*.72,4.57,0,.115,.22,6.34,umber,p);
      box(0,4.71,0,14.15,.16,6.63,stone,p);
      box(0,4.91,0,14.35,.23,6.78,tile,p);
      box(0,4.97,3.41,14.4,.06,.08,light,p);
      box(0,.45,1.04,5.26,.26,.66,stone,p);
      for(const x of [-2,2])box(x,.33,1.04,.48,.43,.48,tile,p);
      for(const x of [-4.65,4.65]){
        for(let j=1;j<=13;j++)box(x+Math.sin(j)*.1,-.353,4.02+j*.42,.89,.018,.32,j%3?mist:jade,p);
      }
      for(let j=0;j<7;j++){
        const a=Math.sin(j)*.12;
        box(a,-.351,9.28+j*.17,13.48+a,.014,.13,j%3?mat(0x216568):mist,p);
      }
      for(const x of [-8.2,-5,5.36,9.6])for(let j=0;j<3;j++)hoop(x,-.337,6.5+.22*x,.38+j*.51,.02,mist,p);
    }
    function sundial(){
      p.position.x=16.6;
      const red=mat(0xeb2916),orange=mat(0xff6230),wine=mat(0xb21c0d),blue=mat(0x205478);
      // The curved academic concourse hugs the amphitheatre.
      for(let j=-6;j<=6;j++){
        const a=j*.204,unit=group(Math.sin(a)*14,0,5-Math.cos(a)*14,p);unit.rotation.y=-a;
        const n=Math.abs(j)<2?2:Math.abs(j)===2?3:4;
        box(0,n*1.23,-.57,3.13,n*2.46,2.2,blue,unit);
        for(let m=0;m<=n;m++){
          box(0,m*2.46,.44,3.12,.39,1.68,chalk,unit);
          if(m<n)box(-1.38,m*2.46+1.22,.96,.25,2.43,.46,chalk,unit);
        }
        if(Math.abs(j)>1)box(.04,n*1.23,.6,.086,n*2.46,.08,steel,unit);
      }
      for(let j=0;j<5;j++)cyl(0,.19*j,0,5.57-.42*j,5.57-.42*j,.33,j%2?stone:chalk,48,p);
      hoop(0,.942,0,3.29,.089,brass,p);
      for(let j=0;j<24;j++){const h=group(0,.959,0,p);h.rotation.y=tau*j/24;box(0,0,2.94,.07,.04,.48,brass,h);}
      const bird=group(0,.94,0,p);bird.rotation.y=-.24;
      const foot=[-.81,0,0],knuckle=[.32,1.23,.65],high=[3.65,8.34,-.58],wing=[-5.1,4.99,-1.33],edge=[-1.31,3.16,.61],tail=[3.42,.09,-.76];
      face(bird,red,foot,knuckle,high);face(bird,wine,knuckle,tail,high);
      face(bird,red,knuckle,wing,edge);face(bird,orange,knuckle,foot,wing);
      face(bird,wine,foot,edge,wing);face(bird,orange,edge,high,knuckle);
      for(const end of [high,wing,tail])beam(...knuckle,...end,.11,red,bird);
      for(const x of [-9,9]){cyl(x,.06,1,1.72,1.88,.74,chalk,12,p);tree(x,1,4,p);}
    }
    function innovation(){
      const cyan=mat(0x387b93),blue=mat(0x244c68);
      p.position.x=19.8;p.rotation.y-=.35;p.scale.y=.88;
      for(const s of [-1,1]){
        box(s*12,2.8,-5,10,6,5.2,brick,p);
        for(let j=0;j<5;j++)box(s*12,.96+j*1.06,-2.36,9.7,.51,.14,dark,p);
        for(let j=0;j<7;j++)box(s*(8+1.36*j),2.8,-2.17,.34,6.1,.38,brick,p);
      }
      // Offset, inclined elliptical floor plates around a blue glass core.
      for(let j=0;j<15;j++){
        const r=j/14,curve=Math.sin(r*5.05),width=5.1+2.1*r+1.99*curve;
        const deck=group(2.7*r-.64*curve,j*1.04+.46,.38+curve*.92,p);
        deck.rotation.z=.09*Math.cos(j*.34);deck.rotation.y=.4*Math.sin(j*.29);
        const skin=cyl(0,.03,0,1.01,1,1.43,j%3?blue:cyan,32,deck);skin.scale.set(width,1,3.32);
        for(const side of [-1,1]){
          const lip=cyl(0,.38*side,0,1,1.014,.18+(j===14?.28:0),chalk,36,deck);lip.scale.set(width+.34,1,3.8);
        }
        const out=group(-width*.35,0,2.55,deck);out.rotation.z=-.19;
        const fin=cyl(0,.25,0,1,1,.37,chalk,24,out);fin.scale.set(width*.84,1,1.48);
      }
      for(const x of [-10,-7,10,13])tree(x,3.42,3.2,p);
      steps(p,12.4,6.19,7,stone);
    }
    function creativeMedia(){
      const side=mat(0x9eaec5),slate=mat(0x647591),pearl=mat(0xdce6ff),black=mat(0x122542);
      p.position.x=18.35;
      const A=[-10.6,1,1],B=[-9,9.2,.58],C=[-3.6,12.8,1.54],D=[4.4,10.51,-1.4],
        E=[9.95,13.32,-.77],F=[10.45,5.3,1.82],G=[7.21,.07,2],H=[1.3,.47,3.3],J=[-5,0,1],
        M=[-2.6,4.34,4.41],N=[1.87,7.59,3.87],P=[5.33,6.1,5.31];
      box(0,4,-3.7,17,9,6.7,black,p);
      for(const [m,...v] of [[side,A,B,M],[chalk,B,C,M],[pearl,C,N,M],[side,C,D,N],[slate,D,E,N],
          [chalk,E,P,N],[pearl,E,F,P],[side,P,F,G],[chalk,P,G,H],[slate,N,P,H],[side,M,N,H],
          [black,A,M,J],[pearl,J,M,H],[slate,B,A,[-11.7,4,-3.7]],[pearl,E,[8,12,-6],F]]){
        face(p,m,...v);
      }
      // Long triangular cuts in the enamel-clad facets.
      for(const [a,b,w] of [[A,N,.45],[B,M,.22],[M,C,.44],[N,E,.5],[P,H,.52],[F,[4,8,4.73],.41],[J,N,.29],[H,[3.65,3.41,4.64],.34]]){
        const from=[a[0],a[1],a[2]+.11],to=[b[0],b[1],b[2]+.12];
        face(p,black,from,to,[b[0]-w,b[1]-.67,b[2]+.31]);beam(...from,...to,.073,glass,p);
        beam(from[0],from[1],from[2]+.08,...to,.024,light,p);
      }
      for(let j=-7;j<=7;j++)box(j*1.03,1,1.7,.8,1.96,.06,blueGlass(j),p);
      function blueGlass(j){return j%3?glass:light;}
      steps(p,17,5.4,5,side);
      for(const s of [-1,1])for(const j of [0,1,2])tree(s*(10+j*1.9),3,3.31+j*.58,p);
    }
    [mainBuilding,harmony,sundial,innovation,creativeMedia][i]();

    // Traversable floors are generated from the very same rectangles as
    // navigation. Rails only run along the outer edges of the bridges.
    box(2,-.69,0,42,.17,40,sea);
    for(let j=0;j<46;j++){
      const x=12*Math.sin(j*1.902),z=9.53*Math.cos(j*3.994);
      box(x,-.596,z,.04,.009,.54+.34*Math.sin(j*.4),j%3?mat(0x72989d):mat(0x4c8595));
    }
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const x=-11+4.2*j,z=(j%2?10.54:9.27)*s;
        box(x,-.58,z,4.2,.95,3.08,grout);
        box(x,-.09,z,4.15,.13,3.04,i===4?steel:jade);
        if(i===2&&s>0){
          cyl(x,1.35,z,.14,.21,2.72,chalk);
          box(x,2.82,z,4.28,.22,2.17,chalk);
        }else tree(x,z,2.32+1.45*Math.abs(Math.sin(x+s)));
      }
      for(let j=0;j<4;j++){
        const x=-9.18+j*5.58,z=6.84*s;
        box(x,-.25,z,1.54,.58,1.11,grout);
        cyl(x,1.58,z,.051,.087,3.21,dark,8);cyl(x,3.15,z,.23,.16,.46,sun,8);
        cyl(x,3.45,z,.09,.39,.17,dark,8);
        box(x,2.16,z-s*.48,.048,1.14,.81,mat([0x992d29,0x285e49,0x115188,0x901d3a,0x4542a4][i]));
        box(x,1.71,z-s*.48,.053,.11,.84,light);
      }
    }
    l.platforms.forEach(([a,b,c,d],zone)=>{
      const x=(a+b)/2,z=(c+d)/2,w=b-a,h=d-c;
      box(x,-.37,z,w,.64,h,dark);
      box(x,-.14,z,w+.015,.07,h+.015,light);
      box(x,-.048,z,w,.097,h,grout);
      const n=Math.round(w/1.39),m=Math.round(h/1.45);
      for(let u=0;u<n;u++)for(let v=0;v<m;v++){
        box(a+(u+.5)*w/n,.004,c+(v+.5)*h/m,w/n-.025,.013,h/m-.023,floor);
      }
      for(const edge of [c+.08,d-.08]){
        box(x,.017,edge,w-.1,.023,.12,dark);
        box(x,.034,edge,w-.18,.01,.047,light);
      }
      if(zone===1){
        const R=2.57;
        for(const r of [R,R+.19])hoop(x,.012,0,r,.027,i===2?brass:stone);
        for(let j=0;j<24;j++){
          const tick=group(x,.027,0);tick.rotation.y=j*pi/12;
          box(0,0,R-.15,.066,.018,j%3?.14:.31,i===2?brass:stone,tick);
        }
      }
    });
    for(const [a,b,c,d] of l.bridges){
      const z=(c+d)/2,x=(a+b)/2,w=b-a;
      box(x,-.19,z,w,.27,d-c,dark);
      for(let u=0;u<14;u++)box(a+(u+.5)*w/14,-.029,z,w/14-.02,.069,d-c-.12,i===1?mat(0x935937):steel);
      for(const edge of [c+.05,d-.05]){
        box(x,.039,edge,w,.084,.084,light);
        for(const xx of [a+.34,b-.34])box(xx,.24,edge,.084,.52,.084,dark);
        box(x,.47,edge,w-.6,.064,.065,stone);
      }
      for(const s of [-1,1])beam(x-.19,.024,z+.25*s,x+.1,.024,z,.072,cold);
    }
    // Local detail at eye height differentiates the approaches, even with
    // the camera facing back towards the arrival point.
    for(const s of [-1,1]){
      if(i===0){
        const wing=group(0,0,s*8.74);
        box(0,3.28,0,23,.44,2.1,brick,wing);
        box(0,3.56,0,23.5,.16,2.22,stone,wing);
        for(let a=-10;a<=10;a+=2.5){
          box(a,1.43,0,.38,3.1,.62,stone,wing);
          box(a,1.91,0,.61,.24,.81,stone,wing);
          if(a<9)hoop(a+1.25,1.91,0,1.11,.167,stone,wing,pi).rotation.x=0;
        }
      }
      if(i===1){
        for(let j=0;j<14;j++){
          const x=10.57-j*1.58,z=(5.98+.43*Math.cos(j*2.3+s))*s;
          ball(x,-.58,z,.8,.26+.32*Math.abs(Math.sin(j)),.5,j%2?steel:jade);
          cyl(x+.25,-.545,z-s*1.04,.32,.32,.044,mat(0x579946),10);
          if(j%3===0)ball(x+.22,-.425,z-s*1.09,.16,.125,.16,mat(0xffb7cc,true));
        }
        for(const x of [-4.25,6.01]){
          for(let j=1;j<=3;j++)hoop(x,-.53,s*2.64,.34*j,.019,mat(0x8ecfc5,true));
        }
      }
      if(i===2){
        for(let j=0;j<9;j++){
          const x=-10.18+j*2.4;
          const slat=box(x,.5,7.84*s,.67,1.8,.24,j%3?chalk:mat(0xed472d));
          slat.rotation.z=-.52;
        }
        box(-.58,.04,7.84*s,21,.49,.88,chalk);
      }
      if(i===3){
        for(let j=0;j<6;j++){
          const x=-10.23+j*3.85;
          box(x,.59,7.85*s,3.82,1.77,1.14,brick);
          for(const y of [1.47,1.82,2.17]){
            const strip=box(x,y+.59*Math.cos(j*.88),7.21*s,4.1,.17,.42,chalk);
            strip.rotation.z=-.127*Math.sin(j*.88);
          }
        }
      }
      if(i===4){
        for(let j=0;j<8;j++){
          const x=-10+j*2.86,z=7.6*s,h=2.35+1.61*Math.cos(j*1.72+s);
          const tip=[x+s*.93,h,z-.36*s],a=[x-1.1,-.64,z],b=[x+.77,-.65,z-.87*s];
          face(fixed,j%2?steel:glass,a,b,tip);
          beam(...a,...tip,.058,j%3===0?mat(0xd597ff,true):light);
          beam(...b,...tip,.031,cold);
        }
      }
    }
    const gx=6.36,gz=l.gate,grille=group(gx,0,gz,live),signals=[];
    for(const s of [-1,1]){
      const z=gz+s*1.02;
      box(gx,1.43,z,.29,2.92,.24,dark);
      box(gx,1.38,z,.34,2.76,.12,brass);
      signals.push(box(gx-.18,1.37,z,.055,2.66,.072,hot,live));
    }
    box(gx,2.91,gz,.4,.19,2.28,dark);
    signals.push(box(gx-.203,2.93,gz,.03,.07,1.98,hot,live));
    for(let j=0;j<5;j++)box(0,.32+j*.52,0,.07,.045,1.95,hot,grille);
    const pads=[];
    for(const [id,{x,z}] of Object.entries(l.points)){
      const main=id==="hub",r=main?.96:id==="a"||id==="b"?.76:.59;
      cyl(x,.027,z,r,r+.07,.058,dark,32);
      cyl(x,.061,z,r*.89,r*.89,.026,off,32);
      const ring=hoop(x,.088,z,r-.038,.042,light,live);
      const bead=group(x,0,z,live);
      for(const s of [-1,1])box(0,.089,s*(r+.063),.28,.041,.104,sun,bead);
      label(id==="goal"?"◆":l.labels[id][0],x,.094,z,.62,.59,{face:"floor",angle:-pi/2,color:"#eff7fe"});
      pads.push({id,ring,bead});
    }
    const goal=l.points.goal,core=group(goal.x,1.24,goal.z,live);
    obj(new T.OctahedronGeometry(.36),light,0,0,0,core).scale.y=1.37;
    hoop(0,0,0,.54,.026,brass,core).rotation.x=.12;
    hoop(0,0,0,.61,.019,cold,core).rotation.x=-.38;
    const dial=group(l.points.hub.x,.135,0,live);
    if(l.dial){
      hoop(l.points.hub.x,.107,0,1.05,.065,cold,fixed,tau*.3);
      box(.46,0,0,1.16,.044,.079,hot,dial);
    }
    return {animate(g,t){
      const open=g.gateOpen[0],next=g.goal();
      grille.position.y=-2.74*open;grille.visible=open<.99;
      for(const led of signals)led.material=g.latched?cold:hot;
      core.rotation.y=t*1.41;core.position.y=1.13+Math.sin(t*2.66)*.103;core.visible=g.status!=="won";
      dial.rotation.y=(g.time/5)*tau;
      for(const {id,ring,bead} of pads){
        const done=g.isTaskDone(id)||g.active(id);
        ring.material=done?cold:id===next?sun:light;
        bead.visible=id===next&&!g.yard.running;bead.rotation.y=t*1.51;
      }
    }};
  }
  globalThis.buildCampus=buildCampus;
})();
