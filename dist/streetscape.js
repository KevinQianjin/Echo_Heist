/* Street-level scenery. The interactive floor, obstacles and sight lines are
   owned by the mission builders. Everything here is outside the course. */
(()=>{
  "use strict";
  const T=THREE,{surface,gradient,seeded,line,glow}=DepotArt;
  function build(kit,{city,cube,bar,section,sheet,skin,sign,rect,text,mat,flare}){
    const {level:{id},lighting}=kit,rand=seeded(431+id);
    const cream=0xe6dabc,ink=0x122439,metal=0x728593,warm=0xffd898,cyan=0x90dcf3;
    const decor=globalThis.EchoCampusDetail?.build(kit,id===7?2:0);
    const band=(g,x,y,z,w,h,d,color)=>cube(g,x,y,z,w,h,d,kit.mat(color));
    const plant=(g,x,y,z,w,flower=false)=>{
      band(g,x,y+.21,z,w,.46,.62,id===1?0xdeb58b:0x73888e);
      cube(g,x,y+.45,z,w+.08,.084,.68,cream);
      for(let j=0;j<Math.ceil(w);j++){
        const px=x-w*.5+(j+.5)*w/Math.ceil(w);
        decor?.frond(g,flower&&j%2?2:1,px,y+.83,z,1.51,.85+rand()*.64,rand()-.5);
        decor?.frond(g,1,px,y+.71,z,1.42,1.03,1.5+rand(),-.52);
      }
    };
    // Surface detail repeats in the material, road paint stays in world space.
    function apron(size,y){
      const c=surface(1536,1536),f=1536/size;
      const base=[null,"#4f7764","#303746","#2a2236","#233846","#293043","#3a3a49"][id];
      rect(c,0,0,1536,1536,base);
      const stone=globalThis.EchoCampusDetail?.stone;
      if(stone){
        c.globalCompositeOperation="soft-light";c.globalAlpha=.69;
        for(let x=0;x<1536;x+=384)for(let z=0;z<1536;z+=384)c.drawImage(stone,1026,2,508,508,x,z,385,385);
        c.globalCompositeOperation="source-over";c.globalAlpha=1;
      }
      c.save();c.translate(768,768);c.scale(f,f);
      const n=size/2;
      for(let a=-n;a<=n;a+=id===4?1.6:3){
        line(c,a,-n,a,n,.027,"#0c1b279a");line(c,-n,a,n,a,.027,"#0c1b279a");
      }
      if([2,3,5,6].includes(id)){
        const road=id===6?17:id===5?8:9.4;
        for(const s of [-1,1]){
          const z=road*s;
          rect(c,-n,z-2.45,size,4.9,"#161e2d6c");
          for(const edge of [-2.17,2.17])for(const lane of [0,.14])line(c,-n,z+edge+lane,n,z+edge+lane,.068,"#f1bc49bf");
          for(let a=-n;a<n;a+=3.7)line(c,a,z,a+1.85,z,.079,"#ebe2c1a6");
          for(let j=-3;j<=3;j++)rect(c,j*.54-6.7,z-1.88,.296,3.79,"#dfc887c1");
          for(let k=0;k<12;k++){
            const x=rand()*size-n;
            const g=c.createRadialGradient(x,z,0,x,z,3.5);
            g.addColorStop(0,k%2?"#ff995057":"#ff37aa3d");g.addColorStop(1,"#4276be00");
            rect(c,x-4,z-4,8,8,g);
          }
        }
      }
      c.restore();
      const ground=sheet(city,0,y,0,size,size,skin(c));
      ground.name="district-ground";ground.rotation.x=-Math.PI/2;
    }
    // A podium and layered windows hide the horizon below the skyline.
    // The harbour reflections below use these same tower positions.
    const towers=[];
    function waterfront(){
      const port=id===6,harbour=id===7;
      const r=port?50:harbour?54:37,bottom=port?-3.12:harbour?-2.38:-4.8;
      const mats=[];
      for(let j=0;j<4;j++){
        const c=surface(320,768),tint=["#3e6687","#395572","#614e6c","#455375"][j];
        gradient(c,0,768,[[0,tint],[.76,"#102444"],[1,"#0d2036"]]);
        for(let x=0;x<320;x+=16){
          const shade=rand()>.65;
          rect(c,x,0,2,768,shade?"#162541":"#719bb349");
          for(let y=6;y<768;y+=20){
            const on=rand()<.42,t=rand();
            rect(c,x+2,y,12,13,on?t>.73?"#f3c790bd":t>.28?"#87c8f2b0":"#fff8d7b9":"#0a1d38a9");
            if(on)rect(c,x+2,y,12,2,"#e6f7ffac");
            if(j%2)rect(c,x,y+10,12,2,"#28374b90");
          }
        }
        mats.push(skin(c));
      }
      const n=harbour?40:32;
      for(let j=0;j<n;j++){
        const angle=j*2*Math.PI/n,roof=port?3.7:harbour?2.5:4.2;
        const dir=section(Math.sin(angle)*r,bottom,-Math.cos(angle)*r,-angle);
        const pitch=2*r*Math.tan(Math.PI/n),lit=[0xffad61,0x6bdaff,0xda99ff,0xffedb8][j%4];
        cube(dir,0,roof*.47,-2,pitch+.32,roof+.45,5,port?0x465261:0x243452);
        cube(dir,0,roof-.09,.62,pitch+.11,.129,.27,lit);
        if(port){
          cube(dir,0,roof+.23,-1.96,pitch+.13,.32,5.8,0x72757c);
          for(let a=-1;a<=1;a++){
            cube(dir,a*2.8,1.88,.61,2.53,2.74,.1,ink);
            cube(dir,a*2.8,3.34,.78,1.97,.17,.23,warm);
          }
        }else{
          for(let a=-3;a<=3;a++)cube(dir,a*.98,1.3,.56,.7,.24,.14,a%2===0?warm:cyan);
        }
        const gap=port&&j%3===1;
        const ht=port?5+rand()*9:10+rand()*12;
        const w=pitch*(.56+.39*rand()),d=3.5+rand()*3;
        if(!gap){
          const t=section(0,roof,-d*.5-.18,rand()*.28-.14,dir);
          cube(t,0,ht*.5,0,w,ht,d,mats[j%4]);
          cube(t,0,ht+.09,0,w+.28,.17,d+.32,metal);
          cube(t,-.12*w,ht+.47,0,w*.61,.76,d*.62,0x283754);
          if(!port){
            for(const x of [-1,1])cube(t,w*.48*x,ht*.5,d*.5+.018,.061,ht,.072,j%5===2?lit:metal);
            cube(t,0,ht-.14,d*.5+.035,w,.111,.09,lit);
          }
        }
        towers.push({angle,lit,ht});
      }
      if(harbour||id===5)landmarks();
    }
    function landmarks(){
      // Chamfered glass spires, triangulated bracing and a stepped crown.
      const g=section(8,-2.47,-43,-.24);
      g.name="harbour-financial-district";
      for(const [x,z,h,w] of [[-3,0,19,4.7],[0,-2.7,26,3.68],[1.47,1.47,15.3,3.04]]){
        band(g,x,h*.5,z,w,h,3.3,0x1c3657);
        for(let k=0;k<h-1;k+=.66)cube(g,x,k+.41,z+1.66,w-.2,.24,.062,k%3<1?0x59759a:0x2e507e);
        const floors=Math.ceil(h/5);
        for(let k=0;k<floors;k++){
          const y=h*k/floors,y1=h*(k+1)/floors;
          for(const s of [-1,1])bar(g,x+s*w*.5,y,z+1.71,x-s*w*.5,y1,z+1.71,.096,0xc6f1ff);
        }
      }
      for(const s of [-1,1])cube(g,s*.88,27.5,-2.7,.072,3.9,.07,cream);
      const b=section(-21,-2.6,-41,.57);
      for(let j=0;j<5;j++){
        const w=6.42-.87*j,h=23+j*1.1;
        cube(b,0,h*.5,0,w,h,w,0x28415b);
        for(const u of [-1,1])cube(b,u*(w*.5-.12),h*.5,w*.5+.029,.086,h,.074,cyan);
        for(let k=0;k<3;k++)cube(b,0,h-.34*k,w*.5+.07,w,.12,.08,j>2?warm:cyan);
      }
      for(let j=0;j<32;j++){
        const y=.59+j*.66;
        for(let n=-3;n<=3;n++)cube(b,n*.78,y,3.22,.58,.39,.04,rand()>.48?0x6488ac:0x193653);
      }
    }
    // Connect both spires to the north-shore promenade. The wheel also
    // needs a real pier under its legs, clear of the ferry route at z=-13.7.
    function promenade(){
      for(const [x,z,w,d,a] of [[-21,-44,22,18,.37],[4,-45,38,17,-.085],[12.6,-20,13,5,-.13]]){
        const g=section(x,-2.7,z,a);
        cube(g,0,.54,0,w,1.04,d,0x26374a);
        cube(g,0,1.06,0,w+.18,.22,d+.17,metal);
        cube(g,0,.87,d*.5+.03,w,.076,.12,warm);
        for(let j=-w*.5+.72;j<w*.5;j+=1.6){
          cube(g,j,.63,d*.5+.11,.29,1.21,.22,ink);
          cube(g,j,1.37,d*.5-.12,.054,.58,.054,metal);
        }
        cube(g,0,1.64,d*.5-.12,w,.06,.06,cream);
        if(w>14){
          const row=section(0,1.14,d*.5-1.82,0,g);
          for(let i=-w*.5+1.62;i<w*.5-1;i+=3.16){
            cube(row,i,1,0,3.14,1.97,1.8,ink);
            for(let j=-1;j<=1;j++){
              cube(row,i+j*.91,.97,.92,.82,1.38,.12,j===0?0x5b86ac:0xf4ab6a);
              cube(row,i+j*.91,.82,.991,.83,.089,.04,ink);
            }
            cube(row,i,1.91,.98,3.18,.115,.9,cyan);
          }
        }
      }
    }
    function harbourSurface(){
      const c=surface(1792,1792),f=1792/132;
      gradient(c,0,1792,[[0,"#162b4a"],[.5,"#0e2741"],[1,"#122e50"]]);
      for(const {angle,lit,ht} of towers){
        const x=896+54*f*Math.sin(angle),z=896-54*f*Math.cos(angle);
        c.save();c.translate(x,z);c.rotate(angle);
        c.fillStyle="#"+lit.toString(16);
        for(let j=0;j<555;j++){
          const t=rand(),u=(rand()-.5)*(17+54*t)+31*Math.cos(j*4.1);
          c.globalAlpha=(1-t)*rand()*.77;c.fillRect(u,t*ht*f*1.66,rand()*14+2,.52+rand()*1.9);
        }
        c.restore();
      }
      for(let j=0;j<58000;j++){
        rect(c,rand()*1792,rand()*1792,2+rand()*10,.52+rand()*1.22,j%2?"#71acde32":"#040e206a");
      }
      const water=sheet(city,0,-2.38,0,132,132,skin(c));
      water.rotation.x=-Math.PI/2;water.name="victoria-harbour-surface";
    }

    function estate(g,w,h){
      // Balcony edges project beyond the windows. Their shadows are part of
      // the wall texture while pipes, clothes racks and AC boxes have depth.
      const step=h/10,bays=Math.round(w/2.05);
      for(let j=1;j<10;j++){
        cube(g,0,j*step,.107,w,.083,.27,0xecd9bb);
        cube(g,0,j*step-.08,.076,w,.064,.17,0x657887);
      }
      for(let i=0;i<bays;i++){
        const x=((i+.5)/bays-.5)*w;
        if(i%3===0){
          cube(g,x-.74,h/2,.207,.083,h,.081,0xe0ccb8);
          for(let j=1;j<10;j+=3)cube(g,x-.74,step*j,.21,.112,.22,.104,0x758b95);
        }
        const y=(1+Math.floor(rand()*5))*step+.35;
        if(i%2){
          band(g,x,y,.425,.75,.45,.46,0xc4d1cb);
          cube(g,x,y,.664,.59,.28,.018,0x4b6871);
          for(let j=-2;j<=2;j++)cube(g,x,y+.056*j,.68,.61,.022,.02,0xb8c6c8);
        }else{
          const a=band(g,x,y+.92,.42,1.6,.073,.69,i%4?0x169688:0xd96b50);
          a.rotation.x=.23;
          cube(g,x,y+.61,.52,1.56,.058,.055,metal);
          for(let j=-1;j<=1;j++)band(g,x+.36*j,y+.38,.51,.27,.47+rand()*.24,.045,[0x90cbe2,0xfaf4db,0xf38464][j+1]);
        }
      }
      cube(g,0,.93,.35,w,1.91,.68,0x344d50);
      cube(g,0,1.99,.68,w,.18,1.57,0xe5dbbd);
      for(let i=0;i<bays;i++){
        const x=(i/bays-.5)*w;
        band(g,x,.91,.93,.25,1.96,.49,0xc4c6ac);
        cube(g,x+.99,1.76,.77,1.57,.085,.056,0xdab98e);
        if(i%3===1)plant(g,x+.92,0,1.55,1.6,true);
      }
    }
    const shopGlass=new Map();
    function shop(g,x,variant){
      const v=variant%6;
      if(!shopGlass.has(v)){
        const c=surface(672,208);
        const light=["#ffb84a","#ec624a","#f6cc95","#57deda","#ff78b7","#95e3b7"][v];
        gradient(c,0,208,[[0,"#281727"],[.18,light],[.69,"#894e39"],[1,"#1c2431"]]);
        for(let j=0;j<24;j++){
          const a=j*28;
          rect(c,a,34,18,62,"#241f2f9c");
          for(let n=0;n<4;n++){
            rect(c,a+3,36+n*11,12,3,n%2?"#ffc75b":"#fff1bf");
            const y=106+n*18;
            rect(c,a+rand()*5,y,10+rand()*12,13,rand()>.47?light:"#df8a59");
            rect(c,a,y+14,28,3,"#281f27");
          }
        }
        for(let j=0;j<7;j++){
          rect(c,j*96,11,88,7,"#fffada");
          glow(c,j*96+41,14,48,light);
          rect(c,j*96,0,6,208,"#172335");
          rect(c,j*96+6,0,2,208,"#b4bdb8");
          rect(c,j*96,16,96,192,j%2?"#0b172847":"#5286a43b");
          if(j===2||j===5){
            rect(c,j*96+21,72,54,70,"#fff1c5");rect(c,j*96+24,75,48,31,light);
            text(c,["茶","辣","包","麵","冰","涼"][v],j*96+48,91,28,"#482034",38);
            for(let n=0;n<4;n++)rect(c,j*96+27,111+n*7,41,2,"#84554d");
          }
        }
        shopGlass.set(v,skin(c));
      }
      sheet(g,x,1.32,1.163,6.82,2.23,shopGlass.get(v));
      for(const s of [-1,1]){
        cube(g,x+s*3.46,1.42,1.28,.157,2.86,.48,metal);
        cube(g,x+s*1.15,1.26,1.19,.057,2.4,.137,ink);
      }
      cube(g,x,2.474,1.45,6.84,.076,.51,cream);
      cube(g,x,.147,1.42,7.04,.22,.68,0x887766);
      for(let j=0;j<3;j++){
        const u=x+(j-1)*2.28;
        cube(g,u,4.08,.78,2.2,.144,1.67,0x425864);
        if((v+j)%2){
          cube(g,u,4.53,.44,1.12,.7,.77,0x9e998e);
          cube(g,u,4.51,.849,1,.56,.06,0x253445);
          for(let n=-2;n<=2;n++)cube(g,u,4.51+n*.096,.89,.95,.036,.023,metal);
        }
      }
    }
    function produce(g,x){
      for(let i=-2;i<=2;i++){
        const u=x+i*1.14;
        band(g,u,1.236,3.31,1.02,.21,.82,i%2?0xb46a35:0x477657);
        for(const s of [-1,1])cube(g,u+s*.5,1.361,3.31,.047,.19,.88,0xd8b785);
        for(let j=0;j<3;j++){
          const color=[0xf39838,0xecc445,0xb64c39,0x8fbe49][(i+j+2)%4];
          const b=kit.obj(fruit,kit.mat(color),u+(j-1)*.29,1.424+rand()*.081,3.45,g);
          b.scale.set(.17,.145,.195);
        }
        cube(g,u,1.585,3.756,.42,.22,.036,0xfff2ca);
        for(let k=-1;k<=1;k++)cube(g,u+k*.09,1.585,3.781,.053,.093,.027,0xb44138);
      }
    }
    const fruit=new T.IcosahedronGeometry(1,0);
    function transit(g,type,w,h,d){
      const ferry=type==="ferry",taxi=type==="taxi",tram=type==="tram",train=type==="train";
      for(const s of [-1,1]){
        const z=s*(d*.5+.109);
        if(!train&&!taxi){
          for(const y of [.41,.8]){
            cube(g,0,y*h+.03,z,w,.037,.033,0xc3d0c2);
            cube(g,0,y*h+h*.107,z,w,.048,.08,ink);
          }
        }
        if(ferry){
          cube(g,0,2.03,z,w+.18,.12,.31,cream);
          cube(g,0,2.6,z+.12*s,w,.048,.05,cream);
          for(let j=-8;j<=8;j++)cube(g,j*.61,2.28,z+.12*s,.043,.57,.043,cream);
          for(const x of [-3.7,-1.8,1.78,3.66]){
            const ring=kit.obj(lifebuoy,mat(0xe8693b),x,2.38,z+.15*s,g);
            if(s<0)ring.rotation.y=Math.PI;
          }
        }else if(train){
          cube(g,0,2.54,z,w,.151,.061,0xb92e3c);
          cube(g,0,.42,z,w,.153,.075,0x4c636e);
          cube(g,0,3.19,z,w,.092,.13,ink);
          for(let j=-1;j<=1;j++){
            cube(g,4.1*j,.98,z+.048*s,.043,1.79,.036,ink);
            cube(g,4.1*j,2.81,z+.04*s,.36,.091,.053,0x80e9bd);
          }
        }else if(taxi){
          for(let j=-1;j<=1;j++)cube(g,j*1.21,.99,z-.038*s,.083,.49,.043,0xd23e37);
          cube(g,0,.71,z,w*.85,.07,.067,cream);
        }else{
          const spot=tram?-1.78:1.43;
          cube(g,spot,1.26,z,1.18,2.31,.062,ink);
          for(const k of [-1,1])cube(g,spot+k*.272,1.34,z+.042*s,.49,1.81,.092,0x476b76);
          for(let j=0;j<3;j++)cube(g,-w*.45,.71+j*.121,z,.41,.045,.07,ink);
          cube(g,0,.43,z,w,.082,.074,cream);
        }
        if(!ferry&&!train)for(const u of [-1,1]){
          const tyre=kit.cyl(u*w*.325,.34,s*(d*.49+.151),.218,.218,.05,mat(metal),14,g);
          tyre.rotation.x=Math.PI/2;cube(g,u*w*.325,.34,s*(d*.49+.183),.164,.16,.035,ink);
        }
      }
      if(!taxi&&!ferry){
        for(const x of [-.34,.12])cube(g,x*w,h+.028,0,1.47,.195,1.3,metal);
        cube(g,w*.5+.123,h*.84,0,.083,.29,1.31,ink);
        for(let j=-5;j<=5;j++)cube(g,w*.5+.17,h*.84,j*.099,.036,.116,.058,warm);
      }
    }
    const lifebuoy=new T.TorusGeometry(.19,.044,6,22);

    function station(){
      // Tie the end walls to the roof. The original signs ended below it,
      // revealing sky between the station shell and ceiling.
      for(const s of [-1,1]){
        const g=section(-s*16.41,0,0,s*Math.PI/2);
        cube(g,0,3.2,0,28.1,8.6,.68,0x18324a);
        cube(g,0,6.36,.39,26.1,1.12,.16,0x1f4a66);
        for(let n=0;n<6;n++)cube(g,0,5.99+n*.145,.54,25,.066,.13,metal);
        for(const x of [-6.01,6.01]){
          cube(g,x,3.11,.65,.62,7.59,1.21,0x264861);
          cube(g,x,2.26,1.316,.47,3.62,.085,0x5e8fac);
        }
        for(let j=-2;j<=2;j++){
          const x=j*1.1;
          cube(g,x,1.29,2.08,.45,.102,.52,0xbdd1d5);
          cube(g,x,.92,2.41,.35,.23,.084,ink);
          cube(g,x,.92,2.462,.17,.114,.038,0x7bf097);
          cube(g,x,.62,2.4,.022,.33,.013,0xcadade);
        }
        const row=section(0,0,-s*8.4,s===1?0:Math.PI);
        for(let j=-23;j<=23;j++)cube(row,j*.72,-.69,-1.06,.285,.22,2.55,0x434951);
        for(const x of [-12,-4,4,12]){
          for(const y of [.31,2.99,5.82]){
            cube(row,x,y,1.7,.891,.132,.881,metal);
            cube(row,x,y+.082,1.7,.93,.061,.893,ink);
          }
          cube(row,x,1.84,2.073,.6,2.09,.056,0x193854);
          for(let j=0;j<7;j++)cube(row,x,1.06+j*.26,2.113,.44,.026,.066,j%2===1?cyan:cream);
          cube(row,x,6.2,1.7,1.27,.34,1.2,0x40556b);
        }
        cube(row,0,5.61,-2.94,34,.47,.22,0x1d3042);
        for(let j=-3;j<=3;j++){
          cube(row,j*5,5.58,-2.73,4.72,.106,.083,cyan);
          cube(row,j*5,6.47,3.47,.09,1.39,.09,ink);
        }
        sign(row,6.71,4.89,3.46,4.43,.77,"金鐘　•　2 號月台","ADMIRALTY   PLATFORM   2","#113148","#d4f8ff");
      }
      for(const x of [-13,-6,1,8,15]){
        cube(city,x,6.45,0,.34,.51,24,0x354e63);
        for(const s of [-1,1]){
          bar(city,x,6.14,5*s,x,4.9,7.42*s,.19,metal);
          cube(city,x+.16,6.14,3.46*s,.06,.09,5.52,0xc9effb);
        }
      }
    }
    function freight(){
      for(let k=0;k<14;k++){
        const a=k*2*Math.PI/14,r=28+rand()*5,g=section(Math.sin(a)*r,-2.91,-Math.cos(a)*r,-a);
        for(let j=-1;j<=1;j++){
          const height=1+(k+j+3)%3;
          for(let n=0;n<height;n++){
            const p=containers[(k+j+n+3)%4];
            cube(g,4.38*j,n*1.73+.85,0,4.32,1.7,2.33,p);
          }
        }
        if(k%3===1){
          for(const s of [-1,1]){
            bar(g,s*3.6,0,0,s*1.92,10,0,.34,0xc4583a);
            bar(g,s*1.92,10,0,0,13.3,0,.176,0xe7b59b);
            bar(g,0,13.3,0,s*8,10,0,.053,0xa58083);
          }
          cube(g,0,10,0,16.9,.37,.63,0xe27e45);
          cube(g,1.2,9.24,0,1.33,.93,1.19,warm);
        }
      }
    }
    const containers=[];
    function container(color,n){
      const c=surface(512,192);
      rect(c,0,0,512,192,"#"+color.toString(16));
      for(let j=0;j<24;j++){
        const x=j*21.2;
        rect(c,x,8,8,175,"#0e20276d");rect(c,x+8,8,3,175,"#fec5779b");
      }
      for(let j=0;j<920;j++){
        rect(c,rand()*512,rand()*192,rand()*4,rand()*2.3,"#ffe8bb47");
      }
      rect(c,11,14,188,44,"#12394ec0");text(c,["KTC","VICTORIA","KWAI TSING","HKG"][n],103,37,28,"#e2ded5",171);
      rect(c,430,78,58,40,"#d5ba7b");text(c,"22G1",459,98,17,"#19273b",54);
      rect(c,0,177,512,15,"#1428387a");rect(c,0,0,512,5,"#f5c9986b");
      return skin(c);
    }
    if(id!==7)apron([0,46,45,45,47,88,124][id],[0,-.259,-.687,-.685,-.813,-4.481,-2.909][id]);
    if(id>=5)waterfront();
    if(id===7){promenade();harbourSurface();}
    if(id===6){
      for(const [j,color] of [0x994a3f,0x337493,0xc28c3e,0x406862].entries())containers.push(container(color,j));
      freight();
    }
    if(id===4)station();
    if(id===1||id===2||id===5){
      for(const s of [-1,1]){
        const row=section(0,id===1?-.259:id===2?-.677:-4.48,s*(id===1?8.85:id===2?11.36:11.63),s<0?0:Math.PI);
        for(const j of [-2,-1,1,2]){
          const x=5.33*j;
          plant(row,x,0,0,3.54,id===1);
          if(id!==1||j%2===0)decor?.tree(row,x,.24,-.02,id===1?3.9:4.96);
          if(id===1){
            for(let n=0;n<3;n++)band(row,x,.46,1.21+n*.194,2.87,.104,.174,0x976342);
            for(const dx of [-1,1])band(row,x+dx,.21,1.395,.119,.421,.62,0x526474);
          }
          if(id===5){
            band(row,x,3.5,-.63,.121,7.3,.121,metal);
            cube(row,x,7.12,.27,.091,.096,2.01,metal);
            cube(row,x,7,1.1,.279,.19,.82,warm);
            flare(row,x,7,1.1,1.14,"#ffce93");
          }
        }
      }
    }
    return {estate,shop,produce,transit,containers};
  }
  globalThis.EchoStreets={build};
})();
