'use strict';
const R=AurumRates, $=id=>document.getElementById(id);
const currencies=new Map(R.CURRENCIES.map(c=>[c.code,c]));
let book=R.DEMO, network='demo', currentResult='', lastRefresh=0, toastTimer;
let history=[];try{const saved=JSON.parse(localStorage.getItem('aurum-history-v1')||'[]');if(Array.isArray(saved))history=saved.filter(x=>x&&typeof x.input==='string'&&typeof x.result==='string'&&typeof x.pair==='string'&&typeof x.date==='string').slice(0,12)}catch{}
const cacheKey='aurum-rate-cache-v1';
try{const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');if(R.checkBook(cached)){book=cached;network='cached';}}catch{}
const from=$('from'),to=$('to'),amount=$('amount');
for(const c of R.CURRENCIES){for(const node of [from,to]){const opt=document.createElement('option');opt.value=c.code;opt.textContent=c.code;opt.title=c.name;opt.setAttribute('aria-label',c.code+' — '+c.name);node.appendChild(opt);}}
from.value='USD';to.value='AED';
const pickers=new Map();
function makeFlag(code){const flag=document.createElement('span');flag.className='flag flag-'+code;flag.setAttribute('aria-hidden','true');return flag}
function currencyMatch(c,q){const t=q.trim().toLocaleLowerCase('ru');return !t||[c.code,c.name,c.country,c.symbol].some(v=>v.toLocaleLowerCase('ru').includes(t))}
function setupPicker(id,label){
  const select=$(id),wrap=$(id+'Picker');
  const trigger=document.createElement('button');trigger.type='button';trigger.id=id+'Trigger';trigger.className='currency-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',id+'Options');
  const menu=document.createElement('div');menu.className='currency-menu hidden';menu.setAttribute('aria-label',label);
  const title=document.createElement('div');title.className='menu-title-row';const titleName=document.createElement('span');titleName.textContent='Выбор валюты';const titleCount=document.createElement('span');titleCount.textContent='20 ВАЛЮТ';title.append(titleName,titleCount);
  const searchWrap=document.createElement('label');searchWrap.className='currency-search-wrap';const searchIcon=document.createElement('span');searchIcon.setAttribute('aria-hidden','true');searchIcon.textContent='⌕';searchIcon.style.fontSize='20px';const search=document.createElement('input');search.type='search';search.id=id+'Search';search.placeholder='Поиск: доллар, USD, евро…';search.setAttribute('aria-label','Поиск валюты');search.setAttribute('role','combobox');search.setAttribute('aria-autocomplete','list');search.setAttribute('aria-expanded','false');search.setAttribute('aria-controls',id+'Options');search.autocomplete='off';searchWrap.append(searchIcon,search);
  const list=document.createElement('div');list.id=id+'Options';list.className='currency-options';list.setAttribute('role','listbox');list.setAttribute('aria-label',label);
  const footer=document.createElement('div');footer.className='picker-footer';const footer1=document.createElement('span'),footer2=document.createElement('span');footer1.textContent='НАВИГАЦИЯ ↑ ↓';footer2.textContent='ENTER · ВЫБРАТЬ';footer.append(footer1,footer2);
  menu.append(title,searchWrap,list,footer);wrap.append(trigger,menu);
  let rows=[],activeIndex=-1;
  function paintTrigger(){
    const c=currencies.get(select.value);trigger.replaceChildren(makeFlag(c.code));const code=document.createElement('span');code.className='currency-code';code.textContent=c.code;const arrow=document.createElement('span');arrow.className='select-arrow';arrow.setAttribute('aria-hidden','true');trigger.append(code,arrow);trigger.setAttribute('aria-label',label+': '+c.code+' — '+c.name);
  }
  function markActive(i,scroll=true){
    activeIndex=Math.max(0,Math.min(rows.length-1,i));rows.forEach((v,j)=>v.classList.toggle('active',j===activeIndex));
    if(rows.length){search.setAttribute('aria-activedescendant',rows[activeIndex].id);if(scroll)rows[activeIndex].scrollIntoView({block:'nearest'});}else search.removeAttribute('aria-activedescendant');
  }
  function listOptions(){
    rows=[];list.replaceChildren();let filtered=R.CURRENCIES.filter(c=>currencyMatch(c,search.value));
    if(!filtered.length){const empty=document.createElement('div');empty.className='currency-empty';empty.textContent='Валюты не найдены';list.append(empty);activeIndex=-1;search.removeAttribute('aria-activedescendant');return;}
    for(const c of filtered){
      const row=document.createElement('button');row.id=id+'Option'+c.code;row.type='button';row.className='currency-option';row.setAttribute('role','option');row.setAttribute('aria-selected',String(c.code===select.value));row.setAttribute('aria-label',c.code+' — '+c.name);row.dataset.code=c.code;
      const meta=document.createElement('span');meta.className='option-meta';const name=document.createElement('b');name.textContent=c.name;const country=document.createElement('small');country.textContent=c.country;meta.append(name,country);const code=document.createElement('span');code.className='option-code';code.textContent=c.code;const tick=document.createElement('span');tick.className='option-tick';tick.textContent='✓';row.append(makeFlag(c.code),meta,code,tick);row.addEventListener('click',()=>choose(c.code));list.append(row);rows.push(row);
    }
    const selected=rows.findIndex(x=>x.dataset.code===select.value);markActive(selected===-1?0:selected,false);
  }
  function close(focus=false){if(menu.classList.contains('hidden'))return;menu.classList.add('hidden');trigger.setAttribute('aria-expanded','false');search.setAttribute('aria-expanded','false');search.removeAttribute('aria-activedescendant');if(focus)trigger.focus()}
  function choose(code){select.value=code;select.dispatchEvent(new Event('change',{bubbles:true}));close(true)}
  function open(){for(const p of pickers.values())if(p.trigger!==trigger)p.close();search.value='';menu.classList.remove('hidden');trigger.setAttribute('aria-expanded','true');search.setAttribute('aria-expanded','true');const bounds=trigger.getBoundingClientRect();menu.classList.toggle('open-up',innerHeight-bounds.bottom<Math.min(420,menu.offsetHeight+12)&&bounds.top>innerHeight-bounds.bottom);listOptions();search.focus({preventScroll:true});if(activeIndex>=0&&rows[activeIndex])rows[activeIndex].scrollIntoView({block:'nearest'});}
  trigger.addEventListener('click',()=>menu.classList.contains('hidden')?open():close(true));
  trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open()}});
  search.addEventListener('input',listOptions);
  search.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(rows.length)markActive(activeIndex+(e.key==='ArrowDown'?1:-1))}else if(e.key==='Enter'){e.preventDefault();if(rows[activeIndex])choose(rows[activeIndex].dataset.code)}else if(e.key==='Tab'){close(false)}});
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true)}});
  document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))close(false)});
  const picker={trigger,paintTrigger,close};pickers.set(id,picker);paintTrigger();
  return picker;
}
setupPicker('from','Исходная валюта');setupPicker('to','Целевая валюта');

function formatDate(s){if(!s)return 'Не задана · демо';return s.split('-').reverse().join('.')}
function notify(text){const e=$('toast');e.textContent=text;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2800)}
function rateText(one,two){return '1 '+one+' = '+R.formatRatio(R.cross(book,one,two),6)+' '+two}
function symbolFor(c){return c.symbol}
function dailyCrossChange(a,b){try{const now=R.cross(book,a,b),prev=R.cross(book,a,b,'previous');return R.roundRatio((now.n*prev.d-prev.n*now.d)*100n,now.d*prev.n,2)}catch{return null}}
function changeLabel(value){return value===null?'—':(value>0n?'+':'')+R.formatMinor(value,2)+'%'}
function renderStatus(){const p=$('statusPill');p.classList.toggle('live',network==='updated');$('statusText').textContent=network==='updated'?'Котировки обновлены':network==='cached'?'Сохранённые курсы':network==='loading'?'Обновляем…':'Демо-котировки';$('rateDate').textContent=formatDate(book.date);$('marketDate').textContent=book.date?'Котировка от '+formatDate(book.date):'Демонстрационные данные';}
function renderMarket(){
  const list=$('marketList');list.replaceChildren();
  for(const key of ['USD','EUR','GBP','CNY','AED','TRY']){const c=currencies.get(key),src=book.entries[key];const card=document.createElement('div');card.className='market-item';const name=document.createElement('span');name.className='market-name';const icon=makeFlag(key);name.append(icon,document.createTextNode(key));const v=document.createElement('strong');v.className='market-value';v.textContent=R.formatRatio(R.rubRate(src),4)+' ₽';const d=document.createElement('small');const change=R.delta(src);if(change!==null){d.className='market-delta '+(change>0n?'up':change<0n?'down':'');d.textContent=(change>0n?'+':'')+R.formatMinor(change,2)+'%';}else d.textContent=c.name;card.append(name,v,d);list.appendChild(card);}
  renderRadar();
}
function render(){
  const a=currencies.get(from.value),b=currencies.get(to.value);
  $('fromFull').textContent=a.name;$('toFull').textContent=b.name;$('fromSymbol').textContent=symbolFor(a);$('toSymbol').textContent=symbolFor(b);$('pair').textContent=a.code+' / '+b.code;$('summaryCurrency').textContent=b.code+' · '+b.name;for(const p of pickers.values())p.paintTrigger();const pairDelta=dailyCrossChange(a.code,b.code);$('pairDelta').textContent=changeLabel(pairDelta);$('pairDelta').style.color=pairDelta===null?'':pairDelta>0n?'#91ffb4':pairDelta<0n?'#ffb092':'';
  $('pairRate').textContent=rateText(a.code,b.code);$('summaryRate').textContent=R.formatRatio(R.cross(book,a.code,b.code),6)+' '+b.code;$('inverseRate').textContent=R.formatRatio(R.cross(book,b.code,a.code),6)+' '+a.code;
  try{
    const parsed=R.parseAmount(amount.value), converted=R.convert(book,parsed,a.code,b.code,b.minor);
    currentResult=parsed.empty?'':R.formatMinor(converted,b.minor);$('result').textContent=parsed.empty?'—':currentResult;$('summaryResult').textContent=parsed.empty?'—':currentResult;$('inputHelp').textContent='Сумма до 999 999 999 999 999,999';$('inputHelp').classList.remove('error');amount.removeAttribute('aria-invalid');$('copy').disabled=parsed.empty;
  }catch(e){currentResult='';$('result').textContent='—';$('summaryResult').textContent='—';$('inputHelp').textContent=e.message;$('inputHelp').classList.add('error');amount.setAttribute('aria-invalid','true');$('copy').disabled=true}
  $('saveCalc').disabled=!currentResult;
  renderStatus();renderComparison();
}
function renderRadar(){
  const target=$('radarList');if(!target)return;target.replaceChildren();const filter=$('radarSearch').value;const filtered=R.CURRENCIES.filter(c=>currencyMatch(c,filter));
  if(!filtered.length){const empty=document.createElement('div');empty.className='radar-empty';empty.textContent='Нет подходящих валют';target.append(empty);return}
  for(const c of filtered){const row=document.createElement('button');row.type='button';row.className='radar-row';row.setAttribute('aria-label','Выбрать '+c.code+' — '+c.name+' как целевую валюту');const nm=document.createElement('span');nm.className='radar-name';const name=document.createElement('span');const code=document.createElement('b');code.textContent=c.code;const desc=document.createElement('small');desc.textContent=c.name;name.append(code,desc);nm.append(makeFlag(c.code),name);const val=document.createElement('span');val.textContent=R.formatRatio(R.rubRate(book.entries[c.code]),4)+' ₽';const change=R.delta(book.entries[c.code]);const trend=document.createElement('span');trend.textContent=changeLabel(change);trend.className=change>0n?'pos':change<0n?'neg':'';row.append(nm,val,trend);row.addEventListener('click',()=>{to.value=c.code;render();notify(c.code+' выбрана как целевая валюта');$('fromPicker').scrollIntoView({block:'center',behavior:'smooth'})});target.append(row)}
}
$('openRadar').addEventListener('click',()=>{const open=$('radar').classList.toggle('hidden')===false;$('openRadar').setAttribute('aria-expanded',String(open));if(open){renderRadar();$('radarSearch').focus({preventScroll:true})}});
$('radarSearch').addEventListener('input',renderRadar);
function renderComparison(){
  const list=$('comparisonList');list.replaceChildren();
  for(const key of ['USD','EUR','AED','CHF','CNY'].filter(k=>k!==from.value).concat(['RUB']).filter((k,i,a)=>a.indexOf(k)===i&&k!==from.value).slice(0,5)){
    const c=currencies.get(key),row=document.createElement('div');row.className='compare-row';
    const name=document.createElement('span');name.textContent=c.code+' · '+c.name;const v=document.createElement('strong');
    try{const parsed=R.parseAmount(amount.value);v.textContent=parsed.empty?'—':R.formatMinor(R.convert(book,parsed,from.value,key,c.minor),c.minor)+' '+c.code}catch{v.textContent='—'}
    row.append(name,v);list.appendChild(row);
  }
}
function persistHistory(){try{localStorage.setItem('aurum-history-v1',JSON.stringify(history))}catch{}}
function renderHistory(){const el=$('historyList');el.replaceChildren();if(!history.length){const empty=document.createElement('div');empty.textContent='Пока нет сохранённых расчётов.';empty.className='history-empty';el.append(empty)}for(const record of history.slice(0,5)){const row=document.createElement('div');row.className='history-row';const info=document.createElement('div'),label=document.createElement('strong'),meta=document.createElement('small'),result=document.createElement('strong');label.textContent=record.pair;meta.textContent=record.input+' · '+record.date;result.textContent=record.result;info.append(label,meta);row.append(info,result);el.append(row)}$('exportHistory').disabled=!history.length;$('clearHistory').disabled=!history.length}
$('saveCalc').addEventListener('click',()=>{if(!currentResult)return;const data={pair:from.value+' → '+to.value,input:amount.value+' '+from.value,result:currentResult+' '+to.value,date:book.date?formatDate(book.date):'Демо'};history.unshift(data);history=history.slice(0,12);persistHistory();renderHistory();notify('Расчёт сохранён')});
$('clearHistory').addEventListener('click',()=>{history=[];persistHistory();renderHistory();notify('История очищена')});
$('exportHistory').addEventListener('click',()=>{const csv='﻿Пара;Исходная сумма;Получаемая сумма;Дата котировки\r\n'+history.map(x=>[x.pair,x.input,x.result,x.date].map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='AURUM_FX_расчёты.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('История выгружена')});
function selectPreset(raw){const normalized=raw.replace(/\s/g,'');document.querySelectorAll('[data-amount]').forEach(x=>x.classList.toggle('selected',x.dataset.amount===normalized))}
function onAmount(){selectPreset(amount.value);render()}
amount.addEventListener('input',onAmount);amount.addEventListener('blur',()=>{try{const p=R.parseAmount(amount.value);if(!p.empty){const digits=amount.value.includes(',')?amount.value.split(',')[1].length:amount.value.includes('.')?amount.value.split('.')[1].length:0;const m=R.roundRatio(p.n,p.d,Math.min(digits,3));amount.value=R.formatMinor(m,Math.min(digits,3),false);}}catch{}});
from.addEventListener('change',render);to.addEventListener('change',render);
document.querySelectorAll('[data-amount]').forEach(b=>b.addEventListener('click',()=>{amount.value=R.formatMinor(BigInt(b.dataset.amount),0);onAmount()}));
$('swap').addEventListener('click',()=>{const old=from.value;from.value=to.value;to.value=old;render();notify('Валюты поменялись местами')});
$('copy').addEventListener('click',async()=>{if(!currentResult)return;const value=currentResult+' '+to.value;try{await navigator.clipboard.writeText(value);}catch{const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();const copied=document.execCommand('copy');t.remove();if(!copied){notify('Не удалось скопировать. Выделите сумму вручную.');return}}notify('Результат скопирован')});
function setPage(){const pg=location.hash==='#about'?'about':'converter';$('about').classList.toggle('hidden',pg!=='about');$('converter').classList.toggle('hidden',pg!=='converter');$('breadcrumb').textContent=pg==='about'?'Об авторах':'Терминал';document.querySelectorAll('[data-page]').forEach(a=>{const on=a.dataset.page===pg;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});window.scrollTo({top:0,behavior:'instant'})}
window.addEventListener('hashchange',setPage);
async function refresh(manual=true){
  if(Date.now()-lastRefresh<1500||$('refresh').disabled)return; lastRefresh=Date.now(); const prior=network;network='loading';renderStatus();$('refresh').disabled=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  try{const response=await fetch('https://www.cbr-xml-daily.ru/daily_json.js',{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error('Нет ответа');const fresh=R.fromApi(await response.json());book=fresh;network='updated';try{localStorage.setItem(cacheKey,JSON.stringify(book))}catch{};if(manual)notify('Курсы обновлены: '+formatDate(book.date));}
  catch(error){network=book.kind==='source'?'cached':'demo';if(manual)notify(book.kind==='source'?'Нет связи. Используем данные от '+formatDate(book.date):'Нет связи. Используем учебные курсы.');}
  finally{clearTimeout(timeout);$('refresh').disabled=false;render();renderMarket();}
}
$('refresh').addEventListener('click',()=>refresh(true));
setPage();render();renderMarket();renderHistory();refresh(false);
