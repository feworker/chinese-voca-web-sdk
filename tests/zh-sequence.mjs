// Diagnostic fixtures, not a replacement general Chinese G2P frontend.
export function parseLexicon(text) {
  return new Map(text.split(/\r?\n/).filter(s=>s.trim()&&!s.startsWith('#')).map(s=>{const [word,...phones]=s.trim().split(/\s+/);return [word,phones];}));
}
export function fixtureTokens(words,lexicon) {
  const output=[],matches=[];let previousWord=false;
  for(const word of words) {
    if(/^[,.!?;:]$/.test(word)){output.push(word);previousWord=false;continue;}
    if(previousWord)output.push('/');
    let phones=lexicon.get(word);
    if(!phones)phones=Array.from(word).flatMap(c=>{if(!lexicon.has(c))throw Error(`Missing character ${c}`);return lexicon.get(c);});
    if(phones.some(p=>p===' '||p==='/'))throw Error('Unexpected separator inside lexicon entry');
    output.push(...phones);matches.push({word,phones});previousWord=true;
  }
  return {tokens:output,phonemes:output.join(''),matches,separators:output.flatMap((t,i)=>t==='/'?[i]:[])};
}
export const shortWords=['我们','一起','去','公园','散步','.'];
export const paragraphWords=['今天','阳光','很','好',',','我们','一起','去','公园','散步','.','你','想','先','看','花',',','还是','先','去','湖边','?'];
export function staticLexiconSequence(text,lexicon) {
  const punctuation={'，':',','。':'.','？':'?','！':'!'};
  const chars=Array.from(text).map(c=>punctuation[c]||c),tokens=[],matches=[];
  for(let i=0;i<chars.length;) {
    if(/^[,.!?;: ]$/.test(chars[i])){tokens.push(chars[i++]);continue;}
    let found=false;
    for(let end=chars.length;end>i;end--){const word=chars.slice(i,end).join('');if(lexicon.has(word)){const phones=lexicon.get(word);tokens.push(...phones);matches.push({word,phones});i=end;found=true;break;}}
    if(!found)throw Error(`Missing character ${chars[i]}`);
  }
  return {tokens,phonemes:tokens.join(''),matches,separators:tokens.flatMap((t,i)=>t==='/'||t===' '?[i]:[]),traceKind:'Static lexicon-path reconstruction; not captured native trace'};
}
