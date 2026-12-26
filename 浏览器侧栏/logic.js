const words=s=>[...new Set(s.toLowerCase().split(/[\s,，、；;|]+/).filter(Boolean))];
function monthly(s){
    s=s.normalize('NFKC').replace(/[\s,]/g,'').toLowerCase();
    if(/天|小时|时薪|日薪|周|年薪|\/年|面议/.test(s))return null;
    const m=s.match(/^(\d+(?:\.\d+)?)([k千万元]?)(?:[-~至—](\d+(?:\.\d+)?)([k千万元]?))?/);
    if(!m)return null;
    const u=m[2]||m[4];
    const factor=({k:1,'千':1,'万':10,'元':0.001})[u]||(Number(m[1])>=1000?.001:0);
    return factor?Number(m[1])*factor:null;
}
function assess(j,p){
    const content=[j.title,j.company,j.area,j.desc].join(' ').toLowerCase();
    const keys=words(p.skills),hits=keys.filter(x=>content.includes(x));
    const area=words(p.city), ban=words(p.exclude).find(x=>content.includes(x)), sal=monthly(j.salary);
    let reason='';
    if(area.length&&!area.some(x=>j.area.toLowerCase().includes(x)))reason='城市不符或未知';
    else if(ban)reason='排除词 · '+ban;
    else if(+p.floor>0 && (sal===null||sal<+p.floor))reason=sal===null?'薪资未知':'薪资偏低';
    return {reason,hits,total:keys.length};
}
function greeting(j,p){
    const h=assess(j,p).hits;
    return '您好，我对'+(j.company?j.company+'的':'贵司的')+'「'+j.title+'」很感兴趣。'+
        (p.intro?p.intro.replace(/[。！!]+$/,'')+'。':'')+
        (h.length?'想了解一下岗位对 '+h.slice(0,3).join('、')+' 的具体要求，':'')+'方便聊聊吗？';
}
function csv(rows){
    const quote=s=>{s=String(s??'');if(/^\s*[=+\-@＝＋－＠]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
    return rows.map(row=>row.map(quote).join(',')).join('\r\n');
}
