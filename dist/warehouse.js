/* Procedural hard-surface models shared by both renderers. World units are metres. */
(() => {
  "use strict";
  const T=THREE, {H,spots}=EchoSim;
  function buildWarehouse(level,avatar='nailong',hour,fitting){
    const fixed=new T.Group(), live=new T.Group();
    const materials=new Map();
    const mat=(color,emission=false)=>{
      const key=color+(emission?"*":""); if(materials.has(key))return materials.get(key);
      const m=emission?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.76,metalness:.24});
      materials.set(key,m);return m;
    };
    const ink=mat(0x202c3b),shadow=mat(0x18202b),deep=mat(0x303a45),iron=mat(0x4c5c69),
      trim=mat(0x728591),edge=mat(0x9aa6aa),floor=mat(0x717e86),slate=mat(0x404e5c),
      teal=mat(0x347b84),blue=mat(0x496573),yellow=mat(0xf2a63d),pale=mat(0xffcf6a),
      ochre=mat(0xb8792b),rust=mat(0xb84c2b),orange=mat(0xe17836),ivory=mat(0xbac4bf),
      cyan=mat(0x6cfcf4,true),ice=mat(0xbffaff,true),glowAmber=mat(0xffbe59,true),
      red=mat(0xf38064,true),purple=mat(0xb69aff,true);
    const cubeG=new T.BoxGeometry(1,1,1);
    const circs=new Map();
    function obj(g,m,x,y,z,parent=fixed){
      const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
    }
    function box(x,y,z,w,h,d,m,parent=fixed){const o=obj(cubeG,m,x,y,z,parent);o.scale.set(w,h,d);return o;}
    function cyl(x,y,z,r1,r2,h,m,n=12,parent=fixed){
      const k=[r1,r2,h,n].join(",");if(!circs.has(k))circs.set(k,new T.CylinderGeometry(r1,r2,h,n));
      return obj(circs.get(k),m,x,y,z,parent);
    }
    function ball(x,y,z,rx,ry,rz,m,parent=fixed){
      const o=obj(ball.g||(ball.g=new T.SphereGeometry(1,12,8)),m,x,y,z,parent);o.scale.set(rx,ry,rz);return o;
    }
    function beam(x,y,z,xx,yy,zz,r,m,parent=fixed,round=false){
      const a=new T.Vector3(x,y,z),b=new T.Vector3(xx,yy,zz),v=b.clone().sub(a);
      const o=round?cyl((x+xx)/2,(y+yy)/2,(z+zz)/2,r,r,v.length(),m,8,parent):
        box((x+xx)/2,(y+yy)/2,(z+zz)/2,r,v.length(),r,m,parent);
      o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
    }
    function group(x=0,y=0,z=0,parent=fixed){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
    function plate(x,y,z,w,d,h,cut,m,parent=fixed){
      const c=Math.min(cut,w/3,d/3),s=new T.Shape(),x0=-w/2,z0=-d/2,X=w/2,Z=d/2;
      s.moveTo(x0+c,z0);s.lineTo(X-c,z0);s.lineTo(X,z0+c);s.lineTo(X,Z-c);s.lineTo(X-c,Z);
      s.lineTo(x0+c,Z);s.lineTo(x0,Z-c);s.lineTo(x0,z0+c);s.closePath();
      const geo=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:1});geo.rotateX(-Math.PI/2);
      return obj(geo,m,x,y-h/2,z,parent);
    }
    const flat=new T.PlaneGeometry(1,1);
    function label(str,x,y,z,w,h,{color="#dce5e3",bg=null,face="front",angle=0,parent=fixed,italic=false}={}){
      const can=document.createElement("canvas");can.width=512;can.height=128;const c=can.getContext("2d");
      if(bg){c.fillStyle=bg;c.fillRect(0,0,512,128);}
      c.fillStyle=color;c.textAlign="center";c.textBaseline="middle";c.font=(italic?"italic ":"")+"bold 102px Arial, Noto Sans CJK HK, sans-serif";
      c.save();c.translate(256,66);c.scale(435/Math.max(1,c.measureText(str).width),1);c.fillText(str,0,0);c.restore();
      const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
      const m=new T.MeshBasicMaterial({map:tex,transparent:false,alphaTest:.35,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
      const o=obj(flat,m,x,y,z,parent);o.castShadow=false;o.scale.set(w,h,1);
      if(face==="floor")o.rotation.x=-Math.PI/2;else if(face==="side")o.rotation.y=Math.PI/2;
      o.rotateZ(angle);return o;
    }
    function band(x,y,z,w,h,d,count,parent=fixed,vertical=false){
      box(x,y,z,w,h,d,ink,parent);
      if(vertical){
        const span=w/count;
        for(let i=0;i<count;i++){const o=box(x-w/2+(i+.5)*span,y,z+d*.54,span*.55,h*.94,.014,yellow,parent);o.rotation.z=-.27;}
      }else{
        const span=w/count;
        for(let i=0;i<count;i++){const o=box(x-w/2+(i+.5)*span,y+h*.51,z,span*.50,.012,d*.95,yellow,parent);o.rotation.y=-.35;}
      }
    }
    function rail(x1,z1,x2,z2,y,metal=yellow,parent=fixed){
      const l=Math.hypot(x2-x1,z2-z1),n=Math.ceil(l/1.7);
      for(let i=0;i<=n;i++){const t=i/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
        box(x,y+.05,z,.19,.10,.19,deep,parent);box(x,y+.42,z,.071,.82,.071,metal,parent);
        if(level.id<=7){
          box(x,y+.14,z,.114,.11,.114,trim,parent);
          box(x,y+.64,z,.081,.056,.081,ivory,parent);
          for(const d of [-1,1])box(x+d*.067,y+.101,z+d*.064,.034,.031,.034,edge,parent);
        }
      }
      beam(x1,y+.84,z1,x2,y+.84,z2,.09,metal,parent,true);
      beam(x1,y+.44,z1,x2,y+.44,z2,.048,metal,parent,true);
    }
    function crate(x,y,z,w=1.05,h=.94,d=.90,m=blue,yaw=0){
      const g=group(x,y,z);g.rotation.y=yaw;
      box(0,h*.51,0,w*.94,h*.88,d*.95,m,g);
      for(const sy of [.10,h-.10]){
        box(0,sy,0,w+.04,.115,d+.03,iron,g);
        box(0,sy+.055,d*.505,w,.025,.02,trim,g);
      }
      for(const sx of [-1,1])for(const sz of [-1,1])box(sx*w*.43,h/2,sz*d*.45,.095,h,.10,trim,g);
      for(const sx of [-.23,.23]){box(sx*w,h*.52,d*.49,.07,h*.78,.025,deep,g);box(sx*w,h+.004,0,.08,.025,d*.89,deep,g);}
      box(0,h*.52,d*.5,w*.26,h*.19,.025,ivory,g);
      for(let i=0;i<3;i++)box(-w*.075+i*.056,h*.52,d*.517,.018,h*.13,.012,ink,g);
      return g;
    }
    function container(x,y,z,w,h,d,base,rib,tag){
      const g=group(x,y,z);
      box(0,h/2,0,w,h,d,base,g);
      for(const sy of [.11,h-.11]){
        box(0,sy,d*.51,w+.04,.17,.10,rib,g);box(0,sy,-d*.50,w+.04,.16,.09,rib,g);
        box(w*.495,sy,0,.11,.16,d+.05,rib,g);
      }
      for(let i=0;i<Math.floor(w/.24);i++) {
        const xx=-w/2+.2+i*.24;
        box(xx,h*.5,d/2+.023,.076,h-.36,.072,rib,g);
        box(xx,h+.018,0,.061,.034,d-.17,rib,g);
      }
      for(const sx of [-1,1])for(const sz of [-1,1]){box(sx*(w/2-.085),h/2,sz*(d/2-.02),.15,h+.06,.15,deep,g);}
      for(const zz of [-.31*d,.32*d]){box(w/2+.046,h*.48,zz,.06,h-.27,.05,ivory,g);box(w/2+.091,h*.35,zz,.06,.08,.23,iron,g);}
      label(tag,-w*.16,h*.64,d/2+.07,w*.29,.36,{parent:g,color:"#f1d7b2"});
      for(const xx of [-1,1])for(const yy of [.125,h-.125]){
        box(xx*(w*.5-.122),yy,d*.5+.07,.176,.146,.061,trim,g);
        box(xx*(w*.5-.122),yy,d*.5+.109,.096,.062,.018,ink,g);
      }
      box(w*.27,h*.37,d*.5+.089,.59,.29,.022,ivory,g);
      label("22G1",w*.27,h*.39,d*.5+.108,.44,.132,{color:"#172733",parent:g});
      return g;
    }
    function pipes(x,y,z,dx,dz,length,n){
      for(let i=0;i<n;i++){
        const ox=-dz*i*.17,oz=dx*i*.17;
        beam(x+ox,y,z+oz,x+ox+dx*length,y,z+oz+dz*length,.072,trim,fixed,true);
        for(let j=.28;j<length;j+=1.1)beam(x+ox+dx*j,y,z+oz+dz*j,x+ox+dx*(j+.08),y,z+oz+dz*(j+.08),.091,deep,fixed,true);
      }
    }

    const lighting=level?.campus?DepotArt.campusLighting(level.id,hour):globalThis.DepotArt?.cityLighting?.(level?.id)??null;
    fixed.userData.lighting=lighting;
    const kit={fixed,live,mat,obj,box,cyl,ball,beam,group,plate,rail,label,crate,band,level,avatar,lighting};
    if(globalThis.EchoWardrobe){
      const i=level?.id??fitting?.level??0;
      kit.fittingId=i;
      kit.outfit={...(fitting?.s||EchoWardrobe.get(i)),id:avatar};
      kit.colors=EchoWardrobe.palette(kit.outfit,i);
    }
    if(fitting)return fitting.create(kit);
    if(!level)return buildDockCrew(kit).portrait();
    if(level.academy)return EchoRooftop.build(kit);
    if(level.car){
      const transfer=buildTransferScene(level,kit);
      DepotMaterials.fittings(kit);
      return transfer;
    }
    function finish(model){
      const crew=buildDockCrew(kit),station=level.campus?{lamps:model.lamps,animate(){}}:EchoStations.decorate(kit);
      if(!level.campus)DepotMaterials.fittings(kit);
      const relay=EchoPort.build(kit,station.lamps),yardDraw=buildYard(kit);
      return {fixed,live,lamps:station.lamps,animate(game,time,camera,first,match,aim,orbit){
        yardDraw(game,camera,false);
        const actors=relay.draw(game,camera,first,false,aim,time,orbit);
        crew(game,time,false,null,first?camera:null,actors[0].grips,actors);
        station.animate(game,time,camera);
        return model.animate(game,time,camera);
      }};
    }
    if(level.campus){
      const campus=buildCampus(kit);
      globalThis.EchoHills?.surround(kit);
      return finish(campus);
    }
    if(level.id>1)return finish(buildFacility(level,kit));

    // The cutaway slab and its inset anchor plates.
    plate(0,-.91,0,22.05,13.40,.34,.76,ink);
    plate(0,-.64,0,22.20,13.55,.37,.76,iron);
    plate(0,-.35,0,22.10,13.46,.29,.73,deep);
    plate(0,-.115,0,21.98,13.32,.18,.71,trim);
    plate(0,-.038,0,21.86,13.20,.075,.70,floor);
    for(let xx=-9.8;xx<10.4;xx+=1.62) {
      box(xx,-.42,6.725,1.15,.18,.065,ink);
      box(xx-.31,-.41,6.770,.13,.075,.016,glowAmber);
      box(xx-.01,-.43,6.766,.35,.04,.02,iron);
    }
    for(let zz=-5.7;zz<6;zz+=1.46){
      box(11.085,-.49,zz,.057,.24,.98,ink);box(11.12,-.48,zz+.22,.026,.055,.36,trim);
    }
    // Floor plates, tire lanes, recessed drains and painted guides.
    for(let i=0;i<11;i++)for(let j=0;j<7;j++){
      const x=-9.72+i*1.92,z=-5.58+j*1.83;
      if(Math.abs(x)>9.3 && Math.abs(z)>5.45)continue;
      const tone=[0x727f85,0x748187,0x687880,0x79868a,0x6c7b83][(i*11+j*7)%5];
      box(x,.003,z,1.896,.014,1.809,mat(tone));
      if((i+j)%3===0)for(const sg of [-1,1])box(x+sg*.82,.014,z+sg*.77,.07,.008,.042,iron);
    }
    for(const zz of [3.35,5.77]){
      box(-1.72,.022,zz,11.40,.018,.033,ivory);
      for(let i=0;i<12;i++)box(-7.1+i*.99,.031,zz+.12,.39,.012,.045,ivory);
    }
    for(let x=-9.3;x<5;x+=.16) box(x,.023,5.99,.063,.014,.20,deep);
    label("CH-01",-.91,.036,4.94,2.62,.91,{face:"floor",color:"#a9b6b7",italic:true});
    label("彩虹邨",-4.93,.035,3.75,1.82,.35,{face:"floor",color:"#d6c694"});
    for(const xx of [-4.0,-3.20,-2.4]) {
      const g=group(xx,.033,2.74);
      box(0,0,0,.29,.018,.055,ivory,g);
      const a=box(.12,.01,.066,.18,.016,.035,ivory,g);a.rotation.y=.77;
      const b=box(.12,.01,-.066,.18,.016,.035,ivory,g);b.rotation.y=-.77;
    }

    const wallP=mat(0x516570);
    // Crates still match the collision layout along the back sideline.
    container(-6.07,.08,-3.76,5.23,1.85,2.02,rust,orange,"CX 04");
    container(-6.22,1.96,-3.98,4.85,1.64,1.86,teal,mat(0x46949a),"K-12");
    container(-1.75,.06,-4.34,3.13,1.44,1.68,blue,mat(0x65818b),"08");
    crate(-9.37,.03,-2.87,1.46,1.30,1.3,blue);
    for(let i=0;i<2;i++)for(let j=0;j<2;j++)crate(-9.35+i*.90,.03,3.70+j*.97,.90,.86,.94,[blue,teal][(i+j)%2]);
    crate(-9.28,.88,3.76,.98,.91,.94,iron);
    crate(-8.42,.89,4.64,.84,.77,.81,mat(0x8d7657),.07);
    crate(7.08,.03,4.27,1.39,1.02,1.21,teal);crate(8.60,.03,4.34,1.43,1.12,1.20,blue);
    crate(8.55,1.18,4.34,1.10,.85,.96,mat(0xa08053),-.06);
    crate(6.91,.04,5.38,1.02,.78,.76,iron,-.07);
    // Coiled cable drums, storage manifests and a low impact barrier.
    function spool(x,z,r){
      cyl(x,.15,z,r,r,.16,deep,14);cyl(x,.42,z,r*.71,r*.71,.48,iron,14);
      for(let j=0;j<5;j++)cyl(x,.22+j*.093,z,r*.80,r*.80,.036,shadow,14);
      cyl(x,.70,z,r,r,.12,trim,14);cyl(x,.78,z,r*.30,r*.30,.06,deep,12);
    }
    spool(4.76,5.02,.52);spool(5.46,5.46,.35);
    rail(2.78,6.2,5.82,6.2,.02,trim);
    // Supporting steel below the mezzanine.
    for(const xx of [1.98,5.78,9.89])for(const zz of [-5.36,2.18]){
      box(xx,1.59,zz,.30,3.14,.34,deep);
      box(xx,1.52,zz+.17,.46,2.95,.084,iron);box(xx,.21,zz,.61,.32,.60,iron);
      box(xx,.55,zz+.22,.42,.31,.05,yellow);
    }
    for(const xx of [2.1,5.91]){
      beam(xx,.44,2.10,xx+3.46,2.89,2.10,.13,iron);
      beam(xx,2.89,2.12,xx+3.46,.44,2.12,.12,iron);
    }
    box(6.05,2.94,-1.64,9.0,.42,8.70,slate);
    box(6.05,3.18,-1.63,9.08,.18,8.73,trim);
    box(6.05,H-.07,-1.62,9.02,.14,8.60,iron);
    for(let i=0;i<6;i++)for(let j=0;j<6;j++){
      box(2.29+i*1.50,H+.003,-5.17+j*1.43,1.47,.014,1.40,mat([0x818f94,0x75858b,0x859297][(i+2*j)%3]));
    }
    band(6.03,3.18,2.738,8.88,.21,.07,26,fixed,true);
    for(let i=0;i<6;i++)box(2.20+i*1.52,2.92,2.74,.29,.060,.06,cyan);
    rail(1.69,2.57,4.08,2.57,H,iron);rail(5.11,2.57,10.21,2.57,H,iron);
    rail(10.32,2.48,10.32,-1.61,H,iron);rail(1.73,-1.22,1.73,-5.54,H,iron);
    label("03",3.31,H+.019,1.42,1.28,.86,{face:"floor",color:"#c1cccb"});
    for(let x=4.8;x<9.9;x+=.5)box(x,H+.027,1.63,.28,.02,.050,ivory);
    // The vault is a cutaway machine with a sliding circular blast door.
    const vault=group(7.33,H,-4.02);
    box(0,1.17,-1.86,5.14,2.42,.27,slate,vault);
    box(0,2.43,-1.85,5.30,.16,.39,trim,vault);
    box(-2.43,1.04,-.28,.26,2.08,3.12,iron,vault);
    box(2.53,1.03,-.24,.24,2.05,3.19,iron,vault);
    for(const x of [-1.81,-.93,0,.93,1.81]){
      box(x,1.29,-1.69,.77,1.61,.12,wallP,vault);box(x,.62,-1.61,.70,.13,.07,deep,vault);
    }
    box(0,1.98,-1.58,3.84,.065,.08,glowAmber,vault);
    label("VAULT  07",0,1.51,-1.54,2.35,.42,{color:"#c7cdcb",parent:vault});
    for(const x of [-1.87,1.87]){
      box(x,1.14,1.84,1.25,2.22,.42,slate,vault);box(x,1.28,2.09,1.04,1.33,.09,iron,vault);
      box(x-.32,1.28,2.16,.065,.91,.045,glowAmber,vault);
      for(let j=0;j<4;j++) box(x+.11,.96+j*.18,2.16,.47,.046,.045,deep,vault);
    }
    box(0,2.37,1.84,5.16,.29,.53,trim,vault);
    for(let j=0;j<10;j++)box(-2.12+j*.47,2.37,2.12,.24,.095,.025,ink,vault);
    const door=group(7.33,H,-2.14,live);
    plate(0,1.05,0,2.68,.33,2.10,.12,deep,door);
    function diskZ(x,y,z,rad,depth,m,parent,n=24){
      const o=cyl(x,y,z,rad,rad,depth,m,n,parent);o.rotation.x=Math.PI/2;return o;
    }
    diskZ(0,1.20,.20,1.14,.19,trim,door,28);
    diskZ(0,1.20,.32,.99,.10,deep,door,28);
    diskZ(0,1.20,.384,.85,.065,iron,door,28);
    diskZ(0,1.20,.435,.68,.041,slate,door,28);
    for(let i=0;i<12;i++){const a=i*Math.PI/6;
      const xx=Math.cos(a),yy=Math.sin(a);
      const o=box(xx*.93,1.20+yy*.93,.402,.15,.065,.047,i%3===0?glowAmber:trim,door);o.rotation.z=a;
      if(i%2===0){const q=box(xx*.56,1.20+yy*.56,.476,.24,.085,.04,trim,door);q.rotation.z=a;}
    }
    diskZ(0,1.20,.46,.28,.10,ochre,door,8);diskZ(0,1.20,.54,.16,.06,glowAmber,door,8);
    band(7.33,H+.032,-1.85,2.18,.025,.22,10);
    const core=group(spots.core.x,H,spots.core.z,live);
    cyl(0,.13,0,.76,.88,.26,deep,8,core);cyl(0,.30,0,.62,.78,.13,iron,8,core);
    cyl(0,.39,0,.45,.56,.06,glowAmber,8,core);
    cyl(0,.76,0,.34,.48,.58,deep,8,core);cyl(0,1.07,0,.43,.32,.09,glowAmber,8,core);
    for(const side of [-1,1]){beam(side*.62,.34,0,side*.42,1.17,0,.075,ochre,core);box(side*.43,1.19,0,.11,.08,.14,glowAmber,core);}
    const gem=obj(new T.OctahedronGeometry(.64,0),mat(0xffb53d),0,1.28,0,core);
    gem.scale.set(.75,1.25,.75);
    const ring=obj(new T.TorusGeometry(.57,.027,6,28),glowAmber,0,1.30,0,core);
    ring.rotation.set(1.2,.39,.23);ring.position.y=2.02;
    // The maintenance vent is reachable beside the moving container halfway up.
    box(1.56,1.73,.67,.18,1.14,1.40,trim);
    box(1.45,1.73,.67,.09,.93,1.19,ink);
    for(let i=0;i<5;i++)box(1.39,1.41+i*.16,.67,.09,.047,1.09,iron);
    box(1.375,2.22,.67,.045,.054,.84,cyan);
    // An offset industrial gantry keeps the cargo and the player's route visible.
    const gx=-6.62,zFront=2.79,zBack=-1.77,topY=5.48;
    for(const z of [zBack,zFront]){
      box(gx,.18,z,.72,.32,.69,deep);box(gx,.45,z,.50,.28,.48,yellow);
      box(gx,2.77,z,.33,4.57,.31,yellow);box(gx-.16,2.8,z,.10,4.61,.47,pale);
      box(gx+.16,2.8,z,.09,4.59,.45,ochre);
      for(let k=0;k<3;k++)box(gx,1.00+k*.23,z+.167,.30,.087,.034,ink);
      beam(gx,4.16,z,gx,5.26,z+(z===zBack?.79:-.79),.16,yellow);
    }
    box(gx,5.22,.47,.49,.32,5.04,ochre);
    for(const z of [-.28,.51]){
      box(-2.81,4.89,z,8.69,.17,.16,yellow);
      box(-2.81,5.58,z,8.82,.17,.20,pale);
      for(let i=0;i<9;i++){
        const x=-7.1+i*.98;
        beam(x,4.99,z,x+.93,5.50,z,.104,yellow);
        if(i%2===0)beam(x,5.50,z,x+.93,4.99,z,.081,ochre);
        box(x,5.23,z,.082,.57,.15,yellow);
      }
    }
    for(const x of [-7.0,-5.3,-3.5,-1.8,0,1.44])box(x,5.59,.12,.15,.09,.99,yellow);
    box(-6.96,5.23,.10,.96,.79,1.14,deep);box(-6.94,5.25,.713,.90,.35,.12,yellow);
    box(-2.87,5.16,.58,2.62,.35,.12,yellow);
    label("彩虹邨　01",-2.87,5.17,.66,2.26,.24,{color:"#51402f"});
    // Access ladder and hoops on the rear leg.
    for(const xx of [gx-.27,gx+.27])beam(xx,.32,zBack+.24,xx,5.19,zBack+.24,.045,trim);
    for(let y=.40;y<5.1;y+=.32)box(gx,y,zBack+.24,.52,.046,.055,trim);
    const liftBody=group(-.10,0,.60,live);
    box(0,-.69,0,3.19,1.31,2.76,rust,liftBody);
    for(let i=0;i<13;i++)box(-1.48+i*.243,-.68,1.402,.097,1.13,.055,orange,liftBody);
    for(let j=0;j<10;j++)box(1.611,-.68,-1.17+j*.263,.055,1.13,.092,orange,liftBody);
    box(0,-.07,0,3.24,.14,2.87,orange,liftBody);
    box(0,-.015,0,3.06,.045,2.68,mat(0xad6e43),liftBody);
    for(let k=0;k<12;k++)box(-1.38+k*.25,.022,0,.065,.022,2.46,mat(0xc08755),liftBody);
    band(-.10,.036,.60,3.27,.015,.12,13,liftBody); // embedded caution stripe on the roof
    label("LIFT",0,.044,-.27,1.12,.33,{face:"floor",parent:liftBody,color:"#f1d6a9"});
    const safe=obj(new T.RingGeometry(.94,1.045,48),new T.MeshBasicMaterial({
      color:0x58ffac,side:T.DoubleSide,depthWrite:false}),0,.072,0,liftBody);
    safe.rotation.x=-Math.PI/2;safe.castShadow=false;
    const ropePairs=[[-1.48,-.65],[1.28,-.65],[-1.48,1.85],[1.28,1.85]];
    const cables=group(0,0,0,live),ropes=[],cableInk=deep.clone();
    const spoolHead=group(-.12,5.39,.14);
    box(0,0,0,1.03,.42,1.21,deep,spoolHead);box(0,.23,0,.79,.15,1.04,trim,spoolHead);
    for(const xx of [-.49,.49]){box(xx,.02,0,.12,.36,1.22,yellow,spoolHead);box(xx,.02,.65,.11,.095,.04,glowAmber,spoolHead);}
    for(const [x,z] of ropePairs){
      const top={x:x<0?-.52:.28,y:5.20,z:z<0?-.24:.52};
      const m=beam(x,.12,z,top.x,top.y,top.z,.033,cableInk,cables,true);ropes.push({m,x,z,top,baseLength:m.geometry.parameters.height});
      box(x+.10,.095,z-.60,.16,.16,.17,ochre,liftBody);
    }
    function consoleAt(x,y,z){
      box(x,y+.10,z,.92,.20,.65,deep);box(x,y+.52,z,.57,.79,.47,iron);
      box(x,y+.57,z+.247,.36,.45,.035,slate);
      const p=box(x,y+1.01,z,.94,.26,.63,deep);p.rotation.x=.14;
      const s=box(x-.09,y+1.169,z+.01,.54,.035,.38,cyan);s.rotation.x=.14;
      for(let i=0;i<3;i++)box(x+.30,y+1.17,z-.11+i*.11,.089,.037,.063,i===1?glowAmber:ivory);
      box(x,y+.60,z+.269,.28,.072,.02,glowAmber);
    }
    consoleAt(-6.63,.03,1.42);consoleAt(3.18,H,-1.95);

    const drone=group(0,H+.77,0,live);
    ball(0,0,0,.36,.24,.40,iron,drone);box(0,.14,0,.32,.14,.37,yellow,drone);
    box(0,0,.344,.30,.09,.09,red,drone);
    for(const x of [-.39,.39]){
      beam(x*.48,.03,0,x,.10,0,.075,deep,drone);
      const o=obj(new T.TorusGeometry(.20,.045,6,14),trim,x,.09,0,drone);o.rotation.x=Math.PI/2;
      box(x,.09,0,.33,.034,.065,ink,drone);
    }
    const coneGeo=new T.BufferGeometry(),cv=[];
    for(let i=0;i<16;i++){
      const a=-.48+.96*i/16,b=-.48+.96*(i+1)/16;
      cv.push(0,0,0,Math.sin(a)*2.94,0,Math.cos(a)*2.94,Math.sin(b)*2.94,0,Math.cos(b)*2.94);
    }
    coneGeo.setAttribute("position",new T.Float32BufferAttribute(cv,3));coneGeo.computeVertexNormals();
    const cone=obj(coneGeo,new T.MeshBasicMaterial({color:0xff751b,transparent:true,opacity:.49,depthWrite:false,side:T.DoubleSide}),0,H+.046,0,live);
    cone.castShadow=false;
    const coneEdge=mat(0xffb338,true);
    for(const a of [-.48,.48])beam(0,.01,0,Math.sin(a)*2.94,.01,Math.cos(a)*2.94,.045,coneEdge,cone).castShadow=false;
    const arc=obj(new T.RingGeometry(2.89,2.95,24,1,-Math.PI/2-.48,.96),coneEdge,0,.012,0,cone);
    arc.rotation.x=-Math.PI/2;arc.castShadow=false;
    const V1=new T.Vector3(),V2=new T.Vector3(),up=new T.Vector3(0,1,0);
    function animate(game,clock){
      const ready=game.status==="ready",time=ready?clock:game.time;
      const ly=ready?1.52+.065*Math.sin(clock*.56):game.liftY;
      liftBody.position.y=ly;
      safe.visible=game.lockStart!=null&&game.doorWait>0&&!game.ventUsed;
      const aboard=game.player.layer==="lift"||game.player.y>H-.2&&game.player.x<2.5;
      if(cableInk.transparent!==aboard){
        cableInk.transparent=aboard;cableInk.opacity=aboard?.14:1;
        cableInk.depthWrite=!aboard;cableInk.needsUpdate=true;
      }
      for(const {m,x,z,top,baseLength} of ropes){
        V1.set(x,ly+.14,z);V2.set(top.x,top.y,top.z);m.position.copy(V1).lerp(V2,.5);
        V2.sub(V1);m.scale.y=V2.length()/baseLength;m.quaternion.setFromUnitVectors(up,V2.normalize());
      }
      door.position.x=7.33+game.door*2.22;
      core.visible=game.status!=="won";gem.rotation.y=time*.72;gem.position.y=2.02+Math.sin(time*1.8)*.11;
      ring.rotation.z=time*.60;
      const dr=ready?EchoSim.patrolAt(time*.35):game.drone;
      drone.position.set(dr.x,H+.88+Math.sin(time*3)*.065,dr.z);drone.rotation.y=dr.angle;
      cone.position.set(dr.x,H+.046,dr.z);cone.rotation.y=dr.angle;
      cone.material.color.setHex(game.exposure>.04?0xff3023:0xff751b);
      cone.material.opacity=game.exposure>.04?.72:.49;
      return ly;
    }
    return finish({animate});
  }
  globalThis.buildWarehouse=buildWarehouse;
})();
