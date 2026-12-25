import {
  rates, shutters, speeds, targets, number, exposure, forward, reverse,
  band, angle, seconds, restore, calculate
} from './calculator.mjs?v=3';
import './offline.js?v=3';

const $ = selector => document.querySelector(selector);
const key = 'shutter-lab.v1';
let state = restore(), selected = null;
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

const pencil = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16L16 4Q18 2 20 4T20 8L8 20L3 21Z M14 6L18 10"/></svg>';
const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3M5 10H19V21H5ZM12 14V17"/></svg>';

function presets(id, title, choices, unit){
  const speed = id === 'k';
  const value = Number(state[id]);
  const active = speed || state.input === 'target';
  const custom = active && !choices.includes(value);
  const edit = `<button class="edit" data-edit="${id}" aria-label="自定义${title}" aria-pressed="${custom}">
    ${pencil}${custom ? value + unit : '自定义'}</button>`;
  return `<section class="panel">
    <div class="title"><h2>${title}</h2>${speed ? '' : edit}</div>
    <div class="grid ${speed ? 'speed' : ''}">
      ${choices.map(n=>`<button data-field="${id}" data-value="${n}" aria-pressed="${active && n===value}">${n}${unit}</button>`).join('')}
      ${speed ? edit : ''}
    </div>
  </section>`;
}

function render(){
  const quick = state.mode === '速查';
  $('#copy').hidden = quick;
  for(const tab of document.querySelectorAll('[data-mode]')){
    tab.setAttribute('aria-pressed', String(tab.dataset.mode===state.mode));
  }
  if(quick) return renderTable();

  const r = calculate(state), fixed = state.input==='manual';
  const speed = seconds(r.t).slice(0,-2);
  const size = value => value.length>9 ? 'small' : value.length>6 ? 'medium' : '';
  $('#content').innerHTML = `
    <section id="result" aria-label="计算结果">
      <div class="values">
        <button data-edit="t" id="shutter" aria-label="${fixed?'已锁定，编辑':'编辑'}快门速度 ${esc(speed)} 秒">
          <span>快门速度 ${fixed?lock:pencil}</span>
          <strong class="${size(speed)}">${esc(speed)}<small> s</small></strong>
        </button>
        <div><span>拍摄快门角度</span><strong class="${size(angle(r.A))}">${esc(angle(r.A))}</strong></div>
      </div>
      <div class="effect ${r.over?'warn':''}" aria-live="polite">
        <b>成片 ${esc(angle(r.B))}</b><span><strong>${esc(r.intent)}</strong> · ${esc(r.scene)}</span>
      </div>
    </section>
    <section class="panel frame">${rate('fs','拍摄帧率')}${rate('fo','成片帧率')}</section>
    ${presets('b','目标成片角度',targets,'°')}
    ${presets('k','播放倍率',speeds,'×')}`;
}

function commit(focus){
  save();
  render();
  if(focus) $(focus)?.focus({preventScroll:true});
}

function setValue(id,value,focus){
  if(id==='b') state.input='target';
  if(id==='t') state.input='manual';
  state[id]=value;
  commit(focus);
}

// Keep edits provisional until the user accepts a valid value.
const editor = $('#editor'), input = $('#input');
const fields = {
  t: ['实拍快门','快门速度（秒或分数）','请输入 1/100000 至 3600 秒，例如 1/120'],
  b: ['目标成片角度','角度（°）','请输入 0.01 至 360 之间的角度'],
  k: ['播放倍率','倍率（×）','请输入 0.01 至 10000 之间的倍率']
};

function edit(id){
  const shutter = id==='t';
  editor.dataset.field=id;
  $('#editTitle').textContent=fields[id][0];
  $('#prompt').textContent=fields[id][1];
  $('#presets').hidden=!shutter;
  $('#apply').textContent=shutter?'锁定快门':'确定';
  $('#error').textContent='';
  input.inputMode=shutter?'text':'decimal';
  input.value=state[id];
  if(shutter){
    if(state.input==='target'){
      const t=calculate(state).t;
      const formatted=seconds(t).slice(0,-2);
      input.value=formatted.startsWith('≈')?String(Number(t.toFixed(12))):formatted;
    }
    $('#preset').innerHTML=opt('','自定义','')+shutters.map(v=>opt(v,v+' s',input.value)).join('');
    $('#preset').value=shutters.includes(input.value)?input.value:'';
  }
  editor.showModal();
  input.focus();
  input.select();
}
$('#cancel').onclick=()=>editor.close();
$('#preset').onchange=e=>{
  input.value=e.target.value;
  $('#error').textContent='';
  if(!input.value) input.focus();
};
input.oninput=()=>{
  $('#error').textContent='';
  if(editor.dataset.field==='t') $('#preset').value=shutters.includes(input.value)?input.value:'';
};
editor.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const id=editor.dataset.field, raw=input.value.trim();
  const value=id==='t'?exposure(raw):number(raw,.01,id==='b'?360:10000);
  if(value===null){
    $('#error').textContent=fields[id][2];
    input.focus();
    return;
  }
  editor.close();
  setValue(id,id==='t'?raw:String(value),`[data-edit="${id}"]`);
};

const qTimes=['1/500','1/250','1/120','1/60','1/40','1/30','1/15','1/8','1/4','1/2','1'];
const qSpeeds=[1,2,5,10,20,40,80],qTargets=[90,180,270,360];
function cellData(row,col){
  const direct=state.table==='角度表',fs=rates[state.qfs],fo=rates[state.qfo],k=direct?qSpeeds[col]:qSpeeds[row+1],b=qTargets[col];
  const t=direct?exposure(qTimes[row]):reverse(fo,k,b);
  return {r:forward(fs,fo,t,k),t,k,b};
}

function renderTable(){
  const left=$('.scroll')?.scrollLeft || 0;
  const direct=state.table==='角度表';
  const cols=direct?qSpeeds:qTargets, rows=direct?qTimes:qSpeeds.slice(1);
  const legend=direct?`<div class="legend">
      <span class="blue">≤90° 少拖影</span>
      <span class="green">&gt;90° 且 &lt;150° 适度模糊</span>
      <span class="brown">≥150° 自然至强拖影</span>
    </div>`:'<p class="hint">* 慢门超过拍摄帧间隔，需机身支持</p>';
  function cell(row,col){
    const {r,t}=cellData(row,col), i=band(r.B);
    const picked=selected?.row===row && selected?.col===col;
    const color=i<2?'blue':i===2?'green':'brown';
    const value=direct?angle(r.B):seconds(t)+(r.slow?' *':'');
    return `<td><button class="${direct?color:'neutral'}" data-row="${row}" data-col="${col}" aria-pressed="${picked}">${esc(value)}</button></td>`;
  }
  $('#content').innerHTML=`
    <section class="panel frame trio">
      ${select('qfs','拍摄帧率',['30','60'],v=>v+'p')}
      ${rate('qfo','成片帧率')}
      ${select('table','表格类型',['角度表','快门表'])}
    </section>
    ${legend}
    <div class="scroll">
      <table aria-label="${state.table}">
        <thead><tr><th scope="col">${direct?'实拍快门':'倍率'}</th>
          ${cols.map(v=>`<th scope="col">${v}${direct?'×':'°'}</th>`).join('')}
        </tr></thead>
        <tbody>${rows.map((v,row)=>`<tr>
          <th scope="row">${v}${direct?' s':'×'}</th>
          ${cols.map((_,col)=>cell(row,col)).join('')}
        </tr>`).join('')}</tbody>
      </table>
    </div>
    <div id="detail"></div>`;
  if(direct) $('.scroll').scrollLeft=left;
  detail();
}

function detail(){
  if(!selected){
    const scroll=$('.scroll');
    $('#detail').innerHTML=scroll.scrollWidth>scroll.clientWidth
      ?`<p class="hint">↔　左右滑动查看更多${state.table==='角度表'?'倍率':'角度'}</p>`:'';
    return;
  }
  const {r,t,k}=cellData(selected.row,selected.col);
  $('#detail').innerHTML=`<section class="panel">
    <h2>${state.qfs}p 拍摄 → ${state.qfo}p 成片 · ${k}×</h2>
    <p>快门 ${esc(seconds(t))} · 拍摄 ${esc(angle(r.A))} · <b class="${band(r.B)===6?'warn':''}">成片 ${esc(angle(r.B))}</b></p>
    ${r.slow?'<p>慢门需机身支持</p>':''}
    <button class="action" id="useCell">带入拍摄快门</button>
  </section>`;
}

function show(mode){
  state.mode=mode;
  commit();
  window.scrollTo(0,0);
}
function transfer(){
  const {row,col}=selected;
  const {k,b}=cellData(row,col);
  Object.assign(state,{fs:state.qfs,fo:state.qfo,k:String(k)});
  if(state.table==='角度表'){
    state.input='manual';
    state.t=qTimes[row];
  }else{
    state.input='target';
    state.b=String(b);
  }
  show('拍摄快门');
}

$('#content').addEventListener('change',e=>{
  const {id,value}=e.target;
  if(e.target.tagName!=='SELECT') return;
  if(id==='table') selected=null;
  setValue(id,value,'#'+id);
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el) return;
  const {mode,edit:field,field:id,value,row,col}=el.dataset;
  if(mode) return show(mode);
  if(field) return edit(field);
  if(id) return setValue(id,value,`[data-field="${id}"][data-value="${value}"]`);
  if(row!==undefined){
    selected={row:Number(row),col:Number(col)};
    for(const button of document.querySelectorAll('[data-row]')){
      button.setAttribute('aria-pressed',String(button===el));
    }
    detail();
    $('#detail').scrollIntoView({block:'nearest'});
  }
  if(el.id==='useCell') transfer();
});
$('#reset').onclick=()=>{
  if(!confirm('恢复默认参数？')) return;
  selected=null;
  state=restore();
  show(state.mode);
};
let timer;
$('#copy').onclick=async()=>{
  const r=calculate(state);
  const text=`${state.fs}p 拍摄 → ${state.fo}p 成片 · ${state.k}×
快门 ${seconds(r.t)} · 拍摄 ${angle(r.A)}
成片 ${angle(r.B)} · ${r.intent} · ${r.scene}`;
  try{
    await navigator.clipboard.writeText(text);
    $('#toast').textContent='已复制';
    clearTimeout(timer);
    timer=setTimeout(()=>$('#toast').textContent='',1600);
  }catch{
    window.prompt('请手动复制',text);
  }
};
render();
