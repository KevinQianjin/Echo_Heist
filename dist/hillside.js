/* The distant ridge is sampled in azimuth. Nearby housing, roof structures and
   trees are fixed to the world, so they shift against it as the camera moves. */
(()=>{
  "use strict";
  const T=THREE,{seeded,surface,gradient}=DepotArt;
  const landscape={
    art:null,vistas:null,
    hasCampus(id){return id>=8&&id<=12&&(this.vistas?.naturalWidth??this.vistas?.width??0)>0},
    get ready(){return (this.art?.naturalWidth??this.art?.width??0)>0},
    paint,surround
  };
  if(typeof Image!=="undefined"){
    landscape.art=new Image();
    landscape.art.src="assets/ridges.webp";
    landscape.vistas=new Image();
    landscape.vistas.src="assets/vistas.webp";
  }
  // Colour grading is done once per backdrop. Keep the clouds' local contrast
  // while matching their highlights to the directional light of the scene.
  function paint(c,w,h,id,lighting){
    const custom=landscape.hasCampus(id);
    if(!custom&&!landscape.ready)return false;
    const time=lighting?.time??(id===1?12:id===2?18:21);
    const dx=custom?[48,0,1280,64,128][id-8]:(id*419)%Math.round(w/2);
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    // Overlap the east and west edges on the cylinder, including the wrap at 360°.
    const span=w/2,fade=164,tile=surface(span+fade,h);
    if(custom){
      // Trim a 2px guard band inside each plate. The zenith extends the sky,
      // never the coastal or urban horizon. The bay faces north at HKUST.
      const source=landscape.vistas,sw=source.width,sh=source.height/5;
      const top=Math.round(sh*(id-8))+2,depth=Math.round(sh)-5;
      const height=Math.round((span+fade)*depth/sw*[.65,.72,.85,.84,.67][id-8]),y=h-height;
      tile.drawImage(source,0,top,sw,3,0,0,span+fade,y);
      tile.drawImage(source,0,top,sw,depth,0,y,span+fade,height);
      const sky=tile.createLinearGradient(0,0,0,y+38);
      sky.addColorStop(0,"#3169af");sky.addColorStop(.75,"#70a4d6");
      sky.addColorStop(1,"#b5defa00");tile.fillStyle=sky;tile.fillRect(0,0,span+fade,y+38);
    }else tile.drawImage(landscape.art,0,0,span+fade,h);
    const edge=tile.createLinearGradient(0,0,fade,0);
    edge.addColorStop(0,"#0000");edge.addColorStop(1,"#000");
    tile.globalCompositeOperation="destination-in";
    tile.fillStyle=edge;tile.fillRect(0,0,span+fade,h);
    for(let x=-dx-span;x<w;x+=span)c.drawImage(tile.canvas,x,0);
    c.globalCompositeOperation="multiply";
    const tint={
      6:["#8d99dc","#ffd5af","#ffd3ad","#927e9a"],
      12:["#9ad3ff","#b5efff","#d0faff","#b3dedf"],
      18:["#6f609d","#ff9376","#ffad79","#6e5393"],
      21:["#0a1641","#293473","#4059a2","#293578"]
    }[time];
    gradient(c,0,h,[[0,tint[0]],[.48,tint[1]],[.655,tint[2]],[1,tint[3]]]);
    c.globalCompositeOperation="screen";
    const mist={6:"#fd946275",12:"#98f4ff33",18:"#ff563555",21:"#002a6c44"}[time];
    gradient(c,0,h,[[0,"#00000000"],[.63,mist],[.93,"#16234a12"],[1,"#10193322"]]);
    if(custom&&time===21&&(id===11||id===8||id===12)){
      const rand=seeded(100+id);
      for(let a=0;a<2;a++){
        const left=id===11?0:id===8?0:.14,wide=id===11?.76:id===8?.19:.11;
        const row=id===11?.674:id===8?.798:.816;
        for(let j=0;j<18*wide;j++){
          const x=(a+left+rand()*wide)*span;
          for(let k=0;k<13;k++)for(let r=0;r<4;r++)if(rand()<.31){
            c.fillStyle=rand()<.7?"#f6b36690":"#6fcfff90";c.fillRect(x+r*6,h*row+k*6,3,2);
          }
        }
      }
    }
    c.restore();
    return true;
  }

  // Narrow projecting window bays, recessed laundry balconies and window A/C
  // boxes are baked into three reusable elevations instead of thousands of quads.
  function facade(kit,style,rand){
    const c=surface(192,512),night=kit.lighting.time===21,lamps=kit.lighting.lamps;
    const warm=kit.lighting.time===18;
    const concrete=night?["#334963","#455773","#555873"]:
      warm?["#c9a7a1","#c8b7b4","#ac8a91"]:["#becacc","#dedad2","#b8b1aa"];
    const wall=concrete[style],shadow=night?"#1f2949":"#526377";
    c.fillStyle=wall;c.fillRect(0,0,192,512);
    for(let i=0;i<6;i++){
      const x=i*32,balcony=style===1?i%3===1:i===2||i===3;
      c.fillStyle=balcony?shadow:"#18274336";c.fillRect(x,0,balcony?32:5,512);
      c.fillStyle="#f0fff133";c.fillRect(x+5,0,3,512);
      for(let j=0;j<16;j++){
        const y=j*32;
        c.fillStyle=shadow;c.fillRect(x+6,y+4,23,19);
        const lit=rand()<lamps*.40;
        c.fillStyle=lit?(rand()<.66?"#ffe1a5":"#b6eeff"):night?"#172847":rand()<.43?"#55718c":"#385977";
        c.fillRect(x+7,y+6,21,15);
        c.fillStyle=lit?"#32486085":wall;c.fillRect(x+16,y+6,2,15);
        c.fillStyle="#0719314a";c.fillRect(x,y,32,4);c.fillRect(x+6,y+21,24,3);
        if(balcony){
          c.fillStyle=wall;c.fillRect(x,y+22,32,9);
          c.fillStyle="#edfbff99";c.fillRect(x,y+19,32,1.5);
          for(let v=2;v<32;v+=6)c.fillRect(x+v,y+20,1,3);
        }else if(rand()<.52){
          c.fillStyle=shadow;c.fillRect(x+19,y+23,10,7);
          c.fillStyle=night?"#63738b":"#edf5ed";c.fillRect(x+17,y+22,10,6);
          c.fillStyle=shadow;c.fillRect(x+20,y+24,5,3);
        }
      }
    }
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    map.userData.prefilter=true;map.anisotropy=4;
    return new T.MeshBasicMaterial({map});
  }
  function surround(kit){
    const {level,group,box,obj,mat}=kit,id=level.id;
    const rand=seeded(2018+id),root=group();root.name="campus-surroundings";
    // Leave the CUHK pavilion and the northern side of the HKUST bay open.
    const towers={
      8:[[24,-26,16],[29,-20,13],[39,-26,21],[41,-18,16],[23,25,13],[33,31,19],
         [7,34,16],[-9,-35,13],[-16,-32,16],[-28,18,14]],
      9:[[-27,29,9],[-24,35,12],[-16,35,11]],
      10:[[-21,27,12],[-13,29,14],[12,32,10],[19,34,12]],
      11:[[28,-25,17],[35,-17,16],[41,-12,14],[42,13,16],[38,17,21],[34,26,18],
          [21,25,15],[8,-27,13],[-5,-32,17],[-15,-28,20],[-29,18,17]],
      12:[[24,-27,12],[31,-26,15],[46,-23,17],[47,16,16],[40,23,19],
          [7,31,12],[-13,-27,19],[-22,27,15]]
    }[id];
    const walls=[0,1,2].map(i=>facade(kit,i,rand));
    const coping=mat(kit.lighting.time===21?0x445878:0xc3c5c4);
    for(const [n,[x,z,height]] of towers.entries()){
      const frame=group(x,-2,z,root),w=3.5+rand()*2.3,d=3.65+rand()*1.45;
      frame.rotation.y=(n%4)*.18-.25;
      box(0,height*.5,0,w,height,d,walls[n%3],frame);
      box(0,height+.11,0,w+.16,.21,d+.16,coping,frame);
      box(-w*.085,height+.48,0,w*.59,.84,d*.72,coping,frame);
      box(w*.12,height+1.07,-d*.17,w*.22,.46,d*.17,coping,frame);
      if(n%2===0)box(-w*.16,height+1.49,.23,.044,1.48,.044,coping,frame);
    }
    root.traverse(o=>{o.castShadow=o.receiveShadow=false;});
  }
  globalThis.EchoHills=landscape;
})();
