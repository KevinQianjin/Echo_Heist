/* Original architectural studies. Local +Z faces the player from the east
   end of the course. All five sites use the same kit as the city chapter. */
(()=>{
  "use strict";
  const T=THREE,pi=Math.PI,tau=pi*2;
  // One bounded surface per wet site. Paint to a small local texture and
  // reuse it in both renderers. No extra scene render or GPU readback.
  function campusWater(k,trees){
    const {level,lighting,obj,live}=k;
    const lake=level.id===9,bay=level.id===10;
    const [left,right,near,far,y]=lake?[-11.6,18.6,-6.1,6.1,-.54]:
      bay?[-80,80,-91,-10.5,-3.35]:[-6.05,-2.23,-2.1,2.1,-.34];
    const compact=globalThis.matchMedia?.("(max-width: 700px)").matches;
    const still=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const W=(lake||bay?768:256)/(compact?2:1),H=bay?W/2:lake?W*3/8:W;
    const {surface,seeded,gradient}=DepotArt;
    const base=surface(W,H),ctx=surface(W,H),rng=seeded(level.id*489);
    const {time,lamps}=lighting;
    const palette=(bay?{
      6:["#f8d3bb","#6589a2","#245876"],12:["#9bd5e4","#2e8cbd","#15476c"],
      18:["#ffc492","#875f80","#2b4160"],21:["#647cab","#213e70","#102943"]
    }:{
      6:["#92b7b0","#377476","#a4b9af"],12:["#72beb3","#2c7678","#8bbec3"],
      18:["#d2a482","#48646a","#ae9686"],21:["#38607d","#163547","#416078"]
    })[time];
    gradient(base,0,H,[[0,palette[0]],[bay?.36:.49,palette[1]],[1,palette[2]]]);
    const xOf=x=>(x-left)*W/(right-left),zOf=z=>(z-near)*H/(far-near);
    if(!bay){
      // Worn stone edge, darker under the bridge deck and beside the abutments.
      for(const [x0,x1,z0,z1] of [...level.platforms,...level.bridges]){
        for(let j=6;j>=0;j--){
          const margin=.12*j;
          base.fillStyle="#0e252c16";
          base.fillRect(xOf(x0-margin),zOf(z0-margin),xOf(x1+margin)-xOf(x0-margin),zOf(z1+margin)-zOf(z0-margin));
        }
      }
    }
    for(let j=0;j<(bay?2500:1300);j++){
      base.fillStyle=rng()>.55?"#fff4d723":"#0c263823";
      const x=rng()*W,z=rng()*H;
      base.fillRect(x,z,bay?rng()*6+1:1,rng()*(bay?.53:W*.012)+.4);
    }
    const map=new T.CanvasTexture(ctx.canvas);
    map.colorSpace=T.SRGBColorSpace;
    const mesh=obj(new T.PlaneGeometry(right-left,far-near),new T.MeshBasicMaterial({map}),
      (left+right)/2,y,(near+far)/2,live);
    mesh.name=lake?"campus-lake":bay?"clear-water-bay":"courtyard-pool";
    mesh.rotation.x=-pi/2;mesh.castShadow=mesh.receiveShadow=false;
    const sparkles=Array.from({length:compact?64:146},()=>[rng(),rng(),rng()]);
    // Glints on the perspective water are world-space triangles. Docks and
    // boats occlude them normally. One buffer covers the entire near bay.
    let glints,vertices;
    if(bay&&!still){
      const geo=new T.BufferGeometry();
      vertices=new T.BufferAttribute(new Float32Array(sparkles.length*9),3);
      vertices.setUsage(T.DynamicDrawUsage);geo.setAttribute("position",vertices);
      geo.setAttribute("normal",new T.Float32BufferAttribute(Array.from({length:vertices.count*3},(_,i)=>i%3===1?1:0),3));
      const light=new T.MeshBasicMaterial({color:time===18?0xffda9d:0xc5efff,transparent:true,
        opacity:time===21?.23:.6,side:T.DoubleSide,depthWrite:false});
      glints=obj(geo,light,0,y+.016,0,live);
      glints.name="bay-ripples";glints.frustumCulled=glints.castShadow=glints.receiveShadow=false;
    }
    let previous="",last=-Infinity;
    function update(camera,t){
      if(bay){
        // The perspective backdrop continues the reflected sea below the
        // geometric horizon. Keep the bounded map plane for plan/asset fallback.
        mesh.visible=!(camera?.isPerspectiveCamera&&globalThis.EchoVista?.ready);
        if(glints)glints.visible=!mesh.visible;
        if(!mesh.visible){
          if(vertices){
            for(const [j,[u,v,a]] of sparkles.entries()){
              const f=Math.max(0,Math.sin(u*36+v*49+t*(1.48+a)));
              const px=(u-.5)*68+.14*f,pz=-13-31*v,dx=f*f*(.12+a*.33);
              vertices.setXYZ(3*j,px-dx,0,pz);
              vertices.setXYZ(3*j+1,px+dx,0,pz+.013);
              vertices.setXYZ(3*j+2,px,0,pz+.1*f);
            }
            vertices.needsUpdate=true;
          }
          return;
        }
      }
      const eye=camera?.position??new T.Vector3(-10,3,0);
      const phase=still?0:Math.floor(t*(compact?5:10));
      const key=[phase,eye.x.toFixed(1),eye.y.toFixed(1),eye.z.toFixed(1),!!camera?.isOrthographicCamera].join("/");
      if(key===previous||Math.abs(t-last)<(compact?.12:.065)&&t!==0)return;
      previous=key;last=t;
      const clock=phase/(compact?5:10);
      ctx.drawImage(base.canvas,0,0);
      if(!bay){
        // Intersect the sightline to each virtual point below the mirror
        // with the water plane. Soft silhouettes move with the eye position.
        const dir=camera?.isOrthographicCamera&&camera.getWorldDirection(new T.Vector3());
        function reflect(x,h,z){
          const dy=h-y,ratio=(eye.y-y)/Math.max(.05,eye.y-y+dy);
          const px=dir?x+dir.x*dy/dir.y:eye.x+(x-eye.x)*ratio;
          const pz=dir?z+dir.z*dy/dir.y:eye.z+(z-eye.z)*ratio;
          return [xOf(px)+W*.002*Math.sin(pz*6+clock*1.6),zOf(pz)+H*.003*Math.sin(px*5+clock)];
        }
        function wash(color,points){
          ctx.fillStyle=color;ctx.beginPath();
          for(const point of points)ctx.lineTo(...reflect(...point));
          ctx.fill();
        }
        if(lake){
          for(const x of [28,36])for(let j=-3;j<=3;j++){
            const z=j*6+x%7;
            wash("#314c6630",[[x,0,z-8],[x,2,z-6],[x,3.7+2*Math.cos(j),z],[x,2,z+5],[x,0,z+8]]);
          }
          wash("#172e3c95",[[18.1,4.4,-9.3],[18.1,5,-9.3],[25.2,5,-9.3],[25.2,5,5.3],[18.1,5,5.3],[18.1,4.4,5.3]]);
          for(const z of [-6.73,2.73])for(const x of [19.94,23.09]){
            wash("#452f2f96",[[x,0,z-.33],[x,4.5,z-.33],[x,4.5,z+.33],[x,0,z+.33]]);
          }
        }
        for(const [x,z,h] of trees){
          const r=h*.43;
          wash("#193e3880",[[x,0,z],[x,h*.72,z-r],[x,h*1.16,z-r*.4],[x,h,z+r],[x,h*.6,z+r]]);
        }
        for(const s of [-1,1])for(let j=0;j<4;j++){
          const x=-9.18+j*5.58,z=s*6.84;
          const [u,v]=reflect(x,3.18,z);
          if(lamps)DepotArt.glow(ctx,u,v,W*.042*lamps,"#ffbc65");
        }
      }
      for(const [u,v,a] of sparkles){
        const fade=Math.sin(9*u+27*v+clock*(.67+a));
        if(fade<.17)continue;
        if(lake&&!level.bridges.some(([a,b,c,d])=>{
          const x=left+u*(right-left),z=near+v*(far-near);
          return x>a-.44&&x<b+.44&&z>c-.62&&z<d+.62;
        }))continue;
        ctx.fillStyle=a>.56?(time===18?"#ffe2a780":"#dafaff69"):"#091d3152";
        ctx.fillRect(u*W+fade*1.6,v*H,bay?fade*W*.019:.8,bay?.85:fade*H*.029);
      }
      map.needsUpdate=true;
    }
    if(ctx.drawImage)update(null,-1);
    return ctx.drawImage?update:()=>{};
  }


  function buildCampus(k){
    const {mat,level:l,fixed,live,box,cyl,beam,ball,obj,group,label}=k;
    const detail=k.detail=globalThis.EchoCampusDetail?.build(k);
    const i=l.id-8,stone=mat(0xe9dbc1),chalk=mat(0xf1f6fe),brass=mat(0xc6904b),steel=mat(0x526479);
    const dark=mat(0x16283e),glass=mat(0x21465b),sun=mat(0xffdb84,true);
    const light=mat(l.hue,true),cold=mat(0x65fff0,true),off=mat(0x334862),hot=mat(0xff6758,true);
    const jade=mat(0x266258),trees=[];
    const grout=mat([0x8d5e4a,0x4d736f,0x7a9fae,0x73627a,0x3a4b6a][i]);
    const origin=group(17,-.21,-1.7);origin.rotation.y=-pi/2;origin.name="campus-landmark";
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
      if(parent===fixed)trees.push([x,z,h]);
      detail.tree(parent,x,-.4,z,h);
    }
    function steps(parent,w,z,n,m){
      for(let j=0;j<n;j++)box(0,-.38+j*.145,z-j*.34,w-j*.24,.46,.75,m,parent);
    }
    const p=origin,{masonry,glazing,solid,archRow,block}=campusFacades(k);
    function mainBuilding(){
      const red=masonry("brick"),sand=masonry("sandstone"),ivory=mat(0xffefd6),buff=mat(0xd7b592);
      const bronze=mat(0x644534),roof=mat(0x275253),patina=mat(0x4f867a),slate=mat(0x353c48);
      p.scale.y=.91;
      function opening(parent,x,y,z,w,h,door=false){
        // The glass sits behind the outside face of the casing.
        box(x,y+h/2,z,w+.16,h+.16,.14,bronze,parent);
        box(x,y+h/2,z+.065,w,h,.055,glazing(door?"oak":"sash"),parent);
        for(const s of [-1,1])box(x+s*(w+.067)/2,y+h/2,z+.114,.071,h+.08,.17,door?bronze:stone,parent);
        box(x,y-.021,z+.117,w+.28,.11,.29,buff,parent);
        box(x,y+h+.068,z+.12,w+.34,.13,.29,ivory,parent);
      }
      function cornice(parent,y,z,w,d){
        box(0,y-.12,z,w-.23,.2,d-.21,buff,parent);
        box(0,y,z,w,.105,d,ivory,parent);
        box(0,y+.106,z,w-.1,.114,d-.1,stone,parent);
        box(0,y+.188,z,w+.09,.06,d+.08,ivory,parent);
      }
      function column(parent,x,base,z,h,r){
        box(x,base+.136,z,r*3.12,.27,r*3.12,buff,parent);
        cyl(x,base+.326,z,r*1.16,r*1.43,.12,ivory,12,parent);
        cyl(x,base+h*.5,z,r*.87,r,h-.64,stone,16,parent);
        cyl(x,base+h-.335,z,r*1.12,r*.97,.12,buff,12,parent);
        cyl(x,base+h-.21,z,r*1.52,r*1.06,.15,ivory,12,parent);
        box(x,base+h-.079,z,r*3.33,.16,r*3.33,ivory,parent);
      }
      function balustrade(parent,y,z,n,span){
        box(0,y+.65,z,n*span,.105,.24,ivory,parent);
        box(0,y+.106,z,n*span,.14,.24,buff,parent);
        for(let a=0;a<n;a++)for(let j=1;j<=6;j++)
          cyl(((a-n/2)+j/7)*span,y+.38,z,.044,.066,.45,stone,6,parent);
      }
      // Arched fronds on slender trunks leave the entrances visible.
      const fronds=mat(0x39785a);fronds.side=T.DoubleSide;
      const leaves=[];
      for(let j=0;j<11;j++){
        const a=j*2.4,r=j%3===0?1:1.48;
        function leaf(t,w){
          const u=r*t;
          return [u*Math.cos(a)-w*Math.sin(a),t*(2.21-j*.123)-t*t*1.95-Math.abs(w)*.76,
            u*Math.sin(a)+w*Math.cos(a)];
        }
        for(let n=0;n<10;n++){
          const t=n/10,w=.055+.164*Math.sin(t*pi);
          for(const v of [-w,w])leaves.push(...leaf(t,0),...leaf(t+.19,v),...leaf(t+.126,0));
        }
      }
      const crown=new T.BufferGeometry();
      crown.setAttribute("position",new T.Float32BufferAttribute(leaves,3));crown.computeVertexNormals();
      for(const s of [-1,1]){
        block(s*7.7,-.06,3.97,8.75,.87,2.52,sand,p);
        box(s*7.7,.364,3.97,8.86,.122,2.64,ivory,p);
        box(s*7.7,.438,4.07,8.44,.09,1.94,jade,p);
        for(const x of [5.43,9.98]){
          const h=x>7?3.97:3.49;
          cyl(x*s,h/2+.22,4.02,.096,.162,h,bronze,9,p);
          obj(crown,fronds,x*s,h+.193,4.02,p).rotation.y=s*x;
        }
        for(let j=0;j<16;j++){
          const x=s*(3.89+.51*j),z=4.32+.28*Math.sin(j*4);
          detail.frond(p,j%2?1:2,x,.669,z,1.12,.69+.187*Math.cos(j),.16*Math.sin(j));
          detail.frond(p,1,x,.716,z,1.09,.87,1.12,-.51);
        }
      }
      // Deep return walls, historic red brick, a sheltered veranda above
      // a row of masonry arches, and two projecting end pavilions.
      for(const s of [-1,1]){
        const wing=group(6.72*s,0,0,p);
        for(const y of [0,3.31]){
          for(const x of [-1.8,1.8])block(x,y+1.655,-.97,3.6,3.31,4.06,red,wing);
          for(const x of [-2.4,0,2.4])opening(wing,x,y+.45,1.09,1.2,2.23);
        }
        block(0,.025,1.45,7.4,.39,2.84,sand,wing);
        archRow(wing,3,2.4,2.58,.13);
        cornice(wing,3.37,1.82,7.5,2.02);
        balustrade(wing,3.55,2.42,3,2.4);
        for(const x of [-3.6,-1.2,1.2,3.6])column(wing,x,3.57,2.46,3.03,.155);
        cornice(wing,6.81,0,7.59,5.81);
        box(0,7.1,0,7.52,.15,5.77,slate,wing);
        const wingEnd=group(12.54*s,0,0,p);
        for(const y of [0,3.44]){
          block(0,y+1.73,0,4.44,3.46,6.64,red,wingEnd);
          for(const x of [-1.02,1.02])opening(wingEnd,x,y+.68,3.36,1.21,2.01);
          for(const a of [-1,1]){
            block(a*2.08,y+1.7,3.28,.37,3.37,.4,sand,wingEnd);
            box(a*2.08,y+.2,3.32,.51,.39,.49,stone,wingEnd);
          }
        }
        for(const y of [.31,3.49,7.11])cornice(wingEnd,y,0,4.85,7.23);
        const ridge=group(0,7.25,0,wingEnd);ridge.scale.z=1.47;
        cyl(0,.58,0,.93,3.44,1.17,slate,4,ridge).rotation.y=pi/4;
        box(0,8.43,0,1.43,.1,2.04,roof,wingEnd);
        tree(15.9*s,3,4.86,p);
      }
      // The three entry arches have real soffits and oak doors set back
      // from the stonework. The stair nosings meet the top landing.
      const span=2.08;
      for(const y of [.58,3.88]){
        block(0,y+1.65,1.17,6.24,3.3,3.53,red,p);
        for(const x of [-span,0,span])opening(p,x,y+.035,2.97,1.33,2.56,y<1);
        archRow(p,3,span,3.83,y);
      }
      for(let j=0;j<6;j++){
        const z=5.95-.29*j,y=-.18+j*.146;
        block(0,y-.12,z,7.54-.21*j,.29,.54,sand,p);
        box(0,y+.041,z+.234,7.6-.21*j,.055,.14,ivory,p);
      }
      block(0,.315,3.63,6.47,.56,1.67,sand,p);
      for(const x of [-3.12,-1.04,1.04,3.12]){
        column(p,x,.58,4.08,3.04,.17);
        column(p,x,3.98,4.08,3,.16);
      }
      balustrade(p,3.95,3.99,3,span);
      for(const y of [3.78,7.18])cornice(p,y,1.99,6.97,5.12);
      // Pediment with mouldings, a bronze oculus and a stepped entablature.
      obj(solid("gable",[[-3.5,0],[3.5,0],[0,1.3]],1.54),stone,0,7.36,3.03,p);
      obj(solid("tympanum",[[-2.81,0],[2.81,0],[0,1.03]],.125,5.62,1.03),red,0,7.465,4.49,p);
      for(const s of [-1,1])beam(s*3.51,7.387,4.575,0,8.69,4.575,.153,ivory,p);
      for(let j=-10;j<=10;j++)box(j*.315,6.92,4.3,.136,.16,.34,stone,p);
      cyl(0,7.872,4.655,.266,.266,.135,roof,28,p).rotation.x=pi/2;
      hoop(0,7.872,4.734,.274,.055,ivory,p).rotation.x=0;
      for(let j=-1;j<=1;j++)box(0,7.872+j*.106,4.734,.4,.035,.04,brass,p);
      // Clock tower, copper cap and open lantern.
      const tower=group(0,7.4,1.57,p);
      block(0,1.73,0,3.64,3.46,3.6,red,tower);
      for(const x of [-1.69,1.69])for(const z of [-1.67,1.67]){
        block(x,1.78,z,.354,3.43,.36,sand,tower);
        box(x,3.13,z,.48,.32,.49,stone,tower);
      }
      for(const y of [1.08,3.49])cornice(tower,y,0,4.26,4.22);
      const clock=group(0,2.205,1.884,tower);
      cyl(0,0,0,.93,.93,.196,ivory,48,clock).rotation.x=pi/2;
      for(const [r,b,m] of [[.96,.085,stone],[.878,.046,bronze],[.81,.018,brass],[.576,.014,brass]])
        hoop(0,0,.106,r,b,m,clock).rotation.x=0;
      for(let j=0;j<12;j++){
        const t=group(0,0,.122,clock);t.rotation.z=j*pi/6;
        box(0,.693,0,j%3?.056:.089,.166,.058,dark,t);
      }
      beam(0,0,.186,.56,.314,.186,.068,dark,clock);beam(0,0,.19,-.4,.287,.19,.104,dark,clock);
      ball(0,0,.235,.089,.089,.076,brass,clock);
      const dome=[[1.91,3.66],[1.91,3.8],[1.72,3.92],[1.59,4.32],[1.32,4.73],[.99,5],[.55,5.19],[.51,5.3]];
      obj(new T.LatheGeometry(dome.map(([r,y])=>new T.Vector2(r,y)),32),roof,0,0,0,tower);
      for(let j=0;j<12;j++){
        const rib=group(0,0,0,tower);rib.rotation.y=j*pi/6;
        for(let a=2;a<dome.length;a++)beam(0,dome[a-1][1],dome[a-1][0],0,dome[a][1],dome[a][0],.042,patina,rib);
        if(j%2===0)cyl(0,5.64,.391,.074,.078,.77,ivory,8,rib);
      }
      for(const y of [5.26,6.02])cyl(0,y,0,.579,.65,.16,stone,12,tower);
      cyl(0,5.62,0,.256,.256,.68,bronze,8,tower);
      ball(0,6.134,0,.56,.45,.56,roof,tower);
      cyl(0,6.83,0,.012,.093,.86,brass,8,tower);ball(0,7.17,0,.102,.102,.102,sun,tower);
    }
    function gallery(s){
      const wing=group(0,0,s*8.74);
      wing.rotation.y=s>0?pi:0;
      for(const x of [-7.6,0,7.6])block(x,-.25,-.47,7.6,.6,2.58,masonry("sandstone"),wing);
      box(0,.048,-.45,23,.094,2.62,stone,wing);
      archRow(wing,9,2.52,.67,.086);
      for(const x of [-11.32,11.32])block(x,1.649,-.38,.635,3.19,1.89,masonry("brick"),wing);
      for(let j=-4;j<=4;j++){
        const x=j*2.52,door=j%3===0;
        block(x,1.68,-1.44,2.52,3.33,.316,masonry("brick"),wing);
        box(x,1.38,-1.224,1.4,2.39,.138,glazing(door?"oak":"sash"),wing);
        box(x,2.629,-1.123,1.66,.117,.285,stone,wing);
        box(x,.21,-1.105,1.64,.16,.295,stone,wing);
        box(x,3.074,-.33,.56,.081,.43,sun,wing);
      }
      box(0,3.22,-.52,23.12,.236,2.7,stone,wing);
      box(0,3.406,-.52,23.24,.14,2.814,mat(0x374657),wing);
      box(0,3.514,-.52,23.32,.08,2.91,mat(0x506270),wing);
    }
    function harmony(){
      p.position.x=21.65;p.position.z=-2;
      const ashlar=masonry("sandstone"),tile=mat(0x34494e),umber=mat(0x784430),pine=mat(0xb67548);
      const edge=mat(0x273332),soffit=mat(0x633825);
      // A tree-lined ridge frames the view through the pavilion.
      for(let j=-5;j<=5;j++){
        for(let n=0;n<4;n++)detail?.frond(p,0,j*6+n*1.62,1.67+Math.cos(n+j)*.83,-12-.89*Math.sin(n+2*j),5.8,5.65+.42*Math.cos(n),.21);

      }
      for(const a of [-1,0,1])block(a*5.14,-.075,0,5.14,.66,6.2,ashlar,p);
      box(0,.247,0,15.67,.11,6.38,stone,p);
      box(0,.326,0,15.27,.065,6.13,mat(0xaaa99b),p);
      for(let j=0;j<4;j++){
        const y=j*.176-.236,z=4.63-j*.429;
        block(0,y-.135,z,10.53,.25,.47,ashlar,p);
        box(0,y+.014,z,10.59,.067,.51,stone,p);
      }
      for(const u of [-1,1]){
        const x=u*4.73;
        for(const z of [-1.44,1.71]){
          block(x,.68,z,.92,.71,.96,ashlar,p);
          box(x,.415,z,1.04,.13,1.08,tile,p);
          box(x,1.02,z,.95,.115,.97,stone,p);
          box(x,2.58,z,.62,3.07,.66,soffit,p);
          for(const a of [-1,1])box(x+a*.232,2.56,z+.3,.108,2.99,.143,pine,p);
          for(const y of [1.23,3.68,3.85])box(x,y,z,.704,.092,.76,edge,p);
          box(x,3.975,z,1.02,.18,.91,umber,p);
          box(x,4.128,z,1.4,.146,1.15,pine,p);
          for(const a of [-1,1])beam(x,3.49,z,x+a*.967,4.25,z,.16,umber,p);
        }
        // A pair of slim open timber screens filters light at either end.
        const side=group(u*5.98,.35,0,p);
        for(let a=0;a<=12;a++)box(0,1.91,(a-6)*.31,.272,3.86,.088,umber,side);
        for(const y of [.44,1.03,3.31])box(0,y,0,.31,.084,3.96,pine,side);
        box(0,4.254,u*1.53,13.86,.26,.31,soffit,p);
        box(x,4.364,0,.47,.21,6.67,umber,p);
        for(let j=0;j<4;j++)tree(u*(8.72+j*2),.21+(j%2)*2,5.71+(j%3),p);
        for(let j=0;j<8;j++){
          const a=j*13.97+u;
          ball(u*(6.43+j*.76),.12,3.86+Math.cos(a),1.03,.42+.46*Math.abs(Math.sin(a)),.83,j%2?tile:jade,p);
        }
      }
      for(let j=-15;j<=15;j++){
        const x=j*.448;
        box(x,4.462,0,.139,.175,6.8,pine,p);
        box(x,4.445,3.338,.157,.199,.198,umber,p);
        if(j%5===0)box(x,4.403,2.92,.285,.086,.266,sun,p);
      }
      box(0,4.598,0,14.26,.185,6.91,soffit,p);
      for(const y of [4.76,5.016])box(0,y,0,14.63,.106,7.153,tile,p);
      box(0,4.878,0,14.45,.169,7.04,edge,p);
      for(let j=-27;j<=27;j++){
        cyl(j*.265,5.101,0,.084,.084,7.25,tile,8,p).rotation.x=pi/2;
        cyl(j*.265,5.101,3.624,.06,.06,.036,steel,8,p).rotation.x=pi/2;
      }
      block(0,.787,1.006,5.26,.175,.734,ashlar,p);
      for(const x of [-1.97,1.97])box(x,.531,1.006,.456,.397,.561,tile,p);
    }
    function sundial(){
      p.position.x=16.6;
      const red=mat(0xeb2916),orange=mat(0xff6230),wine=mat(0xb21c0d);
      const ceramic=masonry("porcelain"),pane=glazing("curtain"),cove=mat(0x9eafb9);
      // Each bay is tangent to the plaza. A narrower width at the cornice
      // keeps the white precast panels from crossing at the joins.
      for(let j=-6;j<=6;j++){
        const a=j*.204,unit=group(Math.sin(a)*14,0,5-Math.cos(a)*14,p);unit.rotation.y=-a;
        const n=Math.abs(j)<2?3:4;
        const frame=(x,y,w,h)=>block(x,y,.241,w,h,.667,ceramic,unit);
        box(0,n*1.17,-1.51,3.19,n*2.34,1.88,dark,unit);
        for(let m=0;m<n;m++){
          const y=m*2.34,portal=m===0&&Math.abs(j)<2;
          frame(0,y+.126,2.79,.251);
          for(const x of [-1.265,1.265])frame(x,y+1.278,.245,2.054);
          box(0,y+.244,.175,2.318,.094,.889,cove,unit);
          box(0,y+1.304,portal?-.514:.053,2.376,2.015,.164,portal&&j?glazing("lobby"):pane,unit);
          if(j===0&&m===1){
            for(const s of [-1,1])obj(solid("fin"+s,[[0,.21],[1.167*s,.21],[1.167*s,2.33]],.444),chalk,0,y,.131,unit);
          }else if(Math.abs(j)>1){
            frame(0,y+1.255,.153,2.076);
            if(m===2)frame(0,y+1.225,2.382,.15);
          }
          box(0,y+2.286,.376,2.41,.121,.46,cove,unit);
        }
        const top=n*2.34;
        frame(0,top+.061,2.79,.281);
        box(0,top+.422,.188,2.848,.457,.232,pane,unit);
        frame(0,top+.778,2.79,.276);
        for(const x of [-.691,.691])box(x,top+1.242,.27,1.126,.652,.113,pane,unit);
        for(const x of [-1.312,1.312])frame(x,top+1.24,.16,.661);
        frame(0,top+1.23,.265,.663);
        box(0,top+1.24,.594,.146,.628,.079,wine,unit);
        frame(0,top+1.721,2.79,.311);
        box(0,top+1.938,-.11,2.742,.138,1.976,chalk,unit);
        if(Math.abs(j)===6){
          const s=Math.sign(j),end=group(s*1.49,0,-.971,unit);
          end.rotation.y=s*pi/2;
          for(let m=0;m<=n;m++){
            const y=m*2.34;
            block(0,y+1.105,0,3.023,2.34,.317,ceramic,end);
            box(0,y+1.116,.168,2.417,1.45,.074,pane,end);
            box(0,y+.324,.21,2.542,.126,.2,cove,end);
            box(0,y+1.881,.191,2.664,.127,.224,chalk,end);
            box(0,y+1.104,.221,.097,1.474,.146,chalk,end);
          }
        }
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
      const red=masonry("brick"),blue=glazing("ribbon"),lobby=glazing("lobby");
      const under=mat(0x5e7891),aluminium=mat(0xe5ecf3);
      p.position.x=19.8;p.rotation.y-=.2;p.scale.y=.94;
      for(const s of [-1,1]){
        const wing=group(s*12,0,-4.62,p);
        for(let j=-1;j<=1;j++){
          const x=j*3.23;
          for(const y of [1.58,4.71])block(x,y,0,3.23,3.13,4.58,red,wing);
          for(let n=0;n<5;n++){
            const y=.99+n*1.095;
            box(x,y,2.324,2.78,.684,.12,blue,wing);
            box(x,y-.368,2.422,2.91,.076,.227,steel,wing);
          }
          block(x-1.49,3.119,2.38,.29,6.3,.3,red,wing);
        }
        box(0,6.343,0,10,.16,5.29,steel,wing);
      }
      // Generate each slab, glass storey and soffit from the same section.
      // The north edge leans out as the opposite edge folds over the lobby.
      const divisions=48,floors=15;
      function at(level,j,overhang){
        const t=tau*j/divisions,r=level/floors;
        const s=Math.sin(t),c=Math.cos(t),u=s*(1+.21*c*c),v=c*(1+.29*s*s);
        const left=-7.13+7.31*r*r-.64*Math.sin(2*pi*r),right=4.82+3.61*r;
        const x=left+(right-left)*(1+u)*.5+u*overhang;
        const y=.64+level*(.891+.151*u)+(.33+.26*v)*Math.sin(5.6*r+u*2.38);
        const z=(3.65-.92*r+overhang)*v+.86*Math.sin(4.62*r)-.61*r*u;
        return [x,y,z];
      }
      // One indexed strip per material and floor. Only the UV seam at
      // every sixth mullion needs a second set of vertices.
      function strip(m,from,to){
        const positions=[],uv=[],index=[];
        for(let start=0;start<divisions;start+=6){
          for(let n=0;n<=6;n++){
            const j=start+n,k=positions.length/3;
            positions.push(...from(j),...to(j));uv.push(n/6,0,n/6,1);
            if(n<6)index.push(k,k+2,k+3,k,k+3,k+1);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
        g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        g.setIndex(index);g.computeVertexNormals();
        obj(g,m,0,0,0,p);
      }
      for(let f=0;f<=floors;f++){
        const size=j=>.3+.24*Math.sin(pi*j/divisions*2+f*.33)**2;
        const foot=j=>at(f,j,size(j)),inner=j=>at(f,j,0);
        const top=j=>at(f+(f===floors?.396:.212),j,size(j)-.024);
        const reveal=j=>at(f+(f===floors?.396:.212),j,0);
        strip(under,inner,foot);
        strip(f===floors?chalk:aluminium,foot,top);
        strip(chalk,top,reveal);
        if(f<floors)strip(f===0?lobby:blue,reveal,j=>at(f+1,j,0));
        else face(p,mat(0xdce4ed),...Array.from({length:divisions},(_,j)=>reveal(j)));
      }
      const plinth=masonry("porcelain");
      for(const x of [-4.25,0,4.25])block(x,.029,.29,4.25,1.22,6.22,plinth,p);
      for(const x of [-10,-7,10,13])tree(x,3.42,3.2,p);
      steps(p,12.4,6.19,7,stone);
    }
    function creativeMedia(){
      p.position.x=18.35;
      const panel=masonry("porcelain"),pane=glazing("curtain"),slate=mat(0x556380);
      pane.color.setHex(0x808caa);
      // Each fold is locally planar. Punch the windows before skewing the
      // panel so their jambs and reveals follow the same plane exactly.
      function fold(path,plane,openings){
        const [z0,dx,dy]=plane,z=(x,y)=>z0+dx*x+dy*y;
        const shape=new T.Shape(path.map(v=>new T.Vector2(...v)));
        for(const [x,y,end,sl,sr,h=.45] of openings){
          const corners=[[x,y],[end,y],[end+sr,y+h],[x+sl,y+h]];
          shape.holes.push(new T.Path(corners.map(v=>new T.Vector2(...v))));
          const glass=new T.BufferGeometry();
          glass.setAttribute("position",new T.Float32BufferAttribute(corners.flatMap(([a,b])=>[a,b,z(a,b)-.325]),3));
          const left=Math.min(x,x+sl),span=Math.max(3.2,Math.max(end,end+sr)-left);
          glass.setAttribute("uv",new T.Float32BufferAttribute(corners.flatMap(([a,b])=>
            [(a-left)/span,.08+.385*(b-y)/h]),2));
          glass.setIndex([0,1,2,0,2,3]);glass.computeVertexNormals();
          obj(glass,pane,0,0,0,p);
        }
        const g=new T.ExtrudeGeometry(shape,{depth:.36,bevelEnabled:false});
        const {position,uv}=g.attributes;
        const xs=path.map(v=>v[0]),ys=path.map(v=>v[1]);
        const left=Math.min(...xs),bottom=Math.min(...ys);
        const w=Math.max(...xs)-left,h=Math.max(...ys)-bottom;
        for(let j=0;j<position.count;j++){
          const x=position.getX(j),y=position.getY(j);
          position.setZ(j,z(x,y)+position.getZ(j)-.36);
          uv.setXY(j,(x-left)/w,(y-bottom)/h);
        }
        g.computeVertexNormals();
        obj(g,panel,0,0,0,p);
      }
      box(0,3.44,-2.87,18.84,6.92,6.13,dark,p);
      // Two rear wings, then the cantilevered main blade.
      fold([[-11,.08],[-11.54,7.57],[-4.72,9.62],[-4.51,.08]],[4.23,.348,.031],[
        [-10.67,2.11,-8.68,.14,-.31],[-8.37,2.11,-5.64,-.26,0],[-10.82,4.1,-6,.27,-.31],
        [-10.96,5.65,-8.52,0,.34],[-8.08,5.65,-5.73,.29,.35],[-7.31,7.31,-5.73,-.26,.11]]);
      fold([[1,.14],[2.6,10.37],[10.81,7.37],[10.14,.09]],[3.28,-.19,.018],[
        [4.4,6.73,9.32,-.27,.38],[4.72,7.84,7.18,.23,-.52],
        [6.21,2.24,9.53,.52,.06],[7.22,3.79,9.63,.43,.03]]);
      fold([[-5.51,2.84],[-5.97,12.61],[6.71,9.48],[4.12,5.48],[-3.41,5.12],[-1.4,2.82]],[3.22,-.073,.076],[
        [-5.5,10.87,-4.39,0,-.43],[-3.78,10.87,-1.49,0,-1.48],
        [-5.49,9.67,-4.02,.03,-.15],[-3.28,9.67,.02,-.48,.58],
        [-5.41,8.46,-3.91,0,-.15],[-3.56,8.46,-2.05,0,-.5],[-1.44,8.46,3.85,.46,.22],[4.2,8.46,5.43,.23,.33],
        [-5.32,7.29,-3.57,0,-.18],[-2.79,7.29,.22,.44,-.55],[.69,7.29,4.4,-.54,.19],
        [-5.28,6.03,-4.35,.02,.51],[-3.92,6.03,2.07,.52,-.58],
        [-5.13,4.79,-4.52,-.11,-.38],[-4.04,4.79,-3.63,-.44,-.17],[-5.17,3.58,-3.24,.08,-.44]]);
      // Folded lower canopy with a deep V and a recessed, lit foyer.
      fold([[-3.48,5.18],[9.91,6.36],[1.28,1.71]],[6.37,.024,-.49],[
        [-1.71,4.37,5.06,-.54,-.69],[5.46,4.37,5.92,-.52,.65],
        [-.08,3.29,3.73,-.49,.61],[2.38,5.17,7.22,.51,.67,.34]]);
      for(const [x,y] of [[-3.48,5.18],[9.91,6.36]]){
        const tip=[1.28,1.71,5.615],end=[x,y,6.42+.024*x-.49*y];
        beam(...tip,...end,.14,slate,p);
        beam(1.28,1.71,5.702,x,y,end[2]+.083,.032,cold,p);
      }
      for(let j=-2;j<=2;j++){
        box(j*2.19,1.52,2.075,2.19,2.56,.138,glazing("lobby"),p);
        block(j*2.19+1.051,1.55,2.47,.211,2.698,1.15,panel,p);
      }
      for(const x of [-4.22,5.53]){
        block(x,1.51,2.68,1.16,3.04,1.27,panel,p).rotation.z=.213;
        box(x-.21,3.12,2.71,1.84,.273,1.45,slate,p);
      }
      block(5.91,3.742,2.39,2.62,1.215,2.28,panel,p);
      steps(p,17,5.4,5,steel);
      for(const s of [-1,1])for(const j of [0,1,2])tree(s*(10+j*1.9),3,2.88+j*.58,p);
    }
    [mainBuilding,harmony,sundial,innovation,creativeMedia][i]();

    // The walkable decks still come from the mission rectangles. All newly
    // landscaped areas sit below them or outside the playable boundary.
    const wall=masonry(i===0||i===3?"brick":"sandstone"),limestone=masonry("sandstone");
    const soil=mat([0x587849,0x355849,0x4c7156,0x67453f,0x273c4c][i]);
    const trunks=mat(0x633a29),lamps=[],power=k.lighting.lamps;
    const lamp=power?mat(power>.7?0xffda8c:0xffebbe,true):mat(0xe2e8db);
    function hedge(x,y,z,len,dense=false){
      const count=Math.ceil(len/.77);
      for(let a=0;a<count;a++){
        const px=x-len*.5+(a+.5)*len/count,py=y+.138+.043*Math.sin(7*a+x);
        const m=a%3||dense?2:1;
        detail.frond(fixed,m,px,py,z,.96,.571+.11*Math.cos(a+z),.36*Math.sin(x+a),-.18);
        detail.frond(fixed,1,px,py-.006,z-.044,.84,.575,a%2?1.23:-1.23,.24);
        detail.frond(fixed,m,px,py+.119,z,.931,.78,.11*a,-1.076);
      }
    }
    function paving(){
      const c=DepotArt.surface(256,256),random=DepotArt.seeded(661+i);
      const count=i===0||i===3?8:3,bw=512/count,bh=256/count;
      c.fillStyle=["#785344","#566866","#76858b","#72413c","#3d4759"][i];c.fillRect(0,0,256,256);
      const base=["#ce9170","#9aaea7","#cdd3d1","#bc7360","#7b8b9c"][i];
      for(let j=0;j<count;j++)for(let u=-1;u<count/2;u++){
        const x=(u+(j%2)/2)*bw,y=j*bh;
        c.fillStyle=base;c.fillRect(x+1,y+1,bw-2,bh-2);
        c.fillStyle=random()>.52?"#fff3d414":"#301f3215";c.fillRect(x+1,y+1,bw-2,bh-2);
        c.fillStyle="#fff6de56";c.fillRect(x+1,y+1,bw-2,1.2);c.fillRect(x+1,y+1,1.3,bh-2);
        c.fillStyle="#17152935";c.fillRect(x+bw-2,y+1,1,bh-2);c.fillRect(x+1,y+bh-2,bw-2,1.2);
      }
      for(let j=0;j<4700;j++){
        c.fillStyle=random()>.54?"#fffee226":"#15152321";c.fillRect(256*random(),256*random(),1+2*random(),1.37);
      }
      const map=new T.CanvasTexture(c.canvas);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.userData.prefilter=true;
      const m=new T.MeshStandardMaterial({map,roughness:.86});m.name="campus-paving";return m;
    }
    // One secondary frontage per school. Keep it off the walkable platforms,
    // behind the perimeter lamps and out of the follow-camera cutout band.
    const terraces=group(0,0,0);
    terraces.name=["hku-loggia","cuhk-lattice","ust-belvedere","polyu-walks","cityu-prisms"][i];
    if(i===0){
      const base=masonry("brick"),glass=glazing("ribbon");
      const loggia=group(5.1,-.42,-17.84,terraces);
      for(let n=-3;n<=3;n++){
        const x=n*2.56;
        block(x,3.49,-1.4,2.56,7.64,3,base,loggia);
        for(const y of [1.86,4.86]){
          box(x,y,.188,1.68,2.08,.18,stone,loggia);
          box(x,y,.302,1.43,1.81,.094,glass,loggia);
          box(x,y,.376,.068,1.86,.071,stone,loggia);
          box(x,y+.26,.376,1.52,.07,.073,stone,loggia);
          box(x,y-1.06,.28,1.9,.108,.41,stone,loggia);
        }
        box(x,6.36,.24,2.56,.25,.47,stone,loggia);
        box(x+1.22,3.2,.189,.219,6.51,.26,stone,loggia);
      }
      box(0,7.18,-1.48,18.51,.33,4.15,jade,loggia);
      box(0,7.06,.45,18.76,.085,.29,brass,loggia);
    }else if(i===1){
      // Slatted moon gates echo the pavilion without hiding the bridge timers.
      for(const side of [-1,1]){
        const g=group(-6.88,-.28,side*13.81,terraces);
        const wood=mat(0x643b32),bronze=mat(0xc69c58);
        for(let j=-2;j<=2;j++){
          const x=2.65*j;
          box(x,1.47,0,.17,3.4,.21,wood,g);
          box(x,.24,0,.32,.49,.36,stone,g);
          box(x,2.92,0,.65,.17,.33,bronze,g);
          if(j===2)continue;
          for(let n=0;n<6;n++)box(x+.32+.405*n,2.57,0,.05,.67,.07,wood,g);
          for(const y of [2.25,2.91])box(x+1.32,y,0,2.65,.08,.09,wood,g);
        }
        for(const d of [-1,1]){
          const roof=box(0,3.42,.51*d,11.93,.18,1.16,jade,g);roof.rotation.x=d*.32;
          box(0,3.18,1.04*d,11.99,.081,.104,bronze,g);
        }
        box(0,3.64,0,12.08,.137,.13,jade,g);
      }
    }else if(i===2){
      const pier=group(1.87,-.19,12.79,terraces);
      const blue=glazing("curtain");
      for(let n=-4;n<=4;n++){
        const bay=group(2.87*n,0,-.098*n*n,pier);
        bay.rotation.y=n*.068;
        for(let j=0;j<3;j++){
          const y=j*1.64;
          box(0,y+.877,.88,2.91,1.56,.28,blue,bay);
          box(0,y+1.6,.35,3.03,.174,2.39,chalk,bay);
          box(0,y+1.44,-.82,3,.051,.092,steel,bay);
          for(const x of [-1.36,.08])box(x,y+.72,-.23,.103,1.72,.21,chalk,bay);
        }
      }
    }else if(i===3){
      const red=masonry("brick"),window=glazing("ribbon"),cream=mat(0xcfcbc4);
      for(const d of [-1,1]){
        const deck=group(-1.51,-.35,d*15.77,terraces);
        deck.rotation.y=d>0?Math.PI:0;
        for(const s of [-1,1]){
          const x=s*9.75;
          block(x,4.1,0,6.82,9.48,4.91,red,deck);
          for(let k=0;k<4;k++){
            const y=1.32+2.03*k;
            box(x,y,2.5,6.47,1.04,.19,window,deck);
            box(x,y-.58,2.61,6.73,.15,.49,cream,deck);
            for(const n of [-2,0,2])box(x+n,y,2.66,.16,1.21,.28,steel,deck);
          }
          box(x,8.89,0,7.08,.23,5.12,cream,deck);
        }
        for(const y of [3.05,5.46]){
          box(0,y,1.16,13.22,.32,2.15,cream,deck);
          box(0,y-.25,2.19,13.22,.21,.18,steel,deck);
          box(0,y-.18,2.31,12.85,.039,.062,lamp,deck);
        }
        for(let n=-5;n<=5;n++){
          box(1.18*n,4.26,2.07,.094,2.31,.14,steel,deck);
          const strut=box(1.18*n,4.26,2.17,.064,2.36,.08,cream,deck);
          strut.rotation.z=(n%2?1:-1)*.49;
        }
        block(0,3.54,2,13,.68,.27,red,deck);
      }
    }else{
      for(const d of [-1,1]){
        const row=group(1.32,-.36,d*16.9,terraces);
        row.rotation.y=d>0?Math.PI:0;
        const pale=mat(0xc8c5d1),slate=mat(0x677592),pane=glazing("curtain");
        for(let n=-3;n<=3;n++){
          const x=n*3.44,h=3.83+Math.sin(.86*n)*1.14;
          const a=[x-1.72,0,0],b=[x+1.72,0,0],c=[x+1.72,h+1.31,0],e=[x-1.72,h,0],v=[x+.11,h*.57,1.43];
          face(row,slate,a,b,v);face(row,pale,b,c,v);face(row,stone,c,e,v);face(row,chalk,e,a,v);
          beam(...e,...v,.072,steel,row);beam(...v,...b,.05,lamp,row);
          box(x,h*.43,1.48,2.83,.41,.19,pane,row).rotation.z=-.14;
        }
      }
    }

    detail?.grove();
    const floor=detail?.stone("campus-paving")||paving();
    const shade=new T.MeshBasicMaterial({color:0x122236,transparent:true,opacity:.26,depthWrite:false});
    function bench(x,z,s){
      detail?.shade(x,-.068,z,3.23,1.15);
      const occlusion=obj(new T.CircleGeometry(1,20),shade,x,-.071,z);
      occlusion.scale.set(1.36,.48,1);occlusion.rotation.x=-pi/2;occlusion.castShadow=false;
      for(const dx of [-.85,.85]){
        box(x+dx,-.1,z,.13,.67,.55,dark);
        beam(x+dx,.06,z,x+dx,.72,z+.3*s,.078,dark);
        for(const v of [-.18,.18])cyl(x+dx,.243,z+v,.022,.025,.024,brass,6);
        beam(x+dx,.242,z-.184*s,x+dx,.47,z-.159*s,.045,steel,fixed,true);
        beam(x+dx,.469,z-.18*s,x+dx,.488,z+.212*s,.056,brass,fixed,true);
      }
      for(let j=-1;j<=1;j++)box(x,.187,z+.17*j,2.29,.091,.15,trunks);
      for(const h of [.485,.691])box(x,h,z+.286*s,2.29,.154,.079,mat(0xa26237));
      for(const dx of [-.85,.85])box(x+dx,.73,z+.29*s,.14,.05,.122,brass);
    }
    if(i===2){
      // Only the north slope drops to Clear Water Bay.
      box(1,-2.32,14.7,68,2.36,42,soil);
      for(let j=0;j<6;j++){
        box(0,-2.465-.17*j,-6.72-j*.91,54,3.69-.34*j,.95,j===5?steel:soil);
        if(j===0||j===5)box(0,-.6-.34*j,-6.72-j*.91,54,.14,1,stone);
      }
      // Carry the west ends of the academic blocks down to a stone
      // seawall with a battered toe. No exposed back side of the podium.
      block(21.9,-2.06,-15.3,23,3.61,3.45,limestone);
      block(11.28,-2.15,-11.62,1.7,3.63,9.62,limestone);
      for(let j=0;j<7;j++){
        for(let a=0;a<12;a++){
          const x=11.67+2.1*j,z=-13.87+2.2*a;
          box(x,-.327,z,2.089,.218,2.184,(a+j)%3===1?mat(0xb5b5b2):mat(0xc6c8c3));
        }
      }
      for(const s of [-1,1]){
        block(15.26,-.161,-1.7+s*7.34,8.23,.257,.98,limestone);
        hedge(15.26,-.028,-1.7+s*7.34,7.96,true);
      }
      for(const z of [-15.42,-13.79,-12.29]){
        tree(11.62,z,1.82+Math.sin(z)*.38);
      }
    }else{
      box(3,-1.73,0,66,1.12,55,soil);
    }
    // Backfill underneath the landmarks and the arrival terrace.
    box(i===1?28.6:21.68,-.882,0,i===1?20:22,1.21,i===1?26:28,soil);
    box(-19.1,-.815,0,14.96,1.13,20,soil);
    // Shallow terraces behind the spawn point break up the long view
    // when turning back. Keep tall trees outside the follow camera arc.
    for(let j=0;j<3;j++){
      const x=-15.98-1.77*j;
      block(x,-.49+j*.18,0,1.82,1+j*.36,17,wall);
      box(x,.022+j*.36,0,1.84,.067,17.02,stone);
    }
    for(let j=0;j<10;j++){
      tree(-21.5-1.14*Math.cos(j),-14.4+j*3.2,3.7+.86*Math.sin(12*j));
      if(j%2===0)hedge(-13.42,-.13,j*1.74-7,1.47,true);
    }
    if(i!==1){
      for(const s of [-1,1]){
        block(0,-.964,s*5.57,21.26,.44,.411,limestone);
        hedge(0,-.698,s*5.57,20.46);
      }
    }else{
      // Low stone returns keep the mirror pool inside its banks past
      // the goal. Extend the lakeside walk to the pavilion stair.
      for(const s of [-1,1]){
        box(15.32,-.85,s*8.11,6.59,1.11,4.21,soil);
        block(15.32,-.684,s*6.21,6.59,.88,.56,limestone);
        box(15.32,-.213,s*6.21,6.65,.086,.61,stone);
        for(const x of [13.17,15.38,17.63])tree(x,s*6.91,2.92+.33*Math.sin(x));
      }
    }
    if(i!==1){
      for(const [a,b] of [[-6.05,-2.23],[5.31,7.36]]){
        const width=b-a,x=(a+b)/2;
        if(i===0&&a<0){
          for(const s of [-1,1]){
            block(x,-.69,s*2.05,width,.91,.11,limestone);
            box(x,-.216,s*2.05,width,.062,.159,stone);
          }
        }else{
          // Sunken stair courts and planted light wells between the spans.
          const h=i===3?-.91:-.81;
          for(let n=0;n<3;n++){
            const end=5.68-.44*n;
            for(const s of [-1,1]){
              block(x,-.73-.093*n,s*end,width,.82-.186*n,.46,wall);
              box(x,-.294-.186*n,s*end,width,.062,.46,stone);
              if(i===4)box(x,-.36-.186*n,s*(end-.236),width-.13,.024,.024,light);
            }
          }
          for(let n=0;n<6;n++){
            const z=-3.75+n*1.5;
            box(x,h-.194,z,width,.391,1.492,i===3?floor:grout);
            if(i!==3&&n%2===0){
              block(x,h+.091,z,width-.38,.22,.81,limestone);
              box(x,h+.208,z,width-.5,.04,.67,soil);
              hedge(x,h+.26,z,width-.72,i===0);
            }else if(i===3){
              box(x,h+.016,z,width-.13,.034,.068,stone);
              for(const s of [-1,1])box(x+s*(width/2-.12),h+.038,z,.041,.047,1.5,lamp);
            }
          }
        }
      }
    }
    for(const s of [-1,1]){
      const seaside=i===2&&s<0;
      if(!seaside){
        block(0,-.827,10*s,25.3,1.09,8.2,wall);
        box(0,-.257,10*s,25.4,.079,8.2,soil);
        box(0,-.171,6.54*s,25.36,.196,1.24,stone);
        if(i!==0){
          for(let j=0;j<15;j++){
            const x=j*1.8-12.3;
            detail?.frond(fixed,j%4?1:2,x,.27+.096*Math.cos(x*4),s*(8.43+.39*Math.sin(x)),2.57,1.13,Math.sin(j)*.63);
            detail?.frond(fixed,1,x,.71+.23*Math.sin(j),s*(11.41+.81*Math.cos(j)),3.73,2.64,j*.374);
          }
        }
        for(let j=0;j<5;j++){
          const x=-10.32+j*5.19;
          block(x,-.42,5.95*s,5.18,.58,.22,wall);
          box(x,-.108,5.95*s,5.18,.061,.27,stone);
        }
      }
      for(let j=0;j<6;j++){
        const x=-11+4.2*j,z=(j%2?10.54:9.27)*s;
        if(seaside){
          if(j%2)hedge(x,-.74,-7.1,3.34);
          continue;
        }
        if(i===2){
          cyl(x,1.26,z,.14,.21,2.97,chalk);
          box(x,2.82,z,4.24,.22,2.17,chalk);
          box(x,2.694,z,4.24,.054,.13,lamp);
        }else tree(x,i===0?s*12.4:z,2.32+1.45*Math.abs(Math.sin(x+s)));
        if(i!==4)hedge(x,-.085,7.51*s,3.47);
      }
      if(i===0||i===3)for(const x of [-6.39,4.77])bench(x,6.43*s,s);
      for(let j=0;j<4;j++){
        const x=-9.18+j*5.58,z=6.84*s;
        if(seaside){
          cyl(x,-.25,z,.13,.21,.59,steel,8);
          cyl(x,.091,z,.146,.146,.112,lamp,8);
          continue;
        }
        block(x,-.522,z,1.49,.95,1.08,wall);
        box(x,-.036,z,1.55,.112,1.15,stone);
        cyl(x,.13,z,.14,.22,.26,dark,8);
        cyl(x,1.58,z,.051,.087,3.21,dark,8);
        for(const h of [.26,.35,2.85,2.94,3.38])cyl(x,h,z,h>2.9?.207:.099,h>2.9?.19:.11,.053,brass,8);
        cyl(x,3.15,z,.23,.16,.46,lamp,8);
        for(const d of [-1,1])for(const f of [-1,1]){
          beam(x+.119*d,2.93,z+.119*f,x+.167*d,3.38,z+.167*f,.021,dark);
        }
        cyl(x,3.45,z,.09,.39,.17,dark,8);
        cyl(x,3.571,z,.033,.074,.105,brass,8);
        if(power)lamps.push({street:true,position:new T.Vector3(x,3.15,z),radius:power*1.24,color:"#ffbe69"});
        box(x,2.764,z-s*.476,.07,.047,1.01,brass);
        box(x,2.16,z-s*.48,.048,1.14,.81,mat([0x992d29,0x285e49,0x115188,0x901d3a,0x4542a4][i]));
        box(x,1.71,z-s*.48,.053,.11,.84,light);
        const banner=label(l.english,x-.026,2.32,z-s*.48,.71,.21,{face:"side",color:"#fff3cf"});
        banner.rotation.y=-pi/2;
        box(x-.027,2.06,z-s*.48,.014,.036,.44,brass);
      }
    }
    const updateWater=i<3?campusWater(k,trees):null;
    l.platforms.forEach(([a,b,c,d],zone)=>{
      const x=(a+b)/2,z=(c+d)/2,w=b-a,h=d-c;
      block(x,-.827,z,w-.02,.97,h-.02,wall);
      box(x,-.337,z,w,.581,h,dark);
      box(x,-.47,z,w+.047,.083,h+.047,stone);
      box(x,-.14,z,w+.015,.07,h+.015,light);
      box(x,-.048,z,w,.097,h,grout);
      const n=Math.round(w/1.39),m=Math.round(h/1.45);
      for(let u=0;u<n;u++)for(let v=0;v<m;v++){
        box(a+(u+.5)*w/n,.004,c+(v+.5)*h/m,w/n-.012,.013,h/m-.012,
          detail?.stone("campus-paving",((u*137+v*67+u*v*79)%13)%4)||floor);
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
    if(i===0){
      // Return both handrails along the edge of the HKU reflecting pool.
      const length=l.paths[1][2]-l.paths[0][3]+.1;
      for(const x of [l.platforms[0][1],l.platforms[1][0]]){
        box(x,.052,0,.12,.104,length,stone);
        for(const s of [-1,0,1])box(x,.246,s*length/2,.11,.5,.11,dark);
        box(x,.47,0,.107,.07,length+.12,stone);
        box(x,.29,0,.04,.036,length,brass);
      }
    }
    const bridgeLeds=[];
    for(const [a,b,c,d] of l.bridges){
      const z=(c+d)/2,x=(a+b)/2,w=b-a;
      box(x,-.19,z,w,.27,d-c,dark);
      for(const u of [a+.57,b-.57]){
        block(u,-.747,z,.42,.98,d-c-.11,wall);
        box(u,-.36,z,.567,.126,d-c+.072,stone);
      }
      for(let u=0;u<14;u++)box(a+(u+.5)*w/14,-.029,z,w/14-.02,.069,d-c-.12,i===1?mat(0x935937):steel);
      for(const edge of [c+.05,d-.05]){
        if(i===1&&a>0){
          const led=box(x,.039,edge,w,.084,.084,off,live);
          led.name="water-bridge-light";bridgeLeds.push(led);
        }else box(x,.039,edge,w,.084,.084,light);
        const inset=l.insetRails&&(i===1||a>0)?.78:.34;
        for(const xx of [a+inset,b-inset])box(xx,.24,edge,.084,.52,.084,dark);
        box(x,.47,edge,w-2*inset+.08,.064,.065,stone);
        box(x,.246,edge,w-2*inset,.029,.029,brass);
        box(x,-.183,edge,w,.072,.137,i===1?trunks:grout);
        for(const xx of [a+inset,b-inset])box(xx,.094,edge,.116,.081,.118,brass);
      }
      for(const s of [-1,1])beam(x-.19,.024,z+.25*s,x+.1,.024,z,.072,cold);
    }
    // Local detail at eye height differentiates the approaches, even with
    // the camera facing back towards the arrival point.
    for(const s of [-1,1]){
      if(i===0)gallery(s);
      if(i===1){
        for(let j=0;j<14;j++){
          const x=10.57-j*1.58,z=(5.98+.43*Math.cos(j*2.3+s))*s;
          ball(x,-.58,z,.8,.26+.32*Math.abs(Math.sin(j)),.5,j%2?steel:jade);
          cyl(x+.25,-.545,z-s*1.04,.32,.32,.044,mat(0x579946),10);
          if(j%3===0)ball(x+.22,-.425,z-s*1.09,.16,.125,.16,mat(0xffb7cc,true));
        }
      }
      if(i===2&&s>0){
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
          block(x,.59,7.85*s,3.82,1.77,1.14,masonry("brick"));
          const rise=.45*Math.cos(j*.88);
          const top=2.17+rise;
          box(x,1.3,7.4*s,3.833,2.03+2*rise,.53,glass);
          for(const dx of [-1.77,-.62,.62,1.77]){
            box(x+dx,top/2,7.12*s,.079,top+.19,.093,steel);
          }
          box(x,1.16,7.12*s,3.85,.065,.089,lamp);
          for(const y of [1.47,1.82,2.17]){
            const strip=box(x,y+rise,7.21*s,4.1,.17,.42,chalk);
            strip.rotation.z=-.127*Math.sin(j*.88);
          }
        }
      }
      if(i===4){
        for(let j=0;j<8;j++){
          const x=-10+j*2.86,z=7.6*s,h=2.35+1.61*Math.cos(j*1.72+s);
          if((j+(s>0?1:0))%3===0){
            const plinth=group(x,0,z);
            plinth.rotation.y=.32*s;
            for(let layer=0;layer<3;layer++)box(0,layer*.22-.28,0,2.46-layer*.36,.23,1.75-layer*.31,layer===2?steel:grout,plinth);
            box(0,.19,-s*.59,1.76,.04,.045,mat(0x45798d,true),plinth);
            tree(0,0,2.8+.5*Math.sin(j),plinth);
            continue;
          }
          const tip=[x+s*.93,h,z-.36*s],a=[x-1.1,-.64,z],b=[x+.77,-.65,z-.87*s];
          face(fixed,j%2?steel:glass,a,b,tip);
          beam(...a,...tip,.058,steel);
          beam(...b,...tip,.031,steel);
          box(x,-.013,z-.788*s,1.89,.064,.061,mat(0x507f9e,true));
        }
      }
    }
    detail?.hardware();
    const gx=6.36,gz=l.gate,grille=group(gx,0,gz,live),signals=[];
    for(const s of [-1,1]){
      const z=gz+s*1.02;
      box(gx,1.43,z,.29,2.92,.24,dark);
      for(const y of [.182,2.715]){
        box(gx,y,z,.407,.337,.36,steel);
        for(const d of [-1,1]){
          box(gx-.213,y+d*.115,z,.027,.026,.34,brass);
          cyl(gx-.223,y,z+d*.111,.031,.031,.027,stone,6).rotation.z=pi/2;
        }
      }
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
      hoop(x,.082,z,r*.769,.012,brass);
      for(let j=0;j<12;j++){
        const a=j*pi/6,bolt=box(x+r*.84*Math.sin(a),.08,z+r*.84*Math.cos(a),.059,.015,.048,j%3?steel:brass);
        bolt.rotation.y=a;
      }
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
    return {lamps,animate(g,t,camera){
      detail.wind.value=t;
      updateWater?.(camera,t);
      const open=g.gateOpen[0],next=g.goal();
      grille.position.y=-2.74*open;grille.visible=open<.99;
      for(const led of signals)led.material=g.latched?cold:hot;
      for(const led of bridgeLeds)led.material=!g.latched?off:g.timer<3?sun:cold;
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
