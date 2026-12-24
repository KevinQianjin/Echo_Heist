// Optional scenery build. Download the Hong Kong Terrarium elevation tiles as
// described in THIRD_PARTY_NOTICES.md. No network or height data needed at play time.
// NODE_PATH=... node tools/bake_relief.mjs cache-directory dist/assets/relief.webp
import {createRequire} from "node:module";
import {writeFileSync} from "node:fs";
const {createCanvas,loadImage}=createRequire(import.meta.url)("@napi-rs/canvas");
const [dir,target,set]=process.argv.slice(2);
const city=set==="city";
const {sin,cos,atan,asinh,tan,PI,max,min,floor,hypot}=Math;
const W=6144,H=384,sea=336,F=W/(2*PI),N=256*7,extent=2**20;
const tiles=createCanvas(N,N).getContext("2d");
for(let x=0;x<7;x++)for(let y=0;y<7;y++){
  tiles.drawImage(await loadImage(dir+"/"+(3344+x)+"-"+(1784+y)+".png"),x*256,y*256);
}
const rgb=tiles.getImageData(0,0,N,N).data,field=new Float32Array(N*N);
for(let i=0;i<field.length;i++)field[i]=max(0,rgb[i*4]*256+rgb[i*4+1]+rgb[i*4+2]/256-32768);
// Ignore out-of-range samples over open water and DEM voids near the shore.
for(let i=0;i<field.length;i++)if(field[i]>960)field[i]=0;
function height(x,y){
  const i=floor(x),j=floor(y),k=i+N*j,u=x-i,v=y-j;
  return (field[k]*(1-u)+field[k+1]*u)*(1-v)+(field[k+N]*(1-u)+field[k+N+1]*u)*v;
}
// Periodic value noise for sub-DEM-scale ravines and the tree line.
function sample(x,y){
  let s=Math.imul(x,182729)+Math.imul(y,6371);
  s=Math.imul(s^(s>>>15),0x7feb352d);
  return ((s^(s>>>16))&65535)/65535-.5;
}
function noise(x,y,k){
  x/=k;y/=k;
  const i=floor(x),j=floor(y),u=x-i,v=y-j,n=(i+1)%(W/k);
  return (sample(i,j)*(1-u)+sample(n,j)*u)*(1-v)+(sample(i,j+1)*(1-u)+sample(n,j+1)*u)*v;
}
// Camera positions and art-directed north, eye height, relief and nearest sample.
// Keep low-lying city clutter out of the ridgeline. Towers are rendered separately.
// Outdoor city levels 01, 02, 03, 05, 06 and 07. The MTR is enclosed.
// Use the same angular pixel density as the campus atlas.
const sites=city?[
  [22.3348,114.2058,-85,72,1.87,1150],
  [22.2802,114.1846,53,81,1.65,1400],
  [22.3196,114.1693,-44,81,2.15,1500],
  [22.282,114.1577,102,122,1.64,1320],
  [22.341,114.121,35,89,2.42,1400],
  [22.2941,114.1688,165,84,2.37,1760]
]:[
  [22.283,114.137,59,168,1.25,1220],
  [22.419,114.206,4,128,2.31,1670],
  [22.336,114.263,85,81,2.31,1420],
  [22.3046,114.18,-42,69,2.64,1790],
  [22.3364,114.1733,-49,67,1.97,1370]
];
const out=createCanvas(W,H*sites.length*1.5),ctx=out.getContext("2d");
for(const [school,[lat,lon,rotate,eye,exaggerate,near]] of sites.entries()){
  const a=lat*PI/180,scale=40075017*cos(a)/extent;
  const cx=extent*(lon+180)/360-.5-3344*256,cy=extent*(1-asinh(tan(a))/PI)/2-.5-1784*256;
  const img=ctx.createImageData(W,H),shade=img.data;
  const depth=new Uint8ClampedArray(W*H);
  for(let i=3;i<shade.length;i+=4)shade[i]=255;
  depth.fill(255);
  let peak=0;
  for(let x=0;x<W;x++){
    const az=x/F+rotate*PI/180,dx=sin(az),dy=-cos(az);
    let limit=H-1;
    for(let d=near;d<18600;d+=max(9,d*.0017)){
      const u=cx+dx*d/scale,v=cy+dy*d/scale;
      if(u<3||v<3||u>N-4||v>N-4)break;
      const center=height(u,v);
      const E=height(u+1,v),W0=height(u-1,v),S=height(u,v+1),N0=height(u,v-1);
      const z=(center*2+E+W0+S+N0)/6;
      if(z<21)continue;
      // Fade in from below the horizon, so the first ring cannot
      // extrude a sheer cliff where a steep hillside crosses it.
      const ramp=max(0,1-(d-near)/930);
      const lift=(z-eye-d*d/12742000-350*ramp*ramp)*exaggerate/d;
      const theta=.313*Math.tanh(atan(lift)/.313);
      const horizon=sea-F*theta;
      if(horizon>limit+5)continue;
      const y0=max(0,Math.round(horizon+4*noise(x,d/30,8)+2*noise(x,d/20,2)+noise(x,d/10,1)));
      if(y0>limit)continue;
      const nx=(W0-E)/scale,ny=(N0-S)/scale;
      const light=(nx*.77-ny*.55+.43)/hypot(1,nx,ny);
      const haze=min(.96,1-Math.exp(-d/9000));
      for(let y=y0;y<=limit;y++){
        const fine=sample(x,y),crease=noise(x,y+dx*36,16)*.31+noise(x,y,8)*.17+noise(x,y,4)*.26+noise(x,y,2)*.27+fine*.26;
        const value=max(34,min(249,99+light*96+crease*(city?64:106)));
        const k=y*W+x;
        shade[k*4]=shade[k*4+1]=shade[k*4+2]=value;
        depth[k]=255*haze;
      }
      limit=y0-1;peak=max(peak,sea-y0);
    }
  }
  console.log(city?[1,2,3,5,6,7][school]:school+8,"peak height",peak);
  ctx.putImageData(img,0,H*school*1.5);
  // Depth is a low-frequency field. Two copies of the same scale are unnecessary.
  const d=ctx.createImageData(W/2,H/2);
  for(let y=0;y<H/2;y++)for(let x=0;x<W/2;x++){
    const k=y*2*W+x*2,i=(y*W/2+x)*4;
    d.data[i]=d.data[i+1]=d.data[i+2]=min(depth[k],depth[k+1],depth[k+W],depth[k+W+1]);
    d.data[i+3]=255;
  }
  ctx.putImageData(d,0,H*school*1.5+H);
}
writeFileSync(target,out.toBuffer("image/webp",city?46:57));
