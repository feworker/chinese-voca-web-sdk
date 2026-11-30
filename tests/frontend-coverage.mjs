// Static local lexicon/token coverage audit, not a captured native token trace.
import fs from 'node:fs';
const sample=JSON.parse(fs.readFileSync('evidence/quality-samples.json','utf8'));
const lexicon=new Map(fs.readFileSync('private-model/lexicon-zh.txt','utf8').split(/\r?\n/).filter(x=>x.trim()&&!x.startsWith('#')).map(line=>{const [key,...phones]=line.trim().split(/\s+/);return [key,phones];}));
const tokens=new Map(fs.readFileSync('private-model/tokens.txt','utf8').split(/\r?\n/).filter(x=>x.trim()).map(line=>{const items=line.trim().split(/\s+/);return [items.length===1?' ':items[0],Number(items.at(-1))];}));
const map={'，':',','。':'.','？':'?','！':'!','；':';','：':','};
const chars=Array.from(sample.input).map(c=>map[c]||c),matches=[],missingCharacters=[],unknownPhones=[];
for(let i=0;i<chars.length;){const c=chars[i];if(',.;:!?'.includes(c)){matches.push({text:c,punctuation:true,token:tokens.get(c)??null});i++;continue;}
 let found=false;for(let end=chars.length;end>i;end--){const word=chars.slice(i,end).join('');if(lexicon.has(word)){const phones=lexicon.get(word);matches.push({text:word,phones,ids:phones.map(p=>tokens.get(p)??null)});for(const p of phones)if(!tokens.has(p))unknownPhones.push({word,phone:p});i=end;found=true;break;}}
 if(!found){missingCharacters.push(c);i++;}
}
const report={input:sample.input,method:'Static longest-match coverage against actual local lexicon/tokens; not native runtime trace; sentence split/merge may change matches.',missingCharacters,unknownPhones,matches,missingPunctuation:matches.filter(m=>m.punctuation&&m.token===null)};
fs.writeFileSync('evidence/frontend-coverage.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({missingCharacters,unknownPhones,missingPunctuation:report.missingPunctuation,matchedUnits:matches.length}));
