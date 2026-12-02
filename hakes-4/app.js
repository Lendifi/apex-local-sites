(function(){
'use strict';
var N=145, d=document, root=d.documentElement;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var walk=d.getElementById('walk'), stage=d.getElementById('stage'), cv=d.getElementById('cv'), ctx=cv.getContext('2d',{alpha:false});
var nav=d.getElementById('nav'), chalk=d.getElementById('chalk'), dim=d.getElementById('dim'), loadBar=d.getElementById('load');
var hero=d.getElementById('hero'), meter=d.getElementById('meter'), mstop=d.getElementById('mstop'), mname=d.getElementById('mname');
var stops=[].slice.call(stage.querySelectorAll('[data-a]')).map(function(el){return {el:el,a:+el.dataset.a,b:+el.dataset.b,o:-1}});
var names=[[0,'The front door'],[33,'Step inside'],[51,'Carpet wall'],[66,'Left wall'],[82,'The desk'],[98,'Center boards'],[112,'The quote'],[127,'Rug corner'],[139,'Front windows']];

/* frame set: portrait for tall screens, landscape for wide */
var set=innerWidth/innerHeight<1?'m':'d';
function src(i){return 'f/'+set+'/'+String(i+1).padStart(3,'0')+'.webp'}

/* scroll weights: the door frame pass (frames 18-32) goes by fast */
var W=[],cum=[0];
for(var i=0;i<N;i++){W[i]=(i>=18&&i<=32)?.35:(i<6?1.6:1);cum[i+1]=cum[i]+W[i]}
var TOT=cum[N-1];
function frameAt(p){var t=p*TOT,lo=0,hi=N-1;while(lo<hi-1){var m=(lo+hi)>>1;if(cum[m]<=t)lo=m;else hi=m}var span=cum[hi]-cum[lo]||1;return Math.min(N-1,lo+(t-cum[lo])/span)}

/* loading: blobs in coarse-to-fine order, decoded bitmaps in a window */
var blobs=new Array(N),bms=new Array(N),pend=new Array(N),loaded=0;
var order=[],seen={};
[16,8,4,2,1].forEach(function(s){for(var i=0;i<N;i+=s)if(!seen[i]){seen[i]=1;order.push(i)}});
var q=0,active=0,MAX=6;
function pump(){while(active<MAX&&q<order.length){(function(i){active++;fetch(src(i)).then(function(r){return r.ok?r.blob():null}).then(function(b){if(b){blobs[i]=b;loaded++;loadBar.style.setProperty('--l',loaded/N);if(loaded===N)loadBar.classList.add('done');dirty=true}}).catch(function(){}).then(function(){active--;pump()})})(order[q++])}}
var hasBitmap=typeof createImageBitmap==='function';
function decode(i){
  if(bms[i]||pend[i]||!blobs[i])return;
  pend[i]=1;
  var p=hasBitmap?createImageBitmap(blobs[i]):new Promise(function(res,rej){var im=new Image();im.onload=function(){res(im)};im.onerror=rej;im.src=URL.createObjectURL(blobs[i])});
  p.then(function(bm){bms[i]=bm;pend[i]=0;dirty=true}).catch(function(){pend[i]=0});
}
var KEEP=18;
function manage(c,dir){
  var a=Math.max(0,c-(dir<0?10:4)),b=Math.min(N-1,c+(dir<0?4:10));
  for(var i=a;i<=b;i++)decode(i);
  for(var j=0;j<N;j++){if(bms[j]&&Math.abs(j-c)>KEEP){if(bms[j].close)bms[j].close();bms[j]=null}}
}
function near(i){for(var k=0;k<24;k++){if(bms[i-k])return bms[i-k];if(bms[i+k])return bms[i+k]}return null}

/* canvas */
var cw=0,ch=0;
function size(){var dpr=Math.min(devicePixelRatio||1,1.5);cw=Math.round(stage.clientWidth*dpr);ch=Math.round(stage.clientHeight*dpr);cv.width=cw;cv.height=ch;dirty=true}
function cover(img,alpha){var iw=img.width,ih=img.height,s=Math.max(cw/iw,ch/ih),w=iw*s,h=ih*s;ctx.globalAlpha=alpha;ctx.drawImage(img,(cw-w)/2,(ch-h)/2,w,h)}
var lastF=-1,dirty=true,painted=false;
function paint(F){
  var i0=Math.floor(F),fr=F-i0,A=bms[i0]||near(i0);
  if(!A)return;
  cover(A,1);
  var B=bms[i0+1];
  if(B&&fr>.02&&A===bms[i0])cover(B,fr);
  ctx.globalAlpha=1;
  if(!painted){painted=true;stage.style.backgroundImage='none'}
}

/* layout cache */
var vh=innerHeight,wt=0,wh=0,secs=[],axes=[],rows=[],pars=[];
function measure(){
  vh=innerHeight;var y=scrollY;
  var r=walk.getBoundingClientRect();wt=r.top+y;wh=walk.offsetHeight;
  secs=[].slice.call(d.querySelectorAll('[data-snap]')).map(function(el){var b=el.getBoundingClientRect();return {el:el,t:b.top+y,v:-1}});
  axes=[].slice.call(d.querySelectorAll('[data-axis]')).map(function(el){var b=el.getBoundingClientRect();return {el:el,t:b.top+y,k:'--'+el.dataset.axis,v:-1}});
  rows=[].slice.call(d.querySelectorAll('[data-row] h3')).map(function(el){var b=el.getBoundingClientRect();return {el:el,t:b.top+y,v:-1}});
  pars=[].slice.call(d.querySelectorAll('[data-par] img')).map(function(el){var b=el.getBoundingClientRect();return {el:el,t:b.top+y,h:b.height,v:-1}});
}
function clamp(x){return x<0?0:x>1?1:x}
function ease(x){return 1-Math.pow(1-x,3)}

var sy=scrollY,lastY=scrollY,navHidden=false,dir=1,prevF=0,lastName=-1;
function tick(){
  var y=scrollY;
  sy=RM?y:sy+(y-sy)*.16;
  if(Math.abs(y-sy)<.3)sy=y;
  /* nav hide on down, show on up */
  if(y>lastY+4&&y>vh*.4){if(!navHidden){nav.classList.add('hide');navHidden=true}}
  else if(y<lastY-4){if(navHidden){nav.classList.remove('hide');navHidden=false}}
  lastY=y;
  var p=clamp((sy-wt)/(wh-vh));
  var F=frameAt(p);
  dir=F>prevF?1:F<prevF?-1:dir;prevF=F;
  manage(Math.round(F),dir);
  if(dirty||Math.abs(F-lastF)>.003){paint(F);lastF=F;dirty=false}
  chalk.style.setProperty('--p',clamp(sy/(d.body.scrollHeight-vh)).toFixed(4));
  /* hero copy */
  var h=1-clamp((F-8)/9);
  hero.style.opacity=h.toFixed(3);hero.style.visibility=h<.01?'hidden':'visible';
  hero.style.transform='translate3d(0,'+((1-h)*-30).toFixed(1)+'px,0)';
  hero.style.setProperty('--hw',(100-(1-h)*30).toFixed(1));
  meter.style.setProperty('--mo',(1-h).toFixed(3));
  var ni=0;for(var k=0;k<names.length;k++)if(F>=names[k][0]-1)ni=k;
  if(ni!==lastName){lastName=ni;mstop.textContent=String(ni+1).padStart(2,'0');mname.textContent=names[ni][1]}
  /* stops: fade in over 3 frames, out over 3 */
  var dm=0;
  stops.forEach(function(s){
    var o=Math.min(clamp((F-s.a)/3),clamp((s.b-F)/3));o=ease(o);
    if(s.el.id==='quote')dm=Math.max(dm,o*.55);
    if(s.el.id==='end')dm=Math.max(dm,o*.25);
    if(Math.abs(o-s.o)<.002)return;s.o=o;
    s.el.style.opacity=o.toFixed(3);s.el.style.visibility=o<.01?'hidden':'visible';
    s.el.style.setProperty('--ty',((1-o)*24).toFixed(1)+'px');
    s.el.style.setProperty('--o',o.toFixed(3));
    s.el.style.setProperty('--sw',(72+o*28).toFixed(1));
  });
  dim.style.setProperty('--dim',dm.toFixed(3));
  /* below the walk: section snaps, font axes, parallax */
  secs.forEach(function(s){var v=clamp((sy+vh-s.t)/(vh*.5));if(Math.abs(v-s.v)>.003){s.v=v;s.el.style.setProperty('--snap',v.toFixed(3))}});
  axes.forEach(function(a){var v=clamp((sy+vh*.9-a.t)/(vh*.6));if(Math.abs(v-a.v)>.003){a.v=v;a.el.style.setProperty(a.k,(60+ease(v)*40).toFixed(1))}});
  rows.forEach(function(r){var v=clamp((sy+vh*.92-r.t)/(vh*.35));if(Math.abs(v-r.v)>.003){r.v=v;r.el.style.setProperty('--fw',(62+ease(v)*58).toFixed(1))}});
  if(!RM)pars.forEach(function(r){if(r.t>sy+vh*1.5||r.t+r.h<sy-vh*.5)return;var v=clamp((sy+vh-r.t)/(vh+r.h));if(Math.abs(v-r.v)>.002){r.v=v;r.el.style.setProperty('--ps',(1.1-v*.1).toFixed(4))}});
  requestAnimationFrame(tick);
}

/* form demo */
var form=d.getElementById('estimate'),ok=d.getElementById('ok');
form.addEventListener('submit',function(e){
  e.preventDefault();
  var f=form.elements,miss=['name','phone','email','address'].filter(function(n){return !f[n].value.trim()});
  if(miss.length){ok.textContent='Please add your '+miss.join(', ')+'.';ok.classList.add('on');f[miss[0]].focus();return}
  ok.textContent='Thanks, '+f.name.value.trim().split(' ')[0]+'. This is a demo, so nothing was sent. On the live site this goes straight to Hakes with your name, address, email and phone.';
  ok.classList.add('on');
});

function start(){size();measure();pump();requestAnimationFrame(tick);setTimeout(function(){root.classList.add('ready')},RM?100:900)}
var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){var ns=innerWidth/innerHeight<1?'m':'d';if(ns!==set){set=ns;blobs=new Array(N);bms=new Array(N);pend=new Array(N);loaded=0;q=0;pump()}size();measure()},150)});
if(d.fonts&&d.fonts.ready)d.fonts.ready.then(function(){measure()});
addEventListener('load',measure);
start();
})();
