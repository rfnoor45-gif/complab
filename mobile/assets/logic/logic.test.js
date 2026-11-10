/* node mobile/assets/logic/logic.test.js — unit tests for the logic engine + exercises */
const LS=require('./logicsim.js');global.LogicSim=LS;const EX=require('./logicex.js');
let f=0,n=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),m+' got '+JSON.stringify(a)+' want '+JSON.stringify(b));
/* 1. every gate, every input combination, against the textbook definition */
const DEF={AND:(a,b)=>a&b,OR:(a,b)=>a|b,NAND:(a,b)=>1-(a&b),NOR:(a,b)=>1-(a|b),XOR:(a,b)=>a^b,XNOR:(a,b)=>1-(a^b)};
for(const t of Object.keys(DEF)){const c=LS.create();const a=LS.addNode(c,'IN',0,0),b=LS.addNode(c,'IN',0,50),g=LS.addNode(c,t,100,20),y=LS.addNode(c,'OUT',200,20);LS.connect(c,a.id,g.id,0);LS.connect(c,b.id,g.id,1);LS.connect(c,g.id,y.id,0);
 const tt=LS.truthTable(c);eq(tt.rows.map(r=>r.out[0]),[0,1,2,3].map(r=>DEF[t](r>>1,r&1)),t+' truth table');
 for(let r=0;r<4;r++){a.value=r>>1;b.value=r&1;const ev=LS.evaluate(c);eq(ev.val[y.id],DEF[t](r>>1,r&1),t+' live '+r);eq(ev.wires[c.wires.find(w=>w.to===y.id).id],DEF[t](r>>1,r&1),t+' wire value')}}
{const c=LS.create();const a=LS.addNode(c,'IN',0,0),g=LS.addNode(c,'NOT',50,0),y=LS.addNode(c,'OUT',100,0);LS.connect(c,a.id,g.id,0);LS.connect(c,g.id,y.id,0);eq(LS.truthTable(c).rows.map(r=>r.out[0]),[1,0],'NOT')}
/* 2. n-input gates */
{const c=LS.create();const ins=[0,1,2].map(i=>LS.addNode(c,'IN',0,i*40));const g=LS.addNode(c,'AND',100,40,{n:3});const y=LS.addNode(c,'OUT',200,40);ins.forEach((x,i)=>LS.connect(c,x.id,g.id,i));LS.connect(c,g.id,y.id,0);eq(LS.truthTable(c).rows.map(r=>r.out[0]),[0,0,0,0,0,0,0,1],'AND3');
 LS.setInputs(c,g.id,2);ok(!c.wires.some(w=>w.to===g.id&&w.pin>=2),'shrinking a gate drops the wire of the lost pin')}
/* 3. unconnected inputs -> unknown + issue; dominant values still propagate */
{const c=LS.create();const a=LS.addNode(c,'IN',0,0,{value:0}),g=LS.addNode(c,'AND',100,0),y=LS.addNode(c,'OUT',200,0);LS.connect(c,a.id,g.id,0);LS.connect(c,g.id,y.id,0);
 let ev=LS.evaluate(c);eq(ev.val[y.id],0,'AND(0,unconnected)=0');ok(ev.issues.some(i=>i.code==='unconnected'&&i.node===g.id&&i.pin===1),'reports the unconnected pin');ok(!ev.ok,'circuit with open pin is not ok');
 a.value=1;ev=LS.evaluate(c);eq(ev.val[y.id],null,'AND(1,unconnected)=unknown');
 const c2=LS.create();const o=LS.addNode(c2,'OUT',0,0);ok(LS.evaluate(c2).issues.some(i=>i.code==='unconnected'),'floating output reported')}
/* 4. cycles are refused; replacing an occupied pin */
{const c=LS.create();const a=LS.addNode(c,'IN',0,0),g1=LS.addNode(c,'NOT',50,0),g2=LS.addNode(c,'NOT',100,0);LS.connect(c,a.id,g1.id,0);LS.connect(c,g1.id,g2.id,0);
 const r=LS.connect(c,g2.id,g1.id,0);ok(!r.ok&&/حلقة/.test(r.reason),'feedback loop refused');const s=LS.connect(c,g1.id,g1.id,0);ok(!s.ok,'self-loop refused');
 const b=LS.addNode(c,'IN',0,60);const r2=LS.connect(c,b.id,g1.id,0);ok(r2.ok&&r2.replaced,'occupied pin replaced');eq(c.wires.filter(w=>w.to===g1.id).length,1,'one wire per pin');
 ok(!LS.connect(c,g1.id,a.id,0).ok,'cannot wire into a switch');const y=LS.addNode(c,'OUT',200,0);ok(!LS.connect(c,y.id,g1.id,0).ok,'cannot wire out of a lamp');
 /* a hand-made cyclic circuit (e.g. loaded from storage) is reported, not hung */
 const bad={nodes:[{id:'p',type:'NOT',x:0,y:0},{id:'q',type:'NOT',x:0,y:0}],wires:[{id:'w1',from:'p',to:'q',pin:0},{id:'w2',from:'q',to:'p',pin:0}]};const ev=LS.evaluate(bad);ok(ev.issues.some(i=>i.code==='cycle'),'cycle detected in loaded data');eq(ev.val.p,null,'cycle output unknown')}
/* 5. expressions */
{const c=LS.build({in:['A','B'],out:['Y'],gates:{g1:['AND','A','B']},drive:{Y:'g1'}});eq(LS.expressions(c)[0].txt,'A · B','AND expression');
 const x=LS.build({in:['A','B'],out:['Y'],gates:{n1:['NOT','A'],n2:['NOT','B'],g1:['AND','n1','B'],g2:['AND','A','n2'],g3:['OR','g1','g2']},drive:{Y:'g3'}});const e=LS.expressions(x)[0];eq(e.txt,"A' · B + A · B'",'XOR from gates');eq(e.minTxt,"A' · B + A · B'",'minimal SOP of XOR');
 const nd=LS.build({in:['A','B'],out:['Y'],gates:{g1:['NAND','A','B']},drive:{Y:'g1'}});eq(LS.expressions(nd)[0].txt,"(A · B)'",'NAND expression');eq(LS.expressions(nd)[0].minTxt,"A' + B'",'NAND minimal = A\'+B\'');
 const xo=LS.build({in:['A','B'],out:['Y'],gates:{g1:['XOR','A','B']},drive:{Y:'g1'}});eq(LS.expressions(xo)[0].txt,'A ⊕ B','XOR symbol');
 const xn=LS.build({in:['A','B'],out:['Y'],gates:{g1:['XNOR','A','B']},drive:{Y:'g1'}});eq(LS.expressions(xn)[0].minTxt,"A' · B' + A · B",'XNOR minimal SOP');
 const nn=LS.build({in:['A'],out:['Y'],gates:{g1:['NOT','A'],g2:['NOT','g1']},drive:{Y:'g2'}});eq(LS.expressions(nn)[0].txt,"A''",'double negation');
 const half=LS.build({in:['A','B'],out:['S','C'],gates:{x:['XOR','A','B'],a:['AND','A','B']},drive:{S:'x',C:'a'}});const ex=LS.expressions(half);eq(ex.map(e=>e.label+'='+e.txt),['C=A · B','S=A ⊕ B'],'half adder expressions');
 const open=LS.create();const a=LS.addNode(open,'IN',0,0),g=LS.addNode(open,'AND',50,0),o=LS.addNode(open,'OUT',100,0);LS.connect(open,a.id,g.id,0);LS.connect(open,g.id,o.id,0);ok(LS.expressions(open)[0].unknown,'open circuit has an unknown expression')}
/* 6. QM minimizer vs brute force for random functions */
{let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;let okAll=true;
 for(let t=0;t<200;t++){const nv=2+Math.floor(rnd()*4);const mins=[];for(let m=0;m<1<<nv;m++)if(rnd()<0.45)mins.push(m);const terms=LS.minimize(mins,nv);
  for(let m=0;m<1<<nv;m++){const val=terms.some(p=>((m&~p.mask)===(p.bits&~p.mask)))?1:0;if(val!==(mins.includes(m)?1:0)){okAll=false}}}
 ok(okAll,'minimized SOP equals the function (200 random functions)')}
/* 7. trace + support */
{const c=LS.build({in:['A','B'],out:['Y'],gates:{g1:['AND','A','B']},drive:{Y:'g1'}});c.nodes.forEach(n=>{if(n.type==='IN')n.value=1});const tr=LS.trace(c);ok(tr.steps.some(s=>s.kind==='gate'&&s.out===1&&/كلها 1/.test(s.text)),'trace explains the AND result');eq(LS.support(c,c.nodes.find(n=>n.type==='OUT').id),['A','B'],'support set');eq(LS.currentRow(c),3,'current row = 11')}
/* 8. every exercise: its reference solution passes, an empty scaffold fails, a wrong circuit fails, restrictions are enforced */
for(const e of EX.LIST){const sol=EX.solution(e);const r=EX.check(sol,e);ok(r.pass,'reference solution passes '+e.id+' '+JSON.stringify(r.problems));
 const sc=EX.scaffold(e);ok(!EX.check(sc,e).pass,'empty scaffold fails '+e.id);ok(e.hints.length>=2&&e.why&&e.goal,'exercise '+e.id+' has hints/explanation');
 /* mutate the solution: flip the first gate's type -> must fail (unless it is symmetric) */
 const m=LS.clone(sol);const gt=m.nodes.find(n=>LS.isGate(n.type));const flip={AND:'OR',OR:'AND',NAND:'NOR',NOR:'NAND',XOR:'XNOR',XNOR:'XOR',NOT:null}[gt.type];if(flip){gt.type=flip;const rr=EX.check(m,e);ok(!rr.pass,'mutated circuit fails '+e.id)}}
{const e=EX.get('nand_from');const c=LS.build({in:['A','B'],out:['Y'],gates:{g1:['NAND','A','B']},drive:{Y:'g1'}});const r=EX.check(c,e);ok(!r.pass&&r.problems.some(p=>/يسمح بالبوابات/.test(p)),'allowed-gate restriction enforced')}
{const e=EX.get('xor_nand');const c=LS.build({in:['A','B'],out:['Y'],gates:{g1:['NAND','A','B'],g2:['NAND','A','g1'],g3:['NAND','B','g1'],g4:['NAND','g2','g3'],g5:['NAND','g4','g4'],g6:['NAND','g5','g5']},drive:{Y:'g6'}});const r=EX.check(c,e);ok(!r.pass&&r.wrong===0&&r.problems.some(p=>/على الأكثر/.test(p)),'correct but too many gates is not a pass')}
{const e=EX.get('half');const c=EX.scaffold(e);const a=c.nodes.find(n=>n.label==='A'),b=c.nodes.find(n=>n.label==='B'),s=c.nodes.find(n=>n.label==='S'),cc=c.nodes.find(n=>n.label==='C');const x=LS.addNode(c,'XOR',150,40),an=LS.addNode(c,'AND',150,120);LS.connect(c,a.id,x.id,0);LS.connect(c,b.id,x.id,1);LS.connect(c,a.id,an.id,0);LS.connect(c,b.id,an.id,1);LS.connect(c,x.id,cc.id,0);LS.connect(c,an.id,s.id,0);const r=EX.check(c,e);ok(!r.pass&&r.wrong>0&&r.diag.length,'swapped outputs: fails with a diagnosis')}
/* 9. scaffold locked nodes, sorted output order */
{const e=EX.get('full');const t=EX.target(e);eq(t.inputs,['A','B','Cin'],'full adder input order');eq(t.rows[7],{in:[1,1,1],out:[1,1]},'full adder 1+1+1 = 11')}
console.log(f?('FAILED '+f+' of '+n):('ALL PASS ('+n+' checks)'));process.exit(f?1:0);
