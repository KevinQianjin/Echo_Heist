/* District sets around the existing routes. Everything here is visual, in world units. */
(()=>{
  "use strict";
  const T=THREE,{surface,seeded,line,glow,gradient}=DepotArt;
  const cssFont=" 'Noto Sans CJK HK','PingFang HK','Microsoft JhengHei',sans-serif";
  function text(c,s,x,y,size,color,max){
    c.fillStyle=color;c.font="bold "+size+"px"+cssFont;c.textAlign="center";c.textBaseline="middle";
    c.fillText(s,x,y,max);
  }
  const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const circle=(c,x,y,r,w,tint)=>{
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.strokeStyle=tint;c.lineWidth=w;c.stroke();
  };
  function paving(c,w,h){
      rect(c,0,0,w,h,"#176e67");rect(c,w*.035,h*.071,w*.93,h*.858,"#38959f");
      const white="#fff5da";
      for(const side of [0,1]){
        c.save();c.translate(w*side,0);c.scale(side?-1:1,1);
        rect(c,w*.035,h*.33,w*.214,h*.34,"#ef7758");
        circle(c,w*.249,h/2,h*.136,3,white);
        c.beginPath();c.arc(w*.075,h*.5,h*.381,-Math.PI/2,Math.PI/2);c.strokeStyle=white;c.lineWidth=3;c.stroke();
        c.strokeRect(w*.035,h*.33,w*.214,h*.34);
        c.restore();
      }
      c.strokeRect(w*.035,h*.071,w*.93,h*.858);
      line(c,w/2,h*.07,w/2,h*.93,3,white);circle(c,w/2,h/2,h*.137,3,white);
      text(c,"CHOI HUNG   彩 虹 邨",w*.26,h*.84,19,white,w*.34);
  }
  function build(kit,lamps){
    const {id}=kit.level,rand=seeded(4431+id),still=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root=kit.group(0,0,0,kit.live),city=kit.group(0,0,0,root),motion=[];
    const section=(x,y,z,a=0,parent=city)=>{const g=kit.group(x,y,z,parent);g.rotation.y=a;return g;};
    const palette=new Map(),plane=new T.PlaneGeometry(1,1);
    const ink=0x102339,steel=0x587584,cream=0xffe8b2,red=0xd8463f,light=0xa3f6ff;
    function mat(color){
      if(typeof color==="object")return color;
      if(!palette.has(color))palette.set(color,new T.MeshBasicMaterial({color}));
      return palette.get(color);
    }
    function cube(g,x,y,z,w,h,d,m){
      const o=kit.box(x,y,z,w,h,d,mat(m),g);o.castShadow=o.receiveShadow=false;return o;
    }
    function bar(g,x,y,z,X,Y,Z,width,m){
      const o=kit.beam(x,y,z,X,Y,Z,width,mat(m),g);o.castShadow=o.receiveShadow=false;return o;
    }
    function skin(c){
      const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      map.userData.prefilter=true;
      return new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.4});
    }
    function sheet(g,x,y,z,w,h,m,a=0){
      const o=kit.obj(plane,m,x,y,z,g);o.scale.set(w,h,1);o.rotation.y=a;
      o.castShadow=o.receiveShadow=false;return o;
    }
    function flare(g,x,y,z,radius,color){
      const position=g.localToWorld(new T.Vector3(x,y,z));
      lamps.push({position,radius,color,fixture:root});
    }
    function sign(g,x,y,z,w,h,zh,en,bg="#12464e",fg="#fff3c8",angle=0){
      const vertical=h>w,ctx=surface(vertical?184:640,vertical?660:176);
      const {width:u,height:v}=ctx.canvas;
      rect(ctx,0,0,u,v,bg);
      ctx.strokeStyle=fg;ctx.lineWidth=5;ctx.strokeRect(7,7,u-14,v-14);
      ctx.shadowColor=fg;ctx.shadowBlur=id===3?11:1;
      if(vertical){
        const sy=(v-48)/zh.length;
        Array.from(zh).forEach((ch,i)=>text(ctx,ch,u/2,20+sy*(i+.5),Math.min(140,sy*.9),fg,u*.88));
      }else{
        text(ctx,zh,u/2,en?62:86,en?86:103,fg,u*.87);
        if(en)text(ctx,en,u/2,131,38,fg,u*.87);
      }
      const board=section(x,y,z,angle,g);
      cube(board,0,0,0,w+.07,h+.07,.113,ink);
      const m=skin(ctx);
      sheet(board,0,0,.064,w,h,m);sheet(board,0,0,-.064,w,h,m,Math.PI);
      return board;
    }
    const streetscape=EchoStreets.build(kit,{city,cube,bar,section,sheet,skin,sign,rect,text,mat,flare});
    // Facades have individual glazing, drying laundry and wall-mounted AC compressors.
    function windows(type,n){
      const c=surface(1260,1344),estate=type==="estate",glass=type==="glass",day=id<=2;
      c.scale(1.5,1.5);
      gradient(c,0,896,[[0,glass?"#2e71a7":day?"#ffeedc":"#533b59"],[1,glass?"#13233a":day?"#72929d":"#14293c"]]);
      const pastels=["#eb8175","#ffac78","#ffd876","#ffe89a","#bada95","#90d8c7","#82c5d5","#97a7de","#bc9ad4","#ed90a4"];
      const floors=glass?24:10,cols=glass?16:10,dx=840/cols,dy=896/floors;
      for(let j=0;j<floors;j++){
        const y=j*dy;
        if(estate)rect(c,0,y,840,dy,pastels[(j+n)%10]);
        rect(c,0,y,840,dy*.08,day?"#f9eae3":"#192239");
        rect(c,0,y+dy*.08,840,dy*.06,"#00233d66");
        for(let i=0;i<cols;i++){
          const x=i*dx,lit=rand()<.42;
          if(glass){
            const tint=lit?(rand()<.28?"#ffd7a3":"#8ad4ff"):"#142b4a";
            rect(c,x+3,y+4,dx-6,dy-8,tint+"9c");rect(c,x+6,y+5,dx-12,3,lit?"#ffffff":"#38536a");continue;
          }
          rect(c,x-1,y,6,dy,estate?"#ffefd2":"#afbdc338");
          rect(c,x+8,y+18,66,46,day?"#efeadb":"#7d7183");
          const hue=day?(lit?"#68919a":"#37495a"):lit?(rand()>.5?"#ffaa69":"#8adeef"):"#182239";
          for(let a=0;a<3;a++){
            rect(c,x+11+a*21,y+21,18,40,hue);
            rect(c,x+11+a*21,y+31,18,2,"#e2ebdf90");
          }
          rect(c,x+7,y+65,70,5,"#1d29394c");
          if(rand()<.65){
            rect(c,x+48,y+57,26,19,"#e6dbce");rect(c,x+49,y+76,26,4,"#15263066");
            circle(c,x+64,y+66,6,3,"#59636b");
            for(let k=0;k<3;k++)rect(c,x+50,y+61+k*4,7,2,"#7e8a8e");
          }
          if(rand()<.32){
            line(c,x+3,y+43,x+74,y+45,2,"#14283d");
            for(let k=0;k<3;k++)rect(c,x+9+13*k,y+44,11,12+rand()*14,["#ff6960","#faf6be","#98eee0","#a477b9"][Math.floor(4*rand())]);
          }
        }
      }
      // The overhang shades each window differently from the lintel.
      for(let j=0;j<floors;j++){
        const y=j*dy,g=c.createLinearGradient(0,y,0,y+dy*.57);
        g.addColorStop(0,glass?"#0c183980":"#182639a5");g.addColorStop(1,"#1c274400");
        rect(c,0,y,840,dy*.58,g);
      }
      for(let j=0;j<6000;j++)rect(c,rand()*840,rand()*896,1+rand()*2,rand()*4,"#11172a12");
      return skin(c);
    }
    const windowsByType=new Map();
    function block(g,x,bottom,z,w,h,depth,type,variant=0){
      const key=type+variant;
      if(!windowsByType.has(key))windowsByType.set(key,windows(type,variant));
      const front=windowsByType.get(key);
      cube(g,x,bottom+h/2,z-depth/2,w,h,depth,type==="estate"?0x87a8b1:0x20334d);
      const panels=type==="estate"?Math.round(w/17):1;
      for(let i=0;i<panels;i++)sheet(g,x-w/2+w*(i+.5)/panels,bottom+h/2,z+.02,w/panels+.008,h,front);
      if(type==="estate")streetscape.estate(section(x,bottom,z,0,g),w,h);
      else{
        for(const side of [-1,1]){
          cube(g,x+side*(w*.5-.14),bottom+h*.5,z+.102,.19,h,.23,type==="glass"?0x50709a:0x637083);
        }
        const count=type==="glass"?12:10;
        for(let j=1;j<count;j++){
          const height=bottom+h*j/count;
          cube(g,x,height,z+.114,w+.03,.091,.283,type==="glass"?0x567695:0x718094);
          if(type!=="glass"&&j%2===1){
            cube(g,x,height+.32,z+.314,w-.24,.061,.052,0x969396);
            for(let n=-2;n<=2;n++)cube(g,x+n*w*.189,height+.16,z+.314,.048,.37,.052,0x61737e);
          }
        }
      }
      for(const side of [-1,1])sheet(g,x+side*(w*.5+.02),bottom+h/2,z-depth/2,depth,h,front,side*Math.PI/2);
      cube(g,x,bottom+h,z-depth/2,w+.13,.2,depth+.15,type==="estate"?0xffead2:steel);
      cube(g,x+w*.22,bottom+h+.4,z-depth/2,w*.36,.85,depth*.6,steel);
    }
    function bridge(g,x,y,z,w){
      cube(g,x,y,z,w,.38,2.4,steel);cube(g,x,y+2.57,z,w,.17,2.6,0x497087);
      for(const s of [-1,1]){
        cube(g,x+s*w*.36,y-2.85,z,.54,5.7,1.22,steel);
        cube(g,x,y+.9,z+s*1.1,w,.08,.08,light);
        cube(g,x,y+2.38,z+s*1.1,w,.055,.1,cream);
        for(let j=0;j<w;j+=1.7){
          const a=x-w/2+j;
          cube(g,a,y+1.29,z+s*1.1,.087,2.56,.08,ink);
          bar(g,a,y+.21,z+s*1.1,a+1.7,y+2.41,z+s*1.1,.087,steel);
        }
      }
    }
    function court(){
      const ring=section(0,0,-8.8);
      for(const x of [-9,9]){
        cube(ring,x,1.91,.4,.119,4.2,.119,steel);
        cube(ring,x,3.55,.68,2.4,1.47,.1,0xfff7dd);
        for(const sign of [-1,1]){
          cube(ring,x+sign*.51,3.59,.75,.054,.78,.034,red);
          cube(ring,x,3.59+sign*.38,.75,1.07,.05,.034,red);
        }
        const hoop=kit.obj(new T.TorusGeometry(.375,.038,5,26),mat(red),x,3.2,1.11,ring);
        hoop.rotation.x=Math.PI/2;
        for(let k=0;k<9;k++){
          const a=k*2*Math.PI/9,c=Math.cos(a),s=Math.sin(a);
          bar(ring,x+c*.36,3.2,1.1+s*.36,x+c*.25,2.78,1.1+s*.25,.018,cream);
        }
      }
      for(const side of [-1,1]){
        const g=section(0,-.55,-side*14.7,side<0?Math.PI:0);
        block(g,0,0,0,40,15.5,5.2,"estate");
        for(let i=-4;i<=4;i++)cube(g,i*4.04,7.7,.15,.15,15.6,.28,0xffecdc);
        for(const x of [-14.7,-4.5,4.1,12.8]){
          const y=6.9+rand()*1.7;
          bar(g,x-.55,0,2.2,x,y,2.2,.198,0x836859);
          const fronds=[[],[]];
          for(let i=0;i<12;i++){
            const a=i*2.399,v=new T.Vector3(Math.cos(a),0,Math.sin(a));
            const tip=t=>[x+v.x*t*2.48,y+Math.sin(t*2.55)*(.48+.23*Math.cos(i))-.69*t*t,2.2+v.z*t*2.48];
            const stem=tip(.9);
            bar(g,x,y,2.2,...stem,.039,0x67552d);
            for(let j=0;j<12;j++)for(const sign of [-1,1]){
              const t=j*.077,w=(.127+.32*Math.sin(t*Math.PI))*sign;
              const q=tip(t+.135);
              fronds[i%2].push(...tip(t),...tip(t+.086),q[0]+v.z*w,q[1]-.133,q[2]-v.x*w);
            }
          }
          for(const [i,points] of fronds.entries()){
            const geo=new T.BufferGeometry();
            geo.setAttribute("position",new T.Float32BufferAttribute(points,3));geo.computeVertexNormals();
            const green=mat(i?0x36785a:0x509764);green.side=T.DoubleSide;
            kit.obj(geo,green,0,0,0,g);
          }
        }
        block(section(side*18,0,0,-side*Math.PI/2),0,-.58,0,26,14.7,6,"estate",1);
      }
      bridge(city,0,1.06,-10,31);
      sign(city,-2.69,4.58,-8.59,6.54,1.51,"彩 虹 邨","CHOI HUNG ESTATE","#176362","#fffae3");
      cube(city,0,-.63,0,35,.72,29,0x519881);
    }
    function vehicle(g,type){
      const tram=type==="tram",train=type==="train",taxi=type==="taxi",boat=type==="ferry";
      const w=taxi?4.1:train?13:boat?10:7.4,h=taxi?1.42:train?3.4:boat?3.3:4.8,d=taxi?1.78:tram?2:2.5;
      const paint=tram?0x118471:taxi?0xda3a3f:boat?0x207869:train?0xb5c8c8:0xf4ad52;
      cube(g,0,h*.49,0,w,h*.91,d,paint);
      if(taxi){
        cube(g,0,.94,0,w+.02,.48,d+.01,ink);
        cube(g,0,1.28,0,2.83,.14,d+.16,0xeeefde);
        cube(g,0,1.46,0,.52,.19,.32,cream);
        cube(g,0,.63,0,w+.11,.54,d+.05,paint);
      }else{
        cube(g,0,h*.61,0,w+.12,.93,d+.07,boat?cream:paint);
        for(const side of [-1,1]){
          for(const y of tram||boat||type==="bus"?[.41,.80]:[.62]){
            const count=Math.round(w/.81);
            for(let i=0;i<count;i++){
              cube(g,(i-(count-1)/2)*w/count,h*y,side*(d/2+.075),w/count-.105,h*.219,.042,i%4===2?0xfdd49b:0x31455b);
            }
            cube(g,side*(w/2+.075),h*y,0,.04,h*.23,d*.92,ink);
          }
          if(train)for(let k=-1;k<2;k++){
            cube(g,4.1*k,1.48,side*(d/2+.101),1.27,2.44,.08,steel);
            for(const a of [-.31,.31])cube(g,4.1*k+a,1.87,side*(d/2+.153),.48,.74,.03,ink);
          }
        }
        cube(g,0,h*.955,0,w+.28,.15,d+.29,boat?0x77ba83:cream);
        cube(g,0,h*.522,0,w+.19,.12,d+.21,train?red:cream);
      }
      streetscape.transit(g,type,w,h,d);
      if(tram){
        bar(g,1,4.69,0,-1.2,6.1,0,.05,ink);
        sign(g,0,2.79,1.13,5.2,.74,"銅 鑼 灣　　叮 叮","CAUSEWAY BAY    12","#11736b");
      }else if(boat){
        cube(g,0,.37,0,w+.49,.69,d+.18,ink);cube(g,0,3.48,0,2.33,.7,1.39,cream);
        cube(g,0,4.04,0,.46,.74,.53,ink);cube(g,0,4.22,0,.49,.17,.56,0xfadaa1);
        for(const s of [-1,1])bar(g,0,4.26,0,w*s/2,3.12,0,.028,cream);
      }
      for(const s of [-1,1]){
        if(!boat&&!train)for(const a of [-1,1]){
          const wheel=kit.cyl(a*w*.325,.34,s*d*.49,.4,.4,.26,mat(ink),12,g);wheel.rotation.x=Math.PI/2;
        }
        cube(g,w*.51+.079,.74,s*d*.31,.08,.21,.22,cream);
      }
    }
    function streets(){
      const night=id===3;
      const stalls=[["港式茶餐廳","CHA CHAAN TENG","#ffbb4d"],["咖喱魚蛋","CURRY FISH BALLS","#ff5066"],["菠蘿包","PINEAPPLE BUN","#fff1a2"],["粥粉麵飯","NOODLES","#6ffce4"],["霓虹冰室","ICE ROOM","#ff6ce6"],["涼茶舖","HERBAL TEA","#9defff"]];
      cube(city,0,-1.21,0,40,1,36,0x233044);
      const streets=[[-.4,-15,0],[0,15,Math.PI],[17,0,-Math.PI/2],[-17,0,Math.PI/2]];
      for(const [n,[x,z,a]] of streets.entries()){
        const row=section(x,-.7,z,a);
        for(let j=-2;j<=2;j++){
          const u=j*7.28;
          const [cn,en,col]=stalls[(j+2+n*3)%6];
          block(row,u,0,0,7.24,15+rand()*10,5,night?"shop":j%2?"glass":"shop",j%2?2:0);
          cube(row,u,1.46,.58,7.12,2.92,1.09,ink);
          streetscape.shop(row,u,j+2+n*3);
          sign(row,u,3.25,1.2,6.93,1.5,cn,en,night?"#340f32":"#101e39",col);
          if(night||j%2){
            sign(row,u+1.75,6.12,1.93,1.34,4.74,cn,"","#2f1737",col,night?-.49:0);
            flare(row,u+1.75,6.38,1.97,1.6,col);
          }
          if(night){
            for(let k=0;k<9;k++)cube(row,u-3+k*.75,2.45,2.76,.76,.18,2.32,k%2?0xffe4bb:0xc33b52).rotation.x=.18;
            cube(row,u,.58,3.22,6.1,1.14,1.1,0x6b3f39);
            streetscape.produce(row,u);
          }
        }
      }
      if(night){
        for(const z of [-8,8]){
          for(let j=0;j<15;j++){
            const x=-16+j*2.28,y=4.4+.015*x*x;
            bar(city,x,y,z,x+2.28,4.4+.015*(x+2.28)**2,z,.05,ink);
            kit.ball(x,y-.31,z,.24,.34,.24,mat(red),city);
            cube(city,x,y-.31,z,.42,.092,.42,0xffac52);
            flare(city,x,y-.38,z,.77,"#ff5427");
          }
        }
        sign(city,1,5.8,-8.02,6.4,1.84,"旺 角　夜 市","MONG KOK  •  NIGHT MARKET","#491d43","#fda1cf");
        sign(city,12,5.4,-4.3,6.5,1.6,"通 菜 街","Tung Choi Street","#083e4c","#80ffff",-1.27);
        const cab=section(13,-.69,0,Math.PI/2,root);vehicle(cab,"taxi");
        motion.push(t=>cab.position.z=16-(t*3.6+12)%36);
      }else{
        for(const z of [-9.4,9.4]){
          for(const rail of [-.57,.57])cube(city,0,-.68,z+rail,36,.05,.096,0xb5b5a5);
          for(let x=-16;x<17;x+=5.4){
            cube(city,x,2.38,z+1.43,.089,6.33,.089,ink);cube(city,x,5.4,z+.7,.062,.06,1.68,ink);
          }
          cube(city,0,5.42,z,36,.04,.04,ink);
        }
        const east=section(-3,-.65,-9.4,0,root),west=section(0,-.65,9.4,Math.PI,root);
        vehicle(east,"tram");vehicle(west,"bus");
        const cab=section(13,-.59,4,Math.PI/2,root);vehicle(cab,"taxi");
        motion.push(t=>{east.position.x=-21+(17+2.24*t)%42;west.position.x=21-(11+4*t)%42;cab.position.z=21-(23+5*t)%42;});
        sign(city,11.74,5.29,-6.58,6.3,1.67,"銅 鑼 灣","Causeway Bay　↗","#116348","#f4f5ec",-.78);
      }
    }
    function station(){
      cube(city,0,-1.25,0,44,.84,29,ink);
      const tiles=surface(960,272);
      for(let i=0;i<96;i++)for(let j=0;j<27;j++)rect(tiles,i*10,j*10,9.6,9.6,rand()<.66?"#387fac":"#3478a7");
      text(tiles,"金　鐘",480,111,141,"#fffaf2",450);text(tiles,"A D M I R A L T Y",480,221,44,"#fffaf2",430);
      const m=skin(tiles);
      for(const side of [-1,1]){
        const g=section(0,0,-side*12.5,side===1?0:Math.PI);
        for(let i=-1;i<=1;i++){
          cube(g,i*13,3,0,13,8,.25,ink);
          sheet(g,i*13,2.45,.14,13,5.9,m);
        }
        for(const dz of [2,3.52])cube(g,0,-.66,dz,43,.31,.17,steel);
        for(const x of [-12,-4,4,12]){
          cube(g,x,3.35,5.8,.75,8,.72,0x377fa9);
          cube(g,x,3.44,5.8,.8,.13,.76,light);
          cube(g,x,5.56,6.83,6,.11,.22,cream);
        }
        sign(g,-1,4.35,5.79,7.2,1.5,"②　往 中 環","Central    →","#172537","#f7f5cf");
        sign(g,10,4.35,5.79,5,1.5,"出 口　B","EXIT    ↗","#172537","#ffce52");
        const end=section(-side*15.84,0,0,side*Math.PI/2);
        for(let j=-1;j<=1;j++)sheet(end,j*11.7,2.53,0,11.75,6.8,m);
        for(let j=-2;j<=2;j++){
          cube(end,j*1.1,.58,1,.4,1.27,1.37,steel);cube(end,j*1.1,1.26,1,.42,.13,.5,0x70ff97);
        }
      }
      const train=section(0,-.55,-9.53,0,root);
      for(let i=-1;i<=1;i++)vehicle(section(i*13.4,0,0,0,train),"train");
      motion.push(t=>{const phase=(t+2.4)%27;train.position.x=phase<6?-46*(1-phase/6)**2:phase<13?0:Math.min(48,1.13*(phase-13)**2);});
      cube(city,0,7.4,0,38,.5,26,0x18344b);
      for(let k=-4;k<=4;k++){
        cube(city,0,7,k*2.7,38,.37,.54,steel);
        cube(city,0,6.78,k*2.7,37,.05,.28,k%2?0xf8f4ee:light);
      }
    }
    function central(){
      // Predominantly glazed curtain walls. Keep the crossed exoskeleton
      // on one landmark so an approaching player can recognise the junction.
      const lots=[[-9,-19,10,27,0],[3,-23,9,24,0],[21,-11,8,32,-1.57],[19,9,11,19,-1.57],
        [9,18,9,22,Math.PI],[-4,17,14,32,Math.PI],[-20,0,11,23,1.57]];
      for(const [index,[x,z,w,h,a]] of lots.entries()){
        const g=section(x,-8,z,a);
        block(g,0,0,0,w,h,8,"glass",index%3);
        if(index===0){
          for(let i=0;i<h-5;i+=5){
            bar(g,-w*.48,i,.32,w*.48,i+5,.32,.091,light);
            bar(g,w*.48,i,.32,-w*.48,i+5,.32,.091,0x9fd5ff);
          }
        }else if(index%2){
          const glow=index===1?0xffcf96:0xa0cef2;
          for(let j=0;j<=8;j++){
            const px=(j-4)*w/8;
            cube(g,px,h*.5,.21,.154,h,.34,0x37495d);
            cube(g,px,h*.5,.396,.065,h,.04,j%4?0x8397b0:glow);
          }
          for(const y of [.33,.67,1]){
            cube(g,0,h*y,0,w+.38,.4,1.04,0x3c5264);
            cube(g,0,h*y+.16,.54,w+.24,.071,.06,glow);
          }
        }else{
          // A recessed mechanical floor and a two-tier lantern crown.
          for(const y of [h*.333,h*.75]){
            cube(g,0,y,.19,w,.81,.24,ink);
            for(let n=-2;n<=2;n++)cube(g,0,y+n*.143,.34,w,.065,.16,0x536985);
          }
          for(let j=0;j<2;j++){
            cube(g,0,h+j*1.54+.72,-4,w-1.1-2*j,1.52,6.9-1.7*j,0x204164);
            cube(g,0,h+j*1.54+1.46,-4,w-1-2*j,.086,7-1.7*j,light);
          }
        }
      }
      bridge(city,0,1.15,-11.9,37);bridge(city,-1,.49,11,34);
      sign(city,-.67,2.79,-10.65,5.4,1.44,"中　環","CENTRAL  →","#113e5a","#fef9d0");
      const cross=section(12,0,-6,-Math.PI/2);
      bridge(cross,0,3,-2,18);
      sign(cross,0,4.49,-.74,6.7,1.44,"皇后大道中","Queen's Road Central","#114458","#d4ffff");
      const deck=section(0,-4.75,0);cube(deck,0,0,0,38,.5,30,0x222d43);
      for(let i=-8;i<=8;i++)cube(deck,2*i,.27,-9,.92,.02,.12,cream);
      const taxi=section(0,-4.46,-8,0,root);vehicle(taxi,"taxi");
      motion.push(t=>taxi.position.x=(t*6+12)%44-22);
    }
    function freight(){
      for(const side of [-1,1]){
        const g=section(0,-2.34,side*-11.1,side>0?0:Math.PI);
        cube(g,0,-.54,0,41,1,6,steel);
        for(let i=-3;i<=3;i++)for(let j=0;j<(i%3?2:1);j++){
          const x=i*5.5,y=1+j*2.08;
          cube(g,x,y,0,5.44,2,2.34,streetscape.containers[(i+j+6)%4]);
          for(const k of [-1,1])cube(g,x+k*2.61,y,1.19,.092,1.89,.07,steel);
          for(const top of [-.93,.93])cube(g,x,y+top,1.22,5.43,.08,.07,steel);
          if(j===0)sign(g,x,y,1.25,2.25,.63,"葵 青　06","K W A I  T S I N G","#14304b");
        }
      }
      for(const [x,z,a] of [[-9,-9.1,0],[16,-6,-1.05],[8,12,Math.PI]]){
        const g=section(x,0,z,a);
        for(const side of [-1,1]){
          bar(g,4*side,-3,0,2*side,6.78,0,.47,0xdd6748);
          bar(g,3.69*side,-2,0,-2*side,6.65,0,.16,red);
          bar(g,2*side,6.8,0,0,12,0,.22,red);
          bar(g,0,12,0,9*side,6.7,0,.05,steel);
          cube(g,0,6.67+side*.38,0,21,.27,.85,red);
          cube(g,side*10,6.8,0,.32,.18,.96,cream);flare(g,side*10,6.81,0,1.3,"#ffa15a");
        }
        for(let i=-10;i<10;i++)bar(g,i,6.3,0,i+1,7,0,.09,cream);
        cube(g,-2,5.98,0,1.69,1.09,1.24,0xdfc290);cube(g,-2,6.11,.65,1.52,.53,.12,ink);
        const hook=section(x,5.98,z,a,root);
        for(const sign of [-1,1])cube(hook,6+sign*.39,-1.54,0,.037,3.13,.042,ink);
        cube(hook,6,-3.26,0,1.53,.27,.79,0xf6b33a);
        motion.push(t=>hook.scale.y=.86+.26*Math.sin(.71*t+x));
      }
      sign(city,10,4.72,-6.32,6.15,1.52,"葵 青 貨 櫃 碼 頭","KWAI TSING TERMINALS","#142d42","#ffd357",-.64);
    }
    function harbour(){
      // A brick clock tower at the pier, a moving double-deck ferry and the Central wheel.
      const g=section(-14.71,-1.91,-17,.39);
      cube(g,0,-.41,0,6.2,.98,4.5,ink);cube(g,0,.04,0,6.22,.12,4.51,0xb79873);
      cube(g,0,4.5,0,2.4,9,2.4,0x9d5943);
      for(const y of [.49,1.6,3.4,6.31,6.61,8.86,9.09])cube(g,0,y,0,2.63,.17,2.63,0xdcb283);
      const face=surface(256,256);
      circle(face,128,128,67,112,"#ffeab8");circle(face,128,128,119,8,"#a95a3a");
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6,x=Math.sin(a),y=Math.cos(a);
        line(face,128+x*90,128+y*90,128+x*111,128+y*111,7,"#3d3040");
      }
      line(face,128,128,63,62,10,"#242131");line(face,128,128,196,97,13,"#242131");
      const clock=skin(face);
      for(let i=0;i<4;i++){
        const side=section(0,0,0,i*Math.PI/2,g);
        sheet(side,0,7.74,1.24,1.92,1.92,clock);cube(side,0,4.3,1.24,.42,2.96,.085,0x493646);
        for(const x of [-.94,.94])cube(side,x,4.7,1.25,.105,7.85,.08,0xffca88);
      }
      kit.cyl(0,9.85,0,.43,1.69,1.43,mat(0x51a390),8,g);cube(g,0,11,0,.11,2.53,.13,cream);
      flare(g,0,7.8,1.61,1.9,"#ffbc76");
      const pier=section(-5.29,0,-5.7);
      for(const x of [-2.56,2.56])cube(pier,x,1.65,0,.14,3.59,.14,0x76bba8);
      sign(pier,0,3.36,0,5.78,1.26,"尖 沙 咀　•　碼 頭","TSIM SHA TSUI    FERRY PIER","#12564b","#fff6d7");
      sign(city,16,4.41,-4.45,5.72,1.53,"維 多 利 亞 港","VICTORIA HARBOUR","#1d3868","#77f7ff",-1.22);
      const wheel=section(12.6,4.3,-20,-.5,root);
      for(const side of [-1,1]){
        bar(city,12.6,4.3,-20,12.6+side*2.6,-2,-20,.21,cream);
        const rim=kit.obj(new T.TorusGeometry(5+side*.13,.064,5,64),mat(side>0?0xff4674:cream),0,0,0,wheel);
        rim.castShadow=false;
      }
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12,x=Math.cos(a)*5,y=Math.sin(a)*5;
        bar(wheel,0,0,0,x,y,0,.034,0xffbb94);
        const cabin=section(x,y,0,0,wheel);
        cube(cabin,0,0,0,.72,.479,.55,i%2?0xd25953:0xe9b857);
        cube(cabin,0,.07,0,.69,.24,.591,ink);
        cube(cabin,0,.29,0,.72,.084,.59,cream);
        motion.push(t=>cabin.rotation.z=-.061*t);
      }
      const ferry=section(1,-2.01,-13.7,0,root);vehicle(ferry,"ferry");
      const shuttle=section(1,-2.35,15,Math.PI,root);vehicle(shuttle,"ferry");
      motion.push(t=>{
        wheel.rotation.z=.061*t;
        ferry.position.x=(t*1.57+20)%64-32;
        shuttle.position.x=35-(t*1.9+8)%69;
        for(const boat of [ferry,shuttle]){
          boat.position.y=-2.1+.14*Math.sin(1.42*t+boat.position.z);boat.rotation.z=.033*Math.cos(1.42*t);
        }
      });
    }
    [null,court,streets,streets,station,central,freight,harbour][id]();
    root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false;});
    city.name="district-set";
    return (t,camera)=>{
      root.visible=!!camera?.isPerspectiveCamera;
      if(root.visible)for(const update of motion)update(still?1.7:t);
    };
  }
  globalThis.HongKong={build,paving};
})();
