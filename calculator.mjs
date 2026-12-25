export const rates = {'23.976':24000/1001,24:24,25:25,'29.97':30000/1001,30:30,50:50,'59.94':60000/1001,60:60,100:100,'119.88':120000/1001,120:120};
export const shutters = [...[8000,4000,2000,1000,500,250,200,160,125,120,100,80,60,50,48,40,30,25,24,20,15,12,10,8,6,5,4,3,2].map(n=>'1/'+n), ...[1,2,3,4,5,8,10,15,30].map(String)];
export const speeds=[0.25,0.5,1,2,5,10,20,40,60,80,100], targets=[45,90,135,180,270,360];
export function number(raw,min,max) {
  if (!/^\d*\.?\d+$/.test(String(raw).trim())) return null;
  const n=Number(raw);
  return Number.isFinite(n)&&n>=min&&n<=max?n:null;
}
export function exposure(raw) {
  const parts=String(raw).trim().split('/');
  if(parts.length>2) return null;
  const values=parts.map(v=>number(v,Number.MIN_VALUE,Infinity));
  if(values.includes(null)) return null;
  const t=values[0]/(values[1]??1);
  return t>=1e-5&&t<=3600?t:null;
}
export const close=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(Math.abs(a),Math.abs(b));
const above=(a,b)=>a>b&&!close(a,b);
export function forward(fs,fo,t,k) {
  const A=360*fs*t,B=360*fo*t/k,slow=above(t,1/fs),notes=[];
  if(slow){
    notes.push('超过标称帧间隔，需要相机支持慢快门录像；拍摄角度为理论值，可能存在重复帧或特殊合帧。');
    notes.push(above(fo,Math.min(fs,1/t)*k)?'按独立曝光模型估算，可能存在重复帧；实际取决于相机实现。':'估算采样数量足够，实际节奏仍取决于机身。');
  } else {
    if(above(fo,fs*k)) notes.push('源时间采样不足，普通取帧会出现重复帧；光流等方法不在此模型内。');
    if(!close(fs*k/fo,Math.round(fs*k/fo))) notes.push('非整数抽帧可能存在节奏不均。');
    if(!notes.length) notes.push('标称采样数量足够，实际观感取决于运动与采样节奏。');
  }
  if(above(B,360)) notes.push('超过理想成片采样间隔；为数学等效值，普通独立曝光帧不能保证这种连续性。');
  return {A,B,slow,notes,effective:t/k,required:fo/k};
}
export function reverse(fo,k,b){return b*k/(360*fo)}
export function nearest(t){
  let best=Infinity,pick;
  for(const label of shutters){
    const d=Math.abs(Math.log2(exposure(label)/t));
    if(d<best && best-d>1e-13){best=d;pick=label}
  }
  return pick;
}
export const descriptions=[
  '画面锐利，运动有跳跃感','轮廓清晰，拖影较少','清晰度与动感均衡',
  '运动模糊自然','画面柔和，拖影明显','拖影很明显','拖影很长，运动可能不连贯'
];
export function band(b){return !above(b,30)?0:!above(b,90)?1:above(150,b)?2:!above(b,210)?3:!above(b,300)?4:!above(b,360)?5:6}
export const angle=n=>n>0&&n<0.01?'<0.01°':Number(n.toFixed(2))+'°';
export function seconds(t){
  for(let d=1;d<=100000;d++){
    const p=Math.round(t*d);
    if(p>0&&(p<=16||d===1)&&Math.abs(t-p/d)<=Number.EPSILON*t*4) return (d===1?p:p+'/'+d)+' s';
    if(d>120&&t*d>16) break;
  }
  return '≈'+(t<1?'1/'+Number((1/t).toFixed(2)):Number(t.toPrecision(6)))+' s';
}
export function duration(mode,src,out,k){
  const valid=n=>Number.isFinite(n)&&n>=0;
  const n=mode==='speed'?(valid(src)&&src>0&&valid(out)&&out>0?src/out:null):
    !valid(k)||k===0?null:mode==='source'?(valid(out)?out*k:null):(valid(src)?src/k:null);
  return Number.isFinite(n)?n:null;
}
export function clock(t){
  const ms=Math.round(t*1000),s= Math.floor(ms/1000);
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')+(ms%1000?'.'+String(ms%1000).padStart(3,'0').replace(/0+$/,''):'');
}
export const defaults={mode:'拍摄快门',input:'target',fs:'30',fo:'30',t:'1/60',k:'10',b:'180',qfs:'30',qfo:'30',table:'角度表',dm:'output',sh:'0',sm:'10',ss:'0',oh:'0',om:'1',os:'0',dk:'10',theme:'dark'};
export function restore(data={}){
  const s={...defaults};
  for(const key of Object.keys(s)){
    const v=data?.[key];
    if(typeof v!=='string') continue;
    const lists={mode:['拍摄快门','速查'],input:['target','manual'],fs:Object.keys(rates),fo:Object.keys(rates),qfs:['30','60'],qfo:Object.keys(rates),table:['角度表','快门表'],dm:['output','source','speed'],theme:['dark']};
    const valid=lists[key]?lists[key].includes(v):key==='t'?exposure(v)!==null:['k','dk'].includes(key)?number(v,.01,10000)!==null:key==='b'?number(v,.01,360)!==null:number(v,0,Number.MAX_SAFE_INTEGER)!==null;
    if(valid)s[key]=v;
  }
  // The old output tab treated the entered exposure as fixed.
  if(data?.mode==='成片快门' && typeof data.t==='string' && exposure(data.t)) s.input='manual';
  return s;
}

const shootingGuides = [
  {intent:'极致定格',scene:'水花、爆破'},
  {intent:'凝固运动',scene:'体育、动作戏'},
  {intent:'清晰动感',scene:'运动、跟拍'},
  {intent:'日常自然',scene:'人像、街拍'},
  {intent:'柔和流动',scene:'溪流、舞蹈'},
  {intent:'强化拖影',scene:'夜间车流'},
  {intent:'超长拖影',scene:'运动可能不连贯'}
];

export function calculate(s){
  const k=Number(s.k), fo=rates[s.fo];
  const t=s.input==='manual'?exposure(s.t):reverse(fo,k,Number(s.b));
  const result=forward(rates[s.fs],fo,t,k);
  const index=band(result.B);
  // Distinguish 45° from the rest of the low-blur band without changing the quick reference.
  const guide = shootingGuides[above(result.B,45) ? index : 0];
  return {...result,t,effect:descriptions[index],over:index===6,...guide};
}
