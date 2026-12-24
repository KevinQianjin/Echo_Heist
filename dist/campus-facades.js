/* Campus architecture. Local +Z faces the courtyard. All masonry UVs are
   in metres, including the inside of openings. No image downloads. */
(()=>{
  "use strict";
  const T=THREE,{seeded,surface,gradient,glow}=DepotArt,pi=Math.PI;
  function campusFacades(k){
    const {mat,box,obj}=k;
    // Per-scene cache. WarehouseView disposes these along with the other maps.
    const materials=new Map(),profiles=new Map();
    function finish(name,c,bump){
      const map=new T.CanvasTexture(c.canvas);
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.userData.prefilter=true;
      const m=new T.MeshStandardMaterial({map,roughness:.88});
      if(bump){
        m.bumpMap=new T.CanvasTexture(bump.canvas);m.bumpMap.anisotropy=4;
        m.bumpScale=.012;
      }
      m.name=name;materials.set(name,m);return m;
    }
    // A stretcher bond, granite ashlar and thin precast panels. Use a single
    // height field for the dry joints instead of geometry per brick.
    function masonry(type){
      const tile=k.detail?.stone(type);
      if(tile)return tile;
      if(materials.has(type))return materials.get(type);
      const brick=type==="brick",sand=type==="sandstone";
      const [nx,ny,bw,bh,colors,joint]=brick?[16,32,36,15,
        ["#ad4933","#c96042","#b94e35","#9e402b","#c05339","#b15139","#cf6d4b","#af543c"],"#dcab86"]:
        sand?[6,12,80,32,["#ceb59d","#e3cbb0","#dbc1a6","#d5bba1"],"#978275"]:
        [5,8,88,48,["#e3e6ed","#dce1e6","#e0e3e9","#e6e9ec"],"#a4aebc"];
      const w=nx*bw,h=ny*bh,c=surface(w,h),b=surface(w,h),rand=seeded(2374+nx);
      c.fillStyle=joint;c.fillRect(0,0,w,h);b.fillStyle="#222";b.fillRect(0,0,w,h);
      for(let j=0;j<ny;j++)for(let a=0;a<=nx;a++){
        const x=(a-(brick||sand?j%2*.5:0))*bw,y=j*bh;
        c.fillStyle=colors[Math.floor(rand()*colors.length)];c.fillRect(x+1,y+1,bw-1,bh-1);
        c.fillStyle=brick?"#60251580":"#665e5228";c.fillRect(x+1,y+bh-2,bw-1,2);c.fillRect(x+1,y+1,1,bh-1);
        c.fillStyle="#fff4cd65";c.fillRect(x+2,y+1,bw-3,1);
        b.fillStyle="#aaa";b.fillRect(x+1,y+1,bw-1,bh-1);
        b.fillStyle="#eee";b.fillRect(x+2,y+2,bw-3,bh-3);
        for(let r=0;r<7;r++){
          c.fillStyle=rand()>.45?"#ffedd11c":"#4c302322";
          c.fillRect(x+rand()*bw,y+rand()*bh,rand()*bw*.38,rand()*2);
        }
      }
      const pixels=c.getImageData(0,0,w,h),v=pixels.data;
      for(let j=0;j<v.length;j+=4){
        const a=(rand()-.5)*(brick?26:10);
        v[j]+=a;v[j+1]+=a;v[j+2]+=a;
      }
      c.putImageData(pixels,0,0);
      gradient(c,0,h,[[0,"#2010216b"],[.07,"#20102117"],[.28,"#20102100"],[.85,"#20102100"],[1,"#17101c38"]]);
      return finish(type,c,b);
    }
    function block(x,y,z,w,h,d,m,parent){
      // Crop a common sheet on each face. This keeps the course height
      // stable even on a narrow return or a very shallow stair riser.
      const key=m.name+" "+[w,h,d].join(",");
      if(!profiles.has(key)){
        const g=new T.BoxGeometry(w,h,d),{uv,normal:n}=g.attributes;
        const brick=m.name==="brick";
        for(let j=0;j<uv.count;j++){
          const u=Math.min(1,(n.getX(j)?d:w)/(brick?4.8:7.8));
          const v=Math.min(1,(n.getY(j)?d:h)/(brick?4:6));
          uv.setXY(j,.5+(uv.getX(j)-.5)*u,.5+(uv.getY(j)-.5)*v);
        }
        profiles.set(key,g);
      }
      return obj(profiles.get(key),m,x,y,z,parent);
    }
    // A glazed bay includes the reveals' ambient shadow and fine glazing
    // bars. The outer sill, lintel and jambs are separate solids.
    function glazing(type){
      if(materials.has(type))return materials.get(type);
      const heritage=type==="oak"||type==="sash",warm=type==="oak"||type==="lobby";
      const w=256,h=heritage?384:160,c=surface(w,h);
      gradient(c,0,h,warm?
        [[0,"#432420"],[.16,"#95533b"],[.35,"#ffce7e"],[.62,"#b47745"],[.84,"#72412f"],[1,"#352839"]]:
        [[0,"#18263a"],[.16,"#437696"],[.42,"#86b8cc"],[.55,"#42718a"],[.56,"#284356"],[1,"#132538"]]);
      const rand=seeded(773),afterDark=k.lighting.lamps>.7;
      if(afterDark){
        // Rooms behind the mullions, with a few windows left unlit.
        const cols=heritage?4:6,wide=w/cols;
        for(let j=0;j<cols;j++){
          const x=j*wide;
          if(!warm&&(j+type.length)%3===0)continue;
          c.fillStyle=warm?"#ffb44f80":"#fdae525c";
          c.fillRect(x,h*.12,wide,h*.64);
          c.fillStyle=heritage?"#ffdb91cf":"#fff1bdcf";
          c.fillRect(x+4,h*.22,wide-8,4);
          c.fillRect(x+4,h*.53,wide-8,2);
        }
      }
      for(let j=0;j<16;j++){
        const y=(.45+rand()*.27)*h;
        c.fillStyle=warm?"#622b244d":"#0c23397d";c.fillRect(j*16,y,17,h-y);
        c.fillStyle="#ffdf9c97";c.fillRect(j*16+4,y+12,6,3);
      }
      c.fillStyle="#d3f6ff21";c.beginPath();c.moveTo(0,h*.57);c.lineTo(w,h*.08);c.lineTo(w,h*.21);c.lineTo(0,h*.7);c.fill();
      gradient(c,0,h,[[0,"#0b0c21c9"],[.25,"#0b0c2100"],[.88,"#0b0c210a"],[1,"#080b1e9a"]]);
      const wood=type==="oak",base=wood?"#592d22":heritage?"#f0dec1":"#19334b";
      const bar=(x,y,a,b)=>{
        c.fillStyle="#0c122985";c.fillRect(x-2,y-2,a+5,b+7);
        c.fillStyle=base;c.fillRect(x,y,a,b);
        c.fillStyle=wood?"#d4935a":"#e1eef391";c.fillRect(x,y,a>b?a:1,a>b?1:b);
      };
      if(wood){
        for(const x of [7,135]){
          c.fillStyle="#52291e";c.fillRect(x,236,114,148);
          for(const y of [247,312]){
            c.strokeStyle="#ba7048";c.lineWidth=3;c.strokeRect(x+12,y,90,53);
            c.fillStyle="#381d1a";c.fillRect(x+17,y+4,80,44);
          }
          glow(c,x+53,127,56,"#ffcf6b");
        }
      }
      const cols=heritage?4:6,rows=heritage?5:2;
      for(let j=1;j<cols;j++)bar(w*j/cols-2,0,4,wood?238:h);
      for(let j=1;j<rows;j++)bar(0,(wood?238:h)*j/rows,w,heritage?4:3);
      if(heritage){
        bar(0,0,11,h);bar(245,0,11,h);bar(121,0,14,h);
        bar(0,0,w,12);bar(0,h-12,w,12);bar(0,76,w,11);
        if(wood){
          bar(0,233,w,13);c.fillStyle="#f6c565";
          for(const x of [109,143])c.fillRect(x,209,5,45);
        }
      }
      const m=finish(type,c);m.roughness=.32;m.emissiveMap=m.map;m.emissive.setHex(warm?0xb2a289:0x586f85);
      m.emissiveIntensity=afterDark?1.62:.48;
      if(!wood){m.metalness=.39;m.roughness=.174;m.envMapIntensity=1.38}
      return m;
    }
    function solid(name,path,depth,span,rise){
      // Reuse the same arch geometry for a whole row of bays.
      if(profiles.has(name))return profiles.get(name);
      const shape=new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
      if(span){
        const {uv,position:v,normal:n}=g.attributes;
        for(let j=0;j<v.count;j++){
          const x=Math.abs(n.getZ(j))>.5?v.getX(j)+span/2:v.getZ(j);
          uv.setXY(j,x/Math.max(4.8,span),1-(rise-v.getY(j))/4);
        }
      }
      profiles.set(name,g);return g;
    }
    function archRow(parent,count,span,z,base=0){
      const r=span*.352,spring=1.95,h=3.19,depth=.53;
      const arc=(radius,reverse=false)=>Array.from({length:21},(_,j)=>{
        const a=pi*(reverse?20-j:j)/20;
        return [Math.cos(a)*radius,spring+Math.sin(a)*radius];
      });
      const front=solid("bay"+span,[[-span/2,0],[-r,0],...arc(r,true),[r,0],[span/2,0],
        [span/2,h],[-span/2,h]],depth,span,h);
      const trim=solid("trim"+span,[...arc(r-.025),...arc(r+.118,true)],.14);
      const key=solid("key",[[-.078,-.052],[.078,-.052],[.135,.205],[-.135,.205]],.19);
      const cream=mat(0xf4e3c7),tan=mat(0xc4a285),brick=masonry("brick");
      for(let j=0;j<count;j++){
        const x=span*(j-(count-1)/2);
        obj(front,brick,x,base,z-depth,parent);
        obj(trim,cream,x,base,z-.043,parent);
        obj(key,tan,x,base+spring+r,z-.018,parent);
      }
      for(let j=0;j<=count;j++){
        const x=span*(j-count/2),width=span-2*r;
        box(x,base+.14,z-.21,width+.17,.28,.81,tan,parent);
        box(x,base+.315,z-.24,width+.09,.075,.73,cream,parent);
        box(x,base+spring-.087,z-.245,width+.145,.17,.79,cream,parent);
        box(x,base+spring-.207,z-.23,width+.041,.07,.65,tan,parent);
      }
    }
    return {masonry,glazing,solid,archRow,block};
  }
  globalThis.campusFacades=campusFacades;
})();
