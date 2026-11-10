const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const ctx=await b.newContext({viewport:{width:400,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'ar'});await ctx.addInitScript(()=>{window.claude={use:async()=>null}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(2500);
 console.log('credit on landing:',await p.evaluate(()=>document.querySelector('.land-credit')&&document.querySelector('.land-credit').textContent));
 await p.screenshot({path:'t10_land.png'});
 await p.evaluate(()=>{prog.stage=prog.stage||C.grades[0].id;save();enterApp()});await p.waitForTimeout(800);
 console.log('credit elsewhere (home):',await p.evaluate(()=>document.querySelectorAll('.creditfoot,.land-credit').length));
 console.log(errs.join('|')||'no errors');await b.close();})();
