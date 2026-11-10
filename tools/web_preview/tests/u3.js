const {open}=require('./tlib');
(async()=>{const {b,p,logs}=await open('system_unit');
 const vis=(s)=>p.evaluate(s=>{const e=document.querySelector(s);return !!e&&!e.hidden&&e.getBoundingClientRect().height>0},s);
 console.log('lib hidden at start:',!(await vis('#l3d-lib')),'| menu button:',await p.evaluate(()=>document.querySelector('#l3d-libbtn')&&document.querySelector('#l3d-libbtn').innerText.trim()),'cards in DOM:',await p.evaluate(()=>document.querySelectorAll('[data-lib]').length));
 await p.click('#l3d-libbtn');await p.waitForTimeout(400);console.log('open after 1st tap:',await vis('#l3d-lib'),'cards',await p.evaluate(()=>document.querySelectorAll('[data-lib]').length),'expanded',await p.getAttribute('#l3d-libbtn','aria-expanded'));
 await p.screenshot({path:'u3_open.png'});
 await p.click('#l3d-libbtn');await p.waitForTimeout(400);console.log('closed after 2nd tap:',!(await vis('#l3d-lib')));
 await p.click('#l3d-libbtn');await p.waitForTimeout(300);
 await p.click('[data-lib=gpu]');for(let i=0;i<30;i++){await p.waitForTimeout(500);if(await p.evaluate(()=>live.state.path.slice(-1)[0]==='su_gpu'&&live.viewer.ready))break}
 console.log('after picking GPU: level',await p.evaluate(()=>live.state.path.slice(-1)[0]),'list closed:',!(await vis('#l3d-lib')),'cap:',await p.evaluate(()=>document.querySelector('#l3d-cap').textContent));
 await p.click('#l3d-libbtn');await p.waitForTimeout(300);await p.click('[data-lib=case]');for(let i=0;i<30;i++){await p.waitForTimeout(500);if(await p.evaluate(()=>live.state.path.slice(-1)[0]==='system_unit'&&live.viewer.ready))break}
 console.log('back to case:',await p.evaluate(()=>live.state.path.slice(-1)[0]));
 await p.evaluate(()=>{live.runSimulation('mem_path')});await p.waitForTimeout(2500);
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(500);
 const where=await p.evaluate(()=>{const st=document.querySelector('#l3d-stage').getBoundingClientRect(),cap=document.querySelector('#l3d-cap').getBoundingClientRect(),ctl=document.querySelector('#l3d-ssbar').getBoundingClientRect();return {stageBottom:Math.round(st.bottom),capTop:Math.round(cap.top),ctlTop:Math.round(ctl.top),capText:document.querySelector('#l3d-cap').textContent,insideStage:!!document.querySelector('#l3d-stage #l3d-ssbar')||!!document.querySelector('#l3d-stage #l3d-cap')}});
 console.log('sim text/controls position:',JSON.stringify(where));
 await p.screenshot({path:'u3_sim.png'});
 console.log(logs.filter(l=>!/ERR_FAILED/.test(l)).join('|')||'no errors');await b.close();})();
