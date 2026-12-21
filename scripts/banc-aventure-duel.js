/* Banc de l'Aventure : le duel du Gué change-t-il selon le terrain préparé ?
   Serveur `npm start` requis. Scénarios : rien | pont | coupe.

     node scripts/banc-aventure-duel.js <scénario> [duels] [graine]

   CPU Normal des deux côtés, 60 s au plus. Le CPU ignore que la chute du
   héros finit le duel : comparer les scénarios entre eux, pas à un humain. */
const {chromium}=require('playwright');const [,,sc,N,G]=process.argv;
(async()=>{const b=await chromium.launch();const p=await(await b.newContext({viewport:{width:640,height:400}})).newPage();
await p.goto('http://127.0.0.1:8123/?aventure');await p.waitForSelector('#avVoile .av-heros button',{timeout:60000});await p.click('#avVoile .av-heros button >> nth=0');
await p.waitForFunction(()=>window.ILYOS_AVENTURE?.etat()?.heros,null,{timeout:60000});
const A=(f,...a)=>p.evaluate(([f,a])=>ILYOS_AVENTURE[f](...a),[f,a]);const E=()=>p.evaluate(()=>ILYOS_AVENTURE.etat());
const L=async()=>{await p.waitForTimeout(250);await p.waitForFunction(()=>!ILYOS_AVENTURE.etat().occupe,null,{timeout:40000})};
const C=async(r,c)=>{await A('clic',r,c);await L()};
const P=async(i,cells)=>{const K=x=>x.map(String).sort().join('|');for(let k=0;k<4;k++){await A('sac',i);const f=(await E()).sac[i].forme;const r0=Math.min(...cells.map(x=>x[0])),c0=Math.min(...cells.map(x=>x[1]));
 if(K(f.map(([r,c])=>[r+r0,c+c0]))===K(cells)){await A('poser',r0+f[0][0],c0+f[0][1]);await L();if(!(await E()).sac[i].pose)throw 'pose '+i;return}}throw 'orient '+i};
await C(17,15);
if(sc!=='rien'){await C(14,17);await P(0,[[13,17],[13,18],[12,18]]);await C(12,20);await C(14,17);await A('sac',0);await C(17,15);await P(0,[[17,14],[16,14],[16,13]]);await C(15,11);await C(17,15);await A('sac',0);}
await C(14,16);await C(12,16);await C(9,16);
let cible;
if(sc==='rien'){await C(8,17);await P(0,[[7,17],[6,17],[6,18]]);cible=[5,17]}
else {await P(1,[[9,15],[8,15],[7,15]]);
 // raccourci vers la Porte + route haute coupée d'un quart de tour
 if(sc==='coupe'){await P(2,[[6,13],[6,14],[7,13],[7,14]]);await C(2,14);}
 cible=[6,15]}
await A('clic',...cible);await p.waitForFunction(()=>ILYOS_AVENTURE.etat().duel,null,{timeout:30000});await p.waitForTimeout(1500);
const r=await p.evaluate(async([N,G])=>{ILYOS_BENCH.vitesse(.05);window.requestAnimationFrame=()=>0;const d=ILYOS_BENCH.etatComplet();const out=[];const t0=performance.now();
for(let g=0;g<N&&performance.now()-t0<60000;g++){const s0=JSON.parse(d);let q=G+g*7919;const al=()=>(q=(q*1103515245+12345)%2147483648)/2147483648;for(let k=0;k<9;k++)al();
 for(const j of s0.players){j.isAI=true;j.aiDifficulty='normal';const n=j.hand.length,c=[...j.hand,...j.deck];for(let i=c.length-1;i>0;i--){const m=Math.floor(al()*(i+1));[c[i],c[m]]=[c[m],c[i]]}j.hand=c.slice(0,n);j.deck=c.slice(n)}
 let e=JSON.stringify(s0),fin=null,t=0;for(;t<40&&fin===null;t++){const x=ILYOS_SELFPLAY.tour(e,{graine:G+g*100+t,budget:150});e=x.etat;const s=JSON.parse(e);
 if(x.vainqueur!=null)fin=x.vainqueur+':point';else if(!s.characters.some(k=>k.avHeros))fin='1:heros';else if(!s.characters.some(k=>k.player===1))fin='0:rivaux'}out.push((fin||'nul')+'@'+t)}
 const c={};out.forEach(o=>{const k=o.split('@')[0];c[k]=(c[k]||0)+1});return {n:out.length,c,tours:out.reduce((a,o)=>a+ +o.split('@')[1],0)/out.length,ms:Math.round(performance.now()-t0),out}},[+N,+G]);
console.log(sc,JSON.stringify(r).slice(0,1500));await b.close()})().catch(e=>{console.log(sc,e);process.exit(1)})
