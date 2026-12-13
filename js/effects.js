(() => {
  // Textured cloth in the coordinate system of each illustration.
  // Coordinates are the two suspension points, two lower corners and hem drop.
  const standards = {
    landscape: [
      [22,270,151,316,-40,573,94,602,64],[135,463,240,484,95,671,210,674,47],
      [262,588,339,596,242,731,323,739,30],[354,647,416,650,346,770,408,774,26],
      [422,685,469,689,416,791,462,791,18],[484,728,524,731,477,806,519,806,18],
      [534,756,563,759,526,820,557,821,14],[569,782,595,783,567,827,593,830,10],
      [1572,336,1685,307,1596,602,1710,565,90],[1411,496,1493,489,1427,671,1501,684,58],
      [1345,609,1405,610,1358,733,1413,736,39],[1287,689,1338,690,1295,782,1342,780,23],
      [1235,736,1274,736,1242,799,1282,795,22],[1178,771,1202,770,1183,823,1208,819,12],
      [1150,784,1171,783,1151,824,1174,824,10]
    ],
    portrait: [
      [-27,957,65,966,-44,1226,39,1248,45],[69,1101,146,1106,48,1283,128,1294,40],
      [150,1174,209,1177,139,1318,198,1321,31],[214,1227,259,1227,205,1331,251,1336,24],
      [263,1262,295,1264,256,1348,288,1349,18],[299,1293,323,1294,295,1363,318,1363,16],
      [949,975,1031,970,959,1234,1053,1230,47],[873,1119,944,1119,881,1299,948,1286,35],
      [820,1191,870,1191,826,1327,874,1311,26],[779,1244,816,1243,785,1341,821,1336,21],
      [742,1275,774,1273,747,1358,779,1353,15],[714,1296,738,1296,717,1367,743,1364,13]
    ]
  };
  function newCanvas(w,h) {
    const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
  }
  // A small CPU rasterizer keeps the embroidered fabric available without WebGL.
  function fabric(source,x0,y0,w,h,nx,ny,scale=1) {
    const src=source.getContext('2d').getImageData(x0,y0,w,h).data;
    const row=nx+1, stride=w*scale, rows=h*scale;
    const depth=scale>1 ? new Float32Array(stride*rows) : null;
    const part=newCanvas(stride,rows),p=part.getContext('2d'),frame=p.createImageData(stride,rows),out=frame.data;
    function face(a,b,c){
      const dx1=b.x-a.x,dy1=b.y-a.y,dx2=c.x-a.x,dy2=c.y-a.y;
      const det=dx1*dy2-dy1*dx2;
      if(depth ? Math.abs(det)<.01 : det<.01)return;
      const yl=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),yh=Math.min(rows-1,Math.floor(Math.max(a.y,b.y,c.y)));
      const xl=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),xh=Math.min(stride-1,Math.floor(Math.max(a.x,b.x,c.x)));
      const ki=dy2/det,kj=-dy1/det;
      for(let y=yl;y<=yh;y++){
        let i=((xl-a.x)*dy2-(y-a.y)*dx2)/det, j=((y-a.y)*dx1-(xl-a.x)*dy1)/det;
        for(let x=xl;x<=xh;x++,i+=ki,j+=kj){
          if(i<-.0001 || j<-.0001 || i+j>1.0001)continue;
          const k=1-i-j;
          const X=k*a.sx+i*b.sx+j*c.sx,Y=k*a.sy+i*b.sy+j*c.sy;
          if(X<0 || X>=w-1 || Y<0 || Y>=h-1)continue;
          const q=X|0,r=Y|0,rx=X-q,ry=Y-r,off=4*(y*stride+x),s=4*(r*w+q),d=s+w*4;
          if(depth){
            const z=k*a.z+i*b.z+j*c.z;
            if(z<depth[off>>2])continue;
            depth[off>>2]=z;
          }
          const light=k*a.l+i*b.l+j*c.l;
          const A=(1-rx)*(1-ry), B=rx*(1-ry), C=(1-rx)*ry,D=rx*ry;
          for(let channel=0;channel<3;channel++){
            const n=s+channel,m=d+channel;
            out[off+channel]=(A*src[n]+B*src[n+4]+C*src[m]+D*src[m+4])*light;
          }
          if(depth){
            const edge=k*a.rim+i*b.rim+j*c.rim;
            out[off]+=edge;out[off+1]+=edge*.65;out[off+2]+=edge*.34;
          }
          out[off+3]=255*(k*a.opacity+i*b.opacity+j*c.opacity);
        }
      }
    }
    return function draw(ctx,nodes) {
      if(depth) depth.fill(-Infinity);
      out.fill(0);
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const index=j*row+i,a=nodes[index],b=nodes[index+1],c=nodes[index+row],d=nodes[index+row+1];
        face(a,b,c);face(b,d,c);
      }
      p.putImageData(frame,0,0);
      ctx.drawImage(part,x0,y0,w,h);
    }
  }

  function cloth(shape,idx,source) {
    const [ax,ay,bx,by,cx,cy,dx,dy,drop]=shape;
    const span=bx-ax, left=ax<source.width/2;
    const x0=Math.max(0,Math.floor(Math.min(ax,cx)-span*.14)),y0=Math.floor(Math.min(ay,by)-2);
    const w=Math.min(source.width-x0,Math.ceil(Math.max(bx,dx)+span*.14)-x0);
    const h=Math.ceil(Math.max(cy,dy)+drop-y0+10);
    const nx=Math.max(9,Math.round(span/6)),ny=Math.max(13,Math.round(h/8)),row=nx+1;
    const draw=fabric(source,x0,y0,w,h,nx,ny);
    const nodes=[];
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny;
      const top=ay+(by-ay)*u, base=cy+(dy-cy)*u+drop*(1-Math.abs(2*u-1));
      const sx=(ax+u*(bx-ax))*(1-v)+(cx+u*(dx-cx))*v-x0;
      const sy=top+(base-top)*v-y0;
      const freedom=Math.sin(u*Math.PI);
      nodes.push({u,v,sx,sy,freedom,x:sx,y:sy,z:0,l:1,
        opacity:Math.min(1,Math.min(u,1-u)*nx,Math.min(v,1-v)*ny)});
    }
    const lag=(left?ax:source.width-ax)*.0067+(left?.5:2.15);
    return function drawCloth(ctx,t,wind){
      const phase=t*TAU/8;
      const gust=wind*(.74+.19*Math.sin(2*phase-lag)+.12*Math.sin(phase+idx*.7));
      for(const n of nodes){
        const {u,v,freedom}=n;
        const swell=3*phase-4.3*v+lag+Math.sin(phase+idx);
        const wave=9.4*u+2.75*v-4*phase+lag+.7*Math.sin(2*phase-v*4);
        const roll=Math.sin(wave)+.33*Math.sin(wave*1.5-3.4*v+lag);
        const depth=span*gust*(.055+.075*v);
        n.z=depth*(roll+.6*Math.sin(swell))*Math.min(1,v*5);
        const depthShift=(left?-1:1)*.28*n.z;
        n.x=n.sx+freedom*(v*span*.105*gust*Math.sin(swell)+depthShift+span*.021*roll*gust);
        n.y=n.sy-Math.min(1,v*6)*span*gust*(.022*roll+.036*v*Math.cos(swell+u*2));
      }
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const index=j*row+i,n=nodes[index];
        const a=nodes[i>0?index-1:index],b=nodes[i<nx?index+1:index];
        const c=nodes[j>0?index-row:index],d=nodes[j<ny?index+row:index];
        const zx=(b.z-a.z)/Math.max(1,b.x-a.x),zy=(d.z-c.z)/Math.max(1,d.y-c.y);
        const diffuse=(.58-.66*zx+.32*zy)/Math.hypot(1,zx,zy);
        n.l=1+Math.min(1,n.v*5)*(.86*(diffuse-.58)+1.24*Math.max(0,diffuse-.62)+.13*gust);
      }
      draw(ctx,nodes);
    }
  }

  // The two paintings have different cuts. Cross sections trace the cloth from
  // the shoulders down, then the last row follows each notch of the free hem.
  const cloaks = {
    landscape: {
      bounds:[670,760,240,160], centre:835, floor:905, left:731, right:892,
      boots:[[816,825],[844,854]],
      reveal:'M770 863 L824 842 L855 837 Q866 868 885 902 L882 905 L872 906 H786 L760 901 L736 881 L737 875 Q747 868 770 863Z',
      rows:[[817,775,850,775],[811,797,852,797],[804,814,854,814],
        [799,823,858,829],[791,834,861,841],[780,846,864,853],
        [767,857,867,864],[754,867,870,876],[746,873,876,890]],
      hem:[[741,877],[744,881],[748,878],[755,883],[759,890],[770,890],[767,897],
        [773,901],[780,902],[786,901],[791,903],[801,904],[810,904],[816,901],
        [822,900],[830,903],[837,904],[844,902],[849,901],[855,904],[862,904],
        [865,904],[867,902],[872,904],[876,902],[879,903],[882,901]]
    },
    portrait: {
      bounds:[300,1300,300,192], centre:515, floor:1477, left:378, right:571,
      boots:[[490,502],[522,534]],
      reveal:'M433 1410 L503 1397 L536 1394 Q547 1436 565 1471 L548 1478 L480 1478 L448 1475 L415 1463 L388 1437 L386 1421 Q405 1411 433 1410Z',
      rows:[[496,1321,532,1321],[487,1343,533,1343],[477,1361,535,1361],
        [470,1370,537,1378],[461,1380,540,1391],[448,1391,543,1406],
        [433,1401,545,1421],[415,1410,548,1436],[399,1419,554,1454]],
      hem:[[390,1424],[393,1434],[398,1429],[404,1433],[409,1429],[417,1436],
        [407,1444],[418,1458],[426,1451],[438,1455],[432,1462],[440,1467],
        [448,1472],[453,1468],[460,1470],[464,1475],[472,1475],[480,1474],
        [488,1476],[496,1470],[504,1473],[512,1475],[519,1473],[525,1469],
        [531,1473],[539,1474],[544,1472],[549,1474],[552,1471],[557,1472],[561,1470]]
    }
  };

  // Only the small part of the courtyard revealed by the lifting cloak needs a
  // second layer. Continue the cobbles and ranks on either side at their own height.
  function behindCape(source,cut) {
    const {bounds:[x,y,w,h],left,right,centre,floor,boots,reveal} = cut;
    const base = newCanvas(w,h), c = base.getContext('2d');
    c.translate(-x,-y);
    function courtyard(pivot) {
      c.save();
      c.translate(2*pivot,0);
      c.scale(-1,1);
      c.drawImage(source,0,0);
      c.restore();
    }
    courtyard(left);
    c.globalCompositeOperation='destination-in';
    const blend=c.createLinearGradient(centre-26,0,centre+22,0);
    blend.addColorStop(0,'black');
    blend.addColorStop(1,'transparent');
    c.fillStyle=blend;
    c.fillRect(x,y,w,h);
    c.globalCompositeOperation='destination-over';
    courtyard(right);

    // Feather the exposed floor into the existing reflection and cast a low,
    // soft shadow. The planted feet stay fixed as the pleats lift above them.
    const mask=newCanvas(w,h), m=mask.getContext('2d');
    m.translate(-x,-y);
    m.filter='blur(2px)';
    m.lineWidth=7;
    m.fill(new Path2D(reveal));
    m.stroke(new Path2D(reveal));
    m.filter='none';
    m.globalCompositeOperation='destination-in';
    const fade=m.createLinearGradient(0,floor-1,0,floor+3);
    fade.addColorStop(0,'black');
    fade.addColorStop(1,'transparent');
    m.fillStyle=fade;m.fillRect(x,y,w,h);
    c.globalCompositeOperation='destination-in';
    c.drawImage(mask,x,y);
    c.globalCompositeOperation='source-over';
    c.save();
    c.translate(centre-5,floor);
    c.scale(1,.16);
    const shade=c.createRadialGradient(0,0,1,0,0,62);
    shade.addColorStop(0,'#0c0705b0');
    shade.addColorStop(1,'#1b0b0300');
    c.fillStyle=shade;c.fillRect(-62,-62,124,124);
    c.restore();
    for(const [a,b] of boots) {
      const leather=c.createLinearGradient(a,0,b,0);
      leather.addColorStop(0,'#35251b');
      leather.addColorStop(.2,'#131119');
      leather.addColorStop(.85,'#070608');
      leather.addColorStop(1,'#41261a');
      c.fillStyle=leather;
      c.beginPath();
      c.moveTo(a-3,floor-40); c.lineTo(b+3,floor-40);
      c.lineTo(b-1,floor-4);c.lineTo(b+.5,floor+2);
      c.lineTo(a-1,floor+2);c.lineTo(a+1,floor-4);
      c.fill();
    }
    return base;
  }

  function cape(source,type) {
    const cut=cloaks[type], {bounds:[x,y,w,h],rows,hem} = cut;
    const base=behindCape(source,cut);
    const nx=hem.length-1, ny=rows.length*3, stride=nx+1, scale=2;
    const draw=fabric(source,x,y,w,h,nx,ny,scale);
    const size=type==='portrait'?1.22:1;
    const nodes=[];
    const mix=(a,b,t)=>a+(b-a)*t;
    function point(index,i,u) {
      if(index===rows.length) return hem[i];
      const [x1,y1,x2,y2]=rows[index];
      return [mix(x1,x2,u),mix(y1,y2,u)];
    }
    // Attach the outer pleats to the shoulders. Each strand stores its rest
    // length in 3D so a gust lifts the loose end without stretching the fabric.
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
      const u=i/nx, v=j/ny, band=Math.min(rows.length-1,Math.floor(j/3));
      const a=point(band,i,u), b=point(band+1,i,u);
      const sx=mix(a[0],b[0],j/3-band)-x, sy=mix(a[1],b[1],j/3-band)-y;
      const sz=size*(1+5*v)*Math.sin(23*u+1.2*v);
      const parent=nodes[nodes.length-stride];
      const length=j?Math.hypot(sx-parent.sx,sy-parent.sy,sz-parent.sz):0;
      const freedom=clamp((v-.18)/.82);
      nodes.push({sx,sy,sz,u,v,length,freedom,
        opacity:Math.min(1,v*12),x:sx,y:sy,z:sz,l:1,rim:0});
    }
    return function drape(ctx,t,wind) {
      const phase=TAU*t/8;
      for(let i=0;i<nodes.length;i++) {
        const n=nodes[i], {u,v,freedom:f,sx,sy,sz,length}=n;
        const above=nodes[i-stride];
        // A longer gust, a lighter return, then fine flutter travelling outwards.
        const gust=(.5+.5*Math.sin(phase*2-2.6*v+1.8*u+.52*Math.sin(phase)))**1.65;
        const ripple=Math.sin(phase*5-6*v+9*u+.65*Math.sin(phase*2));
        const fold=Math.sin(phase*3-4.8*v-10*u);
        const lift=(.045+.4*gust+.045*ripple)*((1-u)**2.3);
        const angle=wind*f*(lift+.036*fold-.035*u*gust);
        const radiusX=sx-(cut.centre-x), radiusY=sy-(rows[0][1]-y);
        const xx=sx+radiusX*(Math.cos(angle)-1)-radiusY*Math.sin(angle);
        const yy=sy+radiusX*Math.sin(angle)+radiusY*(Math.cos(angle)-1)
                   -wind*size*f*f*(2.5+3*ripple+6*gust);
        const zz=sz+wind*size*f*(9*fold+4*ripple+11*gust);
        if(!above) {
          n.x=xx;n.y=yy;n.z=zz;
        } else {
          const dx=xx-above.x,dy=yy-above.y,dz=zz-above.z;
          const tension=Math.min(1,length/Math.max(.001,Math.hypot(dx,dy,dz)));
          n.x=above.x+dx*tension;
          n.y=above.y+dy*tension;
          n.z=above.z+dz*tension;
        }
      }
      // Warm rim light catches the crests of the folds, leaving the lining in shade.
      for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
        const k=j*stride+i,n=nodes[k];
        const a=nodes[i?k-1:k],b=nodes[i<nx?k+1:k];
        const c=nodes[j?k-stride:k],d=nodes[j<ny?k+stride:k];
        const dx=(b.z-a.z)/Math.max(2,b.x-a.x);
        const dy=(d.z-c.z)/Math.max(2,d.y-c.y);
        const sun=(.54-.7*dx+.36*dy)/Math.hypot(1,dx,dy);
        n.l=1+n.freedom*(.23+.6*(sun-.54));
        n.rim=n.freedom*(10*Math.max(0,sun-.37)**2+(i===nx?17:i===0?7:0));
      }
      for(const n of nodes) {
        // Curl the free corner over the adjoining fold.
        const edge=n.freedom**3*(1-n.u)**6;
        n.x=(n.x-10*size*edge)*scale;
        n.y=(n.y+size*edge*(8*Math.min(1,n.u*nx)+1.5))*scale;
      }
      ctx.drawImage(base,x,y);
      draw(ctx,nodes);
    };
  }

  // Path coordinates follow the gold seams already painted between each row of scales.
  // Each group ignites a little later, from the neck to the jaw.
  const profiles={
   landscape:{eye:[1007,225],nose:[1094,318],scale:1,
    veins:[
     [0,.85, 330,111,348,77,375,56,390,24],[0,.75,421,114,438,82,458,59,499,19],
     [0,.78,487,130,501,83,522,60,555,31],[.25,.94,556,103,575,75,600,55,610,31],
     [.46,.8,592,53,638,75,685,93,707,109,733,117,767,136,813,158],
     [.69,.95,646,93,677,105,713,121,726,146,740,156,747,177,771,197,788,218],
     [.68,.75,670,224,707,239,737,246,773,265,806,266,842,273],
     [.89,.7,784,178,814,196,841,180,864,199,895,209,915,230],
     [1.06,.88,867,167,892,197,920,216,931,226,938,242,961,263],
     [1.22,1,886,204,906,218,916,231,926,233,931,246,940,258,954,264,955,275,965,283,974,293,980,296,983,307],
     [1.44,1.25,964,287,974,294,982,305,993,310,996,318,1004,317,1006,329,1014,329,1016,345,1023,343,1023,357,1034,360,1038,369],
     [1.65,1.26,1020,351,1026,362,1037,359,1035,374,1045,368,1045,380,1057,375,1053,389,1064,382,1068,395,1076,386,1077,395,1091,394],
     [1.45,.82,947,155,958,178,975,192,981,211,985,234,1003,250,1023,266],
     [1.55,.85,896,290,920,292,934,310,950,318,963,338,975,350],
     [1.73,.82,1034,257,1044,284,1061,296,1062,310,1071,324,1067,337,1074,351,1080,366],
     [1.9,.65,1097,334,1108,348,1104,366,1110,385,1106,406]
   ]},
   portrait:{eye:[621,374],nose:[755,510],scale:1.58,
    veins:[
     [.05,.78,99,46,153,46,185,54,212,70,235,38,241,0],
     [.08,.84,90,143,142,153,170,166,200,187,230,203,285,228,317,248,349,264,363,273],
     [.1,.92,205,70,269,85,283,112,328,150,366,157,406,180,459,215],
     [.35,.87,266,23,303,81,340,102,372,129,402,153,440,204,483,230,501,256],
     [.48,.8,142,267,180,275,234,298,272,337,294,374,300,388,325,400],
     [.62,.95,317,255,339,289,355,333,369,349,394,368,420,385,443,388,460,382],
     [.9,.91,432,202,477,250,486,284,522,322,555,339,565,365],
     [.95,.85,336,440,384,459,415,468,459,482,478,495],
     [1.09,.99,433,383,464,385,484,397,500,410,519,421,533,440,550,451,558,467,573,469,575,486,587,481],
     [1.32,1.16,549,450,551,463,571,472,573,489,589,483,586,499,596,496,600,513,612,515,619,509,623,526,632,523,635,542,645,557,652,551],
     [1.62,1.24,635,544,642,562,653,550,652,574,664,570,660,590,678,578,673,607,699,592,696,623,707,614,708,641,726,619,720,641,738,631,748,645],
     [1.36,.86,543,256,561,304,561,338,579,353,582,376,604,404,634,409,652,430],
     [1.48,.75,525,467,530,490,539,509,553,520,561,550,592,569,607,599,625,608],
     [1.66,.75,628,418,642,450,667,474,682,482,678,509,701,535,693,559,697,576],
     [1.8,.72,752,535,741,553,755,577,750,590,741,607,750,633]
   ]}
  };
  const TAU=2*Math.PI;
  const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h));
  const mod=(x,n)=>((x%n)+n)%n;
  function seedRandom(seed){
    return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  }
  function flare(colors){
    const el=newCanvas(128,128),c=el.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,col] of colors)g.addColorStop(t,col);
    c.fillStyle=g;c.fillRect(0,0,128,128);return el;
  }
  const firelight=flare([[0,'#ffdb8c'],[.07,'#ff882d'],[.24,'#ff4b06ac'],[.57,'#fa310042'],[1,'#f8230000']]);
  const shine=flare([[0,'#fffde7'],[.09,'#ffd765'],[.22,'#ffa424cc'],[.57,'#ff571733'],[1,'#ff370000']]);
  function sprite(c,img,x,y,r,h=r,alpha=1,rot=0){
    if(alpha<.002)return;
    c.globalAlpha=Math.min(alpha,1);
    if(rot){
      c.save();c.translate(x,y);c.rotate(rot);c.drawImage(img,-r,-h,2*r,2*h);c.restore();
    }else c.drawImage(img,x-r,y-h,2*r,2*h);
  }
  // Derive a heat map from the native contrast, hue and fine details of the cover.
  // Adjacent white scales stay unlit. Only cavities and gold flecks reach white heat.
  function vein(source,scale,points,index){
    const [delay,gain,...p]=points, X=p.filter((_,i)=>!(i%2)),Y=p.filter((_,i)=>i%2);
    const pad=Math.round(38*scale), x=Math.max(0,Math.min(...X)-pad), y=Math.max(0,Math.min(...Y)-pad);
    const w=Math.max(...X)+pad-x,h=Math.max(...Y)+pad-y;
    const layer=newCanvas(w,h),c=layer.getContext('2d',{willReadFrequently:true});
    const pic=source.getContext('2d').getImageData(x,y,w,h).data;
    const ridge=new Path2D();
    ridge.moveTo(p[0]-x,p[1]-y);for(let i=2;i<p.length;i+=2)ridge.lineTo(p[i]-x,p[i+1]-y);
    c.lineJoin=c.lineCap='round';
    for(const [d,a] of [[44,.12],[30,.21],[17,.31],[10,.43],[4,.53],[1.8,.73]]){
      c.lineWidth=d*scale;c.strokeStyle='rgba(255,255,255,'+a+')';c.stroke(ridge);
    }
    const mask=c.getImageData(0,0,w,h),pixels=mask.data,n=Math.round(3*scale)*4;
    for(let i=0;i<pixels.length;i+=4){
      const f=pixels[i+3]/255;
      if(!f)continue;
      const r=pic[i],g=pic[i+1],b=pic[i+2],l=(r+2*g+b)*.25;
      const local=((pic[i+n+1]+pic[i-n+1]+pic[i+1+n*w]+pic[i+1-n*w])*.25-g)||0;
      const gold=clamp((r-b-39)/91)*clamp((r-102)/127);
      const gap=clamp((local-4)/27)*clamp((158-l)/73);
      const strength=clamp((.51*gold+1.46*gap+.012)*f*1.39);
      pixels[i]=255;pixels[i+1]=56+113*strength**2;pixels[i+2]=7+68*strength**4;
      pixels[i+3]=255*strength;
    }
    c.putImageData(mask,0,0);
    const texture=newCanvas(w,h),tex=texture.getContext('2d');
    tex.globalCompositeOperation='lighter';
    for(const [blur,opacity] of [[13,.83],[5,.65],[2,.32],[0,1]]){
      tex.filter=blur?'blur('+Math.round(blur*scale)+'px)':'none';tex.globalAlpha=opacity;tex.drawImage(layer,0,0);
    }
    return (ctx,t,amount)=>{
      const phase=TAU*(t-delay)/8;
      const pulse=.035+.965*Math.pow((1-Math.cos(phase))*.5,2.4);
      const flicker=.94+.08*Math.sin(phase*13+index*1.92)+.054*Math.sin(phase*22+index);
      const value=pulse*gain*amount*flicker;
      ctx.globalAlpha=clamp(value);ctx.drawImage(texture,x,y);
      if(value>1){ctx.globalAlpha=clamp(value-1);ctx.drawImage(texture,x,y)}
    };
  }
  function dragon(source,type){
    const {eye,nose,scale,veins}=profiles[type], [ex,ey]=eye, [nx,ny]=nose;
    const smoke=vapour();
    const maps=veins.map((v,i)=>vein(source,scale,v,i));
    const rnd=seedRandom(1024);
    const motes=Array.from({length:100},()=>[rnd(),rnd(),rnd(),rnd()]);
    const glowPath=type==='landscape'?[[638,87],[764,178],[924,248],[986,301],[1040,360],[1072,391]]:[[221,79],[369,247],[485,400],[571,475],[644,549],[704,618]];
    return function draw(ctx,t,burn,breath){
      ctx.globalCompositeOperation='lighter';
      const k=TAU*(t-1.39)/8;
      const inhale=((1-Math.cos(k))*.5)**2.2;
      if(burn){
        for(const map of maps)map(ctx,t,burn);
        for(let j=0;j<glowPath.length;j++){
          const [x,y]=glowPath[j],z=TAU*(t-.25-.29*j)/8;
          const glow=((1-Math.cos(z))*.5)**2.6*burn;
          sprite(ctx,firelight,x,y,84*scale,42*scale,.22*glow,.65);
        }
        const intensity=burn*(.06+.94*inhale)*(.95+.05*Math.sin(19*k));
        sprite(ctx,firelight,ex,ey,46*scale,25*scale,1.48*intensity,.63);
        sprite(ctx,shine,ex,ey,17*scale,6*scale,1.9*intensity,.69);
        sprite(ctx,shine,ex,ey,41*scale,2.0*scale,.88*intensity,.1);
        sprite(ctx,firelight,nx,ny,12*scale,17*scale,.26*intensity, -.44);
      }
      if(breath){
        const puff=u=>Math.pow((1+Math.cos(TAU*(u-5.49)/8))*.5,7);
        const gust=puff(t);
        smoke(clothLayer,nx,ny,scale,t,breath);
        sprite(ctx,firelight,nx,ny,31*scale,26*scale,breath*gust*.43);
        sprite(ctx,shine,nx,ny,3*scale,9*scale,breath*gust*.65, -.44);
        ctx.save();ctx.translate(nx,ny);ctx.scale(scale,scale);
        // Hot turbulent gases leave the nostril, expand and rise with the wind.
        for(let j=0;j<58;j++){
          const a=j/58, flow=t-a*1.7, phase=flow*TAU/8;
          const power=puff(flow)*breath;
          if(power<.016)continue;
          const x=148*a+9*a*Math.sin(phase*9)+16*a*a*Math.cos(phase*5);
          const y=153*a-82*a*a+10*a*Math.sin(phase*6)+9*a*Math.cos(phase*12);
          const r=(3+40*a+16*a*a)*(.94+.15*Math.sin(phase*10));
          const fade=(1-a)**1.5;
          sprite(ctx,firelight,x,y,r*.85,r,power*fade*.205);
          sprite(ctx,shine,x+Math.cos(phase*13)*r*.14,y+Math.sin(phase*13)*r*.36,
            r*.72,r*.35,power*fade*.155,1.1-a);
        }
        for(const [f,b,c,d] of motes){
          const life=mod(t*(b>.45?4:5)/8+f,1),alpha=breath*puff(t-life*(b>.45?2:1.6))*(1-life)**1.2;
          if(alpha<.025)continue;
          const x=(122+97*b)*life+life*Math.sin(t*TAU*.5+f*33)*19;
          const y=(127+69*d)*life-(68+80*c)*life*life+life*Math.cos(t*TAU*.75+d*6)*9;
          const r=1.05+2.25*b;
          sprite(ctx,shine,x,y,2.4*r,r,alpha,.93-life+.47*Math.sin(c*10));
        }
        ctx.restore();
      }
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    };
  }

  // An expanding jet of hot gas. Wind advects a periodic turbulence field;
  // buoyancy bends its centreline upwards as the gas mixes into the clouds.
  function vapour(){
    const rnd=seedRandom(113),field=Float32Array.from({length:128*128},()=>rnd()-.5);
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y);
      let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
      const a=i&127,b=(i+1)&127,c=(j&127)<<7,d=((j+1)&127)<<7;
      return (field[a+c]*(1-u)+field[b+c]*u)*(1-v)+(field[a+d]*(1-u)+field[b+d]*u)*v;
    }
    const gas=newCanvas(232,212),c=gas.getContext('2d'),frame=c.createImageData(232,212),rgba=frame.data;
    return function plume(layer,x,y,scale,time,amount){
      const now=mod(time,8);
      if(now<2.6 || now>8.0 || !amount)return;
      rgba.fill(0);
      for(let i=2;i<232;i++){
        const a=i/232,age=a*2.45,born=now-age;
        const strength=Math.pow((1+Math.cos(TAU*(born-5.32)/8))*.5,10)*amount;
        if(strength<.008)continue;
        const u=(i-now*91)/36;
        const centre=i*(1.12-a*.84)+29+14*a*Math.sin(u*1.3+now);
        const size=4+i*.294;
        const power=(1-a)**1.36*strength;
        for(let j=Math.max(0,Math.floor(centre-size*1.6));j<Math.min(212,centre+size*1.6);j++){
          const v=(j-centre*.63+now*13)/33;
          const vx=noise(u+8.1,v*1.6);
          const vy=noise(u-17.4,v-9.8);
          const cross=(j-centre)/size+vx*.74+vy*.57;
          const band=Math.max(0,1-cross*cross);
          if(!band)continue;
          const s=(u+vy*.78),t=(v+vx*.65);
          const f=noise(s*1.7,t*2)+.58*noise(s*3.85,t*4.3)+.28*noise(s*8,t*9)+.12*noise(s*19,t*21);
          const density=clamp(.54+f*1.11);
          const heat=clamp((1.12-1.8*a)*band+f*.35);
          const light=clamp(.68+vx*.57-f*.37);
          const off=(j*232+i)*4;
          rgba[off]=(90+82*light)*(1-heat)+255*heat;
          rgba[off+1]=(64+75*light)*(1-heat)+(86+99*heat**3)*heat;
          rgba[off+2]=(54+64*light)*(1-heat)+(8+73*heat**4)*heat;
          rgba[off+3]=clamp(power*(.16+.89*density)*band*(.84+heat*.17))*255;
        }
      }
      c.putImageData(frame,0,0);
      layer.drawImage(gas,x,y-29*scale,232*scale,212*scale);
    };
  }

  // Each banner uses native pixels: centre, radii, slant and gallery number.
  // The first row on either side is nearest the viewer. Keep neighbouring
  // insignia distinct even where a phone crops the two outermost standards.
  const embroidery = {
    landscape: [
      [63,425,55,91,.18,2],[168,575,37,64,.12,6],[294,666,27,46,.1,1],
      [380,709,21,39,.08,3],[445,738,17,32,.06,5],[504,768,14,26,.05,6],
      [547,791,11,21,.04,2],[584,805,9,15,.04,1],
      [1646,456,47,88,-.1,1],[1462,587,30,58,-.06,3],[1380,678,22,44,-.05,5],
      [1317,735,18,31,-.05,2],[1255,771,14,22,-.04,6],[1193,798,10,17,-.04,1],
      [1162,806,8,14,-.03,3]
    ],
    portrait: [
      [3,1084,46,87,.08,1],[102,1192,30,58,.075,2],[177,1244,22,45,.055,6],
      [235,1284,17,33,.03,5],[278,1307,13,28,.03,3],[309,1323,10,20,.03,1],
      [1005,1094,42,81,-.04,5],[914,1201,29,52,-.04,3],[848,1255,21,41,-.03,1],
      [798,1292,16,30,-.03,2],[759,1314,13,24,-.02,6],[726,1330,10,21,-.02,5]
    ]
  };

  // The sheet contains only the four additional crests. No. 5 reuses the main logo.
  // Preserve some red enamel on the shield and the ruby between the wings.
  function threadPatterns(sheet,crest) {
    const stamps = new Map();
    const tile = sheet.naturalHeight;
    for (const [index,id] of [1,2,3,6,5].entries()) {
      const stamp = newCanvas(144,144);
      const ink = stamp.getContext('2d');
      ink.imageSmoothingQuality = 'high';
      ink.filter = id===2 || id===3 ? 'sepia(.32) brightness(.96)' : 'sepia(.74) saturate(1.4) brightness(.86)';
      if (id===5 || !tile) ink.drawImage(crest,0,0,144,144);
      else ink.drawImage(sheet,index*tile,0,tile,tile,0,0,144,144);
      stamps.set(id,stamp);
    }
    return stamps;
  }

  function embroider(c,type,sheet,crest) {
    const stamps = threadPatterns(sheet,crest);
    for (const [x,y,w,h,angle,id] of embroidery[type]) {
      c.save();
      c.translate(x,y);
      c.rotate(angle);
      c.scale(w,h);
      const dye = c.createRadialGradient(0,0,.38,0,0,1.07);
      dye.addColorStop(0, '#310306');
      dye.addColorStop(.64, '#310306f7');
      dye.addColorStop(1, '#31030600');
      c.fillStyle = dye;
      c.fillRect(-1.08,-1.08,2.16,2.16);
      // Fit each silhouette to the fabric before the folds are lit and animated.
      const width = id===2 ? 1.31 : 1;
      const height = Math.min(.82, (id===2 ? 1.47 : 1.16)*w/h);
      c.globalAlpha = type==='portrait' ? .81 : .72;
      c.imageSmoothingQuality = 'high';
      c.drawImage(stamps.get(id),-width,-height,2*width,2*height);
      c.restore();
    }
  }

  function embers(c,w,h,t,strength){
    const phase=TAU*t/8;
    c.globalCompositeOperation='lighter';
    for(const [u,v,b,d,z] of ash){
      const q=mod(v+t/8*(z>.84?2:1),1);
      const x=(u+.065*q+.03*Math.sin(phase+v*28)+.01*Math.cos(phase*3+d*7))*w;
      const y=h*(1.08-q*(.24+.48*d));
      const r=(.5+2.4*Math.pow(b,5))*(.8+.28*z);
      const alpha=strength*(.58+.4*Math.sin(phase*4+u*8))*Math.sin(Math.PI*q)**1.35;
      sprite(c,firelight,x,y,r*4,r*4,alpha*.7);
      sprite(c,shine,x,y,r,r*(2+z),alpha*1.6,.45+Math.cos(phase*2+z*4)*.47);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
  }

  // Obsidian. Rasterize the actual heading once at a fixed reference size.
  // Only the light in the fractures and glints change between frames.
  function obsidian(title,font) {
    const {sin, min, max} = Math;
    const rand = seedRandom(40809);
    const W=1240, H=244, TW=1120;
    const canvas=newCanvas(W,H), pen=canvas.getContext('2d',{willReadFrequently:true});
    if(!pen) return;
    pen.font=font;
    pen.textAlign='center'; pen.textBaseline='alphabetic';
    pen.letterSpacing='-1.856px'; pen.wordSpacing='5.8px';
    const caption=title.textContent;
    const m=pen.measureText(caption);
    const baseline=Math.round(126+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5);
    pen.save();
    pen.translate(W/2,baseline);pen.scale(TW/m.width,1);
    pen.fillStyle=pen.strokeStyle='#fff';pen.lineWidth=1.15;pen.lineJoin='round';
    pen.strokeText(caption,0,0);pen.fillText(caption,0,0);
    pen.restore();
    const frame=pen.getImageData(0,0,W,H), mask=frame.data;
    const top=baseline-m.actualBoundingBoxAscent, bottom=baseline;
    const distance=new Float32Array(W*H);
    const active=[];
    for(let i=0;i<W*H;i++){
      const a=mask[i*4+3]/255;
      distance[i]=a>=.998?100:a;
      if(a) active.push(i);
    }
    if (!active.length) return;
    // A chamfer distance field lets a raking light pick out the bevel and serifs.
    for(const step of [1,-1]) {
      for(let i=step===1?W:distance.length-W-1;i>=W && i<distance.length-W;i+=step) {
        if(!distance[i]) continue;
        distance[i]=min(distance[i],1+distance[i-step],1+distance[i-W*step],
          1.414+distance[i-W*step-1],1.414+distance[i-W*step+1]);
      }
    }

    // Warp the boundaries of a Voronoi pattern to get irregular fissures.
    const R=new Float32Array(256*256);
    for(let i=0;i<R.length;i++) R[i]=rand();
    function field(x,y) {
      const i=Math.floor(x),j=Math.floor(y);
      let u=x-i,v=y-j;
      u=u*u*(3-2*u);v=v*v*(3-2*v);
      const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
      return (R[a+c]*(1-u)+R[b+c]*u)*(1-v)+(R[a+d]*(1-u)+R[b+d]*u)*v;
    }
    function rock(x,y) {
      const a=field(x*.038,y*.043), b=field(x*.024+17,y*.04);
      x+=7*a+3*field(x*.12,y*.12)+.8*field(x*.41,y*.41);
      y+=6*b+2*field(x*.19+12,y*.16);
      x/=28; y/=27;
      const k=Math.floor(x),l=Math.floor(y);
      let first=100,second=100;
      for(let i=k-1;i<=k+1;i++) for(let j=l-1;j<=l+1;j++){
        const dx=i+.1+.8*R[(i+j*256)&65535]-x;
        const dy=j+.1+.8*R[(i+j*256+618)&65535]-y;
        const dist=dx*dx+dy*dy;
        if(dist<first){second=first;first=dist}
        else if(dist<second) second=dist;
      }
      return (Math.sqrt(second)-Math.sqrt(first))*13;
    }
    function palette(hex){
      const colors=hex.split(' ').map(s=>[0,2,4].map(k=>parseInt(s.slice(k,k+2),16)));
      const result=new Uint8ClampedArray(1025*3);
      for(let j=0;j<=1024;j++){
        const pos=j/1024*(colors.length-1), k=min(colors.length-2,pos|0), f=pos-k;
        for(let ch=0;ch<3;ch++) result[j*3+ch]=colors[k][ch]*(1-f)+colors[k+1][ch]*f;
      }
      return result;
    }
    const stone=palette('100914 2b161a 6e2110 dc3b03 ff7602 ffca36 fffff3');
    const edge=palette('841b00 c8540e f89023 ffb947 ffea88 fff8c3 fffff9');
    const count=active.length, indexes=Int32Array.from(active);
    const phase=new Float32Array(count), rim=new Float32Array(count);
    const base=new Float32Array(count), seams=new Float32Array(count), metal=new Float32Array(count);
    const glints=[];
    for(let n=0;n<count;n++){
      const i=indexes[n], x=i%W, y=Math.floor(i/W);
      const dx=(distance[i+1]-distance[i-1])*.5, dy=(distance[i+W]-distance[i-W])*.5;
      const face=clamp(.48+.36*dx+.47*dy);
      const noise=field(.6*x,.6*y);
      const texture=field(x*.077,y*.076)*.44+field(x*.16,y*.13)*.3+field(x*.32,y*.31)*.16+noise*.1;
      const grit=(noise-.5)*.92+.38*(rand()-.5);
      const gap=rock(x,y), depth=(y-top)/(bottom-top);
      phase[n]=x*.012+2.2*depth;
      base[n]=.028+.16*(1-depth)+.32*(texture-.5)+.11*grit;
      seams[n]=Math.exp(-gap*1.15)*.86+Math.exp(-gap*.27)*.31;
      const d=distance[i], f=clamp((d-1.85)/1.75);
      rim[n]=1-f*f*(3-2*f);
      metal[n]=clamp(.11+face*.85+.11*sin(y*.22+x*.023)+.06*grit);
      if(d<1.3&&face>.81&&rand()<.022)glints.push([x,y,rand()]);
    }
    function glint(ctx,x,y,r,a) {
      ctx.globalAlpha=min(1,a);
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'#fffde7');g.addColorStop(.09,'#ffdfa7');
      g.addColorStop(.22,'#ff99127c');g.addColorStop(1,'#ef510000');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
      ctx.fillStyle='#fffddbbf';ctx.beginPath();
      ctx.moveTo(x-r*1.2,y);ctx.lineTo(x-1.6,y-1.4);
      ctx.lineTo(x,y-r*.59);ctx.lineTo(x+1.6,y-1.4);ctx.lineTo(x+r*1.2,y);
      ctx.lineTo(x+1.6,y+1.4);ctx.lineTo(x,y+r*.59);ctx.lineTo(x-1.6,y+1.4);
      ctx.closePath();ctx.fill();ctx.globalAlpha=1;
    }

    function illuminate(seconds){
      const p=seconds*TAU/8;
      for(let n=0;n<count;n++){
        const i=indexes[n]*4, pulse=.5+.5*sin(phase[n]-2*p);
        const c=3*Math.floor(1024*clamp(base[n]+seams[n]*(.56+.56*pulse)));
        const e=3*Math.floor(1024*clamp(.38+.56*metal[n]+.07*pulse));
        const trim=rim[n], heat=.19*seams[n]*pulse;
        mask[i]=stone[c]*(1-trim)+edge[e]*trim+heat*248;
        mask[i+1]=stone[c+1]*(1-trim)+edge[e+1]*trim+heat*205;
        mask[i+2]=stone[c+2]*(1-trim)+edge[e+2]*trim+heat*149;
      }
      pen.putImageData(frame,0,0);
      pen.globalCompositeOperation='lighter';
      for(let j=0;j<glints.length;j+=3){
        const [x,y,b]=glints[j];
        const glow=max(0,sin(b*TAU+p))**26*.24;
        if(glow>.08)glint(pen,x,y,11+20*b,glow);
      }
    }
    // The transparent padding keeps the highlights clear of the canvas edges.
    canvas.style.width=(100*W/TW)+'%';
    canvas.setAttribute('aria-hidden','true');
    illuminate(clock);
    title.append(canvas);
    title.classList.add('obsidian');
    return illuminate;
  }

  // Parade — one eight-second loop for wind, breath, lettering and sparks.
  const hero = document.querySelector('.hero');
  const photo = hero.querySelector('.panorama');
  const crest = photo.querySelector('.cover-mark img');
  const sheet = photo.querySelector('.banner-crests');
  const control = hero.querySelector('.effect-toggle');
  const wind = photo.querySelector('#wind');
  const fire = photo.querySelector('#flame');
  const clothLayer = wind.getContext('2d');
  const light = fire.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'goldendragon.effects';
  const random = seedRandom(97);
  const ash = Array.from({length:154},()=>[random(),random(),random(),random(),random()]);
  const power = {wind:1.06, flame:.79, breath:.47, ash:.64};
  let enabled = !reduce.matches && !navigator.connection?.saveData;
  let visible = false, scene = null, sourceURL = '';
  let clock = 3.75, frame, last = 0;
  let titleRequested = false, drawTitle;
  try { if (localStorage.getItem(key) === 'off') enabled=false; } catch {}

  // Skip the lettering work for direct visits to guides and the timetable.
  // Keep the readable CSS title if the font or canvas cannot be used.
  async function prepareTitle() {
    const title = photo.querySelector('.regalia h1');
    if (titleRequested || !document.fonts || !title) return;
    titleRequested = true;
    const font = '700 116px "Cinzel Decorative",Georgia,serif';
    try {
      const faces = await document.fonts.load(font, title.textContent);
      if (faces.length) drawTitle = obsidian(title, font);
    } catch (error) {
      if (!['NetworkError','SecurityError','SyntaxError'].includes(error.name)) throw error;
    }
  }

  function animate(now) {
    if (!last || now-last >= 32) {
      if (last) clock = (clock + Math.min(.08,(now-last)/1000)) % 8;
      last = now;
      const {flags, mantle, dragonFire, w, h} = scene;
      clothLayer.clearRect(0,0,w,h);
      light.clearRect(0,0,w,h);
      for (const flag of flags) flag(clothLayer,clock,power.wind);
      mantle(clothLayer,clock,power.wind);
      dragonFire(light,clock,power.flame,power.breath);
      embers(light,w,h,clock,power.ash);
      drawTitle?.(clock);
    }
    frame = requestAnimationFrame(animate);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    control.setAttribute('aria-pressed',String(enabled));
    hero.classList.toggle('no-motion',!enabled);
    if (scene && visible && !document.hidden && enabled) {
      frame = requestAnimationFrame(animate);
    }
  }

  // Use the same source as CSS, even in the self-contained recovery file.
  // A rotation can switch the image while an earlier decode is still in flight.
  async function loadArt() {
    if (!photo.offsetWidth) return;
    const url = getComputedStyle(photo).backgroundImage.slice(4,-1).replace(/^["']|["']$/g,'');
    if (!url || sourceURL === url) return;
    sourceURL = url;
    scene = null;
    delete hero.dataset.art;
    sync();
    wind.width = fire.width = 1;
    const img = new Image();
    img.src = url;
    try {
      await Promise.all([img.decode(),crest.decode(),sheet.decode().catch(()=>{})]);
      if (sourceURL !== url) return;
      const w = img.naturalWidth, h = img.naturalHeight;
      const type = w < h ? 'portrait' : 'landscape';
      wind.width = fire.width = w;
      wind.height = fire.height = h;
      embroider(clothLayer,type,sheet,crest);
      const canvas = newCanvas(w,h);
      const c = canvas.getContext('2d',{willReadFrequently:true});
      c.drawImage(img,0,0);
      c.drawImage(wind,0,0);
      scene = {
        w, h,
        flags: standards[type].map((shape,i)=>cloth(shape,i,canvas)),
        mantle: cape(canvas,type),
        dragonFire: dragon(canvas,type)
      };
      hero.dataset.art = type;
      control.hidden = false;
      sync();
    } catch (error) {
      if (sourceURL !== url) return;
      // Browsers can block canvas reads for separate files opened via file://.
      control.hidden = true;
      if (!['SecurityError','EncodingError'].includes(error.name)) throw error;
    }
  }

  control.addEventListener('click',()=>{
    enabled = !enabled;
    try { localStorage.setItem(key,enabled?'on':'off'); } catch {}
    sync();
  });
  reduce.addEventListener('change',()=>{
    enabled = !reduce.matches && !navigator.connection?.saveData;
    try { if (localStorage.getItem(key) === 'off') enabled=false; } catch {}
    sync();
  });
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(loadArt).observe(photo);
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    if (visible) prepareTitle();
    sync();
  }).observe(hero);
  sync();

  for (const card of document.querySelectorAll('.chapter')) {
    card.addEventListener('pointermove',event=>{
      if (reduce.matches || event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--glow-x',(event.clientX-rect.left)+'px');
      card.style.setProperty('--glow-y',(event.clientY-rect.top)+'px');
    });
  }
})();
