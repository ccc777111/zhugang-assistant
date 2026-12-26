let jobTab=null,searchTab=null,confirmedRun=false;
const isSite=t=>t?.url?.startsWith('https://www.zhipin.com/');
async function currentPage(){
    const [t]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!isSite(t))throw Error('请先切换到 www.zhipin.com 的职位列表或详情页。');
    return t;
}
async function sideHost(cmd,arg){
    switch(cmd){
        case 'load':return (await chrome.storage.local.get('saved')).saved||'';
        case 'save':await chrome.storage.local.set({saved:arg});return;
        case 'busy':confirmedRun=arg==='1';return;
        case 'clip':await navigator.clipboard.writeText(arg);return;
        case 'export':{
            const link=document.createElement('a');
            const url=URL.createObjectURL(new Blob(['\ufeff',arg],{type:'text/csv;charset=utf-8'}));
            link.href=url;link.download='逐岗记录_'+Date.now()+'.csv';link.click();
            setTimeout(()=>URL.revokeObjectURL(url),60000);return true;
        }
        case 'search':{
            const t=await chrome.tabs.create({url:'https://www.zhipin.com/web/geek/jobs?query='+encodeURIComponent(arg)});
            searchTab=t.id;return;
        }
        case 'list':
            if(searchTab===null)throw Error('请先在职位列表读取一次岗位。');
            await chrome.tabs.update(searchTab,{active:true});return;
        case 'back':await chrome.tabs.goBack((await currentPage()).id);return;
        case 'refresh':await chrome.tabs.reload((await currentPage()).id);return;
        case 'detail':{
            if(!/^https:\/\/www\.zhipin\.com\/job_detail\/[\w~-]+\.html$/.test(arg))throw Error('无效职位链接');
            const prev=jobTab?await chrome.tabs.get(jobTab).catch(()=>null):null;
            if(isSite(prev)&&prev.url.startsWith('https://www.zhipin.com/job_detail/')&&prev.windowId===(await chrome.windows.getCurrent()).id)
                await chrome.tabs.update(jobTab,{url:arg,active:true});
            else jobTab=(await chrome.tabs.create({url:arg,active:true})).id;
            return;
        }
        case 'scan':case 'inspect':case 'click':case 'verify':{
            if(cmd==='click'&&!confirmedRun)throw Error('尚未确认。');
            const page=await currentPage();
            if(cmd==='scan'){
                if(page.id!==jobTab)searchTab=page.id;
            }else{
                if(page.id!==jobTab)throw Error('已切换标签页，暂停后续操作。');
                if(page.status==='loading')return null;
            }
            const [out]=await chrome.scripting.executeScript({
                target:{tabId:page.id},func:run,args:[cmd,arg,false]
            });
            return out?.result;
        }
        default:throw Error('未知操作');
    }
}
