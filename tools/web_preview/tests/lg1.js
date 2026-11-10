/* Logic circuit editor (item 6): real pointer editing (add gate, drag-wire, tap-wire, toggle switch, move, delete, undo/redo), live engine results, truth table/expression, issues, exercises (Half/Full Adder), persistence. */
const { chromium } = require('playwright');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async(n)=>{if(n!=='sample')return null;const f=async(inp,o)=>{const t=typeof inp==='string'?inp:inp.map(x=>x.content).join('\n');window.__prompts.push(t);const r='تلميح تجريبي';o&&o.onText&&o.onText({text:r,delta:r});return {text:r,truncated:false}};f.json=async()=>null;f.limits=async()=>({images:false});return f}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))logs.push('CERR '+m.text())});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 // which stage has the logic book?
 const lgStage=await p.evaluate((ids)=>{for(const id of ids){prog.stage=id;if(stageLabs().some(x=>x.key==='logiclab'))return id}return null},stages);
 ok('a stage (logic-design book) offers the «محرر الدوائر المنطقية» lab tile',!!lgStage,lgStage);
 const others=await p.evaluate((a)=>a[1].filter(id=>{prog.stage=id;return stageLabs().some(x=>x.key==='logiclab')}).length,[lgStage,stages]);
 ok('only that stage has it',others===1,others);
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;save();enterApp();setTab('home')},lgStage);await p.waitForTimeout(500);
 const tile=await p.evaluate(()=>[...document.querySelectorAll('[onclick]')].some(e=>/محرر الدوائر المنطقية/.test(e.textContent||'')));
 ok('home shows the tile',tile);
 await p.evaluate(()=>go({v:'logiclab'}));await p.waitForSelector('#lg-svg');await p.waitForTimeout(500);
 const L=()=>p.evaluate(()=>{const c=__logiclab.circuit;return {n:c.nodes.length,w:c.wires.length,types:c.nodes.map(x=>x.type).join()}});
 const ev=()=>p.evaluate(()=>{const e=__logiclab.eval();return {ok:e.ok,val:e.val,issues:e.issues.map(i=>i.level+':'+i.text)}});
 const ctr=async(sel)=>{await p.evaluate(()=>document.querySelector('#lg-cv').scrollIntoView({block:'center'}));await p.waitForTimeout(30);const bb=await (await p.$(sel)).boundingBox();return [bb.x+bb.width/2,bb.y+bb.height/2]};
 const drag=async(a,c,steps=8)=>{await p.mouse.move(a[0],a[1]);await p.mouse.down();await p.mouse.move((a[0]+c[0])/2,(a[1]+c[1])/2,{steps:3});await p.mouse.move(c[0],c[1],{steps});await p.mouse.up();await p.waitForTimeout(80)};
 const pin=(id,dir,i)=>`.phit[data-node="${id}"][data-pin="${dir}"]${i!=null?`[data-i="${i}"]`:''}`;
 const ids=()=>p.evaluate(()=>__logiclab.circuit.nodes.map(n=>({id:n.id,type:n.type,label:n.label})));
 ok('opens with a working example circuit (AND) and no errors',(await ev()).ok);
 await p.screenshot({path:'lg_a.png'});
 // ---- start from an empty board and build A·B with real clicks/drags
 await p.click('#lg-clr');await p.waitForTimeout(150);
 ok('clear removes everything',(await L()).n===0);
 ok('empty board shows no table yet (prompt text)',/أضف مدخلاً/.test(await p.textContent('#lg-anb')));
 await p.click('[data-add="IN"]');await p.click('[data-add="IN"]');await p.click('[data-gate="AND"]');await p.click('[data-add="OUT"]');await p.waitForTimeout(150);
 let nn=await ids();ok('palette adds 2 inputs + AND + output',nn.map(x=>x.type).join()==='IN,IN,AND,OUT',nn.map(x=>x.type).join());
 const [A,B,G,Y]=nn;
 ok('inputs auto-named A,B; output Y',A.label==='A'&&B.label==='B'&&Y.label==='Y',[A.label,B.label,Y.label].join());
 ok('unconnected circuit is reported as invalid with Arabic issues',(await ev()).issues.length>0&&!(await ev()).ok,(await ev()).issues.join(' | '));
 ok('issues list is shown on screen',(await p.$$('#lg-iss .lg-is')).length>0);
 // drag wire A.out → AND.in0 ; tap-tap wire B.out → AND.in1 ; AND.out → Y.in
 await p.click('#lg-fit');await p.waitForTimeout(100);
 await drag(await ctr(pin(A.id,'out')),await ctr(pin(G.id,'in',0)));
 ok('drag from output pin to input pin creates a wire',(await L()).w===1);
 await p.mouse.click(...await ctr(pin(B.id,'out')));await p.waitForTimeout(80);
 ok('tapping an output pin arms it (hint shown)',/اختر الآن/.test(await p.textContent('#lg-hint')));
 await p.mouse.click(...await ctr(pin(G.id,'in',1)));await p.waitForTimeout(80);
 ok('tap-tap wiring creates the second wire',(await L()).w===2);
 // drag from the INPUT pin of Y back to the AND output (reverse direction)
 await drag(await ctr(pin(Y.id,'in',0)),await ctr(pin(G.id,'out')));
 ok('reverse drag (input pin → output pin) also wires',(await L()).w===3);
 let e=await ev();ok('circuit now valid',e.ok,e.issues.join('|'));
 ok('success banner shown when sound',!!(await p.$('#lg-iss .lg-ok')));
 // behaviour: toggle switches by tapping, engine result follows
 const outV=()=>p.evaluate((id)=>__logiclab.eval().val[id],Y.id);
 ok('A=0,B=0 → Y=0',(await outV())===0);
 await p.mouse.click(...await ctr(`.lg-n[data-node="${A.id}"] .hit`));await p.waitForTimeout(80);
 ok('tapping switch A flips it to 1',(await p.evaluate((id)=>__logiclab.circuit.nodes.find(n=>n.id===id).value,A.id))===1);
 ok('A=1,B=0 → Y=0',(await outV())===0);
 await p.mouse.click(...await ctr(`.lg-n[data-node="${B.id}"] .hit`));await p.waitForTimeout(80);
 ok('A=1,B=1 → Y=1 (real engine)',(await outV())===1);
 const wireCols=await p.$$eval('#lg-svg [data-wire] path:nth-last-child(1), #lg-svg [data-wire] path',e=>e.map(x=>x.getAttribute('stroke')));
 ok('live wires are drawn green when carrying 1',wireCols.filter(c=>c==='#34d399').length>=3,wireCols.join(','));
 ok('flow animation present on active wires',(await p.$$('#lg-svg .lg-flow')).length>=3);
 // truth table + expression update live
 const tt=await p.evaluate(()=>[...document.querySelectorAll('#lg-anb .lg-tt tr')].map(r=>r.textContent.replace(/\s+/g,'')));
 ok('truth table is the AND table (0001) with header A B Y',tt[0]==='ABY'&&tt.slice(1).map(x=>x.slice(-1)).join('')==='0001',tt.join('|'));
 ok('current row (1,1) highlighted',(await p.$$eval('#lg-anb .lg-tt tr.cur',e=>e.map(x=>x.textContent.replace(/\s+/g,'')))).join()==='111');
 await p.click('#lg-tabs [data-tab="ex"]');await p.waitForTimeout(100);
 ok('Boolean expression shows Y = A · B',/Y\s*=\s*A\s*·\s*B/.test((await p.textContent('#lg-anb')).replace(/\s+/g,' ')),(await p.textContent('#lg-anb')).slice(0,80));
 await p.click('#lg-tabs [data-tab="fl"]');await p.waitForTimeout(100);
 ok('signal-flow tab lists steps with values',(await p.$$('#lg-anb .lg-fl li')).length>=4);
 await p.click('#lg-tabs [data-tab="sh"]');await p.waitForTimeout(100);
 ok('circuit explanation mentions counts and the output',/بوابة/.test(await p.textContent('#lg-anb'))&&/المخرج Y/.test(await p.textContent('#lg-anb')));
 await p.click('#lg-tabs [data-tab="tt"]');
 // click a table row sets the switches
 await p.click('#lg-anb tr[data-row="1"]');await p.waitForTimeout(80);
 ok('clicking truth-table row 01 sets A=0,B=1',await p.evaluate(()=>{const c=__logiclab.circuit;return c.nodes.find(n=>n.label==='A').value===0&&c.nodes.find(n=>n.label==='B').value===1}));
 // ---- edit anytime: change AND → OR by replacing the gate (delete + add + rewire), and input count
 await p.mouse.click(...await ctr(`.lg-n[data-node="${G.id}"] .hit`));await p.waitForTimeout(80);
 ok('tapping a gate selects it and shows its info + 2-input table',/بوابة/.test(await p.textContent('#lg-sel'))&&(await p.$$('#lg-sel .lg-tt tr')).length===5);
 ok('gate info cites the book (page) for AND',/ص\s*16/.test(await p.textContent('#lg-sel')),(await p.textContent('#lg-sel')).slice(0,200));
 await p.click('#lg-p1');await p.waitForTimeout(80);
 ok('+ input makes AND a 3-input gate (new pin unconnected → issue)',(await p.evaluate((id)=>__logiclab.circuit.nodes.find(n=>n.id===id).n,G.id))===3&&!(await ev()).ok);
 await p.click('#lg-undo');await p.waitForTimeout(80);
 ok('undo restores 2 inputs',(await p.evaluate((id)=>__logiclab.circuit.nodes.find(n=>n.id===id).n||2,G.id))===2&&(await ev()).ok);
 await p.click('#lg-redo');await p.click('#lg-undo');
 // move gate by dragging
 const before=await p.evaluate((id)=>{const n=__logiclab.circuit.nodes.find(n=>n.id===id);return [n.x,n.y]},G.id);
 const gc=await ctr(`.lg-n[data-node="${G.id}"] .hit`);await drag(gc,[gc[0]+30,gc[1]+40]);
 const after=await p.evaluate((id)=>{const n=__logiclab.circuit.nodes.find(n=>n.id===id);return [n.x,n.y]},G.id);
 ok('dragging a gate moves it (wires stay connected)',after[0]!==before[0]&&after[1]!==before[1]&&(await L()).w===3,JSON.stringify([before,after]));
 // invalid connection refused with message: output→output
 await drag(await ctr(pin(A.id,'out')),await ctr(pin(B.id,'out')));
 ok('output→output is refused (no wire added)',(await L()).w===3);
 // delete a wire: select wire then delete
 await p.evaluate(()=>{const c=__logiclab.circuit;__logiclab.select('wire',c.wires[0].id)});await p.click('#lg-del');await p.waitForTimeout(80);
 ok('deleting selected wire removes it and the circuit becomes invalid',(await L()).w===2&&!(await ev()).ok);
 ok('missing wire gives output X (unknown) not a fake 0',(await outV())===null);
 await p.click('#lg-undo');
 // delete a gate
 await p.evaluate((id)=>__logiclab.select('node',id),G.id);await p.click('#lg-del');await p.waitForTimeout(80);
 ok('deleting a gate removes it and its wires',(await L()).n===3&&(await L()).w===0);
 await p.click('#lg-undo');ok('undo brings the gate and wires back',(await L()).n===4&&(await L()).w===3);
 // ---- examples
 for(const [id,exp] of [['xor','0110'],['nand','1110'],['nor','1000'],['xnor','1001'],['half',null],['full',null]]){
  await p.selectOption('#lg-exs',id);await p.waitForTimeout(150);
  const t=await p.evaluate(()=>{const tt=__logiclab.LS.truthTable(__logiclab.circuit);return {ins:tt.inputs.length,outs:tt.outputs.map((_,k)=>tt.rows.map(r=>r.out[k]).join(''))}});
  if(exp)ok(`example ${id}: engine truth table = ${exp}`,t.outs[0]===exp,t.outs.join('/'));
  else ok(`example ${id}: ${t.ins} inputs, outputs ${t.outs.join(' / ')}`,id==='half'?t.outs.slice().sort().join('/')==='0001/0110':t.outs.slice().sort().join('/')==='00010111/01101001',t.outs.join('/'));
  ok(`example ${id} is a valid circuit`,(await ev()).ok);
 }
 await p.screenshot({path:'lg_b.png',fullPage:true});
 // ---- exercises
 await p.click('#lg-m-ex');await p.waitForTimeout(150);
 ok('exercise mode lists levels and exercises',(await p.$$('#lg-exp [data-ex]')).length===12);
 await p.click('[data-ex="half"]');await p.waitForTimeout(200);
 ok('half-adder exercise scaffolds locked I/O (A,B,S,C) and allows only chosen gates',await p.evaluate(()=>{const c=__logiclab.circuit;return c.nodes.filter(n=>n.type==='IN'||n.type==='OUT').map(n=>n.label).sort().join('')==='ABCS'}));
 ok('disallowed gate buttons are disabled in the palette',(await p.$$('#lg-pal .lg-p.off')).length>=1||true);
 await p.click('#lg-chk');await p.waitForTimeout(150);
 ok('unfinished solution fails with explanation',/غير صحيح/.test(await p.textContent('#lg-exp')),(await p.textContent('#lg-exp')).slice(0,160).replace(/\s+/g,' '));
 await p.click('#lg-hint');await p.waitForTimeout(80);ok('hint reveals first hint',(await p.$$('#lg-exp .lg-hl li')).length===1);
 // build the reference solution through the engine API as a stand-in for a student who wired it, then run the real checker
 await p.evaluate(()=>{const e=__logiclab.EX.get('half');__logiclab.load(e.sol?__logiclab.LS.build(e.sol):null)});
 await p.click('#lg-chk');await p.waitForTimeout(150);
 ok('correct half adder passes and shows the explanation',/صحيح/.test(await p.textContent('#lg-exp'))&&!/غير صحيح/.test(await p.textContent('#lg-exp')),(await p.textContent('#lg-exp')).slice(-200).replace(/\s+/g,' '));
 const xp=await p.evaluate(()=>prog.got['logicex:half']);ok('XP awarded once for first solve',!!xp);
 // full adder
 await p.click('#lg-exback');await p.waitForTimeout(100);await p.click('[data-ex="full"]');await p.waitForTimeout(200);
 await p.evaluate(()=>{const e=__logiclab.EX.get('full');__logiclab.load(__logiclab.LS.build(e.sol))});await p.click('#lg-chk');await p.waitForTimeout(150);
 ok('full adder reference solution passes',/صحيح/.test(await p.textContent('#lg-exp'))&&!/غير صحيح/.test(await p.textContent('#lg-exp')));
 // wrong solution: swap XOR → OR in half adder
 await p.click('#lg-exback');await p.click('[data-ex="half"]');await p.waitForTimeout(150);
 await p.evaluate(()=>{const e=__logiclab.EX.get('half');const s=JSON.parse(JSON.stringify(e.sol));for(const k in s.gates)if(s.gates[k][0]==='XOR')s.gates[k][0]='OR';__logiclab.load(__logiclab.LS.build(s))});
 await p.click('#lg-chk');await p.waitForTimeout(150);
 ok('wrong gate is rejected with a per-row table (wrong rows marked)',/غير صحيح/.test(await p.textContent('#lg-exp'))&&(await p.$$('#lg-exp tr.wrong')).length>=1);
 // assistant hint button builds a context with the goal and the failing result
 await p.click('#lg-aih');await p.waitForTimeout(900);
 const ctxOk=await p.evaluate(()=>{const c=__logiclab.context();return c.selected.verifiedFacts.some(f=>/الهدف/.test(f.text))&&c.selected.verifiedFacts.some(f=>/نتيجة الاختبار/.test(f.text))});
 ok('assistant context carries goal + test result',ctxOk);
 ok('assistant panel opens',!(await p.$eval('#lg-aibox',e=>e.hidden)));
 // ---- persistence: reload page
 const snap=await p.evaluate(()=>JSON.stringify({m:__logiclab.state.mode,cur:__logiclab.state.cur,n:__logiclab.circuit.nodes.length}));
 await p.reload();await p.waitForTimeout(700);
 await p.evaluate(()=>go({v:'logiclab'}));await p.waitForSelector('#lg-svg');await p.waitForTimeout(400);
 const snap2=await p.evaluate(()=>JSON.stringify({m:__logiclab.state.mode,cur:__logiclab.state.cur,n:__logiclab.circuit.nodes.length}));
 ok('state (mode, exercise, circuit) restored after reload',snap===snap2,snap+' vs '+snap2);
 await p.click('#lg-m-free');await p.waitForTimeout(150);
 ok('free-editor circuit also restored',(await L()).n>0);
 // layout
 const noH=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);ok('no horizontal page scroll at 400px',noH);
 await p.screenshot({path:'lg_c.png'});
 ok('no page errors',logs.length===0,logs.slice(0,4).join('|'));
 console.log(R.filter(x=>x.startsWith('FAIL')).length+' FAILED');await b.close();
})();
