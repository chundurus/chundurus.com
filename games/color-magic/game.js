'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=1600,H=900;
const palette=[
 {name:'Red',h:0,hex:'#ef3038'},{name:'Blue',h:213,hex:'#147df1'},
 {name:'Green',h:127,hex:'#28b94c'},{name:'Yellow',h:53,hex:'#ffda26'},
 {name:'Orange',h:27,hex:'#ff8627'},{name:'Violet',h:282,hex:'#b850e8'},
 {name:'Indigo',h:244,hex:'#5142b9'},{name:'Pink',h:329,hex:'#f58dbd'},
 {name:'White',h:0,hex:'#ffffff'},{name:'Black',h:0,hex:'#242936'}
];
const scenes=[
 {id:'baskets',title:'Color Baskets',noun:'fruit',target:'basket',row:0,ty:585,low:.54,finish:'The baskets are full!'},
 {id:'balloons',title:'Balloon Friends',noun:'balloon',target:'basket',row:1,ty:655,low:.66,finish:'Our friends love their balloons!'},
 {id:'garages',title:'Color Garages',noun:'car',target:'garage',row:2,ty:710,low:.52,finish:'All the cars are home!'},
 {id:'flowers',title:'Flower Garden',noun:'flower',target:'flowerpot',row:3,ty:605,low:.58,finish:'What a beautiful garden!'},
 {id:'aquarium',title:'Rainbow Aquarium',noun:'fish',target:'cave',row:4,ty:690,low:.5,finish:'Happy fish, happy home!'},
 {id:'family',title:'Baby & Parent',noun:'baby',target:'parent',family:true,ty:670,finish:'All the babies found their parents!'}
];
const families=[{parent:'Cow',baby:'Calf'},{parent:'Cat',baby:'Kitten'},{parent:'Dog',baby:'Puppy'},{parent:'Rooster',baby:'Chick'},{parent:'Tiger',baby:'Tiger cub'},{parent:'Duck',baby:'Duckling'}];
const menuPositions=[[250,330],[800,330],[1350,330],[250,655],[800,655],[1350,655]];
let familySheet,familyDeck=[],activeFamilies=[];
const familyCache=new Map();
const images={};let sprites,background,objects=[],colors=[],scene=0,round=0,all=false,muted=false;
try{all=localStorage.getItem('allColors')==='true';muted=localStorage.getItem('muted')==='true';}catch(e){}
let menu=false,drag=null,hold=null,completeAt=0,particles=[],lastInteraction=0,paused=false,pausedAt=0;
let lastTime=0,clock=0,ready=false,toast='',toastUntil=0,activePointer=null;
let audio=null,musicTimer=null,noteIndex=0;
const spriteCache=new Map(),bgCache=new Map();
const buttons=[{id:'colors',x:1000,w:185},{id:'menu',x:1198,w:75},{id:'sound',x:1285,w:75},{id:'restart',x:1372,w:75},{id:'exit',x:1459,w:90}];
function resize(){const d=Math.min(devicePixelRatio||1,2);const scale=Math.min(innerWidth/W,innerHeight/H);canvas.width=Math.round(W*d*scale);canvas.height=Math.round(H*d*scale);canvas.style.width=W*scale+'px';canvas.style.height=H*scale+'px';canvas.style.left=(innerWidth-W*scale)/2+'px';canvas.style.top=(innerHeight-H*scale)/2+'px';ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);}
addEventListener('resize',resize);resize();
function load(name){return new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error(name));im.src=name;});}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function pickColors(){let p;do{p=shuffle(all?[0,1,2,3,4,5,6,7,8,9]:[0,1,2,3]).slice(0,3);}while(p.includes(5)&&p.includes(6));return p;}
function say(words){if(muted)return;if(window.Android){Android.speak(words);}else if(window.speechSynthesis){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(words);u.lang='en-US';u.rate=.8;u.pitch=1.08;speechSynthesis.speak(u);}}
function notify(words){toast=words;toastUntil=clock+2200;}
function ensureAudio(){if(muted)return;try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();if(!musicTimer)musicTimer=setInterval(music,600);}catch(e){}}
function tone(freq,duration=.35,volume=.03,delay=0){if(!audio||muted||paused)return;const t=audio.currentTime+delay;let o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration+.03);}
function music(){if(paused||muted)return;const seq=[261.63,329.63,392,329.63,293.66,349.23,440,349.23,329.63,392,523.25,392,293.66,349.23,392,0];let f=seq[noteIndex++%seq.length];if(f)tone(f,.85,.012);}
function chime(){ensureAudio();[523.25,659.25,783.99].forEach((f,i)=>tone(f,.4,.035,i*.11));}
function rgbHsl(r,g,b){r/=255;g/=255;b/=255;let mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2,h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));switch(mx){case r:h=60*((g-b)/d%6);break;case g:h=60*((b-r)/d+2);break;default:h=60*((r-g)/d+4);}if(h<0)h+=360;}return [h,s,l];}
function hslRgb(h,s,l){let c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let a=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return a.map(v=>Math.round((v+m)*255));}
function colored(hsl,id){let [h,s,l]=hsl;const p=palette[id];if(id===8){l=.12+.84*Math.sqrt(l);s=.045;h=215;}else if(id===9){l=.035+l*.22;s=.12;h=225;}else{h=p.h;if(id===7){l=.3+l*.65;s=Math.min(s,.83);}else if(id===6)l=l*.79;else if(id===5)l=.12+l*.82;s=Math.max(.5,s);}
return hslRgb(h,s,Math.max(.025,Math.min(.98,l)));}
function matchesHue(h,s,slot){if(s<.35)return false;return slot===0?(h<24||h>303):slot===1?(h>32&&h<78):(h>182&&h<250);}
function hueWeight(h,s,slot){let center=[0,51,215][slot],d=Math.abs(h-center);d=Math.min(d,360-d);const inner=[14,12,15][slot],outer=[31,25,32][slot];return Math.max(0,Math.min(1,(outer-d)/(outer-inner)))*Math.max(0,Math.min(1,(s-.22)/.30));}
function targetMask(im,config){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.scale(im.width/W,im.height/H);g.fillStyle='white';
 function ellipse(x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();}
 function body(x,y1,y2,w1,w2){g.beginPath();g.moveTo(x-w1,y1);g.lineTo(x+w1,y1);g.lineTo(x+w2,y2);g.lineTo(x-w2,y2);g.closePath();g.fill();}
 for(let i=0;i<3;i++){const x=targetX(i);if(config.id==='baskets'){ellipse(x,583,245,90);body(x,568,812,222,160);}
  else if(config.id==='balloons'){ellipse(x,651,183,64);body(x,650,834,174,128);}
  else if(config.id==='flowers'){ellipse(x,594,194,65);body(x,592,834,180,123);}
  else if(config.id==='garages'){g.beginPath();g.moveTo(x,476);g.lineTo(x+220,590);g.lineTo(x+220,816);g.lineTo(x-220,816);g.lineTo(x-220,590);g.closePath();g.fill();g.fillRect(x-15,425,70,90);}
  else {g.save();g.beginPath();g.rect(0,0,W,788);g.clip();ellipse([265,800,1310][i],688,280,260);g.restore();}
 }return g.getImageData(0,0,c.width,c.height).data;}
function recolorBackground(im,ids,config){const key=config.id+':'+ids.join();if(bgCache.has(key))return bgCache.get(key);let c=document.createElement('canvas');c.width=im.width;c.height=im.height;let g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);let data=g.getImageData(0,0,c.width,c.height),a=data.data,mask=targetMask(im,config);
 for(let y=Math.floor(c.height*.43);y<c.height*.95;y++){for(let x=8;x<c.width-8;x++){let slot=x<c.width*.345?0:x<c.width*.665?1:2,i=(y*c.width+x)*4;if(!mask[i+3])continue;let hsl=rgbHsl(a[i],a[i+1],a[i+2]),weight=hueWeight(hsl[0],hsl[1],slot)*mask[i+3]/255;if(weight>0){let out=colored(hsl,ids[slot]);a[i]=a[i]+(out[0]-a[i])*weight;a[i+1]=a[i+1]+(out[1]-a[i+1])*weight;a[i+2]=a[i+2]+(out[2]-a[i+2])*weight;}}}g.putImageData(data,0,0);if(bgCache.size>10)bgCache.delete(bgCache.keys().next().value);bgCache.set(key,c);return c;}
function getSprite(row,id){const key=row+':'+id;if(spriteCache.has(key))return spriteCache.get(key);let col=(id===3||id===4)?1:(id===1||id===5||id===6)?2:0;
 const sw=sprites.width/3,bounds=[0,309,640,900,1230,1536],sy=bounds[row]*sprites.height/1536,sh=(bounds[row+1]-bounds[row])*sprites.height/1536,c=document.createElement('canvas');c.width=Math.floor(sw);c.height=Math.floor(sh);let g=c.getContext('2d',{willReadFrequently:true});g.drawImage(sprites,col*sw,sy,sw,sh,0,0,c.width,c.height);let data=g.getImageData(0,0,c.width,c.height),a=data.data;
 for(let i=0;i<a.length;i+=4){if(a[i+3]<5)continue;let hsl=rgbHsl(a[i],a[i+1],a[i+2]);if(matchesHue(hsl[0],hsl[1],col)){let out=colored(hsl,id);a[i]=out[0];a[i+1]=out[1];a[i+2]=out[2];}}
 g.putImageData(data,0,0);spriteCache.set(key,c);return c;}
function getFamilySprite(id,baby=false){const key=id+':'+baby;if(familyCache.has(key))return familyCache.get(key);
 const row=Math.floor(id/2),col=(id%2)*2+(baby?1:0),xs=[0,425,720,1110,1448],ys=[0,333,698,1086];
 const x=xs[col]*familySheet.width/1448,y=ys[row]*familySheet.height/1086,w=(xs[col+1]-xs[col])*familySheet.width/1448,h=(ys[row+1]-ys[row])*familySheet.height/1086;
 const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);c.getContext('2d').drawImage(familySheet,x,y,w,h,0,0,c.width,c.height);familyCache.set(key,c);return c;}
function fitSprite(sprite,x,y,w,h){const scale=Math.min(w/sprite.width,h/sprite.height);ctx.drawImage(sprite,x-sprite.width*scale/2,y-sprite.height*scale/2,sprite.width*scale,sprite.height*scale);}
function chooseFamilies(){if(familyDeck.length<3)familyDeck=shuffle([0,1,2,3,4,5]);return shuffle(familyDeck.splice(0,3));}
function startRound(index=scene){scene=index;round++;colors=pickColors();const previous=window.lastColors;if(previous&&previous===colors.slice().sort().join()){colors=pickColors();}window.lastColors=colors.slice().sort().join();const config=scenes[scene];
 if(config.family){activeFamilies=chooseFamilies();background=images.family;}else background=recolorBackground(images[config.id],colors,config);
 let order=shuffle([0,1,2]);objects=order.map((slot,i)=>({id:config.family?activeFamilies[slot]:colors[slot],slot,x:310+i*490,y:265,homeX:310+i*490,homeY:265,matched:false,matchAt:0,returnAt:0,sprite:config.family?getFamilySprite(activeFamilies[slot],true):getSprite(config.row,colors[slot])}));drag=null;activePointer=null;completeAt=0;particles=[];lastInteraction=clock;menu=false;say(config.family?'Match each baby animal to its parent.':config.title+'. Match the colors!');}
function targetX(slot){return [300,800,1300][slot];}
function roundRect(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();}}
function text(s,x,y,size,color='#153959',align='center'){ctx.font='bold '+size+'px Arial,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y);}
function drawStar(x,y,r,color,rot=0){ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.beginPath();for(let k=0;k<10;k++){let a=k*Math.PI/5-Math.PI/2,q=k%2?r*.45:r;ctx.lineTo(Math.cos(a)*q,Math.sin(a)*q);}ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore();}
function header(){ctx.save();roundRect(16,13,1568,91,29,'rgba(255,255,255,.91)','rgba(255,255,255,.9)');text(scenes[scene].title,42,46,32,'#144b7a','left');text('COLOR MATCH GARDEN',43,79,15,'#4c7183','left');text(scenes[scene].family?'Match each baby to its parent!':'Match each '+scenes[scene].noun+' to its color!',690,46,28);text('Drag • Match • Celebrate',690,79,16,'#52717d');
 buttons.forEach(b=>{let bg=b.id==='exit'?'#ef4b56':b.id==='colors'?'#dcf2e5':'#e3f1fd';roundRect(b.x,23,b.w,68,19,bg,'#ffffff');const x=b.x+b.w/2;
 if(b.id==='colors'){text(all?'ALL 10 COLORS':'R  B  G  Y',x,45,19,'#1a674a');text('Tap to change',x,72,13,'#356b59');}
 if(b.id==='menu'){for(let i=0;i<2;i++)for(let j=0;j<2;j++)roundRect(b.x+18+j*23,39+i*23,16,16,4,'#296395');}
 if(b.id==='sound'){text(muted?'♪ ×':'♪',x,56,37,'#296395');}
 if(b.id==='restart'){ctx.beginPath();ctx.arc(x,56,19,-.55,4.7);ctx.strokeStyle='#296395';ctx.lineWidth=6;ctx.stroke();ctx.beginPath();ctx.moveTo(x+14,32);ctx.lineTo(x+25,47);ctx.lineTo(x+6,47);ctx.closePath();ctx.fillStyle='#296395';ctx.fill();}
 if(b.id==='exit'){text('×',x,56,49,'white');}
 });ctx.restore();}
function drawObject(o){let x=o.x,y=o.y,w=275,h=260,angle=0,alpha=1;
 if(o.returnAt){let p=Math.min(1,(clock-o.returnAt)/360),e=1-Math.pow(1-p,3);x=o.fromX+(o.homeX-o.fromX)*e;y=o.fromY+(o.homeY-o.fromY)*e;if(p===1){o.returnAt=0;o.x=o.homeX;o.y=o.homeY;}}
 else if(!o.matched&&drag!==o)y+=Math.sin(clock/650+o.id)*8;
 if(o.matched){let p=Math.min(1,(clock-o.matchAt)/900),e=1-Math.pow(1-p,3);x=o.fromX+(targetX(o.slot)-o.fromX)*e;const ty=scenes[scene].ty;
 if(scenes[scene].family){x=o.fromX+(targetX(o.slot)+110-o.fromX)*e;y=o.fromY+(ty+50-o.fromY)*e;w=275-95*e;h=260-90*e;}
 else if(scene===1){y=o.fromY+(ty+13-o.fromY)*e;w*=1-.6*e;h*=1-.6*e;}
 else if(scene===3){y=o.fromY+(ty-100-o.fromY)*e;w=230;h=270;angle=Math.sin(clock/130)*.035;}
 else{y=o.fromY+(ty-o.fromY)*e;w*=1-.43*p;h*=1-.43*p;if(scene===2){w*=1-.4*p;h*=1-.4*p;}alpha=1-.45*p;angle=scene===4?Math.sin(clock/110)*.06:0;}
 }
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);if(drag===o){ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowBlur=14;w*=1.1;h*=1.1;}if(scenes[scene].family)fitSprite(o.sprite,0,0,w,h);else ctx.drawImage(o.sprite,-w/2,-h/2,w,h);ctx.restore();
 if(!o.matched){const labelWidth=scenes[scene].family?200:152;roundRect(x-labelWidth/2,y+137,labelWidth,38,19,'rgba(255,255,255,.94)');text(scenes[scene].family?families[o.id].baby:palette[o.id].name,x,y+156,23,'#183c58');}
}
function drawParents(){activeFamilies.forEach((id,slot)=>{const x=targetX(slot),y=scenes[scene].ty;ctx.save();ctx.fillStyle='rgba(255,255,255,.28)';ctx.beginPath();ctx.ellipse(x,y+80,190,63,0,0,Math.PI*2);ctx.fill();fitSprite(getFamilySprite(id),x-35,y-35,335,300);ctx.restore();roundRect(x-95,803,190,40,20,'rgba(255,255,255,.95)');text(families[id].parent,x,823,25);});}
function burst(x,y,color){for(let i=0;i<22;i++)particles.push({x,y,vx:(Math.random()-.5)*280,vy:-100-Math.random()*240,born:clock,color,r:4+Math.random()*7});}
function drawParticles(dt){particles=particles.filter(p=>clock-p.born<1900);particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=130*dt;ctx.globalAlpha=Math.max(0,1-(clock-p.born)/1900);drawStar(p.x,p.y,p.r,p.color,(clock-p.born)/500);});ctx.globalAlpha=1;}
function drawHint(){if(drag||menu||completeAt||clock-lastInteraction<4300)return;let o=objects.find(o=>!o.matched&&!o.returnAt);if(!o)return;const x=targetX(o.slot),y=scenes[scene].ty;ctx.save();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=10;ctx.lineCap='round';ctx.setLineDash([4,23]);ctx.lineDashOffset=-clock/35;ctx.beginPath();ctx.moveTo(o.x,o.y+110);ctx.bezierCurveTo(o.x+60,o.y+190,x-70,y-120,x,y-12);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle=scenes[scene].family?'#fff2a0':palette[o.id].hex;ctx.lineWidth=7;ctx.globalAlpha=.5+.25*Math.sin(clock/200);ctx.beginPath();ctx.ellipse(x,y,140,72,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
function drawMenu(){ctx.fillStyle='rgba(6,27,51,.79)';ctx.fillRect(0,108,W,H-108);text('Choose a colorful world',800,157,38,'white');scenes.forEach((s,i)=>{let [x,y]=menuPositions[i];roundRect(x-218,y-127,436,260,24,'white');ctx.save();ctx.beginPath();ctx.rect(x-210,y-119,420,200);ctx.clip();ctx.drawImage(images[s.id],x-210,y-119,420,237);if(s.family){fitSprite(getFamilySprite(0),x-55,y-20,230,180);fitSprite(getFamilySprite(0,true),x+100,y+8,130,125);}ctx.restore();text(s.title,x,y+107,26);});}
function render(now){requestAnimationFrame(render);if(paused||!ready){lastTime=now;return;}let delta=Math.min(50,Math.max(0,now-(lastTime||now)));lastTime=now;clock+=delta;ctx.clearRect(0,0,W,H);ctx.drawImage(background,0,0,W,H);
 if(scene===4){ctx.save();ctx.strokeStyle='rgba(255,255,255,.48)';ctx.lineWidth=2;for(let i=0;i<12;i++){let y=900-((clock*.035+i*107)%810),x=50+((i*137)%1500)+Math.sin(clock/1600+i)*15;ctx.beginPath();ctx.arc(x,y,5+i%4*2,0,Math.PI*2);ctx.stroke();}ctx.restore();}
 if(scenes[scene].family)drawParents();drawHint();objects.filter(o=>o!==drag).forEach(drawObject);if(drag)drawObject(drag);drawParticles(delta/1000);header();
 for(let i=0;i<3;i++){let matched=objects.some(o=>o.slot===i&&o.matched);ctx.beginPath();ctx.arc(760+i*40,870,10,0,Math.PI*2);ctx.fillStyle=matched?'#fff3a2':'rgba(255,255,255,.5)';ctx.fill();}
 if(completeAt){const top=scene===1?134:390;roundRect(405,top,790,110,35,'rgba(255,255,255,.95)','#fff6b5');text(scenes[scene].family?'Wonderful! All babies matched!':'Wonderful! All colors matched!',800,top+40,37,'#247258');text('A new world is coming…',800,top+85,23,'#52717d');if(clock-completeAt>=3000)startRound((scene+1)%scenes.length);}
 if(menu)drawMenu();
 if(hold){let p=Math.min(1,(clock-hold.start)/5000);ctx.fillStyle='rgba(4,27,48,.72)';ctx.fillRect(0,110,W,790);roundRect(470,350,660,180,32,'#ffffff');text(hold.id==='exit'?'Keep holding to exit':'Keep holding to restart',800,400,34);roundRect(530,458,540,24,12,'#dae5ed');roundRect(530,458,Math.max(12,540*p),24,12,'#43b9a6');text(Math.max(1,Math.ceil(5-p*5))+' seconds',800,510,20);if(p>=1){const id=hold.id;hold=null;activePointer=null;if(id==='exit'){if(window.Android)Android.exit();else location.replace('./');}else startRound(scene);}}
 if(toastUntil>clock){roundRect(380,790,840,58,25,'rgba(12,38,67,.92)');text(toast,800,820,25,'white');}
}
function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
canvas.addEventListener('pointerdown',e=>{if(!ready||paused||activePointer!==null)return;e.preventDefault();ensureAudio();activePointer=e.pointerId;canvas.setPointerCapture(e.pointerId);const p=point(e);lastInteraction=clock;let b=buttons.find(b=>p.y>=23&&p.y<=96&&p.x>=b.x&&p.x<=b.x+b.w);
 if(b){if(b.id==='restart'||b.id==='exit'){hold={id:b.id,start:clock,x:p.x,y:p.y};return;}if(b.id==='colors'){all=!all;try{localStorage.setItem('allColors',String(all));}catch(e){}startRound(scene);notify(all?'All 10 colors • Violet and indigo stay apart':'Basic colors • Red, blue, green, yellow');}
 if(b.id==='menu'){menu=!menu;if(menu)say('Choose a world.');}
 if(b.id==='sound'){muted=!muted;try{localStorage.setItem('muted',String(muted));}catch(e){}if(muted){if(audio)audio.suspend();if(window.Android)Android.stopSpeech();else if(window.speechSynthesis)speechSynthesis.cancel();}else{ensureAudio();say('Sound on.');}notify(muted?'Music and voice off':'Music and voice on');}return;}
 if(menu){let i=menuPositions.findIndex(([x,y])=>Math.abs(x-p.x)<218&&Math.abs(y-p.y)<130);if(i>=0)startRound(i);return;}
 if(completeAt)return;for(let i=objects.length-1;i>=0;i--){let o=objects[i];if(!o.matched&&!o.returnAt&&Math.abs(p.x-o.x)<160&&Math.abs(p.y-o.y)<155){drag=o;o.offsetX=p.x-o.x;o.offsetY=p.y-o.y;say(scenes[scene].family?families[o.id].baby+'. Find the '+families[o.id].parent.toLowerCase()+'.':palette[o.id].name+' '+scenes[scene].noun+'.');break;}}
 if(scenes[scene].family&&!drag&&p.y>480){const slot=[0,1,2].findIndex(i=>Math.abs(p.x-targetX(i))<205);if(slot>=0){let f=families[activeFamilies[slot]];say(f.parent+'. Find the '+f.baby.toLowerCase()+'.');}}
});
canvas.addEventListener('pointermove',e=>{if(e.pointerId!==activePointer)return;const p=point(e);lastInteraction=clock;if(hold){const b=buttons.find(b=>b.id===hold.id);if(p.y<10||p.y>120||p.x<b.x-22||p.x>b.x+b.w+22)hold=null;}if(drag){drag.x=Math.max(100,Math.min(1500,p.x-drag.offsetX));drag.y=Math.max(150,Math.min(810,p.y-drag.offsetY));}});
function release(e,cancelled=false){if(e.pointerId!==activePointer)return;activePointer=null;hold=null;if(!drag)return;let o=drag;drag=null;lastInteraction=clock;const config=scenes[scene];let slot=[0,1,2].findIndex(i=>Math.abs(o.x-targetX(i))<205&&Math.abs(o.y-config.ty)<155);
 if(!cancelled&&slot===o.slot){o.matched=true;o.matchAt=clock;o.fromX=o.x;o.fromY=o.y;burst(targetX(slot),config.ty-65,palette[o.id].hex);chime();say(config.family?'Good job! The '+families[o.id].baby.toLowerCase()+' found the '+families[o.id].parent.toLowerCase()+'!':'Good job! '+palette[o.id].name+' '+config.noun+' in the '+palette[o.id].name+' '+config.target+'!');if(objects.every(p=>p.matched)){completeAt=clock;for(let i=0;i<5;i++)burst(200+i*300,270,palette[colors[i%3]].hex);}}
 else{o.returnAt=clock;o.fromX=o.x;o.fromY=o.y;if(!cancelled){const target=config.family?families[o.id].parent.toLowerCase():palette[o.id].name.toLowerCase()+' '+config.target;say('Find the '+target+'.');notify('Try the '+target);lastInteraction=clock-3500;}}
}
canvas.addEventListener('pointerup',e=>release(e));canvas.addEventListener('pointercancel',e=>release(e,true));canvas.addEventListener('lostpointercapture',e=>{if(activePointer===e.pointerId)release(e,true);});
window.setPaused=function(value){if(paused===value)return;paused=value;hold=null;if(drag){drag.x=drag.homeX;drag.y=drag.homeY;drag=null;}activePointer=null;if(audio){if(value)audio.suspend();else if(!muted)audio.resume();}if(value){if(window.Android)Android.stopSpeech();else if(window.speechSynthesis)speechSynthesis.cancel();}};
document.addEventListener('visibilitychange',()=>window.setPaused(document.hidden));
window.showExitHint=()=>{notify('Hold × for 5 seconds to exit');say('Hold the exit button for five seconds.');};
Promise.all(scenes.map(async s=>{images[s.id]=await load(s.id+'.png');}).concat([load('sprites.png').then(im=>sprites=im),load('families.png').then(im=>familySheet=im)])).then(()=>{document.getElementById('loading').remove();ready=true;startRound(0);requestAnimationFrame(render);}).catch(e=>{document.getElementById('loading').innerHTML='Please close and reopen the app.<small>Artwork could not load.</small>';console.error(e);});
// Read-only inspection for local interaction checks.
window.colorMatchState=()=>({ready,scene,round,all,muted,menu,colors:colors.map(i=>palette[i].name),families:scenes[scene].family?activeFamilies.map(id=>families[id]):[],objects:objects.map(o=>({id:o.id,slot:o.slot,x:o.x,y:o.y,matched:o.matched,returning:!!o.returnAt})),complete:!!completeAt,holding:hold&&hold.id});
