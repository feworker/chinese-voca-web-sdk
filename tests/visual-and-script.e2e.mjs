// Targeted final-state visual checks and classic script API check. No audio or model load.
import {chromium} from 'playwright-core';import fs from 'node:fs';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--mute-audio']});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();
 await page.goto('http://127.0.0.1:8769/site/index.html');
 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].every(e=>e.getAnimations().length===0));
 const dark=await page.evaluate(()=>({card:getComputedStyle(document.querySelector('section')).backgroundColor,buttons:[...document.querySelectorAll('button')].map(b=>({label:b.innerText,color:getComputedStyle(b).color,background:getComputedStyle(b).backgroundColor}))}));
 assert.equal(dark.buttons.find(b=>b.label.includes('女声二')).background,dark.card);
 await page.screenshot({path:'evidence/mobile-dark.png',fullPage:true});
 await page.addScriptTag({url:'http://127.0.0.1:8769/dist/sdk.global.js'});
 const script=await page.evaluate(async()=>{const sdk=new ChineseVocaSDK.ChineseVoca({workerUrl:'/dist/worker.js'});await sdk.dispose();return {constructor:typeof ChineseVocaSDK.ChineseVoca,voices:ChineseVocaSDK.voices.map(v=>v.speaker),state:sdk.state};});
 assert.equal(script.constructor,'function');assert.deepEqual(script.voices,[3,4,59]);assert.equal(script.state,'idle');
 fs.writeFileSync('evidence/visual-and-script.json',JSON.stringify({browser:browser.version(),dark,script,passed:true},null,2)+'\n');console.log('Final dark control colors and classic script entry passed.');
}finally{await browser.close();}
