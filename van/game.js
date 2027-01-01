{
const $=i=>document.getElementById(i),V3=THREE.Vector3,R=Math.random,rnd=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let store={};try{store=JSON.parse(localStorage.getItem('van')||'{}')}catch{}
const save=()=>{try{localStorage.setItem('van',JSON.stringify(store))}catch{}};store.stars=store.stars||{};

// ---------- the mornings ----------
const DAYS=[
 {name:'School picture day',tip:'Dress them right',time:165,hide:.15,extra:[],toys:16,intro:'Stand still to dress a kid properly. Rush it and things go on wrong.',late:'The photographer went home.'},
 {name:'Grandma’s birthday',tip:'Don’t drop the cake',time:170,hide:.35,extra:['cake'],toys:20,intro:'The cake won’t survive a fall or a toss. Walk it to the trunk.',late:'Grandma blew out her own candles.'},
 {name:'5 AM flight',tip:'Don’t wake them',time:175,hide:.4,extra:['suitcase','suitcase'],toys:20,night:1,intro:'The kids are asleep. Fall down and you’ll wake them all.',late:'The plane is waving at you from the sky.'},
 {name:'Ball game in the rain',tip:'Mind the puddles',time:175,hide:.4,extra:['bat','cooler'],toys:18,rain:1,intro:'The driveway is slick. Don’t run through puddles.',late:'It’s the ninth inning.'},
 {name:'Cousin’s wedding',tip:'Everybody hides',time:195,hide:.8,extra:['gift','cake','suitcase'],toys:26,intro:'The kids know every hiding spot. Listen for giggles.',late:'You may now kiss the parking lot.'}];
const KIDS=[
 {name:'Pip',theme:'dragon',color:0xf0433a,shirt:0xf0433a,pants:0x3f7fd1,skin:0xffcfa3,hair:0xd9682b,style:'spike',trait:'strip',lines:['Clothes are itchy!','You can’t catch me!','I’m fast!','I need to pee!']},
 {name:'Olive',theme:'frog',color:0x3aa655,shirt:0x3aa655,pants:0x7b5bc4,skin:0xc98a5c,hair:0x3b2216,style:'buns',trait:'steal',lines:['I hid it.','It’s MY shoe now.','Finders keepers!','I’m helping!']},
 {name:'Gus',theme:'shark',color:0x2f7de1,shirt:0x2f7de1,pants:0xe07a3f,skin:0xffddbd,hair:0xf2cf6b,style:'mop',trait:'flop',lines:['My legs don’t work.','I’m a noodle.','Five more minutes.','Carry me.']}];
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const EXTRA={cake:'the cake',suitcase:'a suitcase',bat:'the bat bag',cooler:'the cooler',gift:'the gift'};

// ---------- scene ----------
const ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(42,1,.1,120);
const hemi=new THREE.HemisphereLight(0xffffff,0xd9b48f,1.5),sun=new THREE.DirectionalLight(0xfff1d6,2.1);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:50});sun.shadow.bias=-.004;sun.shadow.normalBias=.09;scene.add(hemi,sun,sun.target);
const grad=new THREE.DataTexture(new Uint8Array([130,185,235,255]),4,1,THREE.RedFormat);grad.needsUpdate=true;
const mats={},M=c=>mats[c]??=new THREE.MeshToonMaterial({color:c,gradientMap:grad,shadowSide:THREE.FrontSide});
const mesh=(g,c,p,x=0,y=0,z=0,sh=1)=>{const m=new THREE.Mesh(g,typeof c==='number'?M(c):c);m.position.set(x,y,z);m.castShadow=!!sh;m.receiveShadow=true;p.add(m);return m};
const SPH=new THREE.SphereGeometry(1,20,14),CYL=new THREE.CylinderGeometry(1,1,1,14);
const rbox=(w,h,d,r=.12)=>{r=Math.min(r,w/2,h/2,d/2);const g=new THREE.BoxGeometry(1,1,1,7,7,7),p=g.attributes.position,n=g.attributes.normal,v=new V3;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const s=[Math.sign(v.x),Math.sign(v.y),Math.sign(v.z)];
  // pull each half of the cube into its corner so the flats stay flat
  v.set(...['x','y','z'].map((a,k)=>Math.abs(v[a])>.499?s[k]*.5:s[k]*(Math.abs(v[a])-1/14)*(.5/(.5-1/14))));v.normalize();
  if(!isFinite(v.x))v.set(0,1,0);n.setXYZ(i,v.x,v.y,v.z);p.setXYZ(i,s[0]*(w/2-r)+v.x*r,s[1]*(h/2-r)+v.y*r,s[2]*(d/2-r)+v.z*r)}return g};
const ball=(p,c,r,x,y,z,sx=1,sy=1,sz=1)=>{const m=mesh(SPH,c,p,x,y,z);m.scale.set(r*sx,r*sy,r*sz);return m};
const flat=(w,d,c,x,z,y)=>{const m=mesh(new THREE.PlaneGeometry(w,d),c,scene,x,y,z,0);m.rotation.x=-Math.PI/2;return m};

// fold many little meshes into one per color, so phones have far less to draw
function bake(root){const inv=new THREE.Matrix4,by=new Map,gone=[];root.updateMatrixWorld(true);inv.copy(root.matrixWorld).invert();
 const walk=o=>{for(const c of o.children){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh){const g=c.geometry,idx=g.index,mx=new THREE.Matrix4().multiplyMatrices(inv,c.matrixWorld),nm=new THREE.Matrix3().getNormalMatrix(mx);for(const gr of Array.isArray(c.material)?g.groups:[{start:0,count:idx.count,materialIndex:-1}]){const m=gr.materialIndex<0?c.material:c.material[gr.materialIndex],k=m.uuid+c.castShadow;if(!by.has(k))by.set(k,{m,sh:c.castShadow,P:[],N:[]});const b=by.get(k),p=g.attributes.position,n=g.attributes.normal,v=new V3;for(let i=gr.start;i<gr.start+gr.count;i++){const q=idx.getX(i);v.fromBufferAttribute(p,q).applyMatrix4(mx);b.P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,q).applyMatrix3(nm).normalize();b.N.push(v.x,v.y,v.z)}}gone.push(c)}walk(c)}};
 walk(root);for(const c of gone)c.parent.remove(c);for(const b of by.values()){const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(b.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.N,3));const m=new THREE.Mesh(g,b.m);m.castShadow=b.sh;m.receiveShadow=true;m.userData.baked=1;root.add(m)}return root}
const keep=o=>{o.userData.keep=1;return o};

const boxes=[];                         // solid things: x0,x1,z0,z1,h
const solid=(x,z,w,d,h)=>boxes.push({a:x-w/2,b:x+w/2,c:z-d/2,d:z+d/2,h});
const block=(x,z,w,d,h,c,y=0)=>{if(!y)solid(x,z,w,d,h);return mesh(rbox(w,h,d,.13),c,scene,x,y+h/2,z)};
// rooms: x0,x1,z0,z1,floor,wall
const ROOMS={kitchen:[-3,8,-9,0,0xffe08a,0xbfe8d4],living:[-14,-3,-9,0,0xd98f63,0xffd8a8],bath:[-24,-14,-9,0,0xe4f4fb,0x8fd3ea],hall:[-24,8,0,3.6,0xe2a56b,0xfff0d2],kidsroom:[-24,-14,3.6,11.5,0xa9d8f5,0xffe27a],bedroom:[-14,-3,3.6,11.5,0xcbb4ea,0xf7c1d5],playroom:[-3,8,3.6,11.5,0x9fdc8c,0xffb59a]};
const paint=(x,z)=>{for(const k in ROOMS){const r=ROOMS[k];if(x>r[0]&&x<r[1]&&z>r[2]&&z<r[3])return r[5]}return 0xfff6e6},WH=2.9,TK=.24;
const SPOTS=[],HM={};
const slab=(x,z,w,d)=>{solid(x,z,w,d,WH);const c=[paint(x+w/2+.1,z),paint(x-w/2-.1,z),0xffffff,0xffffff,paint(x,z+d/2+.1),paint(x,z-d/2-.1)].map(M),m=new THREE.Mesh(new THREE.BoxGeometry(w,WH,d),c);m.position.set(x,WH/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);mesh(rbox(w+.04,.24,d+.06,.04),0xffffff,scene,x,.12,z,0);mesh(rbox(w+.06,.12,d+.1,.04),0xf08a6b,scene,x,WH,z,0)};
const run=(along,at,from,to,gaps=[])=>{const cuts=[from,...gaps.flat(),to];for(let i=0;i<cuts.length;i+=2){const pts=[cuts[i],...(along==='x'?[-14,-3]:[0,3.6]).filter(v=>v>cuts[i]+.1&&v<cuts[i+1]-.1),cuts[i+1]];for(let j=0;j<pts.length-1;j++){const p=pts[j],q=pts[j+1],L=q-p;along==='x'?slab((p+q)/2,at,L,TK):slab(at,(p+q)/2,TK,L)}}
 for(const g of gaps)for(const e of g){const x=along==='x'?e:at,z=along==='x'?at:e;mesh(rbox(.44,WH+.22,.44,.07),0xffffff,scene,x,WH/2,z)}};
const hang=(x,z,ry,w,h,c,y=1.75)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);mesh(rbox(w+.18,h+.18,.08,.04),0xffffff,g,0,0,0,0);mesh(rbox(w,h,.1,.03),c,g,0,0,.02,0);return g};
const windw=(x,z,ry)=>{const g=hang(x,z,ry,1.7,1.2,0x9fdcff,1.75);mesh(rbox(.07,1.2,.14,.02),0xffffff,g,0,0,.02,0);mesh(rbox(1.7,.07,.14,.02),0xffffff,g,0,0,.02,0)};
const art=(x,z,ry,c,d)=>{const g=hang(x,z,ry,.9,.9,c);ball(g,d,.24,0,.04,.05,1,1,.2);ball(g,d,.12,-.2,.26,.05,1,1,.2);ball(g,d,.12,.2,.26,.05,1,1,.2)};
const lamp=(x,z,c)=>{mesh(CYL,0x4a3b5c,scene,x,.75,z).scale.set(.05,1.5,.05);mesh(CYL,0x4a3b5c,scene,x,.05,z).scale.set(.28,.1,.28);const m=mesh(new THREE.CylinderGeometry(.24,.42,.5,16),c,scene,x,1.65,z);solid(x,z,.4,.4,1.5);return m};
const PI=Math.PI;
{ // ground and floors
 flat(110,90,0x86cf5b,0,0,-.03);flat(16,22,0xb9b6c4,16,2,-.015);for(let i=0;i<6;i++)flat(.1,22,0xa19eae,9.5+i*2.6,2,-.01);
 for(const k in ROOMS){const[a,b,c,d,f]=ROOMS[k];flat(b-a,d-c,f,(a+b)/2,(c+d)/2,0)}
 const tiles=(k,c)=>{const[a,b,z0,z1]=ROOMS[k],n=[];for(let x=a;x<b;x++)for(let z=z0;z<z1;z++)if((x+z)&1)n.push([x+.5,z+.5]);const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),M(c),n.length),o=new THREE.Object3D;o.rotation.x=-PI/2;n.forEach(([x,z],i)=>{o.position.set(x,.005,z);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.receiveShadow=true;scene.add(m)};tiles('kitchen',0xfff6d8);tiles('bath',0xb4def0);
 for(let i=1;i<9;i++)flat(11,.04,0xbf7850,-8.5,-9+i,.004);for(let i=1;i<4;i++)flat(32,.04,0xc98c55,-8,i*.9,.004);
 const disc=(r,c,x,z,y)=>{const m=mesh(new THREE.CircleGeometry(r,40),c,scene,x,y,z,0);m.rotation.x=-PI/2};
 disc(2.6,0xf0635a,-8.5,-5.8,.012);disc(2.1,0xffd9c9,-8.5,-5.8,.016);disc(2,0xffffff,-19,7,.012);disc(1.6,0xf08a3c,-19,7,.016);disc(1,0xffd23f,-19,7,.02);disc(2.2,0xffffff,-8.5,8,.012);flat(16,1.3,0xf0635a,-8,1.8,.01);flat(15.6,1,0xffd23f,-8,1.8,.014);flat(3.2,2.2,0x2f7de1,2.5,7.2,.012);flat(1.4,2,0x3aa655,9,1.8,.02);
 // walls and doorways
 run('x',-9,-24,8);run('x',11.5,-24,8);run('z',-24,-9,11.5);run('z',8,-9,11.5,[[-6.2,-3.8],[.7,2.9]]);
 run('x',0,-24,8,[[-20.2,-17.8],[-10.8,-6.6],[.4,3.2]]);run('x',3.6,-24,8,[[-20.4,-18],[-9.8,-7.2],[.9,4]]);
 run('z',-14,-9,0);run('z',-3,-9,0,[[-6.6,-2.6]]);run('z',-14,3.6,11.5,[[6.4,8.8]]);run('z',-3,3.6,11.5,[[6.8,9.2]]);
 // kitchen
 block(.6,-8.4,6.4,1,1.05,0x57b8a5);block(.6,-8.4,6.5,1.1,.12,0xfffaf0,1.02);block(.6,-8.68,6.4,.45,.75,0x57b8a5,1.95);block(4.6,-8.4,1.2,1.05,1.24,0xf0433a);for(const s of[-.28,.28])ball(scene,0x2b1a3d,.2,4.6+s,1.25,-8.4,1,.15,1);block(6.6,-8.3,1.5,1.2,2.3,0xf4f4fa);mesh(rbox(.07,.7,.08,.03),0xa19eae,scene,6.1,1.5,-7.66);
 HM.table=block(2.6,-4.4,2.8,1.5,.9,0xf08a3c);for(const[x,z]of[[1.7,-5.8],[3.5,-5.8],[1.7,-3],[3.5,-3]])block(x,z,.6,.6,.5,0xffd23f);ball(scene,0xf0433a,.16,2.4,1.02,-4.4);ball(scene,0x8fd64f,.16,2.7,1.02,-4.3);
 // living room
 block(-8.5,-8.4,3.4,.8,.6,0x8a5a3c);block(-8.5,-8.4,2.7,.16,1.5,0x2b1a3d,.62);mesh(rbox(2.5,1.3,.04,.02),0x6fc7f2,scene,-8.5,1.38,-8.3,0);
 HM.couch=block(-8.5,-3.6,4,1.1,.6,0x7b5bc4);block(-8.5,-3.05,4.2,.4,1.15,0x8f6fd6);block(-10.6,-3.6,.45,1.2,.85,0x8f6fd6);block(-6.4,-3.6,.45,1.2,.85,0x8f6fd6);block(-8.5,-5.8,1.8,.9,.42,0xfff3dc);
 block(-12.6,-5.6,1.4,1.4,.6,0x3aa655);block(-13.2,-5.6,.4,1.5,1.2,0x4fc06d);block(-13.5,-1.7,.7,2.4,2.2,0x8a5a3c);for(let i=0;i<12;i++)mesh(rbox(.3,.45,.14,.03),pick([0xf0433a,0x2f7de1,0xffd23f,0x3aa655]),scene,-13.1,.6+(i%3)*.62,-2.55+(i/3|0)*.55,0);block(-4.4,-8.3,1.9,.9,1.3,0x5b3a2a);mesh(rbox(1.7,.08,.4,.03),0xffffff,scene,-4.4,.85,-7.75);lamp(-12.9,-8.1,0xffd23f);
 // bathroom
 HM.tub=block(-22.7,-6.3,1.9,3.8,.7,0xffffff);mesh(rbox(1.45,.1,3.3,.05),0x5fc4ee,scene,-22.7,.7,-6.3,0);for(let i=0;i<9;i++)ball(scene,0xffffff,rnd(.15,.3),-22.7+rnd(-.5,.5),.78,-6.3+rnd(-1.4,1.4),1,.7,1);
 block(-18.8,-8.1,.75,.9,.5,0xffffff);block(-18.8,-8.6,.85,.35,1.05,0xffffff);block(-15.6,-8.4,2,.9,.95,0xf79ac0);ball(scene,0xffffff,.4,-15.6,.95,-8.35,1.1,.25,.8);for(const z of[-3.4,-1.6]){block(-14.8,z,1.1,1.2,1.1,0xf4f4fa);const m=ball(scene,0x4a6f9c,.36,-15.36,.58,z,.2,1,1)}
 // kids' room: a bed each, in their color
 [0xf0433a,0x3aa655,0x2f7de1].forEach((c,i)=>{const x=-22.7+i*2.9;{const b=block(x,10,1.7,2.6,.55,c);if(i===1)HM.bed=b}block(x,11.1,1.8,.25,1.2,0xffffff);block(x,10.8,1.2,.55,.22,0xffffff,.52)});block(-23.3,5.6,.9,2,1.2,0xffd23f);
 {const t=HM.tent=mesh(new THREE.ConeGeometry(1.15,2.3,6),0xf79ac0,scene,-15.4,1.15,4.95);solid(-15.4,4.95,1.5,1.5,1.6);ball(scene,0xffd23f,.14,-15.4,2.35,4.95)}
 // grown-ups' room
 HM.big=block(-8.5,10,3.3,2.6,.7,0x57b8a5);block(-8.5,11.2,3.6,.25,1.5,0x8a5a3c);for(const s of[-.8,.8])block(-8.5+s,10.8,1.2,.6,.25,0xffffff,.66);for(const s of[-1,1])block(-8.5+s*2.4,11,.8,.7,.65,0x8a5a3c);HM.wardrobe=block(-12.6,4.3,2.2,.95,2.35,0xe07a3f);for(const s of[-.12,.12])ball(scene,0xffd23f,.06,-12.6+s,1.2,4.8);block(-4.6,4.3,2.1,.9,1,0xe07a3f);hang(-4.6,3.78,0,1.1,1,0xd8f1ff,1.75);lamp(-3.7,10.8,0xf79ac0);
 // playroom
 HM.shelf=block(2.6,10.9,5,.8,1.1,0xffffff);for(let i=0;i<5;i++)mesh(rbox(.8,.7,.3,.08),[0xf0433a,0xffd23f,0x3aa655,0x2f7de1,0x7b5bc4][i],scene,.7+i*.95,.58,10.42);
 HM.pit=block(6.3,5.6,2.4,2.4,.42,0x7b5bc4);for(let i=0;i<46;i++)ball(scene,[0xf0433a,0xffd23f,0x3aa655,0x2f7de1,0xf79ac0][i%5],.2,6.3+rnd(-1,1),.47+rnd(-.05,.1),5.6+rnd(-1,1)).castShadow=false;
 block(-1.6,5.2,1.2,1.2,.5,0xffd23f);block(-1.6,6.4,.5,.5,.32,0xf0433a);block(-2.3,10.3,.6,1.6,1.4,0x3f5f4a);
 // hall
 block(5.4,3.15,2.4,.55,.5,0x57b8a5);block(-23.4,1.8,.7,.8,2.4,0x8a5a3c);ball(scene,0xfffaf0,.3,-23,1.95,1.8,.2,1,1);block(-15,.45,1.8,.5,.8,0x8a5a3c);block(-12.6,3.2,.7,.6,.5,0xe07a3f);ball(scene,0x3aa655,.5,-12.6,1,3.2);ball(scene,0x4fc06d,.33,-12.3,1.35,3.1);
 // places a kid can disappear into: where they sit, where you stand to look, and what wobbles
 const hs=(name,x,z,ax,az,m,y)=>{keep(m);SPOTS.push({name,x,z,ax,az,m,y,px:m.position.x,cool:0,shake:0})},last=()=>scene.children.at(-1);
 hs('wardrobe',-12.6,4.3,-12.6,5.5,HM.wardrobe);hs('tent',-15.4,4.95,-16.9,5.6,HM.tent);hs('bathtub',-22.7,-5.4,-21.2,-5.4,HM.tub,-.35);hs('ball pit',6.3,5.6,4.6,5.6,HM.pit,-.62);
 hs('bed',-19.8,10,-18.4,8.2,HM.bed);hs('couch',-8.5,-3.6,-8.5,-2.2,HM.couch);hs('table',2.6,-4.4,.6,-4.4,HM.table);hs('toy shelf',2.6,10.9,2.6,9.8,HM.shelf);hs('big bed',-8.5,10,-8.5,8.2,HM.big);
 hs('laundry',-23.1,-1.3,-21.8,-1.3,block(-23.1,-1.3,1.2,1.5,.75,0xf7f1e6),-.3);for(let i=0;i<9;i++)ball(scene,[0xf0433a,0xffd23f,0x2f7de1,0xf79ac0][i%4],.27,-23.1+rnd(-.4,.4),.78,-1.3+rnd(-.55,.55),1.2,.7,1);
 // windows and pictures
 for(const x of[-21,-16.8,-11.6,-6.2,-1.2,2])windw(x,-8.86,0);for(const x of[-19.8,-5.2,6.6])windw(x,11.36,PI);windw(-23.86,-2,PI/2);windw(-23.86,7.6,PI/2);windw(7.86,-1.8,-PI/2);windw(7.86,8.6,-PI/2);
 art(-16,3.46,PI,0xffd23f,0xf0433a);art(-12.4,.14,0,0x8fe0c0,0x7b5bc4);art(-5,.14,0,0xf79ac0,0x2f7de1);art(-5.4,3.46,PI,0xa9d8f5,0xf08a3c);art(-1.4,3.46,PI,0xffb59a,0x3aa655);art(5.6,.14,0,0xffd23f,0x2f7de1);art(-14.14,-6.5,-PI/2,0xffffff,0x3aa655);
 // garden
 for(const[x,z,k]of[[22.6,-5,1.6],[-27,3,1.7],[10.6,-9.5,1.1],[23,9,1.1],[-3,16,1],[7,15,.9],[-14,-13,1.6],[-2,-13,1.4],[17,-9,1.5]]){mesh(CYL,0x8a5a3c,scene,x,.6*k,z).scale.set(.22*k,1.2*k,.22*k);ball(scene,0x3aa655,k,x,1.9*k,z);ball(scene,0x5fc673,k*.7,x+.5*k,2.5*k,z+.2)}
 mesh(CYL,0x2b1a3d,scene,21,.6,5.4).scale.set(.07,1.2,.07);mesh(rbox(.9,.6,.5,.2),0xf0433a,scene,21,1.4,5.4);
 flat(7,60,0x5b5a68,29,0,-.02);for(let i=-7;i<8;i++)flat(.2,2,0xffffff,29,i*4,-.01);
 bake(scene);
}
const puddles=[[10.2,3.4,1],[13.2,2.6,1.15],[10,-1.2,.8],[17.2,3.2,1],[19.6,-3.6,.9],[15.4,-4.6,.9]].map(([x,z,q])=>{const m=mesh(new THREE.CircleGeometry(q,28),new THREE.MeshBasicMaterial({color:0x6fb4dc,transparent:true,opacity:.75}),scene,x,.012,z,0);m.rotation.x=-PI/2;m.scale.y=.75;m.visible=false;return{x,z,q,m}});


// ---------- van: faces the street (+x), sliding door on the curb side, wheel on the left
const van=new THREE.Group();scene.add(van);const VX=15.4,VZ=-1,DOOR=new V3(15.1,1.2,.6),TRUNK=new V3(10.4,1.1,-1),HOLD=new V3(11.5,1.2,-1),WHEEL=new V3(17,0,-3.15);solid(VX,VZ,8.4,2.8,2.6);boxes.at(-1).van=1;
const cargo=keep(new THREE.Group());van.add(cargo);let door,hatch,cab;const wheels=[],GLASS=new THREE.MeshBasicMaterial({color:0xcdf1ff,transparent:true,opacity:.13,side:THREE.DoubleSide,depthWrite:false});
{const T=0x19b5b0,C=0xfffaf0,D=0x2b1a3d,b=(p,w,h,d,c,x,y,z,q=.06)=>mesh(rbox(w,h,d,q),c,p,x,y,z);
 const panel=(p,c,z,draw,hole)=>{const sh=new THREE.Shape;draw(sh);if(hole){const h=new THREE.Path;hole.forEach(([x,y],i)=>i?h.lineTo(x,y):h.moveTo(x,y));h.closePath();sh.holes.push(h);const gs=new THREE.Shape;hole.forEach(([x,y],i)=>i?gs.lineTo(x,y):gs.moveTo(x,y));const g=new THREE.Mesh(new THREE.ShapeGeometry(gs),GLASS);g.position.z=z+.06;keep(g);p.add(g)}
  let g=new THREE.ExtrudeGeometry(sh,{depth:.1,bevelThickness:.025,bevelSize:.025,bevelSegments:2,curveSegments:14});const n=g.attributes.position.count;g.setIndex([...Array(n).keys()]);g.clearGroups();return mesh(g,c,p,0,0,z)};
 const poly=pts=>q=>{pts.forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.closePath()},rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
 const low1=e=>q=>{q.moveTo(11.25,.55);q.lineTo(11.98,.55);q.absarc(12.6,.55,.62,PI,0,true);q.lineTo(e,.55);q.lineTo(e,1.5);q.lineTo(11.2,1.5);q.closePath()};
 const low2=e=>q=>{q.moveTo(e,.55);q.lineTo(17.63,.55);q.absarc(18.25,.55,.62,PI,0,true);q.lineTo(19.45,.55);q.quadraticCurveTo(19.62,.58,19.6,.8);q.lineTo(19.55,1.2);q.quadraticCurveTo(19.5,1.46,19.2,1.48);q.lineTo(18.4,1.55);q.lineTo(e,1.5);q.closePath()};
 const up1=e=>q=>{q.moveTo(11.2,1.5);q.lineTo(e,1.5);q.lineTo(e,2.62);q.lineTo(11.6,2.62);q.quadraticCurveTo(11.28,2.62,11.25,2.3);q.closePath()};
 // curb side
 panel(van,T,.28,low1(14.3));panel(van,T,.28,low2(16));panel(van,C,.28,up1(14.3),rect(11.6,14.05,1.64,2.42));panel(van,C,.28,poly([[16,1.5],[18.4,1.55],[17.75,2.62],[16,2.62]]),[[16.22,1.64],[17.98,1.68],[17.52,2.42],[16.22,2.42]]);
 // driver's side
 panel(van,T,-2.4,low1(16.35));panel(van,T,-2.4,low2(17.55));panel(van,C,-2.4,up1(16.35),rect(11.6,16.1,1.64,2.42));panel(van,C,-2.4,poly([[17.55,1.5],[18.4,1.55],[17.75,2.62],[17.55,2.62]]));
 b(van,6.4,.2,2.86,C,14.65,2.7,VZ,.1).castShadow=false;for(const z of[-2,0])b(van,4.6,.07,.09,D,14.4,2.92,z,.03);for(const x of[12.4,14.4,16.4])for(const z of[-2,0])b(van,.08,.18,.08,D,x,2.84,z,.03);
 {const w=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.25),GLASS);w.rotation.set(0,PI/2,0);const g=keep(new THREE.Group());g.position.set(18.07,2.08,VZ);g.rotation.z=.546;g.add(w);van.add(g)}
 b(van,1.3,.14,2.74,T,18.9,1.48,VZ,.07);b(van,.14,.85,2.74,T,19.52,1.02,VZ,.06);b(van,.1,.3,1.35,D,19.6,1.08,VZ);for(let i=-2;i<3;i++)b(van,.12,.24,.05,C,19.62,1.08,VZ+i*.24,.02);
 b(van,.24,.24,2.95,C,19.68,.62,VZ,.1);b(van,.24,.24,2.95,C,11.08,.62,VZ,.1);b(van,.14,.45,2.74,T,11.24,.82,VZ);b(van,.05,.22,.6,0xffd23f,19.82,.62,VZ,.02);
 for(const z of[-2,0]){ball(van,0xfff2b0,.2,19.6,1.12,z,.5,1,1);b(van,.1,.42,.2,0xf0433a,11.15,1.25,z*1.12+.12)}
 b(van,8.1,.14,2.6,0x5d4b73,15.3,.56,VZ);b(van,.1,1.25,2.5,0xffb59a,12.92,1.2,VZ);b(van,3.1,.34,.8,0xf08a6b,14.6,.82,-1);b(van,3.1,.95,.22,0xf08a6b,14.6,1.15,-1.45,.1);
 b(van,.75,.3,.8,0xf08a6b,16.75,.8,-1.7);b(van,.2,1,.8,0xf08a6b,16.35,1.25,-1.7,.1);b(van,.4,.35,2.5,D,18.1,1.4,VZ,.12);{const w=mesh(new THREE.TorusGeometry(.24,.045,8,22),D,van,17.72,1.5,-1.7);w.rotation.set(0,PI/2,0)}
 for(const x of[[11.35,14.2],[16.1,19.1]])b(van,x[1]-x[0],.09,.03,0xffd23f,(x[0]+x[1])/2,1.36,.43,.01);b(van,4.9,.09,.03,0xffd23f,13.85,1.36,-2.45,.01);
 for(const z of[.62,-2.62])b(van,.16,.28,.24,C,17.95,1.72,z,.07);
 for(const z of[.22,-2.22])for(const x of[12.6,18.25]){const w=keep(new THREE.Group());w.position.set(x,.46,z);w.rotation.x=PI/2;van.add(w);mesh(CYL,D,w).scale.set(.47,.32,.47);mesh(CYL,C,w,0,(z>0?.15:-.15),0).scale.set(.26,.06,.26);for(let i=0;i<5;i++)ball(w,0x7d89a3,.045,Math.cos(i*1.257)*.16,z>0?.19:-.19,Math.sin(i*1.257)*.16);bake(w);wheels.push(w)}
 door=keep(new THREE.Group());van.add(door);panel(door,0x2cc9c3,.44,poly(rect(14.28,16.02,.57,1.5)));panel(door,C,.44,poly(rect(14.28,16.02,1.5,2.58)),rect(14.42,15.88,1.64,2.42));b(door,.28,.07,.08,D,15.75,1.32,.6,.03);bake(door);
 cab=keep(new THREE.Group());cab.position.set(17.55,0,-2.4);van.add(cab);panel(cab,0x2cc9c3,0,poly(rect(-1.18,-.02,.57,1.5)));panel(cab,C,0,poly(rect(-1.18,-.02,1.5,2.58)),rect(-1.04,-.14,1.64,2.42));b(cab,.28,.07,.08,D,-.95,1.32,-.06,.03);bake(cab);
 hatch=keep(new THREE.Group());hatch.position.set(11.22,2.62,VZ);van.add(hatch);b(hatch,.13,.55,2.6,T,0,-1.36,0);b(hatch,.13,.16,2.6,C,0,-.1,0);for(const z of[-1.2,1.2])b(hatch,.13,.95,.2,C,0,-.62,z);{const g=keep(new THREE.Mesh(new THREE.PlaneGeometry(2.3,.95),GLASS));g.rotation.y=PI/2;g.position.y=-.62;hatch.add(g)}b(hatch,.05,.2,.55,0xffffff,-.08,-1.36,0,.02);bake(hatch);
 bake(van);van.userData={d:1,h:0,c:0}}
const swing=(o,k,v,dt,q=7)=>{o[k]+=(v-o[k])*(1-Math.exp(-dt*q));return o[k]};

const trim=(g,th,kind,k=1)=>{const S=(c,r,x,y,z,a,b,d)=>ball(g,c,r*k,x*k,y*k,z*k,a,b,d);
 if(kind==='shoe'){if(th==='frog')for(const s of[-1,1]){S(0xffffff,.075,s*.08,.1,.2);S(0x1d1229,.04,s*.08,.12,.26)}
  if(th==='shark'){S(0x2f7de1,.09,0,.12,.14,.35,1.5,1);for(const s of[-1,0,1])S(0xffffff,.035,s*.07,-.02,.37,1,1.4,1)}
  if(th==='dragon')for(let i=0;i<3;i++)S(0xffd23f,.06,0,.13-.03*i,.02+i*.12,.5,1.5,.8)}
 else{if(th==='frog')for(const s of[-1,1]){S(0x3aa655,.13,s*.14,.5,-.06);S(0xffffff,.1,s*.14,.52,.01);S(0x1d1229,.055,s*.14,.53,.09)}
  if(th==='shark'){S(0x2f7de1,.2,0,.12,-.34,.3,1.4,1);S(0xffffff,.2,0,-.05,.2,1,1.2,.5);for(let i=-2;i<3;i++)S(0xffffff,.045,i*.07,.38,.09,.8,1.6,.7)}
  if(th==='dragon'){for(let i=0;i<4;i++)S(0xffd23f,.1,0,.42-i*.2,-.3+Math.abs(i-1.5)*.05,.4,1.1,1.3);S(0xffd23f,.2,0,-.05,.2,1,1.2,.5)}}};
const badge=(name,c,through)=>{const v=document.createElement('canvas');v.width=256;v.height=150;const x=v.getContext('2d');x.lineWidth=10;x.strokeStyle='#2b1a3d';x.fillStyle=hex(c);x.lineJoin='round';x.beginPath();x.moveTo(40,12);x.lineTo(216,12);x.quadraticCurveTo(246,12,246,42);x.lineTo(246,78);x.quadraticCurveTo(246,108,216,108);x.lineTo(152,108);x.lineTo(128,140);x.lineTo(104,108);x.lineTo(40,108);x.quadraticCurveTo(10,108,10,78);x.lineTo(10,42);x.quadraticCurveTo(10,12,40,12);x.closePath();x.fill();x.stroke();x.fillStyle='#fff';x.font='900 64px Nunito,system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(name,128,63);
 const m=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(v),depthTest:!through,transparent:true,fog:false}));m.material.map.colorSpace=THREE.SRGBColorSpace;m.scale.set(1.05,.615,1);m.renderOrder=5;scene.add(m);return m};

// ---------- floppy people: a rope skeleton that keeps trying to stand up ----------
const P={pel:0,ch:1,hd:2,eL:3,hL:4,eR:5,hR:6,kL:7,fL:8,kR:9,fR:10};
const LINK=[[0,1],[1,2],[1,3],[3,4],[1,5],[5,6],[0,7],[7,8],[0,9],[9,10]];
const STIFF=[.16,.075,.05,.03,.026,.03,.026,.1,.17,.1,.17];
const UP=new V3(0,1,0),q1=new THREE.Quaternion,q2=new THREE.Quaternion,t1=new V3,t2=new V3,t3=new V3;
const people=[];
class Person{
 constructor(o){Object.assign(this,o);const A=this.adult;
  this.D=A?{pel:.95,ch:1.5,hd:2.12,arm:.42,leg:.46,sh:.3,hip:.17,r:.36,l:.105,b:.3}:{pel:.44,ch:.76,hd:1.27,arm:.27,leg:.21,sh:.2,hip:.12,r:.39,l:.085,b:.24};
  this.p=[...Array(11)].map(()=>new V3);this.q=this.p.map(v=>v.clone());this.tg=this.p.map(v=>v.clone());
  this.root=new V3;this.vel=new V3;this.yaw=0;this.ph=R()*9;this.limp=0;this.wake=1;this.wear={};this.g=new THREE.Group();scene.add(this.g);this.build();people.push(this)}
 build(){const D=this.D,g=this.g,l=D.l,limb=(c,r)=>{const m=mesh(CYL,c,g);m.scale.set(r,1,r);return m},dot=(c,r)=>ball(g,c,r,0,0,0);
  const sl=this.shirt,sk=this.skin,pt=this.pants;
  this.limbs=[[1,3,limb(sl,l)],[3,4,limb(sk,l*.9)],[1,5,limb(sl,l)],[5,6,limb(sk,l*.9)],[0,7,limb(pt,l*1.15)],[7,8,limb(pt,l*1.15)],[0,9,limb(pt,l*1.15)],[9,10,limb(pt,l*1.15)]];
  this.joints=[[3,dot(sk,l)],[5,dot(sk,l)],[4,dot(sk,l*1.5)],[6,dot(sk,l*1.5)],[7,dot(pt,l*1.15)],[9,dot(pt,l*1.15)]];
  const T=this.torso=new THREE.Group();g.add(T);ball(T,sl,D.b,0,.06,0,1,1.25,.85);ball(T,pt,D.b*.95,0,-D.b*.75,0,1,.75,.88);
  const C=this.coat=new THREE.Group();T.add(C);const cc=this.color||0;ball(C,cc,D.b*1.3,0,0,0,1,1.25,.95);for(const y of[-.12,.03,.18])ball(C,0xffffff,.035,0,y,D.b*1.26-(Math.abs(y-.03)*.25));ball(C,cc,.17,0,.24,-.22,1.2,.8,.8);if(this.theme)trim(C,this.theme,'coat',.8);bake(keep(C));C.visible=false;
  this.feet=[8,10].map(i=>{const f=new THREE.Group();g.add(f);const a=ball(f,this.adult?0x4a3b5c:sk,l*1.35,0,0,l*.5,1,.75,1.6),b=new THREE.Group();f.add(b);ball(b,cc,l*1.9,0,.02,l*.8,1,.8,1.6);ball(b,cc,l*1.6,0,.13,-.02,1,1.1,1);ball(b,0xffffff,l*1.75,0,.2,-.02,1,.3,1);if(this.theme)trim(b,this.theme,'shoe',.9);bake(b);b.visible=false;return{i,f,a,b}});
  const H=this.head=new THREE.Group();g.add(H);const r=D.r;ball(H,sk,r,0,0,0,1,.96,.94);ball(H,sk,r*.2,-r*.97,-.02,0);ball(H,sk,r*.2,r*.97,-.02,0);
  this.eyes=[-1,1].map(s=>{const e=ball(H,0xffffff,r*.24,s*r*.34,r*.12,r*.78,1,1.15,.6);ball(e,0x1d1229,.5,0,0,.72,1,1,.6);return keep(e)});
  ball(H,new THREE.Color(sk).multiplyScalar(.88).getHex(),r*.16,0,-r*.1,r*.95);
  this.mouth=keep(ball(H,0x8c1f3a,r*.17,0,-r*.42,r*.78,1.3,.5,.5));for(const s of[-1,1])ball(H,0xff9c8f,r*.15,s*r*.56,-r*.22,r*.7,1,.7,.4);
  this.hairG=keep(new THREE.Group());H.add(this.hairG);this.setHair();bake(H);bake(T)}
 setHair(){const G=this.hairG,c=this.hair,r=this.D.r;G.clear();const b=(k,x,y,z,a=1,h=1,d=1)=>ball(G,c,r*k,r*x,r*y,r*z,a,h,d);b(1.04,0,.17,-.14,1,.92,.95);
  if(this.style==='spike')for(let i=0;i<7;i++)b(.24,-.6+i*.2,1.02-Math.abs(i-3)*.09,.1-(i%2)*.4,.6,1.8,.6);
  if(this.style==='buns'){b(.42,-.8,.85,-.1);b(.42,.8,.85,-.1)}
  if(this.style==='mop')for(let i=0;i<7;i++)b(.36,-.72+i*.24,.62+.1*(i%2),.52);
  if(this.style==='mom'){b(.55,0,.75,-.95);b(.4,.45,.75,.45,1.3,.6,.7);b(.4,-.3,.8,.45,1.2,.6,.7)}
  if(this.style==='dad'){for(let i=0;i<5;i++)b(.26,-.4+i*.2,.95,.35,1,.8,1);for(let i=0;i<7;i++)b(.22,-.6+i*.2,-.62-.12*(3-Math.abs(i-3)),  .55+.09*(3-Math.abs(i-3)))}bake(G)}
 place(x,z,yaw=0,y=0){this.root.set(x,y,z);this.vel.set(0,0,0);this.yaw=yaw;this.limp=0;this.wake=1;this.pose(0);this.p.forEach((p,i)=>{p.copy(this.tg[i]);this.q[i].copy(p)})}
 set(i,x,y,z){const s=Math.sin(this.yaw),c=Math.cos(this.yaw);this.tg[i].set(this.root.x+x*c+z*s,this.root.y+y,this.root.z-x*s+z*c)}
 pose(dt){const D=this.D,sp=hyp(this.vel.x,this.vel.z),run=clamp(sp/4.5,0,1.2);this.ph+=dt*(3+sp*(this.adult?2.1:3.6));const s=Math.sin(this.ph),c=Math.cos(this.ph),idle=1-Math.min(1,sp),bob=Math.abs(c)*.11*run+(idle*Math.sin(this.ph*.7)*.02),lean=run*(this.adult?.3:.16)+(this.panic||0)*.1,L=D.leg;
  const sway=s*.09*run+(this.load||0)*.07*Math.sin(this.ph*.6);
  const lo=this.sit&&this.adult?.5:0;this.set(0,sway*.4,D.pel+bob-lo,0);this.set(1,sway,D.ch+bob-lo,lean*.55);this.set(2,-sway*1.2,D.hd+bob-run*.04-lo,lean*1.15);
  const foot=(i,k,sd,s,c)=>{const z=s*L*1.05*run,y=.09+Math.max(0,c)*L*.75*run;this.set(i,sd*D.hip,y,z);this.set(k,sd*(D.hip+.05),(D.pel+y)/2,z/2+.12+.1*run)};
  if(this.sit){this.set(8,-D.hip,.2,-.4);this.set(7,-D.hip,.42,-.22);this.set(10,D.hip,.2,-.4);this.set(9,D.hip,.42,-.22)}else{foot(8,7,-1,s,c);foot(10,9,1,-s,-c)}
  const a=D.arm,hand=(h,e,sd,w)=>{let x=sd*(D.sh+a*.7),y=D.ch-a*1.25,z=w*a*1.3*run+.1;
   if(this.hold&&this.hold[sd<0?0:1]){x=sd*.3;y=D.ch+.12;z=.72}
   else if(this.tower){x=sd*.34;y=D.hd+.2;z=.1}
   else if(this.arms||(!this.adult&&sp>2&&!this.quiet)||this.sit){x=sd*(D.sh+a*.75);y=D.ch-lo+a*1.4+Math.sin(this.ph*2+sd)*.14;z=.1}
   this.set(h,x,y+bob,z);this.set(e,sd*(D.sh+a*.55),(D.ch+y)/2,z*.45)};hand(4,3,-1,-s);hand(6,5,1,s)}
 divePose(){const D=this.D,t=this.dv.t,q=clamp(t/AIR,0,1),air=t<AIR,th=air?Math.min(1,q/.3)*1.32+Math.max(0,q-.45)*.55:1.6,y=air?D.pel*(1-q)+.32*q+Math.sin(q*Math.PI)*.62:.3,uz=Math.sin(th),uy=Math.cos(th),nz=-uy,ny=uz,pt=(i,x,a,n)=>this.set(i,x,Math.max(.1,y+uy*a+ny*n),uz*a+nz*n),kick=air?Math.sin(t*34)*.09:0,open=Math.min(1,q/.25);
  pt(0,0,0,0);pt(1,0,.55,.05);pt(2,0,.98,.44);for(const[h,e,s]of[[4,3,-1],[6,5,1]]){pt(e,s*.32,.55+.4*open,.06);pt(h,s*(.3-.08*q),.55+.82*open,.12)}
  pt(7,-D.hip,-.45,kick);pt(8,-D.hip*1.1,-.9,.06+kick*1.6);pt(9,D.hip,-.45,-kick);pt(10,D.hip*1.1,-.9,.06-kick*1.6)}
 kick(x,y,z,spin=.03){this.p.forEach((p,i)=>{this.q[i].set(p.x-x/60+rnd(-spin,spin),p.y-y/60+rnd(-spin,spin),p.z-z/60+rnd(-spin,spin))})}
 flop(t,x=0,y=0,z=0,s){this.limp=t;this.wake=0;if(x||y||z)this.kick(x,y,z,s)}
 step(dt){const lim=this.limp>0||this.held,D=this.D;
  if(this.limp>0&&!this.held){if(!this.asleep)this.limp-=dt;this.root.set(this.p[0].x,this.root.y,this.p[0].z);if(this.limp<=0){this.vel.set(0,0,0);this.root.y=0;const[x,z]=reach(this.root.x,this.root.z);if(hyp(x-this.root.x,z-this.root.z)>.7){this.root.x=x;this.root.z=z}}}
  if(!lim){this.wake=Math.min(1,this.wake+dt*1.6);this.dv?this.divePose():this.pose(dt)}
  const g=lim?-.0062:-.0062*(1-this.wake),dm=lim?.988:this.dv?.55:.80;
  for(let i=0;i<11;i++){const p=this.p[i],q=this.q[i];t1.subVectors(p,q).multiplyScalar(dm);if(t1.length()>.45)t1.setLength(.45);q.copy(p);p.add(t1);p.y+=g;
   if(!lim){const k=this.dv?.3:STIFF[i]*this.wake*this.wake*(this.adult?1:1.25);t2.subVectors(this.tg[i],p);p.addScaledVector(t2,k*1.6)}}
  if(this.held){const h=this.held;t1.copy(h.by.p[h.side<0?4:6]);t2.set(Math.sin(h.by.yaw)*.16,-.02,Math.cos(h.by.yaw)*.16).add(t1);this.p[1].lerp(t2,.5);this.root.set(this.p[0].x,0,this.p[0].z);let d=h.by.yaw+Math.PI-this.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));this.yaw+=d*.08;if(this.wig){this.p[4].x+=rnd(-.05,.05);this.p[6].y+=rnd(-.06,.06);this.p[8].x+=rnd(-.07,.07);this.p[10].z+=rnd(-.07,.07)}}
  const len=[D.ch-D.pel,D.hd-D.ch,D.arm,D.arm,D.arm,D.arm,D.leg,D.leg,D.leg,D.leg];
  for(let n=0;n<4;n++){LINK.forEach(([a,b],i)=>{const A=this.p[a],B=this.p[b];t1.subVectors(B,A);const L=t1.length()||.001,want=i>1&&!lim?Math.min(L,len[i]*1.12):len[i];t1.multiplyScalar((L-want)/L*.5);A.add(t1);B.sub(t1)});
   t1.subVectors(this.p[2],this.p[0]);const L=t1.length()||.001,mn=(D.hd-D.pel)*.62;if(L<mn){t1.multiplyScalar((L-mn)/L*.5);this.p[0].add(t1);this.p[2].sub(t1)}}
  if(!this.sit&&!this.hid)for(let i=0;i<11;i++){const p=this.p[i],q=this.q[i],r=i===2?D.r*.9:i<2?D.b*.8:.09;
   if(p.y<r){p.y=r;if(lim){const vy=p.y-q.y;q.y=p.y+Math.min(0,vy)*.35;q.x+=(p.x-q.x)*.18;q.z+=(p.z-q.z)*.18}}
   if(lim)hitBoxes(p,r*.8);p.x=clamp(p.x,-23.7,23.5);p.z=clamp(p.z,-8.7,13)}}
 draw(){for(const[a,b,m]of this.limbs){const A=this.p[a],B=this.p[b];t1.subVectors(B,A);const L=t1.length();m.position.addVectors(A,B).multiplyScalar(.5);m.scale.y=L||.01;m.quaternion.setFromUnitVectors(UP,t1.normalize())}
  for(const[i,m]of this.joints)m.position.copy(this.p[i]);
  q2.setFromAxisAngle(UP,this.yaw);
  t1.subVectors(this.p[1],this.p[0]).normalize();this.torso.position.lerpVectors(this.p[0],this.p[1],.62);this.torso.quaternion.copy(q1.setFromUnitVectors(UP,t1)).multiply(q2);
  t1.subVectors(this.p[2],this.p[1]).normalize();this.head.position.copy(this.p[2]);this.head.quaternion.copy(q1.setFromUnitVectors(UP,t1)).multiply(q2);
  const z=this.asleep,o=(this.limp>0||this.held)&&!z,t=performance.now()/1000;this.mouth.scale.y=this.D.r*(o?.2+.05*Math.sin(t*20):this.talk>0?.1+.09*Math.abs(Math.sin(t*14)):.055);
  const bl=z?.08:(t+this.ph*0+this.D.r*9)%3.1<.12?.15:1;for(const e of this.eyes)e.scale.y=this.D.r*.276*bl*(o?1.25:1);
  if(this.squish){const k=this.squish;this.head.scale.set(1+k*.14,1-k*.08,1-k*.2)}else this.head.scale.setScalar(1);
  this.feet.forEach(({i,f},n)=>{f.position.copy(this.p[i]);f.quaternion.copy(q2);f.rotateY((n?1:-1)*(this.wrongFeet&&this.wear.shoes?-.75:.2));if(o)f.rotateX(-.7)})}
 dress(k,bad){this.wear[k]=1;this.wearT=0;if(k==='shoes'){this.wrongFeet=!!bad;this.feet.forEach(f=>{f.a.visible=false;f.b.visible=true})}else{this.coat.visible=true;this.back=!!bad;this.coat.rotation.y=this.back?Math.PI:0;for(const i of[0,2])this.limbs[i][2].material=M(this.color),this.limbs[i][2].scale.x=this.limbs[i][2].scale.z=this.D.l*1.5}}
 fix(){this.wrongFeet=false;this.back=false;this.coat.rotation.y=0}
 wrong(){return[this.wear.shoes&&this.wrongFeet&&'shoes',this.wear.coat&&this.back&&'coat'].filter(Boolean)}
 strip(k){this.wear[k]=0;if(k==='shoes')this.feet.forEach(f=>{f.a.visible=true;f.b.visible=false});else{this.coat.visible=false;for(const i of[0,2])this.limbs[i][2].material=M(this.shirt),this.limbs[i][2].scale.x=this.limbs[i][2].scale.z=this.D.l}}
}
function hitBoxes(p,r){for(const b of boxes){if(p.x<b.a-r||p.x>b.b+r||p.z<b.c-r||p.z>b.d+r||p.y>b.h+r)continue;const d=[p.x-b.a+r,b.b+r-p.x,p.z-b.c+r,b.d+r-p.z,b.h+r-p.y],m=Math.min(...d),i=d.indexOf(m);if(i===0)p.x-=m;else if(i===1)p.x+=m;else if(i===2)p.z-=m;else if(i===3)p.z+=m;else p.y+=m}}
function slide(o,r){for(const b of boxes){if(o.x<=b.a-r||o.x>=b.b+r||o.z<=b.c-r||o.z>=b.d+r)continue;const d=[o.x-b.a+r,b.b+r-o.x,o.z-b.c+r,b.d+r-o.z],m=Math.min(...d),i=d.indexOf(m);if(i===0)o.x-=m;else if(i===1)o.x+=m;else if(i===2)o.z-=m;else o.z+=m}o.x=clamp(o.x,-23.5,23);o.z=clamp(o.z,-8.5,12.5)}

// ---------- finding a way round the house ----------
const GW=95,GH=44,gx=x=>clamp(Math.round((x+24)*2),0,GW-1),gz=z=>clamp(Math.round((z+9)*2),0,GH-1),open=new Uint8Array(GW*GH);
for(let i=0;i<GW;i++)for(let j=0;j<GH;j++){const x=i/2-24,z=j/2-9;open[j*GW+i]=x>-23.6&&z>-8.6&&z<12.2&&!boxes.some(b=>x>b.a-.36&&x<b.b+.36&&z>b.c-.36&&z<b.d+.36)?1:0}
const N4=[1,-1,GW,-GW],nearOpen=k=>{if(open[k])return k;for(let r=1;r<7;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const n=k+a+b*GW;if((k%GW)+a>=0&&(k%GW)+a<GW&&open[n])return n}return k};
function flow(x,z){const f=new Int16Array(GW*GH).fill(-1),s=nearOpen(gz(z)*GW+gx(x)),Q=[s];f[s]=0;for(let h=0;h<Q.length;h++){const k=Q[h];for(const d of N4){const n=k+d;if(n>=0&&n<f.length&&open[n]&&f[n]<0&&Math.abs(n%GW-k%GW)<2){f[n]=f[k]+1;Q.push(n)}}}return f}
const REACH=flow(4,1.8);
const clearLine=(a,b)=>{const L=hyp(b.x-a.x,b.z-a.z);for(let q=.4;q<L;q+=.3){const x=a.x+(b.x-a.x)*q/L,z=a.z+(b.z-a.z)*q/L;for(const w of boxes)if(w.h>2&&!w.van&&x>w.a&&x<w.b&&z>w.c&&z<w.d)return 0}return 1};
const reach=(x,z)=>{const i=gx(x),j=gz(z);if(REACH[j*GW+i]>=0)return[x,z];let b=null,bd=1e9;for(let k=0;k<REACH.length;k++)if(REACH[k]>=0){const d=(k%GW-i)**2+((k/GW|0)-j)**2;if(d<bd){bd=d;b=k}}return[b%GW/2-24,(b/GW|0)/2-9]};
function spot(house=1){for(;;){const x=house?rnd(-23,7.2):rnd(9.5,21),z=house?rnd(-8,10.8):rnd(1.5,9),k=gz(z)*GW+gx(x);if(open[k]&&REACH[k]>=0)return[k%GW/2-24,(k/GW|0)/2-9]}}

// ---------- things ----------
const things=[];
function makeThing(kind,x,z,owner,color=0xffffff,sub){const g=new THREE.Group();scene.add(g);const B=(w,h,d,c,x=0,y=0,z=0,r=.06)=>mesh(rbox(w,h,d,r),c,g,x,y,z),S=(c,r,x,y,z,a,b,d)=>ball(g,c,r,x,y,z,a,b,d);let r=.24;
 if(kind==='shoes')for(const s of[-1,1]){const f=new THREE.Group();f.position.set(s*.2,0,0);g.add(f);trim(f,owner.theme,'shoe');S(color,.17,s*.2,-.06,.12,1,.8,1.6);S(color,.15,s*.2,.1,-.05,1,1.3,1);S(0xffffff,.16,s*.2,.24,-.05,1,.35,1)}
 if(kind==='coat'){trim(g,owner.theme,'coat');S(color,.36,0,0,0,1,1,.6);S(color,.14,-.4,.02,0,1.7,1,1);S(color,.14,.4,.02,0,1.7,1,1);S(color,.18,0,.32,-.1,1.2,.8,.8);for(const y of[-.16,0,.16])S(0xffffff,.04,0,y,.22)}
 if(kind==='cake'){const m=mesh(CYL,0xffb3cf,g,0,0,0);m.scale.set(.38,.36,.38);const n=mesh(CYL,0xfffaf0,g,0,.2,0);n.scale.set(.4,.1,.4);const p=mesh(CYL,0xffffff,g,0,-.2,0);p.scale.set(.5,.05,.5);for(let i=0;i<5;i++)B(.05,.22,.05,0x2f7de1,Math.cos(i*1.26)*.2,.34,Math.sin(i*1.26)*.2,.02)}
 if(kind==='suitcase'){B(.8,.6,.32,0xe07a3f);B(.12,.62,.34,0x8a5a3c,-.22);B(.12,.62,.34,0x8a5a3c,.22);B(.3,.1,.08,0x2b1a3d,0,.36)}
 if(kind==='bat'){B(.3,.3,1,0x7b5bc4);S(0xe2a56b,.1,.05,.05,.65,1,1,3);S(0xffffff,.14,-.2,.18,0)}
 if(kind==='cooler'){B(.75,.42,.5,0xf0433a);B(.8,.16,.55,0xffffff,0,.26)}
 if(kind==='gift'){B(.6,.55,.6,0x7b5bc4);B(.14,.57,.62,0xffd23f);B(.62,.57,.14,0xffd23f);S(0xffd23f,.14,-.13,.36,0,1.3,.8,.7);S(0xffd23f,.14,.13,.36,0,1.3,.8,.7)}
 if(kind==='toy'){r=.15;const Y=0xffd23f,Rd=0xf0433a,Bl=0x2f7de1,Gr=0x3aa655,Pu=0x7b5bc4,Pk=0xf79ac0,Dk=0x2b1a3d,W=0xffffff,wh=(a,b,y=-.07,q=.07)=>{for(const i of[-1,1])for(const j of[-1,1])S(Dk,q,i*a,y,j*b,.6,1,1)};
  const T={ball(){S(pick([Rd,Bl,Pu]),.24,0,.09,0);const m=mesh(new THREE.TorusGeometry(.235,.035,8,24),W,g,0,.09,0);m.rotation.y=R()*3},
   duck(){S(Y,.19,0,0,0,1,.8,1.25);S(Y,.14,0,.19,.12);S(0xf08a3c,.06,0,.18,.27,1.3,.6,1.2);for(const i of[-1,1])S(Dk,.025,i*.07,.23,.23)},
   car(){B(.3,.14,.5,Rd);B(.24,.14,.24,0xa9d8f5,0,.13,-.02);wh(.15,.16)},
   truck(){B(.32,.12,.6,Y,0,0,0);B(.3,.22,.18,Y,0,.14,.2);B(.34,.2,.34,0xf08a3c,0,.16,-.12);wh(.17,.2)},
   train(){B(.24,.18,.5,Bl,0,.04,0);B(.26,.26,.2,Rd,0,.18,-.14);const m=mesh(CYL,Y,g,0,.22,.14);m.scale.set(.05,.18,.05);wh(.13,.15);S(Y,.05,0,.05,.26)},
   blocks(){[[-.14,0,Rd,0],[.15,.02,Bl,.4],[0,0,Y,.2,.26]].forEach(([x,z,c,ry,y])=>{const m=B(.25,.25,.25,c,x,y||0,z,.04);m.rotation.y=ry})},
   dino(){S(Gr,.2,0,.12,0,.9,1,1.3);S(Gr,.14,0,.36,.22,.9,.9,1.2);S(Gr,.1,0,.05,-.32,.7,.7,2);for(const i of[-1,1]){S(Gr,.08,i*.11,-.06,.04,.9,1.2,1);S(Dk,.025,i*.08,.42,.31)}for(let i=0;i<4;i++)S(Y,.06,0,.38-i*.07,.08-i*.13,.4,1,1)},
   teddy(){const c=0xb9763f;S(c,.19,0,.03,0,1,1.05,.9);S(c,.16,0,.29,.02);for(const i of[-1,1]){S(c,.07,i*.12,.42,.02);S(c,.08,i*.19,.08,.06);S(c,.09,i*.12,-.08,.14);S(Dk,.022,i*.05,.32,.17)}S(0xf0d2a8,.07,0,.26,.15)},
   robot(){B(.32,.3,.24,0xa9b4c9,0,.06,0);B(.24,.2,.2,0xc9d2e2,0,.32,0);for(const i of[-1,1]){S(Rd,.035,i*.06,.34,.11);B(.07,.22,.09,0x7d89a3,i*.21,.05,0);B(.1,.1,.16,0x7d89a3,i*.09,-.12,.02)}S(Y,.04,0,.49,0);S(Bl,.05,0,.08,.13)},
   rings(){[[.24,Rd],[.2,0xf08a3c],[.16,Y],[.12,Gr]].forEach(([q,c],i)=>{const m=mesh(new THREE.TorusGeometry(q,.065,8,20),c,g,0,-.07+i*.11,0);m.rotation.x=PI/2});S(Bl,.08,0,.38,0)},
   rocket(){S(W,.16,0,.2,0,1,2,1);S(Rd,.1,0,.46,0,1,1.3,1);S(Bl,.06,0,.27,.14);for(let i=0;i<3;i++){const m=B(.05,.2,.2,Rd,Math.sin(i*2.1)*.17,-.03,Math.cos(i*2.1)*.17,.02);m.rotation.y=i*2.1}},
   plane(){S(Bl,.13,0,.04,0,.9,.9,2.3);B(.8,.05,.18,Y,0,.05,.04);B(.3,.04,.11,Y,0,.07,-.24);B(.04,.18,.12,Rd,0,.15,-.24);S(Rd,.05,0,.04,.31)},
   drum(){const m=mesh(CYL,Rd,g,0,.03,0);m.scale.set(.24,.28,.24);const n=mesh(CYL,W,g,0,.18,0);n.scale.set(.25,.05,.25);for(const i of[-1,1]){const k=B(.035,.035,.4,0xb9763f,i*.08,.24,0,.015);k.rotation.y=i*.5}},
   xylo(){[Rd,0xf08a3c,Y,Gr,Bl,Pu].forEach((c,i)=>B(.46-i*.045,.06,.09,c,0,0,-.27+i*.11,.02));B(.05,.05,.6,0xb9763f,.12,-.06,0);B(.05,.05,.6,0xb9763f,-.12,-.06,0)},
   top(){S(Pu,.2,0,.06,0,1,.65,1);S(Y,.14,0,.12,0,1,.6,1);const m=mesh(CYL,Rd,g,0,.26,0);m.scale.set(.03,.18,.03);S(Rd,.05,0,-.09,0)},
   crayon(){const c=pick([Rd,Gr,Bl,Pk]),m=mesh(CYL,c,g,0,-.04,0);m.scale.set(.08,.55,.08);m.rotation.x=PI/2;const n=mesh(new THREE.ConeGeometry(.08,.16,12),c,g,0,-.04,.35);n.rotation.x=PI/2},
   unicorn(){S(W,.17,0,.14,0,.8,.85,1.5);S(W,.12,0,.36,.24,.9,1,1.2);const n=mesh(new THREE.ConeGeometry(.035,.2,10),Y,g,0,.52,.27);n.rotation.x=.3;for(let i=0;i<3;i++)S([Pk,Pu,Bl][i],.07,0,.43-i*.09,.13-i*.05);S(Pk,.08,0,.16,-.3,.7,1.5,.7);for(const i of[-1,1])for(const j of[-1,1])S(W,.05,i*.08,-.06,j*.13,1,1.9,1)},
   banana(){for(let i=-2;i<3;i++)S(Y,.075,i*.1,-.05+i*i*.03,0,1.1,1,1);S(Dk,.035,.25,.1,0)},
   octopus(){S(Pk,.19,0,.17,0,1,1.05,1);for(let i=0;i<6;i++)S(Pk,.07,Math.sin(i*1.05)*.2,-.07,Math.cos(i*1.05)*.2,1,.8,1);for(const i of[-1,1]){S(W,.055,i*.07,.2,.16);S(Dk,.03,i*.07,.2,.21)}},
   skateboard(){B(.36,.06,.95,0xf08a3c,0,-.02,0,.03);B(.3,.065,.3,Bl,0,-.015,0,.02);wh(.14,.32,-.09,.06)}};
  const names=Object.keys(T),n=sub??names[makeThing.n=((makeThing.n??(R()*20|0))+1)%names.length];T[n]();g.userData.toy=n;g.scale.setScalar(n==='skateboard'?1.25:1.4);r=.2}
 if(kind==='cat'){r=.22;const c=0x8b7f8f;S(c,.27,0,.02,0,.9,.85,1.5);S(c,.22,0,.22,.36);S(0xffffff,.13,0,.1,.3);for(const s of[-1,1]){S(c,.09,s*.13,.42,.34,.8,1.4,.6);S(0xb8e04a,.05,s*.09,.26,.55);S(0x1d1229,.03,s*.09,.26,.595);S(0xffffff,.07,s*.13,-.18,.25);S(0xffffff,.07,s*.13,-.18,-.25)}S(0xf79ac0,.03,0,.19,.58);const t=S(c,.12,0,.3,-.42,.8,2.6,.8);t.rotation.x=-.3;g.userData.tail=t}
 keep(g.userData.tail||new THREE.Object3D);bake(g);let tag;if(owner){g.scale.setScalar(1.35);tag=badge(owner.name,owner.color)}let ring;if(kind!=='toy'&&kind!=='cat'){ring=mesh(new THREE.RingGeometry(.5,.62,28),new THREE.MeshBasicMaterial({color:owner?color:0xffffff}),scene,0,.03,0,0);ring.rotation.x=-Math.PI/2;ring.receiveShadow=false}
 const t={kind,g,ring,tag,toy:g.userData.toy,owner,r,p:new V3(x,r+.02,z),v:new V3,yaw:R()*6,held:null,done:0,seed:R()*9};things.push(t);return t}
const drop=t=>{t.g.traverse(m=>m.userData.baked&&m.geometry.dispose());scene.remove(t.g);cargo.remove(t.g);if(t.tag){scene.remove(t.tag);t.tag.material.map.dispose();t.tag.material.dispose()}if(t.ring)scene.remove(t.ring);const i=things.indexOf(t);if(i>=0)things.splice(i,1)};

// ---------- sound ----------
let AC,master,mute=!!store.mute;
function audio(){if(!AC){try{AC=new(window.AudioContext||webkitAudioContext);master=AC.createGain();master.gain.value=mute?0:.5;master.connect(AC.destination)}catch{}}AC?.resume?.()}
let ear=null;function tone(f,d=.15,type='sine',v=.2,to=f,at=0){if(!AC)return;const t=AC.currentTime+at,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);if(ear&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=ear.pan;g.gain.setValueAtTime(v*ear.vol,t);g.connect(p).connect(master)}else g.connect(master);o.start(t);o.stop(t+d+.02)}
const sfx={grab:()=>tone(220,.12,'square',.08,520),toss:()=>tone(300,.35,'sine',.25,900),boing:()=>{tone(160,.18,'triangle',.3,420);tone(420,.25,'triangle',.25,140,.18)},thud:()=>tone(120,.16,'sine',.5,40),dress:()=>{tone(520,.1,'square',.07);tone(780,.14,'square',.07,780,.09)},van:()=>{tone(90,.2,'sine',.6,45);[523,659,784].forEach((f,i)=>tone(f,.16,'square',.07,f,.1+i*.08))},horn:()=>{for(const a of[0,.28]){tone(370,.2,'sawtooth',.12,370,a);tone(466,.2,'sawtooth',.12,466,a)}},giggle:()=>{for(let i=0;i<5;i++)tone(760+(i%2)*170,.07,'triangle',.3,900,i*.09)},find:()=>{tone(400,.1,'square',.08,800);tone(800,.18,'square',.08,1200,.1)},splat:()=>{tone(200,.25,'sawtooth',.2,40)},engine:()=>{for(let i=0;i<5;i++)tone(70,.09,'sawtooth',.18,55,i*.1);tone(60,.9,'sawtooth',.14,110,.55)},say:c=>{const b=c.adult?230:rnd(480,700);for(let i=0;i<4;i++)tone(b*rnd(.85,1.25),.07,'triangle',.12,b,i*.08)},meow:()=>tone(600,.4,'sawtooth',.06,350),tick:()=>tone(1400,.03,'square',.06),slip:()=>tone(900,.4,'sine',.2,150),click:()=>tone(2200,.05,'square',.12,900)};
const TUNE=[0,7,4,7,0,7,4,7,5,12,9,12,7,14,11,14];let beat=0,beatT=0;
function music(dt){if(!AC||mute)return;beatT-=dt;if(beatT>0)return;beatT+=G.left<30?.17:.235;const n=TUNE[beat%16],b=98*2**(n/12);if(beat%2===0)tone(b,.16,'triangle',.2);else{tone(b*4,.05,'square',.025);tone(b*5,.05,'square',.02)}if(beat%8===6||beat%8===3)tone(b*8,.09,'triangle',.05);beat++}

// ---------- game state ----------
const parent=new Person({adult:1,name:'You',shirt:0xf08a3c,pants:0x3d4f8f,skin:0xffcfa3,hair:0x6b3a20,style:'mom',color:0});
const kids=KIDS.map(k=>new Person({...k,kid:1}));
for(const k of kids)k.tag=badge(k.name,k.color,1);
let role=store.role||(store.dad?'dad':'mom');if(!['mom','dad','0','1','2'].includes(role))role='mom';
const G={me:parent,search:null,mode:'title',day:0,left:150,t:0,bag:[],shake:0};window.vanGame={G,parent,kids,things};
const inp={x:0,z:0,key:{}},eye={yaw:-PI/2,pitch:.4,d:5,hand:0};
const icon={shoes:'<path d="M5 3h7v9l7 3q3 1 2 5H5z"/>',coat:'<path d="M8 3h8l5 5-3 4-2-1v10H8V11l-2 1-3-4z"/>',van:'<path d="M2 5h13l5 6 2 1v6h-3a2.5 2.5 0 0 1-5 0H9a2.5 2.5 0 0 1-5 0H2zM5 8v4h5V8zm7 0v4h5l-3-4z" fill-rule="evenodd"/>'};
const tags=[...kids,parent].map(c=>{const s=document.createElement('div');s.className='say';$('tags').append(s);const e=document.createElement('div');e.className='edge';e.hidden=true;e.style.background=hex(c.color||0x19b5b0);e.textContent=c.kid?c.name[0]:'V';$('tags').append(e);c.sayEl=s;c.edgeEl=e;return c});
store.kstars=store.kstars||{};
function hud(){$('kids').innerHTML=kids.map(k=>`<button class="kid" data-k="${kids.indexOf(k)}" aria-label="Show ${k.name}’s things"><b><i style="background:${hex(k.color)}"></i>${k.name}</b>${['shoes','coat','van'].map(w=>`<svg viewBox="0 0 24 24" fill="#2b1a3d" class="${(w==='van'?k.sit:k.wear[w])?'on':''} ${k.wrong().includes(w)?'bad':''}"><title>${w}</title>${icon[w]}</svg>`).join('')}</button>`).join('')+(DAYS[G.day].extra.length?`<div class="kid"><b>Bring</b>${G.packed}/${DAYS[G.day].extra.length} packed</div>`:'')}
let toastT;function toast(s,ms=2600){$('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').style.opacity=0,ms)}
function say(c,s,t=2){c.sayEl.textContent=s;c.talk=t;if(G.mode==='play')sfx.say(c)}
const free=c=>!c.sit&&!c.held&&!c.hid;const him=k=>k.name==='Olive'?'her':'him';

function clearAll(){for(const t of[...things])drop(t);cargo.clear();van.position.set(0,0,0);Object.assign(van.userData,{d:1,h:0,c:0});G.search=null;G.cancel=0;G.kid=0;G.me=parent;for(const q of SPOTS){q.who=null;q.cool=0;q.shake=0}parent.stun=0;parent.dv=null;parent.saw=null;parent.plan=null;parent.said='';G.bag=[];parent.hold=[0,0];parent.tower=0;parent.sit=0;parent.squish=0;parent.arms=0;parent.load=0;
 for(const k of kids){k.strip('shoes');k.strip('coat');k.sit=0;k.held=null;k.squish=0;k.wig=0;k.job=null;k.path=null;k.wait=rnd(0,2);k.escaped=0;k.steal=null;k.talk=0;k.arms=0;k.wearT=0;k.flee=0;k.hid=null;k.toHide=null;k.stashAt=null;k.want=null;k.asleep=0;k.g.visible=true;k.fix();k.wr=0;k.need=0;k.safe=0;k.esc=0;k.outs=0;k.toys=[];k.tired=0;k.quiet=0}}
let rain;{const n=500,a=new Float32Array(n*6);for(let i=0;i<n;i++){const x=rnd(-25,30),y=rnd(0,14),z=rnd(-12,14);a.set([x,y,z,x-.05,y+.4,z],i*6)}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(a,3));rain=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xe8f6ff,transparent:true,opacity:.6}));rain.visible=false;rain.frustumCulled=false;scene.add(rain)}
function mood(d){const n=d.night,r=d.rain;scene.background=new THREE.Color(n?0x25305e:r?0x8ea6b8:0x8fd6f5);scene.fog=new THREE.Fog(scene.background,40,75);hemi.color.set(n?0x93a5ff:0xffffff);hemi.intensity=n?.95:r?1.6:1.5;sun.color.set(n?0x9fb2ff:r?0xdde8f5:0xfff1d6);sun.intensity=n?.5:r?1.2:2.1;rain.visible=!!r;for(const p of puddles)p.m.visible=!!r;torch.visible=!!n}
const torch=new THREE.SpotLight(0xffe6b0,60,15,.62,.55,1.4);torch.visible=false;scene.add(torch,torch.target)

const KTIME=[125,135,135,140,155];
function start(d){audio();G.day=d;const D=DAYS[d];clearAll();mood(D);G.kid=/\d/.test(role)?1:0;G.me=G.kid?kids[+role]:parent;G.mode='play';G.left=G.kid?KTIME[d]:D.time;G.smush=0;G.slipK=0;G.t=0;G.packed=0;G.missing=[];G.falls=0;G.tosses=0;G.catIn=0;G.lateSaid=0;G.slipT=2;G.hint=0;
 parent.place(4.6,1.8,-PI/2);eye.yaw=-PI/2;eye.pitch=.4;eye.hand=0;eye.d=5;parent.ride=0;parent.board=null;G.ping=null;kids[0].place(-19,6.4);kids[1].place(-8.5,-1.4);kids[2].place(-.4,8);
 if(D.night)kids.forEach((k,i)=>{if(k===G.me)return;k.place(-22.7+i*2.9,9.1,0,.7);k.asleep=1;k.limp=9});if(G.kid){G.me.toys=['duck','car'];eye.yaw=G.me===kids[0]?PI:G.me===kids[1]?0:PI}
 const used=[[4.6,1.8]],far=(m)=>{for(let i=0;i<60;i++){const s=spot();if(used.every(u=>hyp(u[0]-s[0],u[1]-s[1])>m)){used.push(s);return s}}return spot()};
 for(const k of kids)for(const w of['shoes','coat'])makeThing(w,...far(5),k,k.color);
 for(const e of D.extra)makeThing(e,...far(3.5));for(let i=0;i<D.toys;i++)makeThing('toy',...far(1.3));makeThing('cat',...far(2));
 $('title').hidden=$('end').hidden=true;$('hud').hidden=false;hud();toast(G.kid?'Make '+(role2()==='dad'?'Dad':'Mom')+' late! Hide, steal shoes and drop toys to trip '+(role2()==='dad'?'him':'her')+'.':D.name+'. '+D.intro,6000);snap=1}
let snap=0;
function menu(){G.mode='title';paused=false;$('pause').hidden=true;clearAll();mood(DAYS[0]);$('hud').hidden=$('end').hidden=true;$('title').hidden=false;kids.forEach((k,i)=>{k.place(12.8+i*2.2,4+(i%2)*.7,0);k.dress(i===1?'coat':'shoes');k.hop=i*.7});parent.place(11.2,2.6,.5);parent.arms=1;days()}
function days(){const kid=/\d/.test(role),S=kid?store.kstars:store.stars,nx=Math.max(0,DAYS.findIndex((_,j)=>!S[j]));$('blurb').textContent=kid?'Stay out of the van. Hide, steal shoes and trip your parent until they’re late.':'Find their shoes and coats. Catch the kids. Stuff the van.';
 $('days').innerHTML=DAYS.map((d,i)=>`<button data-d="${i}" class="${i===nx?'next':''}"><span>${d.name}<small>${kid?['Steal the shoes','Hide the cake','The others are asleep','Puddles trip grown-ups','All of you hide'][i]:d.tip}</small></span><span>${star(S[i]||0,18)}</span></button>`).join('')}
const star=(n,s)=>[0,1,2].map(i=>`<svg viewBox="0 0 24 24" style="width:${s}px;height:${s}px" fill="${i<n?'#f0433a':'#d9d2e0'}"><path d="M12 1l3.3 7.2 7.7.9-5.700 5.300 1.500 7.800L12 18.300 5.200 22.200l1.500-7.800L1 9.100l7.700-.9z"/></svg>`).join('');

// ---------- grabbing, dressing, tossing ----------
const role2=()=>parent.style==='dad'?'dad':'mom';
const near=(a,b)=>hyp(a.x-b.x,a.z-b.z);
function allIn(){return kids.every(k=>k.sit)}
function spotNear(p,r=1.35){let b=null,bd=r;for(const q of SPOTS){const d=hyp(q.ax-p.x,q.az-p.z);if(d<bd){bd=d;b=q}}return b}
function target(){if(allIn()&&near(parent.root,WHEEL)<1.6)return{drive:1};let best=null,bd=1.75;const f=[Math.sin(parent.yaw),Math.cos(parent.yaw)],test=(o,p,bias=0)=>{const dx=p.x-parent.root.x,dz=p.z-parent.root.z,d=hyp(dx,dz),s=d-((dx*f[0]+dz*f[1])/(d||1))*.35+bias;if(d<1.75&&s<bd){bd=s;best=o}};
 const nk=G.bag.filter(b=>b.kid).length;if(nk<2)for(const k of kids)if(free(k))test({k},k.p[0],-.15);
 if(G.bag.length-nk<4)for(const t of things)if(!t.held&&!t.done&&!t.stash&&t.kind!=='toy')test({t},t.p,t.kind==='cat'?.5:0);
 if(!best){const q=spotNear(parent.root);if(q&&q.cool<G.t&&nk<2)best={s:q}}return best}
function regrip(){let n=0;parent.hold=[0,0];for(const b of G.bag)if(b.kid){b.held.side=n?1:-1;parent.hold[n?1:0]=1;n++}parent.tower=G.bag.some(b=>!b.kid)?1:0;parent.load=G.bag.length}
function take(o){if(o.k){const k=o.k;k.held={by:parent,side:-1};k.heldT=0;k.limp=0;k.wig=0;k.wr=0;k.toHide=null;k.stashAt=null;k.want=null;if(k.steal){k.steal.held=null;k.steal=null}G.bag.push(k);if(!k.asleep)say(k,pick(['Noooo!','Put me down!','Wheee!','Unhand me!','I was BUSY!']),1.4)}
 else{o.t.held=parent;G.bag.push(o.t);if(o.t.kind==='cat')sfx.meow()}sfx.grab();regrip()}
function look4(q){G.search={q,t:.7};parent.vel.set(0,0,0);parent.yaw=Math.atan2(q.x-parent.root.x,q.z-parent.root.z);q.shake=.7;sfx.thud()}
function found(q){q.cool=G.t+5;const k=q.who,t=things.find(t=>t.stash===q);if(t){t.stash=null;t.p.set(q.ax,1,q.az);if(!k)take({t});if(!G.kid)toast('You found '+t.owner.name+'’s '+t.kind+'!')}
 if(k){leaveSpot(k);take({k});sfx.find();say(parent,'FOUND YOU!',1.4);if(G.me===k)toast('Found! Mash Wriggle to get free.')}else if(!t)say(parent,pick(['Just socks.','Nope.','Crumbs. So many crumbs.','Nobody here.']),1.3)}
function grab(){if(G.mode!=='play')return;if(G.kid)return kidAct();if(parent.limp>0||G.search||parent.dv)return;const o=target();if(!o)return;if(o.drive)return drive();if(o.s)return look4(o.s);take(o);$('grab').animate?.([{transform:'scale(.9)'},{transform:'scale(1)'}],120)}
// hiding
function hideIn(k,q){k.hid=q;q.who=k;k.toHide=null;k.path=null;k.flee=0;if(k.steal)stash(k,q);k.hidT=rnd(22,40);k.gig=rnd(3,5);k.place(q.x,q.z,Math.atan2(q.ax-q.x,q.az-q.z),q.y||0);k.g.visible=q.y!==undefined;q.shake=.5;sfx.thud();
 if(G.kid&&!parent.limp&&near(parent.root,{x:q.ax,z:q.az})<7&&clearLine(parent.root,{x:q.ax,z:q.az})){parent.saw=q;if(k===G.me)toast('You were spotted! Move!')}}
function leaveSpot(k){const q=k.hid;if(!q)return;k.hid=null;q.who=null;q.shake=.5;k.g.visible=true;k.place(q.ax,q.az,Math.atan2(q.ax-q.x,q.az-q.z));puff(k.p[1],k.color)}
function stash(k,q){const t=k.steal;if(!t)return;k.steal=null;t.held=null;t.stash=q;t.hidAt=G.t;q.shake=.5;sfx.thud()}
function wakeAll(){if(!kids.some(k=>k.asleep))return;for(const k of kids)if(k.asleep){k.asleep=0;k.limp=Math.min(k.limp,.5);say(k,pick(['Is it morning?!','I’M AWAKE!','What was THAT?']),2)}toast('You woke them up!')}
// a flying leap: stretch out, catch a kid in midair and slide on your belly. Miss and you eat carpet
const AIR=.46,SLIDE=.42;
function tackle(){const P=parent;if(G.mode!=='play'||G.kid||P.limp>0||P.wake<.5||G.search||P.ride>0||P.dv)return;
 for(const b of[...G.bag]){letGo(b);if(b.kid)b.flop(1,rnd(-2,2),4,rnd(-2,2),.05);else{if(b.kind==='cake')smush(b);b.v.set(rnd(-3,3),5,rnd(-3,3));b.air=0}}
 let ax=Math.sin(P.yaw),az=Math.cos(P.yaw),bd=5;const f=[ax,az];for(const k of kids)if(free(k)){const dx=k.p[0].x+k.vel.x*.25-P.root.x,dz=k.p[0].z+k.vel.z*.25-P.root.z,d=hyp(dx,dz)||1;if(d<bd&&(dx*f[0]+dz*f[1])/d>.5){bd=d;ax=dx/d;az=dz/d}}
 P.yaw=Math.atan2(ax,az);P.dv={t:0,ax,az};G.slipT=2;say(P,pick(['GOTCHA!','COME HERE!','INCOMING!']),1);sfx.toss()}
function diving(dt){const P=parent,D=P.dv;if(!D)return;D.t+=dt;P.yaw=Math.atan2(D.ax,D.az);
 const moved=hyp(P.root.x-(D.x??-99),P.root.z-(D.z??-99)),sp=D.t<AIR?9:9*Math.max(0,1-(D.t-AIR)/SLIDE);
 if(D.x!==undefined&&D.t<AIR&&D.t>.05&&moved<dt*3.5){P.dv=null;P.flop(1.1,-D.ax*3,2.5,-D.az*3,.05);say(P,pick(['BONK!','Who put a wall there?']),1.4);sfx.thud();G.shake=.4;wakeAll();return}
 D.x=P.root.x;D.z=P.root.z;P.vel.set(D.ax*sp,0,D.az*sp);
 if(!D.k&&D.t>.04)for(const k of kids)if(free(k)&&[0,1,2,4,6].some(i=>hyp(P.p[i].x-k.p[1].x,P.p[i].z-k.p[1].z)<.62&&P.p[i].y-k.p[1].y<1.3)){D.k=k;if(k.asleep)k.asleep=0;take({k});say(k,pick(['OOF!','No FAIR!','Again! Again!','Dogpile!']),1.6);G.shake=.25;puff(k.p[1],k.color);sfx.boing();break}
 if(D.t>=AIR&&!D.land){D.land=1;sfx.thud();puff(P.p[1],0xffffff);G.shake=Math.max(G.shake,.25);wakeAll()}
 if(D.t>=AIR+SLIDE){P.dv=null;P.vel.set(0,0,0);P.limp=D.k?.05:.75;P.wake=0;if(!D.k)say(P,pick(['Ow. Carpet.','I’m too old for this.','Missed!']),1.5)}}
function letGo(b){b.held=null;const i=G.bag.indexOf(b);if(i>=0)G.bag.splice(i,1);regrip()}
function toss(){if(G.mode!=='play')return;if(G.kid)return kidDrop();if(!G.bag.length||parent.limp>0||G.search||parent.dv)return;const b=G.bag.at(-1);letGo(b);G.tosses++;sfx.toss();
 let ax=Math.sin(parent.yaw),az=Math.cos(parent.yaw),from=b.kid?b.p[0]:b.p,sp=7.5,vy=5.2;
 const aim=(p,max)=>{const dx=p.x-from.x,dz=p.z-from.z,d=hyp(dx,dz);if(d<max&&(dx*ax+dz*az)/d>.6){ax=dx/d;az=dz/d;const T=clamp(d/7,.35,.95);sp=d/T;vy=(p.y-from.y)/T+11.2*T;return 1}},bag=!b.kid&&!b.owner&&b.kind!=='cat';
 if(!(b.owner&&free(b.owner)&&aim(b.owner.p[1],6)))aim(bag?HOLD:DOOR,8);
 if(b.kid){b.flop(1.9,ax*sp,vy,az*sp,.05);b.air=1.3;if(!b.asleep)say(b,pick(['WHEEEE!','AAAAH!','AGAIN!','I can flyyy']),1.3)}else{b.v.set(ax*sp,vy,az*sp);b.air=1.3}}
// stand still and it goes on right; do it on the run and it doesn't
function puton(t,bad){const k=t.owner;if(t.held)letGo(t);k.dress(t.kind,bad);drop(t);sfx.dress();puff(k.p[1],k.color);hud();if(k.asleep)return;say(k,bad?(t.kind==='shoes'?'Wrong feet!':'It’s on backwards!'):pick(t.kind==='shoes'?['Too tight!','My sock is weird!']:['I’m a marshmallow.','I’m sweating.']),2);if(bad&&!G.kid)toast(`Too rushed! To fix it, hold ${k.name} and stand still.`,3400)}
function dressing(dt){const P=parent,v=hyp(P.vel.x,P.vel.z);let bar=null;
 for(const t of[...things]){if(!t.owner||t.done||t.stash)continue;const k=t.owner;if(k.sit||k.hid)continue;
  if(t.held===P&&P.limp<=0&&(k.held||(free(k)&&near(P.root,k.p[0])<1.35))){t.dt=(t.dt||0)+dt;t.mv=Math.max((t.mv||0)-dt*2,v);bar={k,p:t.dt/.75,s:v>1.8?'Rushing!':'Hold still…'};if(t.dt>.75){puton(t,v>1.8);bar=null}break}
  t.dt=0;if(t.air>0&&!t.held&&free(k)&&t.p.distanceTo(k.p[1])<1)puton(t,R()<.5)}
 if(!bar)for(const b of G.bag)if(b.kid&&b.wrong().length){if(v<.5){b.fx=(b.fx||0)+dt;bar={k:b,p:b.fx/1.4,s:'Fixing…'};if(b.fx>1.4){b.fx=0;b.fix();bar=null;sfx.dress();puff(b.p[1],0xffffff);say(b,'I LIKED it that way.');hud()}}else b.fx=0;break}
 G.bar=bar}
function stuff(b,back){if(b.kid){if(b.held)letGo(b);const i=[0,1,2].find(i=>!kids.some(k=>k.sit===i+1));b.limp=0;b.sit=i+1;b.wake=1;b.root.set([13.45,14.72,15.6][i],.7,-.15);b.yaw=0;b.vel.set(0,0,0);b.arms=1;b.squish=1;b.sitT=0;b.air=0;sfx.van();puff(DOOR,b.color);const m=['shoes','coat'].filter(w=>!b.wear[w]);toast(b.name+' is in the van'+(m.length?', with no '+m.join(' or ')+'.':'!'));G.shake=.25;hud();b.wr=0;if(b===G.me){eye.yaw=PI;eye.pitch=.25;toast('Mash Unbuckle to escape!')}if(allIn()&&!G.kid){const n=DAYS[G.day].extra.length-G.packed;toast(n?`Everybody’s in, but ${n} thing${n>1?'s are':' is'} missing from the trunk.`:'Everybody’s in! Run around to the driver’s side.',4500)}}
 else if(b.owner){if(b.held)letGo(b);const k=b.owner;b.held=null;if(k.sit){k.dress(b.kind);drop(b);sfx.dress();say(k,'Hey! Right in the face!');hud()}else{b.v.set(rnd(-1,1),4,4);b.air=0;b.p.set(DOOR.x,1.2,1.2);toast(`${k.name} has to be wearing it.`)}}
 else if(b.kind==='toy')return;
 else if(b.kind!=='cat'&&!back){if(b.air>0){b.air=0;b.v.set(0,3,4)}else if(!G.kid&&!(G.tk2>G.t)){G.tk2=G.t+4;toast('Bags go in the trunk, at the back of the van.')}}
 else{if(b.kind==='cake'&&b.air>0)smush(b);if(b.held)letGo(b);b.held=null;b.done=1;scene.remove(b.g);if(b.ring)scene.remove(b.ring);cargo.add(b.g);
  if(b.kind==='cat'){G.catIn=1;b.g.position.set(18.05,1.78,-.55);b.g.rotation.set(0,.5,0);toast('The cat is in the van. Nobody asked for this.');sfx.meow()}
  else{b.g.rotation.set(0,PI/2+rnd(-.2,.2),0);b.g.position.set(12.05,b.kind==='cake'?.88:.95,[-.25,-1.05,-1.85][G.packed%3]);G.packed++;toast(EXTRA[b.kind].replace(/^\w/,c=>c.toUpperCase())+(b.bad?' is in the trunk. Most of it.':' is in the trunk.'))}
  sfx.van();puff(b.kind==='cat'?DOOR:TRUNK,0xffffff);hud()}}
function smush(t){if(t.bad)return;t.bad=1;G.smush=1;t.g.scale.set(1.25,.4,1.25);sfx.splat();puff(t.p,0xffb3cf);toast('The cake! It’s more of a pancake now.')}
const puffs=[];function puff(p,c){for(let i=0;i<9;i++){const m=ball(scene,c,.12,p.x,p.y,p.z);m.castShadow=false;puffs.push({m,v:new V3(rnd(-2.5,2.5),rnd(1,4),rnd(-2.5,2.5)),t:.55})}}
const OUCH={duck:['OW! A DUCK?'],dino:['Taken out by a dinosaur!'],banana:['An actual banana. Really?'],blocks:['BLOCKS! Always the blocks!'],drum:['Who gave them a DRUM?'],teddy:['Sorry, teddy!'],robot:['The robots have won.'],train:['Hit by a train!'],unicorn:['Speared by a unicorn!'],xylo:['Musical AND painful!']};
function fall(why){const P=parent;G.falls++;for(const b of[...G.bag]){letGo(b);if(b.kid){b.flop(1.2,rnd(-3,3),5,rnd(-3,3),.05)}else{if(b.kind==='cake')smush(b);b.v.set(rnd(-4,4),rnd(5,7),rnd(-4,4));b.air=0}}P.flop(1.15,P.vel.x*1.1,4.2,P.vel.z*1.1,.06);P.vel.set(0,0,0);if(G.kid)G.slipK=G.t+5;sfx.slip();setTimeout(sfx.thud,420);G.shake=G.kid?.1:.4;G.search=null;wakeAll();say(P,pick(why||['WHO LEFT THIS HERE?','My back!','Not again!','Who owns this many toys?']),1.6);G.slipT=2.6}

// ---------- kids being kids ----------
function giggle(k){const q=k.hid,me=G.me,d=near(me.root,{x:q.x,z:q.z}),a=Math.atan2(q.x-me.root.x,q.z-me.root.z)-eye.yaw;ear={pan:clamp(-Math.sin(a),-1,1),vol:clamp(1.3-d/14,.06,1)};sfx.giggle();ear=null;q.shake=.45;k.sayEl.textContent=pick(['Hee hee!','Tee-hee!','Shhh!']);k.talk=d<11?1.3:0}
function pickSpot(k){let b=null,bs=-1e9;for(const q of SPOTS){if(q.who||kids.some(o=>o!==k&&o.toHide===q))continue;const s=near(parent.root,{x:q.ax,z:q.az})-near(k.root,{x:q.ax,z:q.az})*.8+rnd(0,7);if(s>bs){bs=s;b=q}}return b}
function hopOut(k){k.sit=0;k.squish=0;k.arms=0;k.p.forEach((p,i)=>{p.z+=2;k.q[i].copy(p)});k.root.set(DOOR.x,0,1.8);k.flop(.9,rnd(-1,1),4,4);k.path=null}
function brain(k,dt){if(k.asleep){k.zz=(k.zz||rnd(0,2))-dt;if(k.zz<0&&!k.sit){k.zz=rnd(2.5,4);k.sayEl.textContent='Zzz…';k.talk=1.4}return}
 if(k.hid){const d=near(k.hid.who===k?{x:k.hid.ax,z:k.hid.az}:k.root,parent.root);k.hidT-=dt;k.gig-=dt;if(k.gig<0){k.gig=d<7?rnd(2,3.4):rnd(4.5,8);giggle(k)}if(k.hidT<0&&d>5){leaveSpot(k);k.wait=1}return}
 if(k.held){k.heldT+=dt;const max=k.trait==='flop'?99:15;k.wig=k.heldT>max-3;if(k.heldT>max-3&&!k.warned){k.warned=1;say(k,'I’m gonna wriggle out!')}if(k.heldT>max){letGo(k);k.warned=0;k.flop(.7,rnd(-2,2),3,rnd(-2,2));say(k,'FREEDOM!');k.flee=2}return}
 k.warned=0;
 if(k.sit){k.sitT+=dt;if(!k.escaped&&!allIn()&&k.sitT>16+k.sit*4&&(k.trait!=='flop')){k.escaped=1;hopOut(k);k.goal=k.trait==='strip'?[-18.8,-6.6]:[-19,7];say(k,k.trait==='strip'?'I need to pee!':'I forgot my bear!',2.6);toast(k.name+' got out of the van!');sfx.boing();hud()}return}
 if(k.limp>0){k.vel.set(0,0,0);return}
 k.wearT+=dt;if(k.trait==='strip'&&(k.wear.shoes||k.wear.coat)&&k.wearT>19){const w=k.wear.shoes?'shoes':'coat';k.strip(w);k.wearT=0;const t=makeThing(w,k.p[0].x,k.p[0].z,k,k.color);t.p.y=1.2;t.v.set(rnd(-3,3),4,rnd(-3,3));say(k,'Clothes are itchy!');hud()}
 const d=near(k.root,parent.root),scared=d<3&&parent.limp<=0;
 if(k.trait==='flop'&&d<2.1&&!k.flopT){k.flopT=9;k.flop(3.2,0,1.5,0);say(k,pick(k.lines));return}k.flopT=Math.max(0,(k.flopT||0)-dt);
 if(scared&&k.trait!=='flop'&&k.flee<=0&&!k.tired){k.flee=2.3;k.path=null;let best=null,bs=-1;for(let i=0;i<7;i++){const s=spot(k.root.x<8.5||R()<.7?1:0),v=hyp(s[0]-parent.root.x,s[1]-parent.root.z)-near(k.root,{x:s[0],z:s[1]})*.4;if(v>bs){bs=v;best=s}}k.goal=best;if(R()<DAYS[G.day].hide){const q=pickSpot(k);if(q){k.toHide=q;k.goal=[q.ax,q.az];k.flee=4.5}}if(R()<.4)say(k,pick(k.lines))}
 if(k.flee>0){k.flee-=dt;if(k.flee<=0)k.tired=2.2}k.tired=Math.max(0,(k.tired||0)-dt);
 if(k.steal){const t=k.steal;if(t.held!==k){k.steal=null}}
 k.wait-=dt;if(!k.path&&(k.wait<=0||k.flee>0||k.goal)){let g=k.goal;k.goal=null;if(!g&&!k.steal&&!k.toHide&&k.trait!=='flop'&&G.t>9&&R()<DAYS[G.day].hide*.35){const q=pickSpot(k);if(q){k.toHide=q;g=[q.ax,q.az]}}if(!g&&k.steal&&G.day>0&&R()<.5){const q=pickSpot(k);if(q){k.stashAt=q;g=[q.ax,q.az]}}if(!g&&k.trait==='steal'&&!k.steal&&R()<.45){const c=things.filter(t=>!t.held&&!t.stash&&(t.kind==='shoes'||t.kind==='coat')&&REACH[nearOpen(gz(t.p.z)*GW+gx(t.p.x))]>=0);if(c.length){k.want=pick(c);g=[k.want.p.x,k.want.p.z]}}k.path=flow(...(g||spot()))}
 let sp=0;if(k.path){const c=nearOpen(gz(k.root.z)*GW+gx(k.root.x)),v=k.path[c];if(v<=0){k.path=null;k.wait=rnd(.4,2.6);
   if(k.toHide){const q=k.toHide;k.toHide=null;if(!q.who&&near(k.root,parent.root)>2.4&&near(k.root,{x:q.ax,z:q.az})<1.2)return hideIn(k,q)}
   else if(k.stashAt){const q=k.stashAt,t=k.steal;k.stashAt=null;if(t){stash(k,q);if(!G.kid)toast(`Olive stashed ${t.owner===k?'her own':t.owner.name+'’s'} ${t.kind} somewhere!`)}}
   else if(k.want){const t=k.want;k.want=null;if(!t.held&&things.includes(t)&&near(t.p,k.root)<1.2){t.held=k;k.steal=t;k.wait=.1;say(k,pick(k.lines))}}else if(k.steal){k.steal.held=null;k.steal.v.set(0,3,0);k.steal=null}
   else if(R()<.3)say(k,pick(k.lines));k.arms=R()<.4}
  else{let b=c,bv=v;for(const d of[1,-1,GW,-GW,GW+1,GW-1,1-GW,-1-GW]){const n=c+d;if(open[n]&&k.path[n]>=0&&k.path[n]<bv&&(Math.abs(d)===1||Math.abs(d)===GW||(open[c+(d>0?GW:-GW)]&&open[c+d-(d>0?GW:-GW)]))){b=n;bv=k.path[n]}}
   const dx=b%GW/2-24-k.root.x,dz=(b/GW|0)/2-9-k.root.z,L=hyp(dx,dz)||1;sp=k.flee>0?4.1:k.tired?1.3:k.trait==='flop'?1.4:2.2;k.vel.x+=(dx/L*sp-k.vel.x)*.16;k.vel.z+=(dz/L*sp-k.vel.z)*.16}}
 if(!sp){k.vel.multiplyScalar(.85)}
 if(k.flee>0&&R()<dt*.16){k.flop(1.3,k.vel.x*1.3,3.6,k.vel.z*1.3,.05);sfx.boing()}}
const KID={strip:{v:5.25,taps:12,pock:2},steal:{v:4.75,taps:12,pock:4},flop:{v:4.4,taps:7,pock:3}};
function kidTarget(){const k=G.me;if(k.held)return{wr:'Wriggle!'};if(k.sit)return{wr:'Unbuckle!'};if(k.limp>0)return null;if(k.hid)return{out:1};const q=spotNear(k.root,1.45);if(k.steal)return q?{stash:q}:null;
 let b=null,bd=1.4;for(const t of things)if(!t.held&&!t.done&&!t.stash&&t.kind!=='toy'&&t.kind!=='cat'){const d=near(t.p,k.root);if(d<bd){bd=d;b=t}}if(b)return{t:b};if(q&&!q.who)return{hide:q};const w=k.wear.shoes?'shoes':k.wear.coat?'coat':0;return w?{strip:w}:null}
function kidAct(){const k=G.me,o=kidTarget();if(!o)return;
 if(o.wr){k.wr+=1;tone(300+k.wr*30,.06,'square',.08);if(k.wr>=k.need){k.wr=0;if(k.held){k.esc=(k.esc||0)+1;letGo(k);k.flop(.45,rnd(-2,2),3.5,rnd(-2,2));parent.stun=1.3;say(parent,pick(['Hey!','Get BACK here!','You little…']),1.4)}else{hopOut(k);k.outs=(k.outs||0)+1;say(k,'FREEDOM!')}k.safe=2.2;sfx.boing();hud()}}
 else if(o.out){leaveSpot(k);sfx.boing()}else if(o.hide)hideIn(k,o.hide);else if(o.stash){const t=k.steal;stash(k,o.stash);say(k,'They’ll never look there.');toast((t.owner?t.owner.name+'’s '+t.kind:EXTRA[t.kind])+' is hidden in the '+o.stash.name+'.')}
 else if(o.t){o.t.held=k;k.steal=o.t;sfx.grab();say(k,'Mine now.',1)}
 else if(o.strip){k.strip(o.strip);const t=makeThing(o.strip,k.root.x,k.root.z,k,k.color);t.p.y=1.2;t.v.set(Math.sin(k.yaw)*4,4,Math.cos(k.yaw)*4);say(k,'Clothes are itchy!');sfx.boing();hud()}}
function kidDrop(){const k=G.me;if(k.held||k.sit||k.hid||k.limp>0)return;const f=[Math.sin(k.yaw),Math.cos(k.yaw)];if(k.steal){const t=k.steal;k.steal=null;t.held=null;t.v.set(f[0]*8,5,f[1]*8);sfx.toss();return}
 const n=k.toys.pop();if(!n)return;const t=makeThing('toy',k.root.x-f[0]*.5,k.root.z-f[1]*.5,null,0,n);t.mine=G.t+1.6;t.trap=1;sfx.boing()}
function kidMe(k,dt){k.safe=Math.max(0,k.safe-dt);k.wr=Math.max(0,k.wr-dt*1.6);const K=KID[k.trait];const e=k.esc||0;k.need=k.held?K.taps+e*5:K.taps+8+(k.outs||0)*8;k.wr=Math.max(0,k.wr-dt*e*.7);k.wig=k.held&&k.wr>1;k.quiet=0;if(k.held||k.sit||k.hid||k.limp>0){k.vel.multiplyScalar(k.limp>0?1:0);return}
 const[x,z]=want(),sp=K.v*(k.steal?.9:1);k.vel.x+=(x*sp-k.vel.x)*.16;k.vel.z+=(z*sp-k.vel.z)*.16;
 for(const t of things)if(t.kind==='toy'&&!(t.mine>G.t)&&t.p.y<.5&&k.toys.length<K.pock&&near(t.p,k.root)<.5){k.toys.push(t.toy);drop(t);tone(700,.08,'square',.06,1000);break}}
function want(){let x=inp.x,z=inp.z;const K=inp.key;if(K.l||K.r||K.u||K.d){x=(K.r|0)-(K.l|0);z=(K.d|0)-(K.u|0);const L=hyp(x,z)||1,m=K.s?.5:1;x=x/L*m;z=z/L*m}const fx=Math.sin(eye.yaw),fz=Math.cos(eye.yaw);return inp.raw?[x,z]:[-fz*x-fx*z,fx*x-fz*z]}
// the computer parent: collects a kid's things, hunts the kid, dresses them, loads the van
function think(){const P=parent,bk=G.bag.find(b=>b.kid),ex=G.bag.find(b=>!b.kid&&!b.owner);
 if(allIn())return{go:WHEEL,r:1.3,act:drive,say:'EVERYBODY STAY PUT!'};
 if(bk){if(G.bag.some(t=>t.owner===bk)||bk.wrong().length&&G.left>25)return{wait:1};return{go:DOOR,z:1.3,say:'Into the van!'}}
 if(ex)return{go:TRUNK,r:.9};
 let best=null,bc=1e9;const add=(c,o)=>{if(P.plan&&P.plan.key===o.key)c-=5;if(c<bc){bc=c;best=o}};
 for(const k of kids){if(k.sit)continue;const its=things.filter(t=>t.owner===k&&!t.done&&t.held!==P);let o=null;
  for(const t of its){if(t.held){o={go:t.held.p[0],r:1.5,kid:t.held,say:`${t.held.name}! Give that BACK!`};break}
   if(t.stash){if(G.t-t.hidAt>6&&t.stash.cool<G.t){o={spot:t.stash,say:`Where are ${k.name}’s ${t.kind}?!`.replace('are '+k.name+'’s coat','is '+k.name+'’s coat')};break}continue}
   if(t.p.y>2)continue;o={go:t.p,r:1.4,t,say:`Where ${t.kind==='coat'?'is':'are'} ${k.name}’s ${t.kind}?!`};break}
  if(!o){if(k.hid){let q=P.saw===k.hid?k.hid:(!P.hunt||P.hunt.cool>=G.t)&&R()<.4&&k.hid.cool<G.t?P.hunt=k.hid:P.hunt&&P.hunt.cool<G.t?P.hunt:null;if(!q){const c=SPOTS.filter(q=>q.cool<G.t);q=P.hunt=c.sort((a,b)=>near(P.root,{x:a.ax,z:a.az})+rnd(0,9)-near(P.root,{x:b.ax,z:b.az})-rnd(0,9))[0]}if(q)o={spot:q,say:`${k.name}? Where ARE you?`}}else o={go:k.p[0],r:1.65,kid:k,say:`${k.name}! We’re LEAVING!`}}
  if(!o)continue;o.key=k.name;const at=o.go||{x:o.spot.ax,z:o.spot.az};add(near(P.root,at)+(o.kid?0:3)+(k.hid?6:0),o)}
 for(const t of things)if(!t.owner&&!t.done&&t.kind!=='toy'&&t.kind!=='cat'){if(t.held&&t.held!==P)add(near(P.root,t.held.p[0])+5,{key:'x',go:t.held.p[0],r:1.5,kid:t.held,say:'Hey! Put that down!'});else if(t.stash){if(G.t-t.hidAt>6&&t.stash.cool<G.t)add(12,{key:'x',spot:t.stash,say:'Where did I put the '+t.kind+'?'})}else if(!t.held)add(near(P.root,t.p)+7,{key:'x',go:t.p,r:1.4,t})}
 return best}
function autopilot(dt){const P=parent;P.stun=Math.max(0,P.stun-dt);if(P.stun>0||P.limp>0||G.search)return[0,0];P.th=(P.th||0)-dt;if(P.th<=0||!P.plan){P.th=.3;P.plan=think();const o=P.plan;if(o){if(o.say&&o.say!==P.said&&G.t>(P.sayT||0)){P.said=o.say;P.sayT=G.t+3.5;say(P,o.say,2.2)}const at=o.go||o.spot&&{x:o.spot.ax,z:o.spot.az};if(at)P.flow=flow(at.x,o.z||at.z)}}
 const o=P.plan;if(!o||o.wait)return[0,0];const at=o.spot?{x:o.spot.ax,z:o.spot.az}:{x:o.go.x,z:o.z||o.go.z},d=near(P.root,at);
 if(o.kid&&d<o.r&&free(o.kid)&&!(o.kid.safe>0)){take({k:o.kid});P.th=0;return[0,0]}if(o.t&&d<o.r&&!o.t.held&&!o.t.stash&&things.includes(o.t)){take({t:o.t});P.th=0;return[0,0]}if(o.spot&&d<.9){if(P.saw===o.spot)P.saw=null;look4(o.spot);P.hunt=null;P.th=0;return[0,0]}if(o.act&&d<o.r){o.act();return[0,0]}
 const c=nearOpen(gz(P.root.z)*GW+gx(P.root.x));let b=c,bv=P.flow[c];
 // snagged on a door frame? square up on the grid for a moment before carrying on
 const mv=hyp(P.root.x-(P.ox??0),P.root.z-(P.oz??0))/dt;P.ox=P.root.x;P.oz=P.root.z;P.snag=mv<.7?(P.snag||0)+dt:0;if(P.snag>.5){P.snag=0;P.sq=1}P.sq=Math.max(0,(P.sq||0)-dt);const cx=c%GW/2-24,cz=(c/GW|0)/2-9,off=P.sq>0&&hyp(cx-P.root.x,cz-P.root.z)>.16;
 for(let n=0;n<(off?0:P.sq>0?1:2);n++){let m=b;for(const q of N4)if(open[b+q]&&P.flow[b+q]>=0&&P.flow[b+q]<bv){m=b+q;bv=P.flow[m]}b=m}
 let dx=b%GW/2-24-P.root.x,dz=(b/GW|0)/2-9-P.root.z;if(!off&&(b===c||bv<=1)){dx=at.x-P.root.x;dz=at.z-P.root.z}let L=hyp(dx,dz)||1;dx/=L;dz/=L;
 // a toy they've noticed: slow down and step around it (they can't trip at a walk)
 let g=G.left<20?.97:.86;for(const t of things)if(t.kind==='toy'){t.see??=R()<(t.trap?.45:.85);if(!t.see)continue;const x=t.p.x-P.root.x,z=t.p.z-P.root.z,q=hyp(x,z);if(q<.55){g=.5;continue}if(q<1.15&&P.sq<=0&&(x*dx+z*dz)/q>.45){const s=x*dz-z*dx>0?-1:1,ox=dx;dx+=dz*s*.35;dz-=ox*s*.35;L=hyp(dx,dz);dx/=L;dz/=L;g=.5;break}}
 return[dx*g,dz*g]}
function move(c,dt,r){c.root.x+=c.vel.x*dt;c.root.z+=c.vel.z*dt;slide(c.root,r);if(hyp(c.vel.x,c.vel.z)>.25){let d=Math.atan2(c.vel.x,c.vel.z)-c.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));c.yaw+=d*(1-Math.exp(-dt*11))}}

function tick(dt){G.t+=dt;G.slipT-=dt;const play=G.mode==='play';
 if(play){G.left-=dt;if(G.left<=10&&Math.ceil(G.left)!==G.tk){G.tk=Math.ceil(G.left);if(G.left>0)sfx.tick()}if(G.left<=0&&!G.lateSaid){G.lateSaid=1;toast(G.kid?'They’re LATE! Hold out one more minute and nobody goes anywhere.':'You’re late! Get everyone in and just go.',4000);sfx.horn()}if(G.left<-60)return finish()
  if(G.kid&&G.me.limp<=0&&G.t>3&&!G.k1){G.k1=1}
  const P=parent;let[x,z]=G.kid?autopilot(dt):want();if(G.mode!=='play')return;if(P.limp>0||P.wake<.5||G.search||P.dv)x=z=0;if(G.search&&(G.search.t-=dt)<=0){const q=G.search.q;G.search=null;found(q)}let sp=6;
  if(P.ride>0){P.ride-=dt;P.vel.set(P.rx*9,0,P.rz*9);x=P.rx;z=P.rz;P.board.p.set(P.root.x,.2,P.root.z);P.board.yaw=Math.atan2(P.rx,P.rz);P.board.v.set(0,0,0);if(P.ride<=0){P.board=null;P.arms=0;fall(['I REGRET EVERYTHING!','Where are the BRAKES?'])}}
 for(const b of G.bag)sp-=b.kid?(b.trait==='flop'?1.1:.65):.15;const ice=DAYS[G.day].rain&&P.root.x>8?.06:.13;if(!(P.ride>0)&&!P.dv){P.vel.x+=(x*sp-P.vel.x)*ice;P.vel.z+=(z*sp-P.vel.z)*ice}P.panic=G.left<30?1:0;if(P.limp<=0)move(P,dt,.36);
  const v=hyp(P.vel.x,P.vel.z);
  if(P.limp<=0&&!P.dv&&G.slipT<=0&&v>3.5&&!(P.ride>0)&&!(G.slipK>G.t))for(const t of things)if(t.kind==='toy'&&t.p.y<.4&&near(t.p,P.root)<.42){if(t.toy==='skateboard'){P.ride=1.1;P.board=t;P.rx=P.vel.x/v;P.rz=P.vel.z/v;P.arms=1;say(P,'WOAH WOAH WOAH!',1.4);sfx.toss();break}if(t.toy==='duck')tone(1300,.18,'square',.12,1900);t.v.set(P.vel.x*1.4,3.5,P.vel.z*1.4);fall(OUCH[t.toy]);break}
  if(DAYS[G.day].rain){for(const u of puddles){if(P.limp<=0&&!P.dv&&G.slipT<=0&&v>3.6&&!(P.ride>0)&&hyp(P.root.x-u.x,(P.root.z-u.z)/.75)<u.q*.8){puff(P.p[8],0x6fb4dc);fall(['SPLASH!','I’m soaked!','Who put a lake here?']);break}}}
  if(P.limp<=0&&P.root.z>0&&P.root.z<1.6&&Math.abs(P.root.x-DOOR.x)<1.25)for(const b of[...G.bag]){if(b.kid){if(!G.bag.some(t=>t.owner===b))stuff(b);else if(!G.kid&&!(G.tk3>G.t)){G.tk3=G.t+3;toast(`Stand still a second to dress ${b.name}.`)}}else if(b.kind==='cat'||(!b.owner)||(b.owner.sit))stuff(b)}
  if(P.limp<=0&&P.root.x>9&&P.root.x<11.2&&Math.abs(P.root.z+1)<1.7)for(const b of[...G.bag])if(!b.kid&&!b.owner&&b.kind!=='cat')stuff(b,1);
  for(const k of kids){k===G.me?kidMe(k,dt):brain(k,dt);if(G.mode!=='play')return;if(k.limp<=0&&free(k))move(k,dt,.28);if(k.air>0){k.air-=dt;if(!k.sit&&!k.held&&hyp(k.p[0].x-DOOR.x,k.p[0].z-DOOR.z)<1.5&&k.p[0].y<2.7)stuff(k)}}
  const near1=!G.kid&&!G.hint&&kids.some(k=>free(k)&&near(k.root,P.root)<2);if(near1){G.hint=1;toast('Grab a kid, then carry or toss them into the van.',3500)}
 }else if(G.mode==='title')for(const k of kids){k.hop-=dt;if(k.hop<0){k.hop=rnd(2.2,3.4);if(k.root.z>6.5||k.root.z<2.4||k.root.x<11||k.root.x>19)k.place(12.8+kids.indexOf(k)*2.2,4);k.flop(1.25,rnd(-1.4,1.4),rnd(6,8),rnd(-1,1),.07)}}
 for(const c of people)c.step(dt);
 let n=0;for(const t of things){if(t.done||t.stash)continue;t.air=(t.air||0)-dt;if(t.held){const c=t.held;if(c===parent){const i=n++;t1.copy(c.p[2]);t1.y+=.62+i*.5;t1.x+=Math.sin(G.t*5+i)*.03*(i+1)*(1+hyp(c.vel.x,c.vel.z)*.3);t.p.lerp(t1,.42-.05*i);t.yaw=c.yaw}else{t1.copy(c.p[2]);t1.y+=.55;t.p.lerp(t1,.4)}t.v.set(0,0,0)}
  else{if((t.kind==='cat'||t.toy==='robot')&&t.p.y<t.r+.05){t.w=(t.w||0)-dt;if(t.w<0){t.w=rnd(1.5,5);const a=R()*7,go=R()<.6;t.dir=go?[Math.sin(a),Math.cos(a)]:null}if(t.dir){t.v.x=t.dir[0]*1.5;t.v.z=t.dir[1]*1.5;let d=Math.atan2(t.dir[0],t.dir[1])-t.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));t.yaw+=d*.1}}
   t.v.y-=22*dt;t.p.addScaledVector(t.v,dt);const bx=t.p.x,bz=t.p.z;hitBoxes(t.p,t.r);if(t.p.x!==bx)t.v.x*=-.4;if(t.p.z!==bz)t.v.z*=-.4;if(t.p.y<=t.r){if(t.kind==='cake'&&t.v.y<-5.5)smush(t);t.p.y=t.r;t.v.y=Math.abs(t.v.y)>1.5?-t.v.y*.45:0;t.v.x*=.88;t.v.z*=.88}t.p.x=clamp(t.p.x,-23.5,23);t.p.z=clamp(t.p.z,-8.5,12.5);if(hyp(t.v.x,t.v.z)>1&&t.kind!=='cat'&&t!==parent.board&&t.toy!=='robot')t.yaw+=dt*6;
   // never let something you need rest on furniture you can't reach
   if(play&&t.kind!=='toy'&&t.v.lengthSq()<.05){t.still=(t.still||0)+dt;if(t.still>.8){t.still=0;const[x,z]=reach(t.p.x,t.p.z);if(t.p.y>1||hyp(x-t.p.x,z-t.p.z)>.7){t.p.set(x,Math.max(t.p.y,.6),z);t.v.set(0,3,0)}}}else t.still=0
   if(play&&t.air>0&&t.kind!=='toy'&&t.p.y<2.6){if(!t.owner&&t.kind!=='cat'&&hyp(t.p.x-HOLD.x,t.p.z-HOLD.z)<1.3){stuff(t,1);break}if(hyp(t.p.x-DOOR.x,t.p.z-DOOR.z)<1.1){stuff(t);break}}}}
 if(play){dressing(dt);diving(dt)}
 for(let i=puffs.length;i--;){const p=puffs[i];p.t-=dt;p.v.y-=9*dt;p.m.position.addScaledVector(p.v,dt);p.m.scale.setScalar(Math.max(.01,p.t*.25));if(p.t<=0){scene.remove(p.m);puffs.splice(i,1)}}
 const vu=van.userData,q=G.mode==='go'&&!G.cancel;swing(vu,'d',q&&G.go>.5?0:1,dt,6);swing(vu,'h',q?0:play&&things.some(t=>!t.owner&&!t.done&&t.kind!=='toy'&&t.kind!=='cat'&&(t.held===parent||near(t.p,TRUNK)<3))||play&&near(parent.root,TRUNK)<2.5?1:0,dt,6);swing(vu,'c',q&&G.go<.85?1:play&&allIn()&&near(parent.root,WHEEL)<3?.6:0,dt,9);
 door.position.set(-1.95*vu.d,0,.14*Math.min(1,vu.d*6));hatch.rotation.z=-1.88*vu.h;cab.rotation.y=-1.2*vu.c;
 for(const q of SPOTS){if(q.shake>0){q.shake-=dt;q.m.position.x=q.px+Math.sin(q.shake*55)*.05;if(q.shake<=0)q.m.position.x=q.px}}
 if(G.mode==='go'){G.go+=dt;const P=parent;if(G.cancel){if(G.go>.9&&!G.shot){G.shot=1;photo()}if(G.go>2.2)results();return}
  if(G.go<1.6){const k=clamp((G.go-.3)/.5,0,1);P.root.set(G.from.x+(16.95-G.from.x)*k,Math.sin(k*PI)*.3+.52*k,G.from.z+(-1.62-G.from.z)*k);P.yaw=k<1?0:0}
  if(G.go>1.1&&!G.eng){G.eng=1;sfx.engine()}if(G.go>1.1&&G.go<2.4)van.position.y=Math.sin(G.go*70)*.018;
  if(G.go>1.75&&!G.shot){G.shot=1;photo()}
  if(G.go>2.2){P.yaw=PI/2;const v=Math.min(16,(G.go-2.2)*11)*dt;van.position.x+=v;for(const c of[...kids,parent])if(c.sit){c.root.x+=v;c.p.forEach((p,i)=>{p.x+=v*(i===2?.86:.94);c.q[i].x+=v*.94})}for(const w of wheels)w.rotation.y-=v*2}
  if(G.go>3.8)results()}}

function drive(){if(G.mode!=='play')return;G.mode='go';G.go=0;G.shot=0;G.eng=0;G.bar=null;G.search=null;for(const b of[...G.bag])letGo(b);const P=parent;P.stun=0;P.dv=null;P.limp=0;P.wake=1;P.vel.set(0,0,0);G.from=P.root.clone();P.yaw=0;P.sit=1;P.arms=1;P.squish=0;sfx.horn();$('toast').style.opacity=0;[...kids,P].forEach(c=>{c.talk=0})}
function finish(){for(const b of[...G.bag])letGo(b);G.bar=null;G.search=null;G.mode='go';G.go=0;G.shot=0;G.cancel=1;$('toast').style.opacity=0;const P=parent;P.sit=0;P.dv=null;P.hold=[0,0];P.place(15.4,3.3,0);P.flop(9,0,2,0,.05);kids.forEach((k,i)=>{leaveSpot(k);k.sit=0;k.squish=0;k.asleep=0;k.limp=0;k.arms=1;k.place(13.6+i*1.75,4.3,0);k.talk=0})}
const shotCam=new THREE.PerspectiveCamera(36,1,.1,100);
function photo(){const a=cam.aspect,w=G.cancel?7:9,h=Math.max(w*.75,w/a),d=h/2/Math.tan(18*Math.PI/180);shotCam.aspect=a;shotCam.position.set(15.4,(G.cancel?2.2:2.6)+d*.1,(G.cancel?4:VZ+1.4)+d);shotCam.lookAt(15.4,G.cancel?1.15:1.75,G.cancel?4:0);shotCam.updateProjectionMatrix();for(const c of people)c.draw();ren.render(scene,shotCam);const s=ren.domElement,c=document.createElement('canvas');c.width=800;c.height=600;const sw=Math.min(s.width,s.height*4/3),sh=sw*.75;c.getContext('2d').drawImage(s,(s.width-sw)/2,(s.height-sh)/2,sw,sh,0,0,800,600);G.img=c.toDataURL('image/jpeg',.88);sfx.click();if(!calm)$('flash').animate([{opacity:1},{opacity:0}],450)}
function results(){G.mode='end';const D=DAYS[G.day],late=G.left<=0,notes=[],star$=[];let st,title;
 if(G.kid){const by=Math.floor(-G.left);st=G.cancel?3:by>=25?2:late?1:0;title=G.cancel?'Pajama day!':late?'You made them late!':'They got out on time';
  if(G.cancel)notes.push('Nobody is going anywhere. You win.');else if(late)notes.push(`They left ${by} seconds late.`,st<2?'Make them 25 seconds late for two stars.':'Hold out a full minute for three stars.');else notes.push(`They left with ${Math.floor(G.left)} seconds to spare.`,'Hide things in the furniture. It takes ages to find them.');
  if(G.falls)notes.push(`${role2()==='dad'?'Dad':'Mom'} fell down ${G.falls} time${G.falls>1?'s':''}.`);if(G.me.outs)notes.push(`You escaped the van ${G.me.outs>1?G.me.outs+' times':'once'}.`);}
 else{const need=D.extra.length-G.packed;
  if(late)star$.push(D.late);if(G.cancel)star$.push('You ran out of morning.');
  for(const k of kids)if(k.sit){for(const w of['shoes','coat'])if(!k.wear[w])star$.push(`${k.name} has no ${w}.`);const w=k.wrong();if(w.length)star$.push(w.length>1?`${k.name}’s coat is backwards and ${k.name==='Olive'?'her':'his'} shoes are swapped.`:w[0]==='coat'?`${k.name}’s coat is on backwards.`:`${k.name}’s shoes are on the wrong feet.`)}
  if(need)star$.push(need>1?`You forgot ${need} things for the trunk.`:`You forgot ${EXTRA[D.extra.find(e=>things.some(t=>t.kind===e&&!t.done))]||'something'}.`);if(G.smush)star$.push('The cake is a pancake.');
  st=G.cancel?0:late?1:star$.length?2:3;title=G.cancel?'Pajama day':late?'Fashionably late':st===3?'A perfect morning':'On time, technically';
  if(!late)notes.push(`You left with ${Math.floor(G.left)} seconds to spare.`);if(G.catIn)notes.push('That is a cat.');if(G.falls)notes.push(`You fell down ${G.falls} time${G.falls>1?'s':''}.`)}
 $('shot').src=G.img;$('verdict').textContent=title;$('stars').innerHTML=star(st,34);$('notes').innerHTML=(star$.length?`<li class="cost">Cost you a star:</li>`+star$.map(n=>`<li class="x">${n}</li>`).join(''):'')+notes.map(n=>`<li>${n}</li>`).join('');
 const S=G.kid?store.kstars:store.stars;S[G.day]=Math.max(S[G.day]||0,st);save();$('next').textContent=G.day<DAYS.length-1?'Next morning':'All mornings';$('hud').hidden=true;$('end').hidden=false}

// ---------- drawing ----------
const look=new V3;
const inWall=(x,y,z)=>{for(const b of boxes)if(b.h>2&&!(b.van&&G.me.sit)&&x>b.a-.13&&x<b.b+.13&&z>b.c-.13&&z<b.d+.13&&y<b.h+.35)return 1;return 0};
function view(dt){const a=cam.aspect,fov=G.mode==='play'?(a<.8?64:52):42;if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
 if(G.mode==='title'){const d=a<1?17:10.5;cam.position.set(15.2,a<1?5.5:4.2,4+d);look.set(15.2,a<1?-.3:.6,1);cam.lookAt(look)}
 else if(G.mode!=='play'){const side=G.mode==='go'&&!G.cancel&&G.go<1.15,k=side||G.go<1.35?1:1-Math.exp(-dt*5);if(side){t1.set(20.5,3.6,a<.8?-12.5:-9.5);t2.set(16.4,1.3,-2)}else{t1.set(16,5,a<.8?18:12);t2.set(16,1.3,0)}cam.position.lerp(t1,k);look.lerp(t2,k);cam.lookAt(look)}
 else{const P=G.me,sp=hyp(P.vel.x,P.vel.z);eye.hand-=dt;
  if(sp>1&&eye.hand<=0&&P.limp<=0){let d=Math.atan2(P.vel.x,P.vel.z)-eye.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)<2.5)eye.yaw+=Math.sin(d)*dt*1.9*Math.min(1,sp/4);eye.pitch+=((G.kid?.5:.4)-eye.pitch)*dt*.8}
  if(P.hid)t2.set(P.hid.ax,1.2,P.hid.az);else t2.set(P.p[0].x,P.sit?1.6:P.held?1.75:G.kid?1.25:1.75,P.p[0].z);const k=snap?1:1-Math.exp(-dt*12);look.lerp(t2,k);
  // backed up to a wall? rise over the parent's shoulder instead of pushing into their head
  const full=(a<.8?6.4:5.4)*(G.kid?.88:1),clear=p=>{const c=Math.cos(p),x=-Math.sin(eye.yaw)*c,y=Math.sin(p),z=-Math.cos(eye.yaw)*c;for(let s=.5;s<full;s+=.12)if(inWall(look.x+x*s,look.y+y*s,look.z+z*s))return Math.max(.6,s-.15);return full};
  let lift=0,far=0;for(let u=0;u<1.3&&far<3.6;u+=.12){const d=clear(Math.min(1.35,eye.pitch+u));if(d>far+.05){far=d;lift=u}}
  eye.up=(eye.up||0)+(lift-(eye.up||0))*(snap?1:1-Math.exp(-dt*7));const pt=Math.min(1.35,eye.pitch+eye.up),cp=Math.cos(pt),dx=-Math.sin(eye.yaw)*cp,dy=Math.sin(pt),dz=-Math.cos(eye.yaw)*cp;let want=clear(pt);
  eye.d+=(want-eye.d)*(snap?1:want<eye.d?.45:1-Math.exp(-dt*3));cam.position.set(look.x+dx*eye.d,look.y+dy*eye.d,look.z+dz*eye.d);snap=0;
  t1.copy(look);t1.y+=.35*(1-eye.d/6);cam.lookAt(t1);if(P===parent)parent.g.visible=eye.d>1.35;torch.position.set(P.p[1].x,G.kid?1.3:1.9,P.p[1].z);torch.target.position.set(P.p[1].x+Math.sin(P.yaw)*5,.2,P.p[1].z+Math.cos(P.yaw)*5)}
 if(G.mode!=='play')parent.g.visible=true;
 if(G.shake>0){G.shake-=dt;if(!calm){cam.position.x+=rnd(-1,1)*G.shake*.15;cam.position.y+=rnd(-1,1)*G.shake*.15}}
 const ax=G.mode==='play'?look.x+Math.sin(eye.yaw)*6:look.x,az=G.mode==='play'?look.z+Math.cos(eye.yaw)*6:look.z;sun.target.position.set(ax,0,az);sun.position.set(ax-7,18,az+8)}
const W=()=>innerWidth,Hh=()=>innerHeight;
const scr=v=>{v.project(cam);const f=v.z>1?-1:1;return[(v.x*f+1)/2*W(),f<0?Hh()+60:(1-v.y)/2*Hh(),f<0]};
const goal=()=>G.kid?null:allIn()?WHEEL:G.bag.some(b=>b.kid)?DOOR:G.bag.some(b=>!b.owner&&b.kind!=='cat')?TRUNK:null;
function overlay(dt){parent.edgeEl.textContent=G.kid?'!':'V';parent.edgeEl.style.background=G.kid?'#f0433a':'#19b5b0';
 const br=G.bar;$('prog').hidden=!br;if(br){t1.copy(br.k.p[2]);t1.y+=.7;const[x,y]=scr(t1);$('prog').style.transform=`translate(${clamp(x,70,W()-70)-60}px,${clamp(y,150,Hh()-160)}px)`;$('prog').firstElementChild.textContent=br.s;$('prog').lastElementChild.style.setProperty('--p',clamp(br.p,0,1))}for(const c of tags){c.talk-=dt;t1.copy(c.p[2]);t1.y+=c.D.r+(c.kid?.95:.3);const[x,y,bk]=scr(t1),off=bk||x<0||x>W()||y<40||y>Hh();c.sayEl.style.opacity=c.talk>0&&!off?1:0;if(c.talk>0){const w=c.sayEl.offsetWidth/2;c.sayEl.style.transform=`translate(${clamp(x,w+4,W()-w-4)-w}px,${Math.max(118,y-34)}px)`}
  let ex=x,ey=y,show=off&&(c.kid?!c.sit&&!c.held&&!c.hid&&!G.kid:false);const go=goal();if(!c.kid&&G.kid)show=off;else if(!c.kid&&go){t1.copy(go);t1.y=3.2;const q=scr(t1);ex=clamp(q[0],20,W()-20);ey=clamp(q[1],140,Hh()-60);show=1}
  c.edgeEl.hidden=!show||G.mode!=='play';if(show){const cx=W()/2,cy=Hh()/2,dx=ex-cx,dy=ey-cy,k=Math.min((cx-28)/Math.abs(dx||1),(cy-(dy<0?135:40))/Math.abs(dy||1),1);c.edgeEl.style.transform=`translate(${cx+dx*k-17}px,${cy+dy*k-17}px)`}}
 const l=G.left,s=Math.abs(Math.ceil(l));$('clock').textContent=(l<0?'+':'')+(s/60|0)+':'+String(s%60).padStart(2,'0');$('clock').className=l<30?'hot':'';
 if(G.mode==='play'){let a='Grab',b='Toss',on=0,bo=G.bag.length;if(G.kid){const k=G.me,o=kidTarget();on=!!o;a=!o?'Run!':o.wr?`${o.wr} ${Math.max(0,Math.ceil(k.need-k.wr))}`:o.out?'Come out':o.hide?'Hide in '+o.hide.name:o.stash?'Stash in '+o.stash.name:o.t?'Take '+(o.t.owner?(o.t.owner===k?'my ':o.t.owner.name+'’s '):'')+o.t.kind:'Take off '+o.strip;b=k.steal?'Throw':`Drop toy (${k.toys.length})`;bo=(k.steal||k.toys.length)&&!k.held&&!k.sit&&!k.hid}
  else{const o=target();on=!!o&&!G.search;a=G.search?'Looking…':!o?'Grab':o.drive?'Drive!':o.s?'Check '+o.s.name:'Grab '+(o.k?o.k.name:(o.t.owner?o.t.owner.name+'’s ':'')+o.t.kind)}
  if($('grab').textContent!==a)$('grab').textContent=a;if($('toss').textContent!==b)$('toss').textContent=b;$('grab').style.opacity=on?1:.55;$('toss').disabled=!bo;$('tackle').hidden=!!G.kid;$('tackle').disabled=!!parent.dv||parent.limp>0||!!G.search||parent.wake<.5;$('vig').style.opacity=G.kid&&(G.me.hid||near(parent.root,G.me.root)<4.5)?1:0;$('vig').className=G.kid&&G.me.hid?'hid':''}}
let last=0,acc=0;
const arrow=mesh(new THREE.ConeGeometry(.34,.7,4),0xffd23f,scene,0,3.6,0,0);arrow.rotation.x=PI;arrow.visible=false;
let paused=false,slow=0,seen=0,qual=0;const QUAL=[1.75,1.35,1.05,.85];
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000||0,dt=Math.min(.1,raw);last=now;if(document.hidden||paused)return;
 // if this phone is struggling, quietly draw at a lower resolution
 if(G.mode==='play'&&raw<.3){slow+=raw;if(++seen===50){if(slow/50>.026&&qual<3){qual++;size();if(qual===3)sun.shadow.mapSize.set(512,512),sun.shadow.map?.dispose(),sun.shadow.map=null}slow=seen=0}}
 {const g=G.mode==='play'?goal():null;arrow.visible=!!g;if(g){arrow.position.set(g.x,3.5+Math.sin(G.t*6)*.15,g.z);arrow.rotation.y=G.t*3}}
 acc+=dt;let n=0;while(acc>=1/60&&n++<5){acc-=1/60;tick(1/60)}if(n>=5)acc=0;
 for(const c of people)c.draw();for(const t of things){if(t.done)continue;t.g.visible=!t.stash;t.g.position.copy(t.p);t.g.rotation.y=t.yaw;if(t.kind==='cat'){t.g.userData.tail.rotation.z=Math.sin(G.t*4)*.4;t.g.rotation.x=t.held?-.6:0}if(t.ring){t.ring.visible=!t.held&&!t.stash;t.ring.position.set(t.p.x,.03,t.p.z);const s=1+Math.sin(G.t*4+t.seed)*.12;t.ring.scale.set(s,s,1);if(!t.held)t.g.position.y+=.08+Math.abs(Math.sin(G.t*2.5+t.seed))*.1}}
 for(const t of things)if(t.tag){const pg=G.ping&&G.t<G.pingT&&t.owner===G.ping;t.tag.visible=G.mode==='play'&&(!t.stash||pg);if(t.stash)t.p.set(t.stash.x,.8,t.stash.z);t.tag.material.depthTest=!pg;t.tag.position.set(t.p.x,t.p.y+(t.held?.75:1.05)+Math.sin(G.t*3+t.seed)*.05,t.p.z);const D=cam.position.distanceTo(t.tag.position),k=clamp(D*.13,.62,pg?4:1.5);t.tag.scale.set(k,k*.586,1)}
 for(const k of kids){k.tag.visible=G.mode==='play'&&!k.sit&&!(k.hid&&k!==G.me)&&k!==G.me;k.tag.position.copy(k.p[2]);k.tag.position.y+=.95;const D=cam.position.distanceTo(k.tag.position),q=clamp(D*.12,.6,4),hot=G.bag.some(b=>b.owner===k)?1+.18*Math.sin(G.t*9):1;k.tag.scale.set(q*hot,q*.586*hot,1);k.tag.material.opacity=k.held?0:1}
 if(rain.visible){rain.position.x=look.x;rain.position.z=look.z}if(rain.visible)rain.position.y=-(G.t*13%1.6);if(G.mode==='play')music(dt);view(dt);if(!$('hud').hidden)overlay(dt);ren.render(scene,cam)}
function size(){ren.setPixelRatio(Math.min(devicePixelRatio||1,QUAL[qual]));ren.setSize(W(),Hh(),false);cam.aspect=W()/Hh();cam.updateProjectionMatrix();snap=1}addEventListener('resize',size);

// ---------- controls ----------
let sid=null,sx=0,sy=0,lid=null,lx=0,ly=0;const st=$('stick'),kn=$('knob');
$('c').onpointerdown=e=>{audio();if(G.mode!=='play')return;try{$('c').setPointerCapture(e.pointerId)}catch{}
 if(e.pointerType!=='mouse'&&e.clientX<W()*.5&&sid===null){sid=e.pointerId;sx=e.clientX;sy=e.clientY;st.style.left=sx-60+'px';st.style.bottom='auto';st.style.top=sy-60+'px'}else if(lid===null){lid=e.pointerId;lx=e.clientX;ly=e.clientY}};
$('c').onpointermove=e=>{if(e.pointerId===lid){eye.yaw-=(e.clientX-lx)*.0075;eye.pitch=clamp(eye.pitch+(e.clientY-ly)*.005,.08,1.1);lx=e.clientX;ly=e.clientY;eye.hand=1.6;return}if(e.pointerId!==sid)return;let x=e.clientX-sx,y=e.clientY-sy;const L=hyp(x,y);if(L>52){x*=52/L;y*=52/L}kn.style.transform=`translate(${x}px,${y}px)`;const d=Math.min(1,L/46);inp.x=L<7?0:x/Math.min(L,52)*d;inp.z=L<7?0:y/Math.min(L,52)*d};
const lift=e=>{if(e.pointerId===lid)lid=null;if(e.pointerId!==sid)return;sid=null;inp.x=inp.z=0;kn.style.transform='';st.style.left='24px';st.style.top='auto';st.style.bottom='34px'};$('c').onpointerup=$('c').onpointercancel=lift;
$('kids').onclick=e=>{const b=e.target.closest('[data-k]');if(!b||G.mode!=='play')return;const k=kids[+b.dataset.k];G.ping=k;G.pingT=G.t+8;const n=things.filter(t=>t.owner===k).length;if(k.hid&&!n&&!G.kid)return toast(`${k.name} is hiding. Follow the giggles.`);toast(n?`Look around! You can see ${k.name}’s things through the walls.`:`${k.name} is dressed. Now catch ${him(k)}.`)};
$('grab').onpointerdown=e=>{e.preventDefault();if(!paused)grab()};$('toss').onpointerdown=e=>{e.preventDefault();if(!paused)toss()};$('tackle').onpointerdown=e=>{e.preventDefault();if(!paused)tackle()};
const KEY={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ShiftLeft:'s',ShiftRight:'s'};
addEventListener('keydown',e=>{if(G.mode!=='play'||paused)return;if(KEY[e.code]){inp.key[KEY[e.code]]=1;e.preventDefault()}if(!e.repeat&&(e.code==='Space'||e.code==='KeyE')){e.preventDefault();grab()}if(!e.repeat&&(e.code==='KeyF'||e.code==='KeyX'))toss();if(!e.repeat&&(e.code==='KeyC'||e.code==='KeyR'))tackle()});
addEventListener('keyup',e=>{if(KEY[e.code])inp.key[KEY[e.code]]=0});addEventListener('blur',()=>{inp.key={}});
$('days').onclick=e=>{const b=e.target.closest('[data-d]');if(b)start(+b.dataset.d)};
const who=q=>{role=q;store.role=q;const d=q==='dad'||(/\d/.test(q)&&store.dad);if(!/\d/.test(q))store.dad=d?1:0;save();for(const b of $('who').children)b.setAttribute('aria-pressed',b.dataset.r===q);parent.style=d?'dad':'mom';parent.hair=d?0x4a2d1c:0x8a4524;parent.setHair();days()};$('who').onclick=e=>{const b=e.target.closest('[data-r]');if(b)who(b.dataset.r)};
$('mute').onclick=()=>{audio();mute=!mute;store.mute=mute?1:0;save();if(master)master.gain.value=mute?0:.5;$('wave').style.display=mute?'none':''};if(mute)$('wave').style.display='none';
$('quit').onclick=()=>{paused=true;$('pause').hidden=false};$('resume').onclick=()=>{paused=false;$('pause').hidden=true};$('redo').onclick=()=>{paused=false;$('pause').hidden=true;start(G.day)};$('home').onclick=menu;document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.mode==='play'){paused=true;$('pause').hidden=false}});$('again').onclick=()=>start(G.day);$('next').onclick=()=>G.day<DAYS.length-1?start(G.day+1):menu();
Object.assign(vanGame,{tackle,autopilot,think,start,grab,toss,drive,stuff,menu,fall,tick,flow,gx,gz,GW,nearOpen,inp,target,allIn,SPOTS,hideIn,leaveSpot,kidAct,kidDrop,kidTarget,who,take,wakeAll,TRUNK,HOLD,hopOut,ren,boxes,DOOR,WHEEL,near,eye});
size();menu();who(role);requestAnimationFrame(frame);
}
