import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {parseLexicon,fixtureTokens,shortWords,paragraphWords,staticLexiconSequence} from './zh-sequence.mjs';
const lexicon=parseLexicon(fs.readFileSync('private-model/lexicon-zh.txt','utf8'));
const tokenIDs=new Map(fs.readFileSync('private-model/tokens.txt','utf8').split(/\r?\n/).filter(s=>s.trim()).map(s=>{const a=s.trim().split(/\s+/);return [a.length===1?' ':a[0],Number(a.at(-1))];}));
const report={mode:'Real offline browser inference, diagnostic Worker only; resource hashes unchanged',speed:1,segmentation:'Explicit fixed diagnostic word groups; follows Misaki v1.1 separator convention, not a complete Misaki G2P port',samples:[]};
const floatOnly=process.env.NOISE_FLOAT_ONLY==='1';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--mute-audio']});
try {
 const context=await browser.newContext(),page=await context.newPage();
 await page.route('**/dist/worker.js',async route=>{const r=await route.fetch();const source=(await r.text()).replace('printErr: () => {},','printErr: (...parts) => self.postMessage({type: "progress",stage:"native-trace",message:parts.join(" ")}),').replace('tts.generate({','tts.generateWithConfig(payload.text, {').replace('text: payload.text,','text: payload.text, tokens: payload.tokens, extra: payload.extra,');await route.fulfill({response:r,body:source});});
 await page.goto('http://127.0.0.1:8769/tests/browser.html');await page.evaluate(()=>window.prepareAcceptance());
 if(await page.evaluate(()=>window.acceptance.state)!=='loaded')throw Error('Load failed');
 await context.setOffline(true);
 for(const [prefix,text,words] of [['short','我们一起去公园散步。',shortWords],['paragraph','今天阳光很好，我们一起去公园散步。你想先看花，还是先去湖边？',paragraphWords]]) {
  if(floatOnly&&prefix!=='short')continue;
  const sequence=fixtureTokens(words,lexicon);
  for(const mode of ['lexicon','word-boundaries']) {
   if(floatOnly&&mode!=='word-boundaries')continue;
   const result=await page.evaluate(async({text,mode,tokens,floatOnly})=>{
    const trace=[],sdk=window.testSDK;sdk.onProgress=p=>{if(p.stage==='native-trace')trace.push(p.message);};const start=performance.now();
    const audio=await sdk._request('synthesize',{text,tokens:mode==='lexicon'?undefined:[tokens],extra:{debug:1},speaker:3,speed:1});
    const pcm=audio.pcm,buf=new ArrayBuffer(44+pcm.length*2),v=new DataView(buf),str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
    str(0,'RIFF');v.setUint32(4,36+pcm.length*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,pcm.length*2,true);
    let peak=0;for(let i=0;i<pcm.length;i++){peak=Math.max(peak,Math.abs(pcm[i]));const x=Math.max(-1,Math.min(1,pcm[i]));v.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true);}
    const base64=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([buf]));});
    const floatBase64=floatOnly?await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob([pcm]));}):undefined;
    return {base64,floatBase64,trace,samples:pcm.length,sampleRate:audio.sampleRate,elapsedMs:performance.now()-start,peak};
   },{text,mode,tokens:sequence.tokens,floatOnly});
   if(!result.peak||result.sampleRate!==24000)throw Error('Invalid audio');
   const file=floatOnly?'evidence/noise-control.wav':`evidence/${prefix}-${mode}-diagnostic.wav`;fs.writeFileSync(file,Buffer.from(result.base64,'base64'));delete result.base64;
   if(floatOnly)fs.writeFileSync('evidence/noise-control-f32.bin',Buffer.from(result.floatBase64,'base64'));delete result.floatBase64;
   const seq=mode==='word-boundaries'?sequence:staticLexiconSequence(text,lexicon);
   const ids=seq.tokens.map(t=>{if(!tokenIDs.has(t))throw Error(`Unknown token ${t}`);return tokenIDs.get(t);});
   report.samples.push({file,text,mode,voice:'zf_001',...seq,tokenIdsWithPad:[0,...ids,0],...result});fs.writeFileSync(floatOnly?'evidence/noise-control.json':'evidence/frontend-comparison.json',JSON.stringify(report,null,2));
  }
 }
 await page.evaluate(()=>window.testSDK.dispose());
}finally{await browser.close();}
