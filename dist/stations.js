/* Distant scenery is painted once in cylindrical coordinates. Near structures use world geometry. */
(()=>{
  "use strict";
  const T=THREE,{seeded,surface,gradient,glow,line}=DepotArt;
  const schemes=[
    null,
    ["#276195","#7eb9db","#ffefca","#49727d","#ffdc91","CHOI HUNG"],
    ["#293056","#ea7778","#ffcc80","#37465d","#6efce1","CAUSEWAY BAY"],
    ["#0e0c28","#422057","#fe647c","#28263e","#ff6191","MONG KOK"],
    ["#102138","#243554","#436579","#292e49","#a6ffe2","ADMIRALTY"],
    ["#070f26","#313165","#c97694","#152539","#80e4ff","CENTRAL"],
    ["#081c2d","#244763","#7195ab","#1c233e","#ffbe64","KWAI TSING"],
    ["#080f31","#232455","#c35184","#102945","#58dfff","VICTORIA"],
    ["#26568f","#eca477","#ffda9a","#38464f","#ffae60","HKU"],
    ["#1a6884","#72c1be","#ffedb4","#265764","#8dffd0","CUHK"],
    ["#164e97","#4eade1","#d0eeff","#215c78","#ff7860","HKUST"],
    ["#2b2458","#c06493","#ffb97e","#352544","#dbaaff","POLYU"],
    ["#09183c","#203474","#6a78c8","#22294f","#53ddff","CITYUHK"]
  ];
  function horizon(id,lighting=DepotArt.campusLighting(id)){
    if(lighting&&globalThis.EchoVista?.ready)return EchoVista.bake(id,lighting);
    const [zenith,mid,edge]=lighting?.sky??schemes[id];
    const [,,,floor,light]=schemes[id];
    const w=5120,h=720,c=surface(w,h),rand=seeded(123*id),lights=[];
    gradient(c,0,h,[[0,zenith],[.65,mid],[1,edge]]);
    const ridges=globalThis.EchoHills?.paint(c,w,h,id,lighting);
    const day=lighting?lighting.time<=12:id<=2;
    function dot(x,y,color,r=10){
      glow(c,x,y,r,color);c.fillStyle="#fff9e4";c.fillRect(x-1,y-1,2,2);lights.push({x,y,color});
    }
    if(!ridges&&(day||lighting?.time===18)){
      for(let k=0;k<88;k++){
        const x=rand()*w,y=120+rand()*410;
        const fog=c.createRadialGradient(x,y,2,x,y,165);
        fog.addColorStop(0,"#fff7de58");fog.addColorStop(1,"#fff7ed00");
        c.fillStyle=fog;c.fillRect(x-165,y-165,330,330);
      }
    }else if(!day&&lighting?.time!==18)for(let k=0;k<1300;k++){
      c.fillStyle="#b0d7ff80";c.fillRect(rand()*w,rand()*h,rand()*1.7,1.3);
    }
    const sun=lighting?w*(1+Math.atan2(lighting.from[0],-lighting.from[2])/(2*Math.PI))%w:id===1?w-210:883;
    const elevation=lighting?({6:426,12:144,18:421,21:365})[lighting.time]:419;
    const warm=day||lighting?.time===18;
    glow(c,sun,elevation,lighting&&warm?264:132,warm?"#fff2ac":"#adbdff");
    c.fillStyle=warm?"#fff6cc":"#f3f6ff";c.beginPath();c.arc(sun,elevation,warm?28:20,0,Math.PI*2);c.fill();
    // Two ridgelines sit behind the densely lit waterfront.
    if(!ridges)for(let i=0;i<2;i++)for(let x=0;x<w;x+=2){
      const a=x*2*Math.PI/w;
      const ridge=145+54*Math.sin(a*7+i)+34*Math.cos(17*a)+11*Math.sin(48*a)+rand()*6;
      c.fillStyle=lighting?lighting.ridges[i]:day?["#729da1","#557d83"][i]:["#37335a","#252d4a"][i];
      c.fillRect(x,h-ridge+i*47,2,ridge);
    }
    if((!lighting||!ridges)&&id!==9&&id!==10)for(let i=0;i<2;i++)for(let x=-12;x<w;){
      const width=13+rand()*40,high=(i?24:52)+rand()**2*117;
      const y=h-high;
      c.fillStyle=day?["#7d97a9","#517088"][i]:["#25314e","#111f3d"][i];c.fillRect(x,y,width,high);
      c.fillStyle=day?"#abc7d3":"#293361";c.fillRect(x,y,width*.24,high);
      if(id===11||id===12){
        // Recessed plant rooms, stepped roofs and antenna masts on the distant blocks.
        const step=4+rand()*10;
        c.fillStyle=day?"#66899f":i?"#111f3d":"#25314e";
        c.fillRect(x+width*.13,y-step,width*.68,step);
        if(width>26)c.fillRect(x+width*.29,y-step-4,width*.35,5);
        if(high>96){
          c.fillRect(x+width*.42,y-step-18,1.5,18);
          dot(x+width*.42,y-step-18,"#ffa799",4);
        }
      }
      const color=rand()<.55?"#86defa":"#ffbe81";
      for(let u=x+3;u<x+width-3;u+=5)for(let v=y+4;v<h;v+=6){
        if(rand()<.46)continue;
        c.fillStyle=day?"#426383":rand()<.2?"#ffe5b0":color+"a6";c.fillRect(u,v,3,2);
      }
      if(!day&&rand()<.39){
        c.fillStyle=rand()<.5?"#fc6d9a":"#76dbff";c.fillRect(x,y,width,2);
        if(rand()<.4)c.fillRect(x+width-2,y,1,high);
        glow(c,x+width/2,y,20,"#c873ff");
      }
      x+=width+rand()*7;
    }
    // The curved crown, cross-braced spires and round light bands read in silhouette.
    if(id===5||id===7){
      for(let sector=0;sector<3;sector++){
        const base=sector*1706+5;
        for(const [kind,dx,width,rise] of [[0,5,96,282],[1,444,77,264],[2,741,75,211],[2,1315,61,235]]){
          const x=base+dx,y=h-rise;
          const g=c.createLinearGradient(x,0,x+width,0);
          for(const [s,v] of [[0,"#142143"],[.43,"#306287"],[.45,"#202346"],[1,"#122443"]])g.addColorStop(s,v);
          c.fillStyle=g;c.fillRect(x,y,width,rise);
          for(let j=y+6;j<h-5;j+=5)for(let k=x+4;k<x+width-3;k+=5){
            c.fillStyle=rand()<.48?"#9de4ffb8":"#ffdb938c";
            if(rand()<.76)c.fillRect(k,j,3,1.6);
          }
          if(kind===1){
            const t=rise/3;
            for(let j=0;j<3;j++){
              line(c,x,y+j*t,x+width,y+(j+1)*t,2,"#89eaff");
              line(c,x+width,y+j*t,x,y+(j+1)*t,2,"#e1eaff");
            }
            for(const k of [0,9,width])line(c,x+k,h,x+k,y-(k===width?0:49),2,"#d6f8ff");
            dot(x,y-49,"#ff5868",11);
          }else if(kind===0){
            for(let k=0;k<=width;k+=4){
              const tip=y-19-15*Math.sin(k*Math.PI/width);
              line(c,x+k,h-4,x+k,tip,1,"#84deff84");
              line(c,x+k,y+14,x+k,tip,2.6,"#94f6ff");
            }
            glow(c,x+width/2,y-12,72,"#51ebff");
          }else{
            for(let j=0;j<4;j++)line(c,x,y+j*4,x+width,y+j*4,2,"#ff6cbc");
            line(c,x+width/2,y,x+width/2,y-34,2,"#f0c8cc");
            dot(x+width/2,y-34,"#ff839e",13);
          }
        }
        for(let j=0;j<6;j++)line(c,base+723,h-96,base+390+j*135,h-420,3,"#60e1ff26");
      }
    }
    if(!lighting||(!ridges&&lighting.lamps>.7))for(let x=0;x<w;x+=13+rand()*41)dot(x,h-6-rand()*12,rand()<.5?light:"#ffc874",6+rand()*18);
    const low=surface(1024,512);
    if(lighting){
      // The campus horizon ends in wooded foothills. The actual shoreline
      // is local world geometry, so rotating the camera never rotates a sea.
      gradient(low,0,512,[[0,lighting.ridges[1]],[.16,lighting.land],[1,"#112335"]]);
      if(!ridges)for(let j=0;j<3;j++){
        c.fillStyle=j===2?lighting.land:lighting.ridges[1];
        for(let x=0;x<w;x+=3){
          const y=h-38+17*j-18*Math.cos(x*.019+j)-rand()*8;
          c.fillRect(x,y,4,78);
        }
      }
    }else gradient(low,0,512,[[0,floor],[.21,mid],[1,zenith]]);
    if(!lighting)for(let i=0;i<15000;i++){
      const x=rand()*1024,y=rand()*512;
      low.fillStyle=rand()<.6?"#030f2948":light+"20";
      low.fillRect(x,y,rand()*24,.5+rand()*1.5);
    }
    return {panorama:{width:w,height:h,pixels:c.getImageData(0,0,w,h).data,lights},water:low.canvas};
  }
  function particles(c,id,drops,w,h,t){
    const color=schemes[id][4],count=Math.min(96,Math.round(w*h/8400));
    for(let i=0;i<count;i++){
      const [x,y,f]=drops[i],v=(y+t*(.024+.055*f))%1;
      const sx=((x+1+.013*Math.sin(t*.75+i)+t*.007)%1)*w,sy=(id===3||id===2?1-v:v)*h;
      c.fillStyle=color+"70";c.globalAlpha=Math.sin(v*Math.PI)*.64;
      if(id===2)line(c,sx,sy,sx-.76,sy+f*3,1,color+"90");
      else c.fillRect(sx,sy,.5+f*1.4,.6+f);
    }
    c.globalAlpha=1;
  }
  function decorate(kit){
    const {live,obj,mat,box,cyl,level:l}=kit;
    const {id}=l,lamps=[],[,,,tone,accent,serial]=schemes[id];
    const iron=DepotMaterials.steel("#283e51",42+id),trim=DepotMaterials.steel("#657882",35+id);
    const light=mat(Number("0x"+accent.slice(1)),true);
    const lamp=(x,y,z,r=.68,color=accent)=>lamps.push({position:new T.Vector3(x,y,z),radius:r,color});
    const rects=l.platforms||[[-10.36,10.36,-5.95,6.22],[1.58,10.49,-5.77,2.50]];
    for(const [i,rect] of rects.entries()){
      const [x0,x1,z0,z1]=rect,w=x1-x0,d=z1-z0;
      const y=id===1?(i?EchoSim.H:0):l.ramp&&i?l.ramp[2]:0;
      const skin=DepotMaterials.deckSurface(rect,i,{id,tone,accent,serial});
      const floor=obj(new T.PlaneGeometry(w-.14,d-.14),skin,(x0+x1)/2,y+(id===1&&!i?.052:id===1?.012:.017),(z0+z1)/2);
      floor.rotation.x=-Math.PI/2;floor.castShadow=false;
      for(const z of [z0+.18,z1-.18])for(const x of [x0+.29,x1-.29]){
        box(x,y+.055,z,.297,.066,.104,iron);box(x,y+.09,z,.20,.015,.073,light);
        lamp(x,y+.105,z,.34);
      }
      if(id!==1)for(const x of [x0+.28,x1-.28]){
        const z=z0+.23;
        cyl(x,y-2.1,z,.19,.32,3.7,iron,8);cyl(x,y-1.12,z,.34,.36,.16,trim,8);
      }
    }
    const district=HongKong.build(kit,lamps);
    const key=new T.PointLight(Number("0x"+accent.slice(1)),25,9,1.7);
    key.position.set(-4.12,3.16,-2.55);live.add(key);
    for(const m of l.marks){
      if(["clear","vent","shelter","entry","lift"].includes(m.id))continue;
      const p=l.points[m.id],y=id===1?(m.id==="crane"?0:EchoSim.H):l.ramp?(id===3?EchoCampaign.rampHeight(p.x):EchoCampaign.expertAltitude(p.x)):0;
      lamp(p.x,y+.21,p.z,.56);
    }
    return {lamps,animate(game,t,camera){district(t,camera);}};
  }
  globalThis.EchoStations={horizon,particles,decorate};
})();
