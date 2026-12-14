import assert from 'node:assert/strict';
import {parseSessionMoney,formatSessionCost} from '../renderer/mascot-cost.mjs';
let checks=0;
for(const [input,currency,amount,qualifier]of [['≈$17.26','USD',17.26,'≈'],['$0.0123','USD',0.0123,''],['≥$1.2345','USD',1.2345,'≥'],['≈¥0.1000','CNY',0.1,'≈'],['￥0.0000','CNY',0,''],['¥1,234.5678','CNY',1234.5678,''],['1.234,5678 $','USD',1234.5678,''],['0,2500 $','USD',0.25,''],['CNY 10.5','CNY',10.5,'']]){const value=parseSessionMoney(input);assert.equal(value?.currency,currency,input);assert.equal(value?.amount,amount,input);assert.equal(value?.qualifier,qualifier,input);checks++;}
assert.deepEqual(parseSessionMoney('≈$17.26'),{amount:17.26,currency:'USD',qualifier:'≈',raw:'≈$17.26'});checks++;
for(const input of ['',null,'…','—','Subscription','订阅','$NaN','-$1','$Infinity','¥1,234','$1 + ¥2','2 turns','$1e3','USD $1','1.2.3 $','¥99 hello']){assert.equal(parseSessionMoney(input),null,String(input));checks++;}
assert.equal(formatSessionCost(null).text,'');checks++;
assert.equal(formatSessionCost(parseSessionMoney('$0.0000')).text,'会话累计 $0.0000');checks++;
assert.equal(formatSessionCost(parseSessionMoney('≥¥0.0123')).text,'会话累计 ≥¥0.0123');checks++;
const converted=formatSessionCost(parseSessionMoney('≥$0.1000'),{usdToCny:7,source:'Test user supplied rate',asOf:'2026-01-02'});
assert.equal(converted.text,'会话累计 ≥¥0.7000');assert.match(converted.title,/Test user supplied rate.*2026-01-02/);checks++;
console.log(JSON.stringify({suite:'Mascot cost parser and source-preserving formatter',checks,passed:true}));
