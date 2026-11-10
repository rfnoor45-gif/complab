/* ---------- labs ---------- */
let lab=()=>{const m=MODS.find(x=>x.id===cur.id);return bar(m.title)+`<p>${esc(m.intro)}</p>`+caveat(m)+({cpu_cycle:cpuLab,logic_gates:logicLab,topologies:topoLab,osi:osiLab}[m.kind])(m)};
/* CPU: PC=201, A=4, B=3; mirrors lib/features/labs/cpu_sim.dart */
let cpu=null;
const cpuInit=m=>({pc:m.sim.pc,mar:null,mbr:null,ir:null,a:m.sim.a,b:m.sim.b,ph:0});
function cpuStep(s){const n={...s,ph:s.ph+1};
  if(s.ph===0)n.mar=s.pc;else if(s.ph===1){n.pc=s.pc+1;n.mbr='ADD A,B'}else if(s.ph===2)n.ir=s.mbr;else if(s.ph===5)n.a=s.a+s.b;return n}
const ACT=[['PC','MAR'],['PC','MAR','MEM','MBR'],['MBR','IR'],['IR','CU'],['CU','B'],['ALU','A','B']];
function cpuLab(m){
  if(!cpu||cur.fresh!==false){cpu=cpuInit(m);cur.fresh=false}
  const s=cpu,act=s.ph?ACT[s.ph-1]:[],st=s.ph?m.steps[s.ph-1]:null;
  const r=(n,v)=>`<div class="reg ${act.includes(n)?'on':''}"><b>${n}</b>${esc(v)}</div>`;
  return `<p style="direction:ltr;text-align:start">${esc(m.sim.instruction)}</p><div class="row">${r('PC',s.pc)}${r('MAR',s.mar??'—')}${r('MBR',s.mbr??'—')}${r('IR',s.ir??'—')}${r('A',s.a)}${r('B',s.b)}${r('CU','CU')}${r('ALU','ALU')}${r('MEM','MEM')}</div>
  <div class="row" style="margin:14px 0"><button class="btn" ${s.ph>=6?'disabled':''} onclick="cpu=cpuStep(cpu);render()">${s.ph>=6?'انتهت الدورة':'الطور التالي'}</button><button class="btn alt" onclick="cur.fresh=true;render()">إعادة</button></div>`+
  (st?`<h2 style="color:var(--fg)">${esc(st.phase)} — ${esc(st.label)}</h2>`+st.claims.map(c=>claim(m,c)).join(''):'<p>اضغط «الطور التالي» لبدء دورة الجلب.</p>')+`<h2>أساس الدورتين</h2>`+claim(m,'cy_two');
}
/* Logic gates */
const GATE={NOT:x=>!x[0],AND:x=>x.every(Boolean),OR:x=>x.some(Boolean),XOR:x=>x[0]!==x[1],NOR:x=>!x.some(Boolean),NAND:x=>!x.every(Boolean),XNOR:x=>x[0]===x[1]};
let lg={g:0,in:[false,false]};
function logicLab(m){
  const g=m.gates[lg.g],n=g.inputs,ins=lg.in.slice(0,n),out=GATE[g.id](ins);
  const rows=[];for(let k=0;k<1<<n;k++){const x=[...Array(n)].map((_,i)=>!!((k>>(n-1-i))&1));rows.push([x,GATE[g.id](x)])}
  const L=i=>String.fromCharCode(65+i);
  return `<div class="chips">${m.gates.map((x,k)=>`<button class="pill ${k===lg.g?'sel':''}" onclick="lg.g=${k};render()">${esc(x.name)}</button>`).join('')}</div>
  <h2 style="color:var(--fg)">${esc(g.name)} — ${esc(g.ar)}</h2>${claim(m,g.claim)}
  <div class="row" style="margin:10px 0">${ins.map((v,i)=>`<button class="pill ${v?'sel':''}" onclick="lg.in[${i}]=!lg.in[${i}];render()">${L(i)} = ${v?1:0}</button>`).join('')}<span>←</span><span class="out ${out?'one':''}">Y = ${out?1:0}</span></div>
  <h2>جدول الصدق</h2><div class="page">محسوب برمجياً من تعريف البوابة، وتحقّقنا من مطابقته لوصف الكتاب نصاً.</div>
  <table class="tt"><tr>${ins.map((_,i)=>`<th>${L(i)}</th>`).join('')}<th>Y</th></tr>${rows.map(([x,o])=>`<tr class="${x.every((v,i)=>v===ins[i])?'cur':''}">${x.map(v=>`<td>${+v}</td>`).join('')}<td>${+o}</td></tr>`).join('')}</table>`+
  (g.ic_claim?`<h2>التنفيذ العملي</h2>`+claim(m,g.ic_claim):'');
}
/* Topologies: schematic SVG, text from the book */
function topoLayout(id){const W=300,H=200,P=(x,y)=>[x*W,y*H];
  const circ=(n,r,off=0)=>[...Array(n)].map((_,i)=>P(.5+r*.67*Math.cos(i*2*Math.PI/n+off),.5+r*Math.sin(i*2*Math.PI/n+off)));
  if(id==='bus')return{n:[0,1,2,3,4].map(i=>P(.1+i*.2,.7)),l:[]};
  if(id==='ring')return{n:circ(6,.36),l:[0,1,2,3,4,5].map(i=>[i,(i+1)%6])};
  if(id==='star')return{n:[...circ(6,.38),P(.5,.5)],l:[0,1,2,3,4,5].map(i=>[i,6])};
  if(id==='tree')return{n:[P(.5,.12),P(.28,.45),P(.72,.45),P(.15,.82),P(.42,.82),P(.58,.82),P(.85,.82)],l:[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]]};
  const n=circ(5,.38,-Math.PI/2),l=[];for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)l.push([i,j]);return{n,l};}
let tp={t:0,s:null};
function topoLab(m){
  const t=m.topologies[tp.t],sc=tp.s!=null?t.scenarios[tp.s]:null,e=sc?.effect,L=topoLayout(t.id),down=e==='all_down';
  const col=down?'var(--bad)':'var(--accent)';let svg='';
  if(t.id==='bus')svg+=`<line x1="15" y1="140" x2="285" y2="140" stroke="${col}" stroke-width="4"/>`;
  L.l.forEach(([a,b])=>{const A=L.n[a],B=L.n[b],cut=(e==='one_isolated'&&t.id==='star'&&(a===0||b===0))||(e==='rerouted'&&a===0&&b===1);
    svg+=`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="${cut?'var(--bad)':e==='rerouted'?'var(--ok)':col}" stroke-width="2.5" ${cut?'stroke-dasharray="4 6"':''}/>`});
  L.n.forEach((p,i)=>{const hub=t.id==='star'&&i===6,iso=e==='one_isolated'&&i===0;
    svg+=`<circle cx="${p[0]}" cy="${p[1]}" r="${hub?13:10}" fill="${down||iso?'var(--bad)':hub?'var(--warn)':'var(--surface2)'}" stroke="var(--fg)" stroke-width="1.5"/>`});
  const sec=(ti,ids)=>ids.length?`<h2>${ti}</h2>`+ids.map(c=>claim(m,c)).join(''):'';
  return `<div class="chips">${m.topologies.map((x,k)=>`<button class="pill ${k===tp.t?'sel':''}" onclick="tp={t:${k},s:null};render()">${esc(x.ar)}</button>`).join('')}</div>
  <h2 style="color:var(--fg)">${esc(t.ar)} — ${esc(t.en)}</h2><svg class="topo" viewBox="0 0 300 200" role="img" aria-label="رسم توضيحي">${svg}</svg>
  <div class="page">رسم توضيحي مبسّط من إعدادنا، وليس نسخة من أشكال الكتاب.</div>`+
  (t.scenarios.length?`<div class="chips">${t.scenarios.map((x,k)=>`<button class="pill ${tp.s===k?'sel':''}" onclick="tp.s=${tp.s===k?'null':k};render()">${esc(x.label)}</button>`).join('')}</div>`+(sc?claim(m,sc.claim):''):'')+
  sec('الوصف',t.desc)+sec('المزايا',t.adv)+sec('العيوب',t.dis);
}
/* OSI */
let osi={send:true,step:-1};
function osiLab(m){
  const order=osi.send?m.layers:[...m.layers].reverse(),at=osi.step>=0?order[osi.step].n:null;
  return `<div class="chips"><button class="pill ${osi.send?'sel':''}" onclick="osi={send:true,step:-1};render()">الإرسال</button><button class="pill ${!osi.send?'sel':''}" onclick="osi={send:false,step:-1};render()">الاستقبال</button></div>`+
  m.layers.map(l=>`<div class="osi ${l.n===at?'on':''}"><i>${l.n}</i><span>${esc(l.ar)} • ${esc(l.en)}</span></div>`).join('')+
  `<div class="row" style="margin:12px 0"><button class="btn" ${osi.step+1>=order.length?'disabled':''} onclick="osi.step++;render()">${osi.step<0?'ابدأ':'الطبقة التالية'}</button><button class="btn alt" onclick="osi.step=-1;render()">إعادة</button></div>`+
  claim(m,'osi_encap')+`<h2>عن النموذج</h2>`+['osi_def','osi_theory','osi_order','osi_service','osi_groups','osi_benefit'].map(c=>claim(m,c)).join('');
}
