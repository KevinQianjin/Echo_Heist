/* Tailored to the supplied mesh in its standing rest pose. The hat and headset
   inherit the head joint. Sleeves use the same shoulder and elbow as the skin. */
(()=>{
  "use strict";
  const T=THREE,pi=Math.PI,turn=2*pi;
  const hex=n=>"#"+n.toString(16).padStart(6,"0");
  const W=EchoWardrobe;
  function cloth(s,id,p){
    const c=DepotArt.surface(1024,320),map=new T.CanvasTexture(c.canvas);
    map.colorSpace=T.SRGBColorSpace;map.userData.prefilter=true;map.anisotropy=4;
    const sailor=s.id==="nailong",agent=s.id==="courier";
    const paint=()=>{
      const band=(y,h,color)=>{c.fillStyle=color;c.fillRect(0,y,1024,h)};
      const base=hex(p.main),trim=hex(p.trim);
      band(0,320,base);
      if(sailor){
        for(const y of [68,155,241])band(y,39,"#fff9e9");
        c.fillStyle=base;c.fillRect(573,0,390,256);
        for(const offset of [7,18]){
          c.strokeStyle=trim;c.lineWidth=5;
          c.strokeRect(573+offset,-13,390-offset*2,269-offset);
        }
      }else if(agent){
        c.fillStyle="#111e30";c.fillRect(618,48,300,232);
        c.lineWidth=4;c.strokeStyle=trim;c.strokeRect(633,58,270,210);
        for(const x of [36,406,543,963]){
          c.fillStyle="#0b1529";c.fillRect(x,0,26,316);
          c.fillStyle=trim;c.fillRect(x+8,52,9,187);
        }
      }else{
        band(280,40,"#11142c44");band(289,6,trim);band(304,4,trim);
        for(let x=0;x<1024;x+=5){c.fillStyle="#17141f31";c.fillRect(x,281,2,39)}
      }
      if(!sailor){
        c.fillStyle="#070d244f";c.fillRect(240,0,3,320);c.fillRect(275,0,3,320);
        c.fillStyle="#ffffff44";c.fillRect(245,0,2,320);
        c.strokeStyle="#ffffff4a";c.lineWidth=3;c.setLineDash([4,6]);
        for(const x of [57,451,575,955])c.strokeRect(x,5,12,277);
        c.setLineDash([]);
      }
      // Fine knit grain is painted once, never regenerated in the frame loop.
      for(let x=0;x<1024;x+=4){c.fillStyle="#ffffff0b";c.fillRect(x,0,1,320)}
      for(let y=0;y<320;y+=3)band(y,1,"#060a140c");
      const k=s.size/100,front=s.front==="school"?106:98;
      W.paint(c,s,s.front,sailor?354:338,152,front*k,front*1.08*k,id);
      const width=(agent?169:sailor?164:198)*k;
      W.paint(c,s,s.back,768,sailor?143:163,width,width*1.1,id);
      map.needsUpdate=true;
    };
    paint();
    const pending=new Set([s.front,s.back].map(b=>W.source(s,b)).filter(img=>img&&!img.complete));
    for(const image of pending)image.addEventListener("load",paint,{once:true});
    map.addEventListener("dispose",()=>{for(const image of pending)image.removeEventListener("load",paint)});
    return new T.MeshStandardMaterial({map,roughness:.86,metalness:.02});
  }
  function dress(kit,body,head,ghost){
    const {obj,mat,ball,group,cyl,box,beam,outfit:s}=kit,id=kit.level?.id??kit.fittingId??0;
    const p=W.palette(s,id),main=mat(p.main),accent=mat(p.trim),dark=mat(0x112136);
    const cream=mat(0xfff2dc),gold=mat(0xf3b553),light=mat(0x64fffc,true),red=mat(0xcb2027);
    const sailor=s.id==="nailong",agent=s.id==="courier";
    const coat=group(0,0,0,body);coat.name="outfit-"+s.id;
    function tailor(rings,m,parent=coat,segments=36){
      const pos=[],uv=[],idx=[];
      for(const [j,[y,w,d,z=0]] of rings.entries()){
        for(let k=0;k<=segments;k++){
          const u=k/segments,a=u*turn-pi/2;
          pos.push(Math.sin(a)*w,y,z+Math.cos(a)*d);uv.push(u,(y-rings[0][0])/(rings.at(-1)[0]-rings[0][0]));
          if(k<segments&&j){
            const n=j*(segments+1)+k;
            idx.push(n-segments-1,n-segments,n,n-segments,n+1,n);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
      return obj(g,m,0,0,0,parent);
    }
    const coatMesh=tailor([[1.002,.36,.372,.007],[1.018,.383,.39,.005],[1.068,.381,.385],
      [1.13,.363,.369,-.004],[1.21,.359,.339,-.009],[1.29,.37,.31,-.022],
      [1.345,.358,.299,-.035],[1.395,.33,.276,-.044],[1.462,.283,.237,-.047],[1.493,.223,.215,-.039]],
      ghost?main:cloth(s,id,p));
    coatMesh.name="embroidered-jacket";coatMesh.userData.bone="Jacket";
    const collar=group(0,1.449,-.048,coat);
    for(const [y,w,d,h,m] of [[0,.295,.252,.055,main],[.033,.282,.241,.014,accent],[.05,.272,.234,.023,main]]){
      cyl(0,y,0,w-.01,w,h,m,28,collar).scale.z=d/w;
    }
    const hat=group(0,0,0,head);hat.name="headwear";
    const scarf=group(0,1.342,.271,coat);
    scarf.userData.bone="Bow";
    const tails=[];
    if(sailor){
      for(const d of [-1,1]){
        const end=group(.044*d,1.445,-.292,coat);
        end.userData.bone="Bow";
        box(0,-.14,0,.076,.29,.021,red,end);
        box(0,-.249,-.002,.078,.014,.024,cream,end);
        tails.push(end);
      }
      tailor([[.236,.143,.141,.043],[.257,.185,.173,.044],[.31,.193,.177,.043],
        [.345,.24,.218,.035],[.388,.251,.227,.033],[.407,.213,.196,.031],[.42,0,0,.031]],cream,hat);
      cyl(0,.282,.044,.199,.192,.056,main,32,hat).scale.z=.94;
      cyl(0,.314,.044,.208,.201,.016,gold,32,hat).scale.z=.94;
      const pin=group(0,.324,.257,hat);
      obj(new T.TorusGeometry(.016,.005,5,12),gold,0,.043,0,pin);
      box(0,.008,0,.009,.058,.01,gold,pin);box(0,.012,0,.052,.009,.01,gold,pin);
      obj(new T.TorusGeometry(.038,.006,5,14,pi),gold,0,.009,0,pin).rotation.z=pi;
      ball(0,-.006,.007,.057,.057,.055,red,scarf);
      for(const side of [-1,1]){
        const loop=ball(side*.134,.04,-.084,.16,.035,.042,red,scarf);
        loop.rotation.set(0,side*.58,side*.36,"YXZ");
        const strip=ball(side*.055,-.078,.069,.032,.117,.025,red,scarf);
        strip.rotation.set(-.67,0,side*.56);
      }
    }else if(!agent){
      tailor([[.229,.171,.17,.042],[.249,.2,.194,.04],[.293,.203,.196,.04],[.347,.182,.178,.04],
        [.386,.13,.127,.04],[.411,.069,.067,.04],[.42,0,0,.04]],main,hat);
      const brim=ball(0,.248,.252,.207,.023,.127,main,hat);brim.rotation.x=.064;
      ball(0,.239,.25,.204,.011,.124,dark,hat).rotation.x=.064;
      ball(0,.422,.04,.031,.017,.031,accent,hat);
      for(let i=0;i<6;i++){
        const a=i*turn/6;
        ball(.162*Math.sin(a),.365,.04+.155*Math.cos(a),.01,.009,.01,accent,hat);
      }
      for(const [y,z] of [[1.09,.384],[1.18,.354],[1.27,.31],[1.36,.26],[1.426,.22]])
        ball(0,y,z,.018,.018,.011,gold,coat);
    }else{
      const band=obj(new T.TorusGeometry(.226,.026,7,28,pi),dark,0,.151,.016,hat);
      band.scale.y=.89;
      for(const d of [-1,1]){
        for(const [x,r,h,m] of [[.187,.103,.055,dark],[.221,.097,.046,main],[.247,.077,.023,light],[.261,.057,.024,dark]])
          cyl(d*x,.133,.015,r,r,h,m,20,hat).rotation.z=pi/2;
        for(const y of [1.108,1.26]){
          const z=y>1.2?.307:.373;
          box(d*.037,y,z,.073,.036,.023,gold,coat);
          box(d*.049,y,z+.014,.009,.024,.01,dark,coat);
        }
      }
      beam(-.217,.113,.05,-.127,.049,.221,.011,dark,hat,true);
      ball(-.12,.047,.232,.038,.019,.022,dark,hat);
      ball(-.12,.05,.251,.023,.008,.009,light,hat);
    }
    const sleeves=[],padding=new T.SphereGeometry(1,20,14);
    function seam(parent,y,w,h,d,m){
      const piece=obj(padding,m,0,y,0,parent);
      piece.scale.set(w,h,d);return piece;
    }
    for(const side of [-1,1]){
      const upper=group(0,0,0,body),lower=group(0,0,0,body);
      const suffix=side<0?".R":".L";
      upper.userData.bone="Upper"+suffix;lower.userData.bone="Forearm"+suffix;
      const shell=agent?main:sailor?cream:mat(p.cloth);
      // A fixed shoulder yoke covers the joint even in a forward two-hand reach.
      seam(body,1.312,.125,.127,.123,shell).position.set(side*.312,1.312,-.054);
      seam(upper,.026,.122,.129,.125,shell);
      const strip=(on,y,len,r,m)=>cyl(0,y,0,r,r+.002,len,m,14,on);
      if(agent){strip(upper,-.052,.02,.108,accent)}
      else if(sailor){
        strip(upper,-.036,.061,.127,main);strip(upper,-.089,.044,.118,cream);strip(upper,-.116,.022,.114,main);
      }else{
        strip(upper,-.098,.204,.116,cream);
        seam(upper,-.18,.116,.124,.116,cream);
        seam(lower,0,.115,.109,.114,cream);
        strip(lower,-.076,.157,.105,cream);strip(lower,-.164,.061,.101,main);strip(lower,-.161,.014,.106,accent);
      }
      sleeves.push({side,upper,lower});
    }
    const up=new T.Vector3(0,1,0),joint=new T.Vector3(),end=new T.Vector3();
    const positions=coatMesh.geometry.attributes.position,rest=positions.array.slice();
    const hem=globalThis.NailongRig?.hem;
    positions.setUsage(T.DynamicDrawUsage);
    return (pose,t,bob,grips,{gesture,twist,flutter,recoil,still})=>{
      // Shared hem weights hold the collar still; torsion falls off towards the shoulders.
      if(hem){
        const amount=twist*(sailor?.57:agent?.37:1.12);
        for(let i=0;i<hem.length;i++){
          if(!hem[i])continue;
          const j=i*3,w=hem[i]/255,x=rest[j],z=rest[j+2];
          const a=amount*w,c=Math.cos(a),sn=Math.sin(a);
          positions.array[j]=x*c+z*sn;
          positions.array[j+1]=rest[j+1]+w*(recoil*.012+amount*x*.24);
          positions.array[j+2]=(z*c-x*sn)*(1+w*(.043*recoil+(still?0:.017*Math.sin(3*t))));
        }
        positions.needsUpdate=true;
      }
      hat.rotation.set(gesture*(sailor?-.063:agent?0:.11),0,gesture*(sailor?.084:0));
      scarf.rotation.x=sailor&&!still?-.12*bob-.054*Math.sin(4*t)-.16*flutter:0;
      for(const [i,a] of tails.entries()){
        a.rotation.set(.39+.74*flutter+(still?0:.073*Math.sin(7*t+i)),twist,(i?1:-1)*.24+twist-.09*bob);
      }
      for(const {upper,lower,side} of sleeves){
        const a=pose[side>0?1:0];
        upper.position.set(side*.363,1.265,-.06);
        joint.set(side*.414,1.04,-.04).applyMatrix4(a.upper);
        end.set(side*.394,.81,.068).applyMatrix4(a.lower);
        if(grips)end.copy(grips[side>0?1:0]);
        lower.position.copy(joint);
        if(!sailor&&!agent)lower.scale.y=Math.min(2.1,Math.max(1,lower.position.distanceTo(end)/.248));
        upper.quaternion.setFromUnitVectors(up,joint.subVectors(upper.position,lower.position).normalize());
        lower.quaternion.setFromUnitVectors(up,end.subVectors(lower.position,end).normalize());
      }
    };
  }
  globalThis.NailongTailor={dress};
})();
