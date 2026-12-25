const status=document.querySelector('#offline'),update=document.querySelector('#update');
const version='2';
async function init(){
  if(!('serviceWorker' in navigator)){status.textContent='当前浏览器不支持离线缓存';return}
  const sw=navigator.serviceWorker;
  function verify(){
    if(!sw.controller)return;
    const channel=new MessageChannel();
    channel.port1.onmessage=({data})=>{
      channel.port1.close();
      if(data.version!==version){status.classList.remove('ready');status.textContent='此页面仍在使用旧版';update.hidden=false;update.onclick=()=>location.reload();return}
      status.classList.toggle('ready',data.complete);
      status.textContent=data.complete?'离线可用':'缓存不完整，请联网重开';
    };
    sw.controller.postMessage({type:'STATUS',version},[channel.port2]);
  }
  let approved=false;
  sw.addEventListener('controllerchange',()=>{if(approved)location.reload();else verify()});
  const reg=await sw.register('./sw.js',{updateViaCache:'none'});
  function offer(){
    if(!reg.waiting||!sw.controller)return;
    update.hidden=false;update.onclick=()=>{approved=true;reg.waiting?.postMessage('ACTIVATE')};
  }
  function watch(worker){
    if(!worker)return;
    worker.addEventListener('statechange',()=>{if(worker.state==='installed')setTimeout(offer,0);if(worker.state==='redundant'){status.classList.remove('ready');status.textContent='缓存安装失败，请联网重试'}});
  }
  offer();verify();watch(reg.installing);
  reg.addEventListener('updatefound',()=>watch(reg.installing));
  await sw.ready;verify();
}
init().catch(()=>status.textContent='离线缓存不可用，可在线计算');
