// Diagnostic only: real browser inference; no audio playback or remote frontend.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const text='今天阳光很好，我们一起去公园散步。你想先看花，还是先去湖边？';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--mute-audio']});
const report={input:text,speed:1,browser:browser.version(),samples:[],naturalness:'Not evaluated: requires human listening; functional success does not establish naturalness.'};
try {
 const context=await browser.newContext(),page=await context.newPage();
 await page.goto('http://127.0.0.1:8769/tests/browser.html');
 await page.evaluate(()=>window.prepareAcceptance());
 if(await page.evaluate(()=>window.acceptance.state)!=='loaded')throw new Error(JSON.stringify(await page.evaluate(()=>window.acceptance)));
 await context.setOffline(true);
 for(const [name,voice,mode] of [['sentence-baseline','zf_001','sentence'],['paragraph-context','zf_001','paragraph'],['alternate-voice','zm_010','sentence']]) {
  const result=await page.evaluate(async({text,voice,mode})=>{
   const sdk=window.testSDK,segments=[];let audio;const start=performance.now();
   if(mode==='sentence')audio=await sdk.synthesize(text,{voice,speed:1,onSentence:p=>segments.push(p.text)});
   else {if(text.length>120)throw new Error('Diagnostic paragraph exceeds 120 character limit');segments.push(text);audio=await sdk._request('synthesize',{text,speaker:3,speed:1});}
   const pcm=audio.pcm,buf=new ArrayBuffer(44+pcm.length*2),v=new DataView(buf);
   const str=(offset,s)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
   str(0,'RIFF');v.setUint32(4,36+pcm.length*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,pcm.length*2,true);
   let peak=0;for(let i=0;i<pcm.length;i++){peak=Math.max(peak,Math.abs(pcm[i]));const x=Math.max(-1,Math.min(1,pcm[i]));v.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true);}
   const blob=new Blob([buf]);const base64=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob);});
   return {base64,segments,samples:pcm.length,sampleRate:audio.sampleRate,elapsedMs:performance.now()-start,peak};
  },{text,voice,mode});
  if(!result.samples||!result.peak||result.sampleRate!==24000)throw new Error('Invalid PCM');
  fs.writeFileSync(`evidence/${name}.wav`,Buffer.from(result.base64,'base64'));delete result.base64;
  report.samples.push({name,voice,mode,...result,sameFrontend:true,offline:true});
  fs.writeFileSync('evidence/quality-samples.json',JSON.stringify(report,null,2));
 }
 await page.evaluate(()=>window.testSDK.dispose());
}finally{await browser.close();}
