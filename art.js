const paths={
home:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
road:'m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2z M9 3v15M15 6v15',
task:'M9 5H6q-2 0-2 2v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9z M8 14l3 3 5-6',
prompt:'M7 18H5q-2 0-2-2V6q0-2 2-2h14q2 0 2 2v10q0 2-2 2h-7l-5 4zM7 9l3 2-3 2m6 0h4',
project:'M2 8V6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z M2 10h20',
review:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2',
pass:'M5 3h14v5a7 7 0 0 1-14 0z M5 5H2v2q0 5 5 5m12-7h3v2q0 5-5 5M12 15v5M8 21h8',
data:'M3 6a9 3.3 0 1 0 18 0 9 3.3 0 1 0-18 0v12a9 3.3 0 1 0 18 0V6M3 12a9 3.3 0 1 0 18 0',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.2',
clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
book:'M5 4q0-2 2-2h10q2 0 2 2v17l-7-4-7 4z',
cal:'M3 7q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2z M3 10h18 M8 3v4m8-4v4',
copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2z M15 5q0-2-2-2H5q-2 0-2 2v8q0 2 2 2',
left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',down:'m6 9 6 6 6-6',x:'m6 6 12 12M6 18 18 6',menu:'M3 5h18M3 12h18M3 19h18',check:'m5 12 5 5 9-10',plus:'M5 12h14M12 5v14',
code:'M7 7 2 12l5 5M17 7l5 5-5 5M14 4l-4 16',spark:'M10 3q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10ZM19 2v6m-3-3h6',play:'M6 4v16l13-8z',edit:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',flag:'M5 22V4q3-3 8 0t8 0v10q-4 3-8 0t-8 0',chart:'M4 19V9m7 10V4m7 15v-7',search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6'};
function icon(n,size=20,fill=false){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(fill?'currentColor':'none')+'" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'}
const logo='<svg width="36" height="38" viewBox="0 0 36 38" fill="none"><path fill="#07966e" d="M18 1 35 10 18 19 1 10z"/><path fill="#075944" d="m1 14 15 8v15L1 29z"/><path fill="#13b887" d="m35 14-15 8v15l15-8z"/><path fill="#a3f3cc" d="m18 7 6 3-6 3-6-3z"/></svg>';
function paint(){
let el=document.getElementById('cover');if(!el)return;
let w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio||1);el.width=w*d;el.height=h*d;let c=el.getContext('2d');c.scale(w*d/1100,h*d/260);
let seed=753;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
glow(820,130,420,'#106154');glow(1070,0,260,'#154f44');
for(let i=0;i<310;i++){let x=rand()*1100,y=rand()*260;c.fillStyle='rgba(178,255,216,'+(.13+rand()*.53)+')';c.fillRect(x,y,1.3,1.3)}
function bump(t,s){return Math.exp(-t*t/s/s)}
for(let k=0;k<3;k++){
function yy(x,z){return k==0?173-77*bump(x-618-z*120,101)-102*bump(x-1094,110)+z*94+7*Math.sin(x/36+z*4):k==1?191-145*bump(x-855+145*z,133+35*z)-40*bump(x-1160+z*31,90)+z*152+8*Math.cos(x/38-z*6)+6*Math.sin(x/21+z*4):243-75*bump(x-582-z*180,140)-110*bump(x-1096+117*z,155)+z*96+6*Math.sin(x/41+z*4)}
let col=['90,213,170','98,251,184','63,223,164'][k];
c.beginPath();for(let x=200;x<=1104;x+=2)c.lineTo(x,yy(x,0));c.lineTo(1104,265);c.lineTo(200,265);c.closePath();c.fillStyle=['#094236','#074637','#06372f'][k];c.fill();
for(let i=0;i<57;i++){let z=i/56;c.beginPath();for(let x=200;x<=1104;x+=3)c.lineTo(x,yy(x,z));c.lineWidth=i===0?1.5:.72;c.strokeStyle='rgba('+col+','+(.12+(.65-z*.64)*(k==0?.53:1))+')';c.stroke()}
for(let x=200;x<1220;x+=10){c.beginPath();for(let i=0;i<=50;i++){let z=i/50,X=x-z*(k==1?115:-63);c.lineTo(X,yy(X,z))}c.lineWidth=.6;c.strokeStyle='rgba('+col+',.31)';c.stroke()}
for(let i=0;i<770;i++){let x=240+rand()*865,z=rand()**2;c.fillStyle='rgba(180,255,201,'+rand()*.8+')';c.fillRect(x,yy(x,z),1.35,1.2)}
}
for(let [x,y] of [[525,135],[692,109],[857,43],[975,109],[1062,68]]){c.strokeStyle='#94efc38a';c.lineWidth=.8;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+50);c.stroke();glow(x,y,15,'#77ffbca6');c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fillStyle='#cdffe2';c.fill()}
let fade=c.createLinearGradient(0,0,1100,0);fade.addColorStop(0,'#073b32');fade.addColorStop(.28,'#073b32f7');fade.addColorStop(.63,'#073b3200');c.fillStyle=fade;c.fillRect(0,0,1100,260)
}
window.addEventListener('resize',paint);
