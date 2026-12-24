/* Local lighting, ground finishes and effects around each mission. */
(()=>{
  "use strict";
  const T=THREE,{line}=DepotArt;
  const schemes=[
    null,
    ["#ffdc91","CHOI HUNG"],
    ["#6efce1","CAUSEWAY BAY"],
    ["#ff6191","MONG KOK"],
    ["#a6ffe2","ADMIRALTY"],
    ["#80e4ff","CENTRAL"],
    ["#ffbe64","KWAI TSING"],
    ["#58dfff","VICTORIA"],
    ["#ffae60","HKU"],
    ["#8dffd0","CUHK"],
    ["#ff7860","HKUST"],
    ["#dbaaff","POLYU"],
    ["#53ddff","CITYUHK"]
  ];
  function particles(c,id,drops,w,h,t){
    const color=schemes[id][0],count=Math.min(96,Math.round(w*h/8400));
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
    const {id}=l,lamps=[],[accent,serial]=schemes[id];
    const iron=DepotMaterials.steel("#283e51",42+id),trim=DepotMaterials.steel("#657882",35+id);
    const light=mat(Number("0x"+accent.slice(1)),true);
    const lamp=(x,y,z,r=.68,color=accent)=>lamps.push({position:new T.Vector3(x,y,z),radius:r,color});
    const rects=l.platforms||[[-10.36,10.36,-5.95,6.22],[1.58,10.49,-5.77,2.50]];
    for(const [i,rect] of rects.entries()){
      const [x0,x1,z0,z1]=rect,w=x1-x0,d=z1-z0;
      const y=id===1?(i?EchoSim.H:0):l.ramp&&i?l.ramp[2]:0;
      const skin=DepotMaterials.deckSurface(rect,i,{id,accent,serial});
      const floor=obj(new T.PlaneGeometry(w-.14,d-.14),skin,(x0+x1)/2,y+(id===1&&!i?.052:id===1?.017:.029),(z0+z1)/2);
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
  globalThis.EchoStations={particles,decorate};
})();
