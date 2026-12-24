/* Oblique projection of a miniature harbour. Projected coordinates also anchor
   the accessible map buttons, independent of the canvas's display resolution. */
(()=>{
  "use strict";
  const positions=[null,[805,128],[840,456],[418,196],[569,521],[293,490],[156,123],[587,332],[188,232],[500,232],[812,232],[662,536],[338,536]];
  const route="M805 128 L881 214 L881 405 L840 456 L732 348 L683 348 L531 196 H418 L418 256 L503 341 L503 455 L569 521 L409 521 L378 490 H293 L190 387 L190 239 L156 205 V123 L313 280 L495 280 L547 332 H587";
  const campusRoute="M188 232 L273 281 H415 L500 232 L585 281 H727 L812 232 L906 287 V395 L662 536 L584 581 H416 L338 536";
  // Oblique park terraces. Each landmark is rendered from its in-game
  // geometry once at build time, keeping the map usable without WebGL.
  function terraces({c,fill,line,dot,shine,rnd}){
    c.fillStyle="#0c2534";c.fillRect(0,0,1000,640);
    const iso=(x,y,w,d)=>[[x-w,y],[x,y-d],[x+w,y],[x,y+d]];
    for(let j=-24;j<=22;j++){
      const a=j*51;
      line([[0,a],[1000,a+577]],"#4796a221");
      line([[0,a],[1000,a-577]],"#4796a221");
    }
    function slab(x,y,w,d,h,top){
      fill([[x-w,y],[x,y+d],[x,y+d+h],[x-w,y+h]],"#234055");
      fill([[x+w,y],[x,y+d],[x,y+d+h],[x+w,y+h]],"#112237");
      const roof=iso(x,y,w,d);fill(roof,top);line([...roof,roof[0]],"#a9e8d75e",1.3);
    }
    function pine(x,y,h){
      dot(x+3,y+1,h*.32,"#10263069");
      line([[x,y],[x,y-h*.65]],"#a5805d",1.7);
      fill([[x-h*.35,y-h*.3],[x,y-h],[x,y-h*.12]],"#418f79");
      fill([[x+h*.36,y-h*.3],[x,y-h],[x,y-h*.12]],"#215f58");
    }
    // Contours and footpaths stay below the luminous route.
    for(let band=0;band<32;band++){
      const pts=[];
      for(let x=0;x<=1010;x+=6){
        pts.push([x,band*22+13*Math.sin(x*.021+band*.28)+28*Math.sin(x*.009-band*.15)]);
      }
      line(pts,"#4c989e26",1);
    }
    for(const path of [[[175,210],[64,274],[64,373],[328,526]],[[210,60],[497,226],[793,55]],
        [[160,232],[501,429],[848,228]],[[306,538],[507,422],[700,534]]]){
      line(path,"#0b1c29",18);line(path,"#295362",14);line(path,"#8db7b6",1.3);
    }
    for(let i=0;i<5;i++){
      const [x,v]=positions[8+i],y=v-72;
      shine(x,y,213,["#ae7454","#3e8e92","#3f87bd","#b86854","#5864ac"][i]);
      slab(x,y,159,92,22,"#345866");
      slab(x,y-5,147,84,8,i===1?"#317d88":"#30635e");
      slab(x,y-10,121,68,6,["#a77561","#579489","#778e98","#89595c","#536080"][i]);
      for(const s of [-1,1]){
        line([[x+s*127,y+1],[x+s*35,y+55]],"#dfd2a3",2);
        for(let j=0;j<6;j++)pine(x+s*(133-8*j),y-4+4.9*j,13+18*rnd());
        for(let j=0;j<3;j++){
          const lx=x+s*(68+j*18),ly=y+43-j*10;
          line([[lx,ly],[lx,ly-12]],"#122e38",1.8);
          shine(lx,ly-12,12,"#ffb157");dot(lx,ly-12,2.4,"#fff6c3");
        }
      }
    }
  }
  function draw(canvas,glow,dash,campus=false){
    const activeRoute=campus?campusRoute:route;
    glow.setAttribute("d",activeRoute);dash.setAttribute("d",activeRoute);
    const scene=campus?"campus":"1";
    if(!canvas.getContext||canvas.dataset.built===scene)return;
    canvas.width=1600;canvas.height=1024;
    canvas.dataset.built=scene;
    const c=canvas.getContext("2d"),rnd=DepotArt.seeded(8711);
    const pick=values=>values[Math.floor(rnd()*values.length)];
    const w=1000,h=640;
    c.scale(canvas.width/w,canvas.height/h);
    const path=pts=>{c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);};
    const fill=(pts,color)=>{path(pts);c.closePath();c.fillStyle=color;c.fill();};
    const line=(pts,color,weight=1)=>{path(pts);c.lineWidth=weight;c.strokeStyle=color;c.stroke();};
    const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();};
    const shine=(x,y,size,col)=>DepotArt.glow(c,x,y,size,col);
    if(campus)return terraces({c,fill,line,dot,shine,rnd});
    const sea=c.createLinearGradient(0,0,840,540);
    sea.addColorStop(0,"#122f40");sea.addColorStop(.43,"#13415c");sea.addColorStop(1,"#0e2c48");
    c.fillStyle=sea;c.fillRect(0,0,w,h);
    for(let j=0;j<4200;j++){
      const x=w*rnd(),y=h*rnd();
      line([[x,y],[x+2+rnd()*16,y-1]],rnd()<.6?"#6db9d822":"#0e1e3e42",.5+rnd());
    }
    for(let i=-15;i<38;i++){
      const x=i*51;
      line([[x,0],[x+728,640]],"#8ad5fa12");line([[x,0],[x-728,640]],"#8ad5fa12");
    }
    const land=[
      [[-14,-22],[1023,-22],[1020,206],[956,225],[906,218],[869,246],[839,246],[829,220],[764,196],[715,213],[702,245],[677,261],[627,251],[601,277],[584,311],[536,323],[526,315],[481,325],[464,302],[387,308],[366,289],[307,272],[292,228],[250,205],[269,164],[251,126],[208,109],[178,132],[147,146],[128,176],[114,183],[101,169],[68,178],[60,159],[23,175],[-15,171]],
      [[-14,223],[47,218],[71,236],[123,226],[171,241],[166,267],[124,281],[127,303],[96,326],[59,320],[37,333],[-20,320]],
      [[-17,598],[105,544],[156,495],[243,460],[258,441],[329,428],[345,440],[387,432],[427,418],[496,426],[542,407],[588,415],[666,398],[711,410],[762,385],[842,368],[895,386],[913,369],[939,367],[991,333],[1031,333],[1030,662],[-22,662]]
    ];
    function inside(x,y,shape){
      let flag=false;
      for(let i=0,j=shape.length-1;i<shape.length;j=i++){
        const a=shape[i],b=shape[j];
        if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])flag=!flag;
      }
      return flag;
    }
    for(const coast of land){
      for(const n of [24,14,6])line(coast,"#36d9dd22",n);
      fill(coast.map(([x,y])=>[x,y+11]),"#061522");
      fill(coast.map(([x,y])=>[x,y+6]),"#225363");
      fill(coast,"#20445a");
      line(coast,"#71ced0",2.3);line(coast,"#a9e9cd",.71);
      c.save();path(coast);c.clip();
      for(let x=-1000;x<1900;x+=39){
        const pts=[[x,0],[x+771,640]],other=[[x,0],[x-802,640]];
        for(const road of [pts,other]){
          line(road,"#102a40",6);line(road,"#5f899875",1.4);
        }
      }
      // Triangulate peaks behind Kowloon and along the spine of Hong Kong Island.
      for(const [cx,cy,r] of [[106,4,112],[591,16,147],[798,3,92],[98,655,184],[802,668,176],[1002,565,98]]){
        for(let i=0;i<16;i++){
          const a=i*.3927,b=a+.3927,tip=[cx-8,cy-67];
          const p=t=>[cx+Math.sin(t)*r,cy+Math.cos(t)*r*.69];
          fill([tip,p(a),p(b)],pick(["#176158","#235a54","#1c504e","#164451","#26645b"]));
        }
        for(let j=0;j<110;j++){
          const x=cx+(rnd()-.5)*r*2,y=cy+(rnd()-.5)*r*1.23;
          if(Math.hypot(x-cx,(y-cy)*1.5)<r)dot(x,y,1+rnd()*4,"#529a7666");
        }
      }
      c.restore();
      for(let i=1;i<coast.length;i++){
        const [x,y]=coast[i-1],[X,Y]=coast[i],n=Math.ceil(Math.hypot(X-x,Y-y)/9);
        for(let k=0;k<n;k++){
          const u=x+(X-x)*k/n,v=y+(Y-y)*k/n;
          dot(u,v,1.13,"#ffe5a2");if(rnd()<.22)shine(u,v,11,"#ffad63");
        }
      }
    }
    const road=(pts)=>{
      line(pts,"#0a182d",11);line(pts,"#416573",7);line(pts,"#ffe58baa",1.3);
      c.setLineDash([2,13]);line(pts,"#ffc574",3.3);c.setLineDash([]);
    };
    road([[-5,103],[45,58],[159,72],[234,38],[309,60],[406,128],[567,70],[685,109],[786,89],[945,157],[1010,143]]);
    road([[321,0],[357,84],[395,117],[430,243],[506,289]]);
    road([[116,551],[223,510],[282,472],[456,454],[519,468],[782,423],[870,421],[1008,357]]);
    road([[0,260],[84,251],[111,197],[160,129]]);
    const buildings=[];
    for(let y=8;y<680;y+=18)for(let x=0;x<1015;x+=27){
      const u=x+((y-8)/18%2)*13,v=y+rnd()*5;
      if(!land.some(s=>inside(u,v,s))||rnd()<.2)continue;
      if(v<65&&(u<226||u>425&&u<865)||v>565&&Math.abs(u-423)>180||u>898&&v>525)continue;
      const height=(u>180&&u<270&&v<180?10:16)+rnd()**2*(v>372?60:42);
      buildings.push([u,v,9+rnd()*11,10+rnd()*11,height]);
    }
    function prism(x,y,w,d,height,kind=""){
      const angle=-.53,C=Math.cos(angle),S=Math.sin(angle);
      const p=(a,b,z)=>[x+a*C-b*S,y+(a*S+b*C)*.72-z];
      const ring=z=>[p(-w/2,-d/2,z),p(w/2,-d/2,z),p(w/2,d/2,z),p(-w/2,d/2,z)];
      const b=ring(0),t=ring(height);
      fill(b.map(([x,y])=>[x+7,y+2]),"#08132087");
      const tint=pick(["#37647e","#315b71","#36516b","#385774","#567079"]);
      for(const face of [2,3]){
        const next=(face+1)%4,A=b[face],B=b[next],X=t[face],Y=t[next];
        fill([A,B,Y,X],face===2?tint:"#142c43");
        const rows=Math.floor(height/4.3);
        const cols=Math.floor((face===2?w:d)/4);
        for(let j=1;j<=rows;j++){
          const rise=j*height/(rows+1);
          for(let i=0;i<cols;i++){
            if(rnd()<.5&&!kind)continue;
            const q=k=>[A[0]+(B[0]-A[0])*k/cols,A[1]+(B[1]-A[1])*k/cols-rise];
            line([q(i+.12),q(i+.7)],pick(["#ffc787","#8cddf3","#bce3fa99","#66799c"]),1.34);
          }
        }
        if(kind==="bank"){
          for(let i=0;i<3;i++){
            const a=i*height/3;
            line([[A[0],A[1]-a],[B[0],B[1]-a-height/3]],"#a1efff",1.75);
            line([[B[0],B[1]-a],[A[0],A[1]-a-height/3]],"#a1efff",1.75);
          }
        }else if(kind==="estate"){
          ["#ff9c86","#ffd991","#b3e8a1","#82ddda","#a2bfff"].forEach((color,j)=>{
            const up=(j+.56)*height/5;
            line([[A[0],A[1]-up],[B[0],B[1]-up]],color,4);
          });
        }else if(kind==="ifc"){
          for(let j=0;j<5;j++)line([[A[0],A[1]-height+j*3],[B[0],B[1]-height+j*3]],"#92edff",2);
        }
      }
      fill(t,kind?"#99d2e1":pick(["#7597a1","#537689","#416776","#638899"]));
      line([t[3],t[2],t[1]],"#a5c8d291");
      if(kind==="bank"||height>65){
        const top=t[0];line([top,[top[0],top[1]-17]],"#c4e8ff",1.4);
        dot(top[0],top[1]-17,1.7,"#ff5576");shine(top[0],top[1]-17,9,"#ff5464");
      }else fill(ring(height).map(([a,b])=>[x+(a-x)*.45,y-height+(b-y+height)*.45]),"#344c61");
    }
    buildings.push([321,542,32,30,124,"ifc"],[430,511,34,31,130,"bank"],[458,508,20,18,56],[695,161,62,19,51,"estate"],[741,164,42,17,48,"estate"],[344,227,30,24,95,"ifc"]);
    buildings.sort((a,b)=>a[1]-b[1]).forEach(row=>prism(...row));
    for(const ox of [68,114,164]){
      const oy=ox===164?128:170;
      const pt=(a,b)=>[ox+a,oy+b];
      for(const k of [-12,12]){
        line([pt(k,0),pt(k*.4,-46),pt(-k,0)],"#f09768",4);
        line([pt(k*1.8,-29),pt(k*.4,-46),pt(-k*1.8,-29)],"#ffdca3");
      }
      line([pt(-23,-29),pt(25,-29)],"#faaa6c",5);line([pt(19,-27),pt(19,-11)],"#ffeabb");
    }
    function ferry(x,y,scale){
      c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.18);
      for(let j=0;j<55;j++)dot(-16-rnd()*68,(rnd()-.5)*18,.5+rnd()*1.3,"#a6f2ff66");
      fill([[-35,0],[39,0],[31,10],[-26,10]],"#092139");
      fill([[-32,-12],[32,-12],[32,0],[-32,0]],"#4eb6a6");
      for(let i=-26;i<30;i+=7)rect(i,-9,4,5,"#ffdf92");
      rect(-34,-15,68,3,"#e5f1e4");rect(-10,-24,18,8,"#dce8c6");c.restore();
    }
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
    ferry(360,384,.82);ferry(939,293,.56);
    for(const [x,y,r] of [[735,308,1],[267,315,.5]]){
      c.save();c.translate(x,y);c.scale(r,r);
      fill([[-30,0],[30,-4],[22,7],[-22,10]],"#e28757");
      for(const [u,k] of [[-15,32],[4,49],[18,26]]){
        line([[u,-k-6],[u,2]],"#ffe2ad",1.9);
        fill([[u,-k],[u-12,-k*.8],[u-18,-7],[u+4,-9]],"#ff6b57");
        for(let j=1;j<4;j++)line([[u-11,-k*.2*j],[u,-k*.2*j-2]],"#a6393f");
      }
      c.restore();
    }
    const shade=c.createRadialGradient(510,316,165,510,316,598);
    shade.addColorStop(0,"#06122400");shade.addColorStop(.65,"#07142416");shade.addColorStop(1,"#061021bc");
    rect(0,0,w,h,shade);
  }
  globalThis.EchoCityMap={positions,draw};
})();
