import {
  rates, shutters, speeds, targets, number, exposure,
  angle, seconds, restore, calculate
} from './calculator.mjs?v=6';
import './offline.js?v=6';

const $ = selector => document.querySelector(selector);
const key = 'shutter-lab.v1';
let state = restore();
const storageNotice=()=>$('#storage').textContent='当前环境无法保存参数';
try{state=restore(JSON.parse(localStorage.getItem(key)))}catch{storageNotice()}
function save(){try{localStorage.setItem(key,JSON.stringify(restore(state)))}catch{storageNotice()}}
const rateKeys=Object.keys(rates).sort((a,b)=>rates[a]-rates[b]);
const common=['30','60','24','25'];
const opt=(v,label,current)=>'<option value="'+v+'" '+(String(v)===current?'selected':'')+'>'+label+'</option>';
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

function resultMarkup(){
  const r = calculate(state), fixed = state.input==='manual';
  const speed = seconds(r.t).slice(0,-2);
  const size = value => value.length>9 ? 'small' : value.length>6 ? 'medium' : '';
  return `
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
    `;
}

function render(){
  $('#content').innerHTML = `
    <section id="result" aria-label="计算结果">${resultMarkup()}</section>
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

$('#content').addEventListener('change',e=>{
  const {id,value}=e.target;
  if(e.target.tagName!=='SELECT') return;
  // Keep the native picker mounted while the browser dismisses it.
  state[id]=value;
  save();
  $('#result').innerHTML=resultMarkup();
});
document.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el) return;
  const {edit:field,field:id,value}=el.dataset;
  if(field) return edit(field);
  if(id) return setValue(id,value,`[data-field="${id}"][data-value="${value}"]`);
});
$('#reset').onclick=()=>{
  if(!confirm('恢复默认参数？')) return;
  state=restore();
  commit();
  window.scrollTo(0,0);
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
