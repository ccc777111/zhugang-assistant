(async()=>{
const results=[];
function assert(t,label){if(!t)throw Error(label);results.push('PASS '+label);}
try{
await boot;await wait(600);await host('testshot');
assert(monthly('15-25K·13薪')===15&&monthly('1.5-2万')===15&&monthly('6500-8500元/月')===6.5&&monthly('200元/天')===null&&monthly('面议')===null,'salary');
assert(csv([['=fake','a"b']])==='"\'=fake","a""b"','csv');
await scan();await scan();
assert(mock.jobs[1].title==='产品开发实习生'&&mock.jobs[1].salary==='200-350元/天','nested day rate');
const old={title:'Java开发实习生-引擎架构 \ue031\ue032\ue033-\ue034\ue035\ue036元/天',salary:'见原页'};
repair(old);assert(old.title==='Java开发实习生-引擎架构'&&old.salary==='请重新读取','legacy title repair');
assert(mock.jobs.length===4&&groups().todo.length===3&&groups().hiddenTab.length===1,'scan/dedupe/exclude');
mock.prefs.city='上海';mock.prefs.floor='15';assert(groups().todo.length===1,'city and pay');
mock.prefs.floor='16';assert(groups().todo.length===0,'floor');mock.prefs.city=mock.prefs.floor='';
assert(greeting(mock.jobs[0],mock.prefs).includes('SQL'.toLowerCase()),'greeting');
$('all').click();await wait(240);await host('testshot');$('preview').click();assert($('modal').open,'confirm');$('cancel').click();
assert(!busy&&groups().history.length===0,'no click on cancel');
await $('go').onclick();await wait(300);await host('testshot');
assert(groups().history.filter(x=>x.j.status==='模拟成功').length===3,'batch '+$('note').textContent);
await $('export').onclick();
await host('list');await scan();assert(groups().history.length===3&&groups().todo.length===0,'no resend');
await host('detail',mock.jobs[0].url);await wait(400);
assert((await check(mock.jobs[0],'inspect',2000))?.state==='ready','detail');
assert((await check({...mock.jobs[0],title:'错误'},'inspect',1000))?.state==='skip','job mismatch');
resetMock();await host('list');await scan();$('all').click();
const run=runBatch(groups().todo.map(x=>x.j));$('stop').click();await run;
assert(!groups().history.length,'stop');
mock.jobs[0].title='另一个职位';
await $('go').onclick();
assert(mock.jobs[0].status==='已跳过'&&mock.jobs.filter(j=>j.status==='模拟成功').length===2,'skip mismatch and continue');
await host('save',JSON.stringify(mock));assert(JSON.parse(await host('load')).jobs.length===4,'storage');
}catch(e){results.push('FAIL '+e.message+' '+e.stack);}
await host('done',results.join('\n'));
})();
