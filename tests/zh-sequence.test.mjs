import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLexicon,fixtureTokens,shortWords,staticLexiconSequence} from './zh-sequence.mjs';
test('diagnostic word boundaries preserve continuous syllables, tones and punctuation',()=>{
 const lexicon=parseLexicon('我们 我 3 ㄇ ㄣ 5\n一起 ㄧ 4 ㄑ ㄧ 3\n去 ㄑ ㄩ 4\n公 ㄍ 中 1\n园 元 2\n散步 ㄙ ㄢ 4 ㄅ ㄨ 4');
 const result=fixtureTokens(shortWords,lexicon);
 assert.equal(result.phonemes,'我3ㄇㄣ5/ㄧ4ㄑㄧ3/ㄑㄩ4/ㄍ中1元2/ㄙㄢ4ㄅㄨ4.');
 assert.equal(result.separators.length,4);
 assert(!result.tokens.includes(' '));
 assert.equal(result.tokens.at(-1),'.');
 const baseline=staticLexiconSequence('我们一起去公园散步。',lexicon);
 assert.equal(baseline.phonemes,'我3ㄇㄣ5ㄧ4ㄑㄧ3ㄑㄩ4ㄍ中1元2ㄙㄢ4ㄅㄨ4.');
 assert.equal(baseline.separators.length,0);
 assert.deepEqual(result.tokens.filter(t=>t!=='/'),baseline.tokens);
 assert.throws(()=>fixtureTokens(['未知'],lexicon),/Missing character/);
});
