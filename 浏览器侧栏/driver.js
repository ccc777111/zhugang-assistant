function run(cmd,arg,demo){
    const get=(e,q)=>e.querySelector(q), all=(e,q)=>Array.from(e.querySelectorAll(q));
    const txt=e=>(e?.innerText||e?.textContent||'').trim().replace(/\s+/g,' '), pick=(e,q)=>txt(get(e,q));
    const visible=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0');
    const normalize=s=>s.normalize('NFKC').replace(/[\s\u200b-\u200d\ufeff]/g,'').toLowerCase();
    if(!document.body || (demo ? location.href!=='about:blank'||!document.body.hasAttribute('data-mock') : location.origin!=='https://www.zhipin.com'))return null;
    const page=demo?document.body.dataset.path||'/':location.pathname;
    const text=document.body.innerText||'';
    const urlOf=raw=>{
        try{
            let u=new URL(raw,'https://www.zhipin.com/');
            if(u.origin!=='https://www.zhipin.com'||!/^\/job_detail\/[a-zA-Z0-9_~-]+\.html$/.test(u.pathname))return '';
            return u.origin+u.pathname;
        }catch{return '';}
    };
    const blocked=/访问异常|安全验证|请完成验证|请依次点击|请完成下方|请拖动滑块|操作过于频繁|沟通次数已达|今日沟通已达|开聊次数已达|今日沟通已用完|今日开聊已达|环境存在风险|请扫码登录|扫码登录后|登录后继续|登录后沟通/.test(text)||/\/(security-check|user\/login|web\/user\/)/.test(page)||all(document,'.login-dialog,.login-wrap .qrcode-box,.verify-dialog,.geetest_panel,.captcha-wrap').some(visible);
    if(blocked)return {state:'stop',message:'页面提示登录、验证或操作限制，请在网页中查看。'};
    const paySel='.job-salary,.salary,.salary-text,.salary-range,.job-pay,[class*="salary-"],[class*="-salary"]';
    const special=/[\ue000-\uf8ff\u{f0000}-\u{10ffff}□�]/u;
    const num='[0-9０-９\\ue000-\\uf8ff\\u{f0000}-\\u{10ffff}□�]+(?:[.．][0-9\\ue000-\\uf8ff□�]+)?';
    const tail=new RegExp('(?:薪资面议|面议|'+num+'(?:\\s*[kK万千元]?\\s*[-—–－~～至]\\s*'+num+')?\\s*(?:元?\\s*[/／]\\s*(?:天|日|小时|时|月|年)|[kK千万元](?:[/／]月)?)(?:\\s*[·•x×*]\\s*'+num+'薪)?)\\s*$','u');
    function nameOf(s){return s.replace(tail,'').trim();}
    function jobName(el){
        if(!el)return '';
        const tmp=el.cloneNode(true);
        for(const n of all(tmp,paySel+',.job-area,.job-tag,.job-status,.job-label,svg,style,script'))n.remove();
        return nameOf(txt(tmp));
    }
    // Render the visible pay label using its actual loaded fonts. Never infer a salary from glyph codes.
    function labelImage(el,raw){
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        const pieces=[];
        const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        for(let n=walker.nextNode();n;n=walker.nextNode()){
            if(!visible(n.parentElement))continue;
            const s=n.nodeValue.replace(/\s/g,'');
            if(!s)continue;
            const css=getComputedStyle(n.parentElement);
            pieces.push({s,font:css.fontWeight+' 32px '+css.fontFamily});
        }
        const value=raw.replace(/\s/g,'');
        let pos=pieces.map(p=>p.s).join('').lastIndexOf(value);
        if(pos<0)return '';
        const runs=[];let w=0,left=value.length;
        for(const p of pieces){
            if(pos>=p.s.length){pos-=p.s.length;continue;}
            if(!left)break;
            const s=p.s.slice(pos,pos+left);pos=0;left-=s.length;
            ctx.font=p.font;
            runs.push({s,font:p.font,x:w+2});w+=ctx.measureText(s).width;
        }
        if(w<1||w>1100||left)return '';
        canvas.width=Math.ceil(w+5);canvas.height=46;
        ctx.fillStyle='#b75323';ctx.textBaseline='middle';
        for(const p of runs){ctx.font=p.font;ctx.fillText(p.s,p.x,23);}
        return canvas.toDataURL('image/png');
    }
    function pay(root,heading){
        const node=get(root,'.job-salary,.salary')||get(root,paySel)||get(root,'.red');
        let raw=txt(node).match(tail)?.[0]||txt(heading).match(tail)?.[0]||txt(node);
        if(!raw)return {salary:'',payImage:''};
        const source=node&&txt(node).includes(raw)?node:heading;
        if(!special.test(raw))return {salary:raw.slice(0,40),payImage:''};
        for(const el of [source,heading])for(const key of ['aria-label','title','data-salary']){
            const v=el?.getAttribute(key)?.trim().match(tail)?.[0];
            if(v&&!special.test(v))return {salary:v,payImage:''};
        }
        let payImage='';
        try{if(source)payImage=labelImage(source,raw);}catch{}
        return {salary:payImage?'原页图片':'暂未识别',payImage};
    }
    const main=get(document,'.job-banner,.job-detail-header,.job-header,[data-detail]')||get(document,'.job-primary');
    const heading=main&&(get(main,'h1')||get(main,'.job-name,.job-title'));
    const title=jobName(heading);
    const company=pick(document,'.sider-company .company-info a,.sider-company .company-name,.company-info .name,.job-company-info .company-name,.job-sec.company-info h2 a,[data-detail] .company-name');
    const controls=all(document,'a,button,[role="button"],.btn-startchat,.start-chat-btn').filter(visible);
    const primary=e=>e.closest('.job-banner,.job-primary,.job-detail-header,.job-header,.job-op,.job-actions,.job-detail-box,[data-detail]')||e.matches('.btn-startchat,.start-chat-btn');
    const button=label=>controls.find(e=>primary(e)&&txt(e)===label);
    if(cmd==='scan'){
        if(document.fonts?.status==='loading'&&arg!=='now')return {state:'fonts'};
        let jobs=[],seen=new Set();
        function add(j){
            if(!j.url||!j.title||seen.has(j.url))return;
            seen.add(j.url);j.title=j.title.slice(0,125);j.company=j.company.slice(0,90);j.area=j.area.slice(0,70);j.desc=j.desc.slice(0,1500);jobs.push(j);
        }
        if(urlOf(page)&&title){
            add({url:urlOf(page),title,company,...pay(main,heading),area:pick(main,'.text-city,.job-area,.location-address,.info-primary p a'),desc:pick(document,'.job-sec-text,.job-detail-section .text,.job-detail .text'),prior:!!button('继续沟通')});
        }else{
            for(const a of all(document,'a[href*="/job_detail/"]')){
                if(!visible(a))continue;
                const c=a.closest('li.job-card-box,li.job-card-wrapper,.job-card-wrap,.job-list-item,li.job-card')||a.closest('.job-card-body,.job-primary,li,.job-card')||a.parentElement;
                const url=urlOf(a.getAttribute('href'));
                if(!url||!c||seen.has(url))continue;
                const label=get(c,'a.job-name,.job-name a,.job-title a')||get(c,'.job-name,.job-title')||get(c,'h3')||a;
                const name=jobName(label)||nameOf(a.getAttribute('title')||'');
                if(name==='查看更多信息'||name==='查看详情')continue;
                add({url,title:name,company:pick(c,'.company-name,.boss-name,.company-text h3,.company-info h3,.company-title'),...pay(c,label),area:pick(c,'.company-location,.job-area,.job-location,.job-area-wrapper,.area'),desc:txt(c),prior:txt(c).includes('继续沟通')});
            }
        }
        return {jobs:jobs.slice(0,200)};
    }
    const j=JSON.parse(arg);
    if(urlOf(page)!==j.url)return null;
    if(cmd==='verify'){
        if(button('继续沟通')||/沟通成功|已成功发起沟通|已向对方打招呼|打招呼成功|招呼已发送/.test(text))return {state:'ok'};
        return null;
    }
    if(!title||document.readyState==='loading')return null;
    if(!nameOf(j.title)||normalize(nameOf(j.title))!==normalize(title))return {state:'skip',message:'职位名不符，未点击。详情页为「'+title.slice(0,90)+'」'};
    if(button('继续沟通'))return {state:'prior'};
    if(/职位已关闭|职位已下线|该职位已停止招聘|职位已失效/.test(text))return {state:'closed'};
    const b=button('立即沟通');
    if(!b||b.disabled||b.getAttribute('aria-disabled')==='true'||b.classList.contains('disabled'))return null;
    if(cmd==='inspect')return {state:'ready'};
    if(cmd==='click'){
        b.scrollIntoView({block:'center',behavior:'instant'});
        const r=b.getBoundingClientRect(), top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(!top||!b.contains(top))return {state:'stop',message:'沟通按钮被遮挡，请先处理页面提示。'};
        b.click();return {state:'clicked'};
    }
}
