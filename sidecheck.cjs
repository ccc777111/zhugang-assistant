const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const folder='浏览器侧栏/',read=name=>fs.readFileSync(folder+name,'utf8');
const manifest=JSON.parse(read('manifest.json')),html=read(manifest.side_panel.default_path);
assert.deepEqual(manifest.host_permissions,['https://www.zhipin.com/*']);
let active=5,store={},calls=[],opened=0,clicks=0;
const tabs={5:{id:5,url:'https://www.zhipin.com/web/geek/jobs',windowId:1},2:{id:2,url:'https://example.org/'}};
const url='https://www.zhipin.com/job_detail/abc123.html';
const chrome={storage:{local:{get:async()=>store,set:async data=>store=data}},
 windows:{getCurrent:async()=>({id:1})},tabs:{query:async()=>[tabs[active]],get:async id=>tabs[id],
 create:async({url})=>{active=10+(++opened);return tabs[active]={id:active,url,windowId:1}},
 update:async(id,args)=>{active=id;return Object.assign(tabs[id],args)}},
 scripting:{executeScript:async({target,func,args})=>{
 assert.equal(target.tabId,active);assert.equal(func.name,'run');
 calls.push(args[0]);if(args[0]==='click')clicks++;
 return [{result:args[0]==='scan'?{jobs:[{title:'分析师',company:'示例',url,desc:'SQL',area:'上海',salary:'20-30K'}]}:{state:{inspect:'ready',click:'clicked',verify:'ok'}[args[0]]}}]}}
};
const elements={};
function el(){return {classList:{toggle(){}},style:{},value:'',textContent:'',open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){},focus(){},append(){},replaceChildren(){},click(){return this.onclick?.()}}}
for(let [,id] of html.matchAll(/id="([^"]+)"/g))elements[id]=el();
const ctx=vm.createContext({chrome,window:{chrome,addEventListener(){}},document:{getElementById:id=>elements[id],querySelectorAll:()=>[],createElement:el},setTimeout:fn=>setImmediate(fn), console});
for(let [,f] of html.matchAll(/script src="([^"]+)"/g))vm.runInContext(read(f),ctx);
(async()=>{
 await vm.runInContext('boot',ctx);
 await ctx.scan();await ctx.scan();assert.equal(JSON.parse(store.saved).jobs.length,1);
 elements.all.checked=true;elements.all.onchange();elements.preview.click();
 assert.equal(elements.modal.open,true);assert.equal(clicks,0);elements.cancel.click();assert.equal(clicks,0);
 await assert.rejects(ctx.sideHost('click',''),/尚未确认/);
 elements.go.click();
 while(vm.runInContext('busy',ctx))await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,['scan','scan','inspect','click','verify']);
 assert.equal(JSON.parse(store.saved).jobs[0].status,'已发起沟通');
 await ctx.sideHost('list','');assert.equal(active,5);
 await ctx.sideHost('detail',url);assert.equal(opened,1);
 await ctx.sideHost('busy','1');active=5;
 await assert.rejects(ctx.sideHost('click',''),/切换标签页/);active=2;
 await assert.rejects(ctx.sideHost('scan',''),/请先切换/);
 await assert.rejects(ctx.sideHost('detail','https://example.org/job_detail/abc.html'),/无效/);
 assert.equal(clicks,1);
 console.log('PASS extension manifest, boot, storage, dedupe, cancel, confirm, verify, tab reuse, tab switch, domain restrictions');
})().catch(e=>{console.error(e);process.exitCode=1});

