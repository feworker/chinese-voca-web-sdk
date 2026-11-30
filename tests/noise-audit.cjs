const fs=require('node:fs');
function wav(bytes) {
 if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('Not RIFF/WAVE');
 let format,data;for(let i=12;i+8<=bytes.length;){const id=bytes.toString('ascii',i,i+4),n=bytes.readUInt32LE(i+4);if(i+8+n>bytes.length)throw Error('Truncated chunk');if(id==='fmt ')format={encoding:bytes.readUInt16LE(i+8),channels:bytes.readUInt16LE(i+10),rate:bytes.readUInt32LE(i+12),byteRate:bytes.readUInt32LE(i+16),blockAlign:bytes.readUInt16LE(i+20),bits:bytes.readUInt16LE(i+22)};if(id==='data')data=bytes.subarray(i+8,i+8+n);i+=8+n+(n%2);}
 if(!format||!data||format.encoding!==1||format.channels!==1||format.rate!==24000||format.bits!==16||format.byteRate!==48000||format.blockAlign!==2||data.length%2)throw Error('Unexpected PCM format');
 return {format,pcm:Float64Array.from({length:data.length/2},(_,i)=>data.readInt16LE(i*2)/32768),riffSizeMatches:bytes.readUInt32LE(4)+8===bytes.length};
}
function spectrum(pcm,start,n=1024) {
 const re=new Float64Array(n),im=new Float64Array(n);let timeEnergy=0;
 for(let i=0;i<n;i++){const x=pcm[start+i]||0;timeEnergy+=x*x;re[i]=x*(0.5-0.5*Math.cos(2*Math.PI*i/(n-1)));}
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)[re[i],re[j]]=[re[j],re[i]];}
 for(let len=2;len<=n;len*=2)for(let i=0;i<n;i+=len)for(let j=0;j<len/2;j++){const a=-2*Math.PI*j/len,c=Math.cos(a),s=Math.sin(a),p=i+j,q=p+len/2,tr=c*re[q]-s*im[q],ti=s*re[q]+c*im[q];re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;}
 let total=0,hf=0;for(let k=1;k<n/2;k++){const e=re[k]*re[k]+im[k]*im[k];total+=e;if(k*24000/n>=6000)hf+=e;}
 return {timeSeconds:start/24000,rms:Math.sqrt(timeEnergy/n),energyAbove6kHzRatio:total?hf/total:0};
}
const names=['short-lexicon-diagnostic','short-word-boundaries-diagnostic','paragraph-lexicon-diagnostic','paragraph-word-boundaries-diagnostic'];
if(fs.existsSync('evidence/noise-control.wav'))names.push('noise-control');
const report={method:'Objective candidate localization, not perceptual confirmation; HF may be normal consonants',files:[]};
for(const name of names){const {format,pcm,riffSizeMatches}=wav(fs.readFileSync(`evidence/${name}.wav`));let sum=0,energy=0,peak=0,railSamples=0;const jumps=[];
 for(let i=0;i<pcm.length;i++){const x=pcm[i];sum+=x;energy+=x*x;peak=Math.max(peak,Math.abs(x));if(x===-1||x===32767/32768)railSamples++;if(i)jumps.push({timeSeconds:i/24000,delta:Math.abs(x-pcm[i-1]),before:pcm[i-1],after:x});}
 jumps.sort((a,b)=>b.delta-a.delta);const windows=[];for(let i=0;i+1024<=pcm.length;i+=480)windows.push(spectrum(pcm,i));windows.sort((a,b)=>b.energyAbove6kHzRatio-a.energyAbove6kHzRatio);
 report.files.push({name,format,riffSizeMatches,samples:pcm.length,durationSeconds:pcm.length/24000,peak,dc:sum/pcm.length,rms:Math.sqrt(energy/pcm.length),railSamples,topAdjacentJumps:jumps.slice(0,8),highFrequencyCandidates:windows.filter(w=>w.rms>=0.01).slice(0,8),notes:'Each file is one native generate call; no JS PCM chunk concatenation. PCM16 cannot reveal whether original float had NaN.'});}
if(fs.existsSync('evidence/noise-control-f32.bin')){const bytes=fs.readFileSync('evidence/noise-control-f32.bin'),{pcm}=wav(fs.readFileSync('evidence/noise-control.wav'));if(bytes.length!==pcm.length*4)throw Error('Float/PCM sample count mismatch');let nonfinite=0,overflow=0,maxError=0,errorEnergy=0,floatSum=0,maxFloatJump=0;const floats=new Float64Array(pcm.length);for(let i=0;i<pcm.length;i++){const x=bytes.readFloatLE(i*4);floats[i]=x;if(!Number.isFinite(x)){nonfinite++;continue;}floatSum+=x;if(i)maxFloatJump=Math.max(maxFloatJump,Math.abs(x-floats[i-1]));if(Math.abs(x)>1)overflow++;const e=pcm[i]-x;maxError=Math.max(maxError,Math.abs(e));errorEnergy+=e*e;}report.floatConversion={samples:pcm.length,nonfinite,overflow,floatDC:floatSum/pcm.length,maxFloatJump,floatSpectrumAtCandidate:spectrum(floats,Math.round(1.46*24000)),maxAbsoluteError:maxError,rmsError:Math.sqrt(errorEnergy/pcm.length),expectedBound:1.5/32768,withinExpectedBound:maxError<=1.5/32768};}
fs.writeFileSync('evidence/noise-audit.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({files:report.files.map(f=>({name:f.name,peak:f.peak,dc:f.dc,railSamples:f.railSamples,maxJump:f.topAdjacentJumps[0],hf:f.highFrequencyCandidates[0]})),floatConversion:report.floatConversion},null,2));
