import {rates,shutters,speeds,targets,number,exposure,forward,reverse,nearest,band,bands,descriptions,angle,seconds,duration,clock,restore,defaults,close} from './calculator.mjs?v=1';
const $=s=>document.querySelector(s), key='shutter-lab.v1', modes=['拍摄快门','成片快门','速查'];
let state=restore(),selected=null,openDuration=false;
const storageNotice=()=>$('#storage').textContent='当前环境无法保存参数';
try{state=restore(JSON.parse(localStorage.getItem(key)))}catch{storageNotice()}
function save(){try{localStorage.setItem(key,JSON.stringify(restore(state)))}catch{storageNotice()}}
const rateKeys=Object.keys(rates).sort((a,b)=>rates[a]-rates[b]);
const common=['30','60','24','25'];
const opt=(v,label,current)=>'<option value="'+v+'" '+(String(v)===current?'selected':'')+'>'+label+'</option>';
function select(id,label,choices,format=String){
  return '<label>'+label+'<select id="'+id+'">'+choices.map(v=>opt(v,format(v),state[id])).join('')+'</select></label>';
}
function rate(id,label){
  const group=(name,items)=>'<optgroup label="'+name+'">'+items.map(v=>opt(v,v+'p',state[id])).join('')+'</optgroup>';
  return '<label>'+label+'<select id="'+id+'">'+group('常用',common)+group('更多帧率',rateKeys.filter(v=>!common.includes(v)))+'</select></label>';
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function field(id,label,keyboard='decimal'){
  return '<label>'+label+'<input id="'+id+'" inputmode="'+keyboard+'" autocomplete="off" value="'+esc(state[id])+'"></label>';
}
function presets(id,label,values,unit){
  return '<section class="panel"><h2>'+label+'</h2><div class="chips">'+values.map(v=>'<button data-field="'+id+'" data-value="'+v+'">'+v+unit+'</button>').join('')+'</div>'+field(id,'自定义'+label+'（'+unit+'）')+'</section>';
}
const notes=r=>'<ul class="notes">'+r.notes.map(n=>'<li>'+n+'</li>').join('')+'</ul>';
const btn=(id,t)=>'<button class="action" id="'+id+'">'+t+'</button>';
function render(){
  $('nav').innerHTML=modes.map(m=>'<button data-mode="'+m+'" aria-pressed="'+(state.mode===m)+'">'+m+'</button>').join('');
  if(state.mode===modes[2]){renderTable();return}
  const rev=state.mode===modes[0];
  $('#content').innerHTML='<article class="result" id="result" aria-live="polite"></article><section class="panel pair">'+rate('fs','拍摄帧率')+rate('fo','成片帧率')+'</section>'+
    (rev?presets('b','目标角度',targets,'°'):'<section class="panel"><h2>实拍快门</h2>'+select('preset','标称快门',['自定义',...shutters],v=>v==='自定义'?v:v+' s')+field('t','曝光时间（秒或分数）','text')+'</section>')+presets('k','播放倍率',speeds,'×')+
    '<details id="duration" '+(openDuration?'open':'')+'><summary>时长换算</summary><div id="durationFields"></div></details>';
  $('#duration').ontoggle=e=>openDuration=e.target.open;
  durationFields();refresh();
}
function refresh(){
  const fs=rates[state.fs],fo=rates[state.fo],k=number(state.k,.01,10000),rev=state.mode===modes[0],b=number(state.b,.01,360),t=rev&&b&&k?reverse(fo,k,b):exposure(state.t);
  for(const el of document.querySelectorAll('[data-field]')) el.setAttribute('aria-pressed',String(Number(state[el.dataset.field])===Number(el.dataset.value)));
  if($('#preset'))$('#preset').value=shutters.includes(state.t)?state.t:'自定义';
  if(!k||(rev?!b:!t)){
    $('#result').textContent=!k?'请输入 0.01–10000 的播放倍率。':rev?'请输入 0.01–360° 的目标角度。':'请输入 1/100000–3600 秒的有效曝光时间，例如 1/120。';return;
  }
  const r=forward(fs,fo,t,k);
  if(rev){
    const label=nearest(t),actual=forward(fs,fo,exposure(label),k),diff=actual.B-b;
    $('#result').innerHTML='<h2>理论曝光时间</h2><strong>'+esc(seconds(t))+'</strong><p>拍摄理论角度 '+angle(r.A)+'</p><h3>理论快门 · '+esc(seconds(t))+'</h3>'+notes(r)+
      (t<1e-5||t>3600?'<p>理论值超出正向自定义范围。</p>':'')+
      '<div class="recommend"><h3>推荐标称档</h3><b>'+label+' s</b><p>实际成片角度 '+angle(actual.B)+' · 差值 '+(close(actual.B,b)?'0°':(diff>0?'+':'−')+angle(Math.abs(diff)))+'</p><small>常见标称值，具体档位取决于机身。</small></div>'+
      (actual.notes.join()!==r.notes.join()?'<h3>推荐档 · '+label+' s</h3>'+notes(actual):'')+btn('transfer','带入成片快门 · 推荐档');
  }else{
    const i=band(r.B);
    $('#result').innerHTML='<h2>成片等效模糊角度</h2><strong>'+esc(angle(r.B))+'</strong><h3>'+bands[i]+'</h3><p>'+descriptions[i]+'</p><meter aria-label="等效角度仪表" min="0" max="360" value="'+Math.min(360,r.B)+'"></meter><p>等效曝光 '+esc(seconds(r.effective))+'<br>拍摄理论角度 '+angle(r.A)+' · 实际速度 '+Number((k*100).toFixed(6))+'%</p>'+notes(r)+btn('copy','复制参数与结果')+'<div id="copied" role="status"></div>';
  }
}
function durationFields(){
  const names={output:'求成片时长',source:'求拍摄时长',speed:'求倍率'};
  const time=(prefix,title)=>'<fieldset><legend>'+title+'</legend><div class="trio">'+['小时','分钟','秒'].map((n,i)=>field(prefix+'hms'[i],n)).join('')+'</div></fieldset>';
  $('#durationFields').innerHTML=select('dm','换算方式',Object.keys(names),v=>names[v])+(state.dm!=='source'?time('s','原始拍摄时长'):'')+(state.dm!=='output'?time('o','成片时长'):'')+(state.dm!=='speed'?field('dk','播放倍率（×）'):'')+'<p id="durationResult"></p>'+btn('apply','应用倍率到当前计算页')+'<small>时长为数学值，未按成片帧数取整。</small>';
  updateDuration();
}
function total(prefix){const v=[...'hms'].map(c=>number(state[prefix+c],0,Number.MAX_SAFE_INTEGER));return v.includes(null)?null:v[0]*3600+v[1]*60+v[2]}
function updateDuration(){
  const k=number(state.dk,.01,10000),v=duration(state.dm,total('s'),total('o'),k),speed=state.dm==='speed'?v:k;
  $('#durationResult').textContent=v===null?'请检查时长和倍率；求倍率时两个时长均须大于零。':state.dm==='speed'?'播放倍率 '+Number(v.toPrecision(10))+'×':(state.dm==='source'?'原始拍摄时长 ':'成片时长 ')+clock(v);
  $('#apply').disabled=v===null||speed<.01||speed>10000;
  $('#apply').dataset.speed=speed;
}
const qTimes=['1/500','1/250','1/120','1/60','1/40','1/30','1/15','1/8','1/4','1/2','1'];
const qSpeeds=[1,2,5,10,20,40,80],qTargets=[90,180,270,360];
function cellData(row,col){
  const direct=state.table==='角度表',fs=rates[state.qfs],fo=rates[state.qfo],k=direct?qSpeeds[col]:qSpeeds[row+1],b=qTargets[col];
  const t=direct?exposure(qTimes[row]):reverse(fo,k,b);
  return {r:forward(fs,fo,t,k),t,k,b};
}
function renderTable(){
  const scroll=$('.scroll'),left=scroll?.scrollLeft||0,top=scroll?.scrollTop||0;
  const direct=state.table==='角度表',cols=direct?qSpeeds:qTargets,rows=direct?qTimes:qSpeeds.slice(1);
  const legend=direct?'<div class="legend"><span>≤90° · 少拖影</span><span>&gt;90° 且 &lt;150° · 适度模糊</span><span>≥150° · 自然至强拖影</span></div>':'<p>* 慢门：超过拍摄帧间隔，需机身支持</p>';
  $('#content').innerHTML='<div class="panel trio">'+select('qfs','拍摄帧率',['30','60'],v=>v+'p')+rate('qfo','成片帧率')+select('table','表格类型',['角度表','快门表'])+'</div>'+legend+'<div class="scroll"><table><thead><tr><th scope="col">'+(direct?'实拍快门':'倍率')+'</th>'+cols.map(v=>'<th scope="col">'+v+(direct?'×':'°')+'</th>').join('')+'</tr></thead><tbody>'+rows.map((v,row)=>{
    const first=cellData(row,0).r;
    return '<tr><th scope="row">'+v+(direct?' s<small>'+angle(first.A)+(first.slow?' · 慢门':'')+'</small>':'×')+'</th>'+cols.map((_,col)=>{
      const {r,t}=cellData(row,col),i=band(r.B),picked=selected?.row===row&&selected?.col===col;
      return '<td><button class="'+(direct?['blue','green','brown'][i<2?0:i===2?1:2]:'neutral')+'" data-row="'+row+'" data-col="'+col+'" aria-pressed="'+picked+'">'+(direct?esc(angle(r.B))+(i===6?'<small>超范围</small>':''):esc(seconds(t))+(r.slow?' *':''))+'</button></td>';
    }).join('')+'</tr>';
  }).join('')+'</tbody></table></div><div id="detail"></div>';
  $('.scroll').scrollLeft=left;$('.scroll').scrollTop=top;detail();
}
function detail(){
  if(!selected){$('#detail').textContent='点选表格数值查看参数与采样提示。';return}
  const {r,t,k,b}=cellData(selected.row,selected.col),direct=state.table==='角度表';
  $('#detail').innerHTML='<article class="panel"><h2>'+state.qfs+'p 拍摄 → '+state.qfo+'p 成片 · '+k+'×</h2><p>'+(direct?'实拍':'理论')+'快门 '+esc(seconds(t))+' · 拍摄理论角度 '+angle(r.A)+'<br>'+(direct?'成片等效角度 '+angle(r.B):'目标角度 '+angle(b))+'</p>'+notes(r)+btn('useCell',direct?'带入成片快门':'带入拍摄快门')+'</article>';
}
function switchMode(m){state.mode=m;save();render();window.scrollTo(0,0)}
document.addEventListener('input',e=>{
  const id=e.target.id;
  if(e.target.tagName!=='INPUT'||!(id in defaults))return;
  state[id]=e.target.value;save();
  if(['k','t','b'].includes(id))refresh();else updateDuration();
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(e.target.tagName!=='SELECT')return;
  if(id==='preset'){if(value==='自定义'){$('#t').focus();$('#t').select();return}state.t=value;$('#t').value=value;refresh()}
  else{state[id]=value;if(id==='dm')durationFields();else if(state.mode===modes[2]){if(id==='table')selected=null;renderTable()}else refresh()}
  save();
});
document.addEventListener('click',async e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.mode)return switchMode(el.dataset.mode);
  if(el.dataset.field){state[el.dataset.field]=el.dataset.value;$('#'+el.dataset.field).value=el.dataset.value;refresh();save()}
  if(el.dataset.row!==undefined){selected={row:+el.dataset.row,col:+el.dataset.col};for(const button of document.querySelectorAll('[data-row]'))button.setAttribute('aria-pressed',String(el===button));detail()}
  if(el.id==='transfer'){state.t=nearest(reverse(rates[state.fo],+state.k,+state.b));switchMode(modes[1])}
  if(el.id==='useCell'){const {k,b}=cellData(selected.row,selected.col);Object.assign(state,{fs:state.qfs,fo:state.qfo,k:String(k)});if(state.table==='角度表'){state.t=qTimes[selected.row];switchMode(modes[1])}else{state.b=String(b);switchMode(modes[0])}}
  if(el.id==='apply'){state.k=el.dataset.speed;$('#k').value=state.k;refresh();save()}
  if(el.id==='reset'){state=restore();selected=null;openDuration=false;save();render()}
  if(el.id==='copy'){
    const text=state.fs+'p 拍摄 → '+state.fo+'p 成片，'+state.t+' s，'+state.k+'×，等效角度 '+angle(forward(rates[state.fs],rates[state.fo],exposure(state.t),+state.k).B);
    try{await navigator.clipboard.writeText(text);$('#copied').textContent='已复制'}catch{$('#copied').innerHTML='<label>手动复制<input readonly></label>';const input=$('#copied input');input.value=text;input.select()}
  }
});
render();
import './offline.js?v=1';
