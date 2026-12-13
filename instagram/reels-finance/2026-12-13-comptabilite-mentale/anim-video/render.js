const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(__dirname,'index.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
const T=await p.evaluate(()=>TOTAL);const N=Math.ceil(T*30);const only=process.argv[3];
for(let f=0;f<N;f++){ if(only && !only.split(',').includes(String(f))) continue;
 await p.evaluate(t=>render(t),f/30);
 await p.screenshot({path:`${out}/f${String(f).padStart(5,'0')}.png`,type:'png',omitBackground:true});}
console.log('frames',N,'T',T);await b.close();})();
