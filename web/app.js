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
function formatDate(s){if(!s)return 'Не задана · демо';return s.split('-').reverse().join('.')}
function notify(text){const e=$('toast');e.textContent=text;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2800)}
function rateText(one,two){return '1 '+one+' = '+R.formatRatio(R.cross(book,one,two),6)+' '+two}
function symbolFor(c){return c.symbol}
function renderStatus(){const p=$('statusPill');p.classList.toggle('live',network==='updated');$('statusText').textContent=network==='updated'?'Котировки обновлены':network==='cached'?'Сохранённые курсы':network==='loading'?'Обновляем…':'Учебные курсы';$('rateDate').textContent=formatDate(book.date);$('marketDate').textContent=book.date?'Котировка от '+formatDate(book.date):'Демонстрационные данные';}
function renderMarket(){
  const list=$('marketList');list.replaceChildren();
  for(const key of ['USD','EUR','GBP','CNY','AED','TRY']){const c=currencies.get(key),src=book.entries[key];const card=document.createElement('div');card.className='market-item';const name=document.createElement('span');name.className='market-name';const icon=document.createElement('span');icon.className='market-icon';icon.textContent=c.symbol;name.append(icon,document.createTextNode(key));const v=document.createElement('strong');v.className='market-value';v.textContent=R.formatRatio(R.rubRate(src),4)+' ₽';const d=document.createElement('small');const change=R.delta(src);if(change!==null){d.className='market-delta '+(change>0n?'up':change<0n?'down':'');d.textContent=(change>0n?'+':'')+R.formatMinor(change,2)+'%';}else d.textContent=c.name;card.append(name,v,d);list.appendChild(card);}
}
function render(){
  const a=currencies.get(from.value),b=currencies.get(to.value);
  $('fromFull').textContent=a.name;$('toFull').textContent=b.name;$('fromSymbol').textContent=symbolFor(a);$('toSymbol').textContent=symbolFor(b);$('pair').textContent=a.code+' / '+b.code;$('summaryCurrency').textContent=b.code+' · '+b.name;
  $('pairRate').textContent=rateText(a.code,b.code);$('summaryRate').textContent=R.formatRatio(R.cross(book,a.code,b.code),6)+' '+b.code;$('inverseRate').textContent=R.formatRatio(R.cross(book,b.code,a.code),6)+' '+a.code;
  try{
    const parsed=R.parseAmount(amount.value), converted=R.convert(book,parsed,a.code,b.code,b.minor);
    currentResult=parsed.empty?'':R.formatMinor(converted,b.minor);$('result').textContent=parsed.empty?'—':currentResult;$('summaryResult').textContent=parsed.empty?'—':currentResult;$('inputHelp').textContent='Сумма до 999 999 999 999 999,999';$('inputHelp').classList.remove('error');amount.removeAttribute('aria-invalid');$('copy').disabled=parsed.empty;
  }catch(e){currentResult='';$('result').textContent='—';$('summaryResult').textContent='—';$('inputHelp').textContent=e.message;$('inputHelp').classList.add('error');amount.setAttribute('aria-invalid','true');$('copy').disabled=true}
  $('saveCalc').disabled=!currentResult;
  renderStatus();renderComparison();
}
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
