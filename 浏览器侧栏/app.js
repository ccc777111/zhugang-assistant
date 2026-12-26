const $=id=>document.getElementById(id), pending=new Map(), bridge=window.chrome.webview;
let serial=0;
const side=typeof sideHost==='function';
if(!side)bridge.addEventListener('message',e=>{
    if(e.data.notice){note(e.data.notice,true);return;}
    const {id,value,error}=e.data,task=pending.get(id);
    if(task){pending.delete(id);error?task.reject(Error(error)):task.resolve(value);}
});
function host(cmd,arg=''){
    if(side)return sideHost(cmd,arg);
    return new Promise((resolve,reject)=>{
        const id=++serial;pending.set(id,{resolve,reject});
        bridge.postMessage({id,cmd,arg});
    });
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const defaults={city:'',floor:'',exclude:'外包 中介 培训',skills:'',intro:''};
let real={prefs:{...defaults},jobs:[]},mock, demo=!side, tab='todo', busy=false, stopped=false, selection=new Set(),confirmed=()=>{}, loaded=false;
const resetMock=()=>{mock={prefs:{...defaults,skills:'SQL Python Excel'},jobs:[]};};
resetMock();
const data=()=>demo?mock:real;
const stamp=()=>new Date().toLocaleString('sv-SE',{hour12:false});
const save=()=>demo?Promise.resolve():host('save',JSON.stringify(real));
function note(s,warn=false){$('note').textContent=s;$('note').className=warn?'warn':'';}
function fail(e){note('操作中止 · '+(e.message||String(e)),true);}
window.addEventListener('unhandledrejection',e=>fail(e.reason));
function make(type,text,cls=''){
    const el=document.createElement(type);el.className=cls;if(text)el.textContent=text;return el;
}
function salaryView(j){
    if(!j.payImage?.startsWith('data:image/png;base64,'))return make('span',j.salary||'薪资未标明','pay');
    const img=make('img','','payShot');
    img.alt='原页薪资';img.title='原页薪资图片，未转换为数字';img.src=j.payImage;
    return img;
}
function repair(j){
    const bad=/[\ue000-\uf8ff\u{f0000}-\u{10ffff}□�]/u;
    const m=j.title.match(/[\d０-９\ue000-\uf8ff\u{f0000}-\u{10ffff}□�.．]+(?:\s*[kK万千元]?\s*[-—–－~～至]\s*[\d０-９\ue000-\uf8ff\u{f0000}-\u{10ffff}□�.．]+)?\s*(?:元?\s*[/／]\s*(?:天|日|小时|时|月|年)|[kK千万元])(?:\s*[·•x×*]\s*[\d\ue000-\uf8ff□�]+薪)?\s*$/u);
    if(m&&m.index>0&&(bad.test(m[0])||j.salary===m[0].trim()))j.title=j.title.slice(0,m.index).trim();
    if(j.salary==='见原页'||bad.test(j.salary))j.salary='请重新读取';
}
function btn(label,handler,cls='text'){
    const el=make('button',label,cls);el.onclick=handler;el.disabled=busy;return el;
}
function groups(){
    const g={todo:[],history:[],hiddenTab:[]};
    for(const j of data().jobs){
        const a=assess(j,data().prefs);
        g[j.status?'history':a.reason?'hiddenTab':'todo'].push({j,a});
    }
    g.todo.sort((x,y)=>y.a.hits.length-x.a.hits.length);
    g.history.sort((x,y)=>y.j.time.localeCompare(x.j.time));
    return g;
}
function modal(heading,summary,ok,fn,items=[],draft=null){
    $('heading').textContent=heading;$('summary').textContent=summary;
    $('review').replaceChildren(...items.map((j,i)=>{
        const row=make('div',(i+1)+'. '+[j.title,j.company||'公司见详情',j.area].filter(Boolean).join(' · ')+' ');
        row.append(salaryView(j));return row;
    }));
    $('draft').hidden=draft===null;$('draft').value=draft||'';
    $('accept').textContent=ok;confirmed=fn;$('modal').showModal();$('cancel').focus();
}
$('cancel').onclick=()=>$('modal').close();
$('accept').onclick=()=>{$('modal').close();confirmed();};
function compose(j){
    modal('招呼草稿','可编辑后复制到聊天框。请核对内容再自行发送。','复制草稿',async()=>{
        await host('clip',$('draft').value);note('已复制草稿，尚未发送。');
    },[],greeting(j,data().prefs));
}
function record(j,status,info=''){j.status=status;j.info=info;j.time=stamp();selection.delete(j.url);}
async function reviewStatus(j,reset){
    modal(reset?'重新加入待选？':'确认已沟通？',j.title+' · '+(j.company||'公司未识别')+'。'+(reset?'请先核对聊天记录，避免重复联系。':'仅更改本地记录。'),reset?'重新加入':'标为已沟通',async()=>{
        record(j,reset?'':'人工确认');await save();render();
    });
}
function setFooter(n){
    $('go').disabled=busy||!selection.size||!loaded;
    $('go').textContent=busy?'正在逐个处理…':(demo?'演示沟通':'一键发起沟通')+'  ·  '+selection.size+' 个岗位';
    $('preview').disabled=$('go').disabled;$('preview').hidden=busy;
    $('foot').textContent=demo?'离线演示 · 不会发送真实消息':'点击即逐个发起沟通，可能发送默认招呼 · 不发 PDF';
    $('all').checked=n>0&&selection.size===n;$('all').indeterminate=selection.size>0&&selection.size<n;
    $('all').disabled=busy||!n;
}
function render(){
    const g=groups(),items=g[tab],possible=new Set(g.todo.map(x=>x.j.url));
    for(const key of selection)if(!possible.has(key))selection.delete(key);
    for(const [key,t] of Object.entries({todo:'待选',history:'记录',hiddenTab:'已过滤'})){
        $(key).classList.toggle('on',tab===key);$(key).textContent=t+' '+g[key].length;
    }
    $('mode').textContent=demo?'离线演示 1.1':'BOSS 直聘 1.1';
    $('demoBtn').hidden=demo||side;$('clear').hidden=tab==='history'||!data().jobs.some(j=>!j.status);$('allLabel').hidden=tab!=='todo';
    $('export').disabled=busy||!data().jobs.length;$('stop').hidden=!busy;
    for(const el of document.querySelectorAll('#setup button,#setup input,#bar button,nav button:not(#export)'))el.disabled=busy||!loaded;
    setFooter(possible.size);
    const cards=$('cards');cards.replaceChildren();
    if(!items.length){
        const empty=make('div','','empty');
        empty.innerHTML='<svg viewBox="0 0 80 70"><rect x="12" y="5" width="46" height="55" rx="8" fill="#d6e6ef" transform="rotate(-10 36 32)"/><rect x="20" y="6" width="46" height="55" rx="8" fill="white" stroke="#9fbacc"/><path d="M29 21H54M29 30H48M29 39H41" stroke="#89aabb" stroke-width="4" stroke-linecap="round"/><circle cx="57" cy="49" r="13" fill="#168573"/><path d="M51 49L55 53L63 45" fill="none" stroke="white" stroke-width="3"/></svg>';
        empty.append(make('strong',tab==='todo'?'暂无待选岗位':tab==='history'?'还没有沟通记录':'没有被过滤的岗位'),make('div',tab==='todo'?(g.hiddenTab.length?'可在「已过滤」中检查筛选条件。':'点击「读取当前页」添加岗位。'):''));
        cards.append(empty);
    }
    for(const {j,a} of items){
        const card=make('article'),top=make('div','','line'),low=make('div','','line');
        if(tab==='todo'){
            const box=make('input');box.type='checkbox';box.checked=selection.has(j.url);box.disabled=busy;
            box.setAttribute('aria-label',j.title);card.classList.toggle('sel',box.checked);
            box.onchange=()=>{box.checked?selection.add(j.url):selection.delete(j.url);card.classList.toggle('sel',box.checked);setFooter(possible.size);};
            top.append(box);
        }
        top.append(btn(j.title,()=>host('detail',j.url),'title'),salaryView(j));
        const info=[j.company||'公司见原页',j.area].filter(Boolean).join('  ·  ');
        card.append(top,make('p',info));
        if(j.status)card.append(make('p',[j.status,j.time,j.info].filter(Boolean).join(' · '),'tag'));
        if(a.reason&&!j.status)low.append(make('span',a.reason,'tag'));
        else if(a.total){
            const hit=make('small','技能命中 '+a.hits.length+'/'+a.total,'hit');hit.title=a.hits.join('、');low.append(hit);
        }
        low.append(make('span','','sp'));
        if(j.status)low.append(btn('重置',()=>reviewStatus(j,true)));
        if(!j.status||j.status==='待核实')low.append(btn('标为已沟通',()=>reviewStatus(j,false)));
        low.append(btn('招呼草稿',()=>compose(j)));
        card.append(low);cards.append(card);
    }
}
function sync(){
    for(const key of Object.keys(defaults))$(key).value=data().prefs[key];
    tab='todo';selection.clear();$('prefs').hidden=true;render();
}
for(const key of Object.keys(defaults))$(key).oninput=()=>{
    data().prefs[key]=$(key).value.trim();render();save().catch(fail);
};
$('filter').onclick=()=>{$('prefs').hidden=!$('prefs').hidden;};
for(const key of ['todo','history','hiddenTab'])$(key).onclick=()=>{tab=key;render();$('cards').scrollTop=0;};
for(const key of ['back','list','refresh'])$(key).onclick=()=>host(key);
$('all').onchange=()=>{selection=new Set($('all').checked?groups().todo.map(x=>x.j.url):[]);render();};
$('clear').onclick=()=>modal('清空未处理的岗位？','会移除待选及已过滤的岗位，保留沟通记录和筛选条件。','清空',async()=>{
    data().jobs=data().jobs.filter(j=>j.status);selection.clear();await save();render();note('已清空未处理岗位。');
});
$('demoBtn').onclick=async()=>{await host('demo');demo=true;resetMock();sync();note('演示使用虚构岗位，记录与真实数据分开。');};
$('search').onclick=async()=>{
    if(!loaded||busy)return;
    await host('search',$('query').value.trim());demo=false;sync();
    note('在网页中登录并选择城市，等岗位显示后点击「读取当前页」。');
};
$('query').onkeydown=e=>{if(e.key==='Enter')$('search').click();};
async function scan(){
    const mode=demo;let result=await host('scan');
    for(let i=0;i<8&&result?.state==='fonts';i++){
        await wait(250);if(busy||mode!==demo)return;
        result=await host('scan',i===7?'now':'');
    }
    if(busy||mode!==demo)return;
    if(!result?.jobs?.length){note(result?.message||'未读取到职位。请等待加载，或在网页中打开单个职位详情再读取。',true);return;}
    let added=0;
    for(const j of result.jobs){
        if(!/^https:\/\/www\.zhipin\.com\/job_detail\/[\w~-]+\.html$/.test(j.url))continue;
        let old=data().jobs.find(x=>x.url===j.url);
        if(!old){old={...j,status:'',time:stamp()};data().jobs.push(old);added++;}
        else {
            for(const k of ['title','area','company'])if(j[k])old[k]=j[k];
            if(j.salary&&(!old.payImage||j.salary!=='暂未识别')){old.salary=j.salary;old.payImage=j.payImage||'';}
            if(j.desc.length>old.desc.length)old.desc=j.desc;
        }
        if(j.prior&&(!old.status||old.status==='待核实'))record(old,'已有沟通');
    }
    await save();tab='todo';render();
    note('新增 '+added+' 个，去重 '+(result.jobs.length-added)+' 个。勾选后可直接批量沟通。');
}
$('scan').onclick=scan;
$('export').onclick=async()=>{
    const rows=[['数据','职位','公司','城市','薪资','命中技能','状态','说明','记录时间','职位链接']];
    for(const j of data().jobs){
        const a=assess(j,data().prefs);
        rows.push([demo?'演示':'实际',j.title,j.company,j.area,j.salary,a.hits.join('、'),j.status||(a.reason?'已过滤':'待选'),j.info||a.reason,j.time,demo?'':j.url]);
    }
    if(await host('export',csv(rows)))note('已导出 '+(rows.length-1)+' 条记录，可用 Excel 打开。');
};
async function check(j,cmd,limit){
    const end=Date.now()+limit;
    do{
        await wait(demo?90:400);
        if(stopped&&cmd==='inspect')return null;
        const result=await host(cmd,JSON.stringify({url:j.url,title:j.title}));
        if(result)return result;
    }while(Date.now()<end);
    return null;
}
async function runBatch(jobs){
    if(busy||!jobs.length)return;
    busy=true;stopped=false;$('prefs').hidden=true;tab='todo';render();
    let done=0,skipped=0,unknown=0,problem='';
    try{
        await host('busy','1');
        for(const [i,j] of jobs.entries()){
            if(stopped)break;
            if(j.status||!selection.has(j.url))continue;
            note((demo?'模拟 ':'')+(i+1)+' / '+jobs.length+'  ·  正在核对 '+j.title);
            await host('detail',j.url);
            const ready=await check(j,'inspect',demo?3000:13000);
            if(stopped)break;
            if(ready?.state==='prior'||ready?.state==='closed'){
                record(j,ready.state==='prior'?'已有沟通':'职位关闭');skipped++;await save();render();continue;
            }
            if(ready?.state==='stop'){problem=ready.message;break;}
            if(ready?.state!=='ready'){
                record(j,'已跳过',ready?.message||'未匹配到详情页或沟通按钮，未点击');skipped++;await save();render();continue;
            }
            record(j,'待核实','请检查聊天记录');await save();
            if(stopped){record(j,'');selection.add(j.url);await save();break;}
            const result=await host('click',JSON.stringify({url:j.url,title:j.title}));
            if(result&&result.state!=='clicked'){
                if(result.state!=='stop'){
                    record(j,result.state==='prior'?'已有沟通':'已跳过',result.message||'页面状态变化，未点击');skipped++;await save();render();continue;
                }
                record(j,'');selection.add(j.url);await save();problem=result.message||'页面状态变化，已停止。';break;
            }
            const verified=await check(j,'verify',demo?2000:6000);
            if(verified?.state==='ok'){record(j,demo?'模拟成功':'已发起沟通');done++;}
            else{
                unknown++;
                if(verified?.state==='stop'){problem=verified.message;break;}
            }
            await save();render();
            if(!demo&&!stopped&&i<jobs.length-1)await wait(1200);
        }
    }catch(e){problem=e.message;}
    finally{
        await host('busy','0');busy=false;
        if(!selection.size&&data().jobs.some(j=>j.status))tab='history';
        render();
        note((demo?'演示 · ':'')+'已确认 '+done+' 个，跳过 '+skipped+' 个，待核实 '+unknown+' 个。'+(problem|| (stopped?'已停止后续操作。':unknown?'请核对聊天记录，未自动重发。':'处理完成。')),!!problem||unknown>0);
    }
}
$('stop').onclick=()=>{stopped=true;note('正在停止，已发起的沟通无法撤回。');};
$('go').onclick=()=>runBatch(groups().todo.map(x=>x.j).filter(j=>selection.has(j.url)));
$('preview').onclick=()=>{
    const jobs=groups().todo.map(x=>x.j).filter(j=>selection.has(j.url));
    if(!jobs.length||busy)return;
    modal(demo?'模拟发起沟通':'确认联系 '+jobs.length+' 个岗位？',
        demo?'只操作虚构页面，不会联系任何人。':'将逐个点击「立即沟通」，可能发送平台默认招呼并让对方查看在线简历。请逐项核对。不会自动发送附件或草稿。',
        demo?'开始演示':'确认并发起沟通',()=>runBatch(jobs),jobs);
};
const boot=(async()=>{
    render();
    const saved=await host('load');
    if(saved){real=JSON.parse(saved);if(!Array.isArray(real.jobs)||!real.prefs)throw Error('记录格式异常，请先备份 records.json');}
    real.jobs.forEach(repair);
    loaded=true;sync();note(side?'在 BOSS 职位列表点击「读取当前页」，或搜索新职位。':'先用右侧示例试一遍，或点击「打开 BOSS」进入真实求职。');
})();
