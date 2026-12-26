/* Hung Hom campus, metres east and south of 114.17975 E, 22.3048 N.
   This is an exterior game model. It does not describe building interiors. */
(()=>{
  "use strict";
  const {campus,land}=PolyUGeo;
  const sites=[
    ["V","賽馬會創新樓","Innovation Tower",-82,-9,-38,-52,44],
    ["SQ","大學廣場","University Square",-26,155,-12,100,26],
    ["L","包玉剛圖書館","Pao Yue-kong Library",-26,146,2,148,13],
    ["M","李嘉誠樓","Li Ka Shing Tower",-38,131,-4,84,45],
    ["A","正門與校友閣","Main entrance",-168,218,-148,182,9],
    ["CD","紅磚庭院","South quadrangle",-54,211,-64,181,11],
    ["GH","GH 平台","GH podium",-138,95,-116,138,12],
    ["VS","邵逸夫體育館","Shaw Sports Complex",-142,77,-114,66,6],
    ["Pool","祈廉桐游泳池","Michael Clinton Swimming Pool",-124,19,-96,-8,1],
    ["VA","邵逸夫樓","Shaw Amenities Building",-38,6,-60,26,10],
    ["S","文康大樓","Communal Building",24,24,20,-20,9],
    ["JC","賽馬會綜藝館","Jockey Club Auditorium",70,15,79,-7,8],
    ["W","工業中心","Industrial Centre",57,-66,93,-82,12],
    ["Y","李兆基樓","Lee Shau Kee Building",42,-128,100,-135,18],
    ["X","X 座與北面天橋","Block X",23,-44,24,-88,8],
    ["Z","Z 座","Block Z",-9,-149,-51,-207,32],
    ["P","陳麗玲樓","Anita Chan Lai Ling Building",44,104,75,118,9],
    ["A1","紅磡站行人天橋","Hung Hom footbridge",131,148,70,137,10],
    ["D","暢運道行人天橋","Cheong Wan footbridge",-13,299,-31,235,13],
    ["ICON","大學樓與唯港薈","University House",8,403,-12,441,30]
  ].map(([code,name,en,x,z,tx,tz,h])=>({code,name,en,x,z,tx,tz,h}));
  const bridges=[
    [6.6,13,-86,-19,-171,-27,-192],
    [7.8,62,137,82.9,145.8,149.3,148.3,166,149],
    [5,-26,243,-15,266,-6,288,-28,337,-16,358,5,373,8,406]
  ];
  const va=[-74,13,-43,21,-47,37,-51,48,-80,40];
  const paths=[
    [-173,219,-95,166,-53,157,-26,146,2,149],
    [-164,221,-115,237,-59,252,-11,237],[-19,234,-3,185,-34,173,-23,121,-40,105],
    [-134,184,-112,173,-78,169,-57,118,-37,47,-21,-6,-39,-14,-80,-26],
    [-148,84,-67,102,-19,113,32,121,55,128,69,140],
    [-140,59,-103,-33,-82,-56],[-83,-5,-61,0,-28,10,27,24,50,10,80,12],
    [-83,43,-43,54,5,66,15,29,1,-3,-10,-21,9,-45,18,-82,9,-96],
    [8,107,33,76,73,94,62,134],[-13,117,22,108,40,109,55,124],
    [30,-32,44,-42,73,-40,92,-37,112,-8,108,22],
    [45,-42,65,-74,50,-97,71,-113,116,-100],
    [-72,-139,-48,-210,-33,-264]
  ];
  const raised=new Set(["N","X","Z","AG","EF","CF","GH","FJ","ST","PQ","QT","DE","HJ","GH-A","LP","QR","Hub","A-Block"]);
  const buildings=Object.entries(campus).filter(([code])=>!["V1","V2","V3","V4","M2"].includes(code));
  buildings.push(["VA",[5,va]]);
  const cores=new Set("A B C D E F G H J P Q R S T U".split(" "));
  function inside(x,z,p){
    let yes=false;
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const a=p[i],b=p[i+1],c=p[j],d=p[j+1];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;
    }
    return yes;
  }
  function dist2(x,z,a,b,c,d){
    const u=c-a,v=d-b;
    const f=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
    return (x-a-u*f)**2+(z-b-v*f)**2;
  }
  function along(x,z,path,r){
    for(let i=2;i<path.length;i+=2)if(dist2(x,z,path[i-2],path[i-1],path[i],path[i+1])<r*r)return true;
    return false;
  }
  const decks=[land.main,land.north,land.annex];
  const links=bridges.map(([w,...path])=>({path,r:w*.5-.45}));
  function within(x,z){
    return decks.some(p=>inside(x,z,p))||links.some(l=>along(x,z,l.path,l.r));
  }
  function bounds(p){
    let x=0,z=0,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let i=0;i<p.length;i+=2){
      x+=p[i];z+=p[i+1];minX=Math.min(minX,p[i]);maxX=Math.max(maxX,p[i]);
      minZ=Math.min(minZ,p[i+1]);maxZ=Math.max(maxZ,p[i+1]);
    }
    return {x:x*2/p.length,z:z*2/p.length,minX,maxX,minZ,maxZ};
  }
  const walls=buildings.filter(([id])=>!raised.has(id)).map(([id,[,p]])=>({id,p,...bounds(p)}));
  function free(x,z,r=.48){
    if(!within(x,z))return false;
    for(const b of walls){
      if(x<b.minX-r||x>b.maxX+r||z<b.minZ-r||z>b.maxZ+r)continue;
      const p=b.p,n=p.length;
      if(inside(x,z,p)||along(x,z,p,r)||dist2(x,z,p[n-2],p[n-1],p[0],p[1])<r*r)return false;
    }
    return true;
  }
  function walk(p,dx,dz,clear=free){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
    for(let i=0;i<n;i++){
      if(clear(p.x+dx/n,p.z))p.x+=dx/n;
      if(clear(p.x,p.z+dz/n))p.z+=dz/n;
    }
  }
  function target(site){
    return {x:site.x,z:site.z,yaw:Math.atan2(site.tx-site.x,site.z-site.tz),
      pitch:Math.atan2(site.h-1.68,Math.hypot(site.tx-site.x,site.z-site.tz))*.65};
  }
  globalThis.PolyUPlan={sites,paths,decks,bridges,buildings,raised,cores,bounds,inside,along,free,within,walk,target};
})();
