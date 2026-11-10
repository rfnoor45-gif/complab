// Packs mobile/assets/3d/glb/*.glb + index.json into the JS wrappers the WebView loads (glbjs/*.js, glb_index.js)
// and (optionally) the web-preview base64 files.   usage: node pack.js [previewGlbDir]
const fs=require('fs'),path=require('path');
const __ROOT=require('path').resolve(__dirname,'../..');

const G=__ROOT+'/mobile/assets/3d/glb',J=__ROOT+'/mobile/assets/3d/glbjs',P=process.argv[2];
const idx=JSON.parse(fs.readFileSync(G+'/index.json'));
const old=fs.existsSync(J+'/glb_index.js')?fs.readFileSync(J+'/glb_index.js','utf8'):'';
let prev={};try{prev=JSON.parse(old.slice(old.indexOf('GLIDX=')+6).trim().replace(/;$/,''));}catch(e){}
fs.mkdirSync(J,{recursive:true}); if(P)fs.mkdirSync(P,{recursive:true});
for(const n of Object.keys(idx)){const b64=fs.readFileSync(`${G}/${n}.glb`).toString('base64');
 fs.writeFileSync(`${J}/glb_${n}.js`,`window.Learn3D=window.Learn3D||{};Learn3D.GLBDATA=Learn3D.GLBDATA||{};Learn3D.GLBDATA["${n}"]="${b64}";\n`);
 if(P)fs.writeFileSync(`${P}/${n}.b64.txt`,b64);
 if(prev[n]&&prev[n].camera&&!idx[n].camera)idx[n].camera=prev[n].camera;}
fs.writeFileSync(J+'/glb_index.js','window.Learn3D=window.Learn3D||{};Learn3D.GLIDX='+JSON.stringify(idx)+';\n');
console.log('packed',Object.keys(idx).join(','));
