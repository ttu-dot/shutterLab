import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,forward,reverse,nearest,band,seconds,exposure,duration,close,restore,defaults,angle,rates,clock} from '../calculator.mjs';
const rows=[
[30,30,1/60,1,180,180],[60,30,1/120,1,180,90],[60,30,1/120,.5,180,180],
[30,30,1/60,10,180,18],[60,30,1/60,10,360,18],[30,60,1/60,1,180,360],
[30,30,.25,10,2700,270],[30,30,.25,20,2700,135],[30,30,.25,80,2700,33.75],
[30,30,.25,2,2700,1350],[30,30,.125,10,1350,135],[30,30,1/15,5,720,144],
[30,30,1/500,80,21.6,.27],[30,30,1/60,.5,180,360],[30,30,1/60,2.5,180,72],
[rates['29.97'],rates['29.97'],1001/60000,1,180,180]];
for(const [fs,fo,t,k,A,B] of rows)test([fs,fo,t,k].join(' / '),()=>{
 const r=forward(fs,fo,t,k);assert.ok(close(r.A,A)&&close(r.B,B)&&close(reverse(fo,k,r.B),t));assert.equal(r.slow,t>1/fs);
});
test('反推与精确分数',()=>{
 for(const [fo,k,b,s] of [[30,10,180,'1/6'],[30,10,270,'1/4'],[30,80,180,'4/3'],[60,10,180,'1/12']])assert.equal(seconds(reverse(fo,k,b)),s+' s');
 assert.match(seconds(.170410),/^≈/);assert.equal(angle(.0003),'<0.01°');
});
test('推荐及偏差与几何中点',()=>{
 assert.equal(nearest(4/3),'1');assert.equal(nearest(Math.sqrt(2)),'1');
 assert.equal(forward(30,30,exposure(nearest(4/3)),80).B-180,-45);
});
test('采样提示相互独立',()=>{
 const notes=(fs,fo,t,k)=>forward(fs,fo,t,k).notes.join('');
 assert.match(notes(30,60,1/60,1),/源时间采样不足/);assert.match(notes(30,30,.25,10),/估算采样数量足够/);
 assert.match(notes(30,30,.25,2),/按独立曝光模型估算.*超过理想/);assert.match(notes(30,30,1/60,2.5),/非整数/);
 assert.doesNotMatch(notes(60,30,1/120,.5),/不足|非整数/);
});
test('拍摄帧间隔边界',()=>{
 for(const fs of [30,60]){
 const r=forward(fs,30,1/40,10);assert.equal(r.B,27);assert.equal(r.A,fs*9);
 assert.equal(forward(fs,30,reverse(30,2,180),2).slow,fs===60);
 }
});
test('观感区间',()=>assert.deepEqual([30,30.1,90,90.1,149.99,150,210,210.1,300,300.1,360,360.1].map(band),[0,1,1,2,2,3,3,4,4,5,5,6]));
test('输入边界及无效文本',()=>{
 for(const raw of ['','/2','1/0','1/2/3','NaN','Infinity','0','-2','1e3','0x2','3601','1/100001'])assert.equal(exposure(raw),null);
 assert.equal(exposure('1/100000'),.00001);assert.equal(exposure('3600'),3600);assert.equal(exposure('0.25'),.25);
});
test('时长三个方向及零',()=>{
 assert.equal(duration('output',600,null,10),60);assert.equal(duration('output',1800,null,80),22.5);
 assert.equal(clock(22.5),'00:00:22.5');assert.equal(duration('output',600,null,.5),1200);
 assert.equal(duration('source',null,60,10),600);assert.equal(duration('speed',600,60,null),10);
 assert.equal(duration('speed',600,0,null),null);assert.equal(duration('output',0,null,10),0);
});
test('逐字段恢复',()=>{
 assert.deepEqual(restore(null),defaults);assert.deepEqual(restore({mode:'?',fs:'toString',t:'0',k:'0',fo:'60',sm:'42'}),{...defaults,fo:'60',sm:'42'});
});

test('旧成片页和速查设置恢复到同一个计算器',()=>{
 const s=restore({mode:'成片快门',t:'1/4',k:'5'});
 assert.equal(s.input,'manual');
 assert.equal(calculate(s).B,540);
 assert.equal(calculate(s).over,true);
 assert.equal(calculate({...s,k:'7.5'}).over,false);
 const fromQuickReference=restore({...s,mode:'速查',qfs:'120',qfo:'60',k:'10'});
 assert.equal(fromQuickReference.fs,s.fs);
 assert.equal(fromQuickReference.fo,s.fo);
 assert.equal(fromQuickReference.input,'manual');
 assert.equal(calculate(fromQuickReference).B,270);
 assert.equal(calculate({...s,input:'target'}).B,180);
});
test('非整数帧率下的简洁快门显示与边界',()=>{
 const r=calculate(restore({fs:'29.97',fo:'29.97',b:'270',k:'10'}));
 assert.equal(seconds(r.t),'≈1/4 s');
 assert.equal(angle(r.A),'2700°');
 for(const fo of Object.keys(rates)){
  assert.equal(calculate(restore({fo,b:'360',k:'0.25'})).over,false);
 }
});
