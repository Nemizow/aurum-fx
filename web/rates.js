/* Currency engine. All monetary conversion is rational BigInt arithmetic. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AurumRates=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const CURRENCIES=[
    ['USD','Доллар США','$',2,'США'],['EUR','Евро','€',2,'Европа'],['RUB','Российский рубль','₽',2,'Россия'],
    ['CNY','Китайский юань','¥',2,'Китай'],['GBP','Фунт стерлингов','£',2,'Великобритания'],['TRY','Турецкая лира','₺',2,'Турция'],
    ['AED','Дирхам ОАЭ','د',2,'ОАЭ'],['CHF','Швейцарский франк','Fr',2,'Швейцария'],['CAD','Канадский доллар','C$',2,'Канада'],
    ['JPY','Японская иена','¥',0,'Япония'],['AUD','Австралийский доллар','A$',2,'Австралия'],['INR','Индийская рупия','₹',2,'Индия'],
    ['SGD','Сингапурский доллар','S$',2,'Сингапур'],['HKD','Гонконгский доллар','H$',2,'Гонконг'],['KRW','Южнокорейская вона','₩',0,'Корея'],
    ['KZT','Казахстанский тенге','₸',2,'Казахстан'],['SAR','Саудовский риял','ر',2,'Саудовская Аравия'],['SEK','Шведская крона','kr',2,'Швеция'],
    ['NOK','Норвежская крона','kr',2,'Норвегия'],['THB','Тайский бат','฿',2,'Таиланд']
  ].map(([code,name,symbol,minor,country])=>({code,name,symbol,minor,country}));
  const SAMPLE={USD:'83.5',EUR:'96',RUB:'1',CNY:'11.8',GBP:'110',TRY:'1.98',AED:'22.75',CHF:'105',CAD:'60',JPY:'0.55',AUD:'54',INR:'0.94',SGD:'62',HKD:'10.6',KRW:'0.060',KZT:'0.16',SAR:'22.3',SEK:'8.7',NOK:'8.2',THB:'2.55'};
  const DEMO={date:null,kind:'demo',entries:Object.fromEntries(Object.entries(SAMPLE).map(([code,value])=>[code,{value,nominal:'1',previous:null}]))};
  const ten=n=>10n**BigInt(n);
  const fraction=s=>{
    s=String(s).trim(); const m=s.match(/^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/);
    if(!m)throw Error('Некорректное число');const decimal=m[3]||'', exp=Number(m[4]||0);
    if(!Number.isInteger(exp)||Math.abs(exp)>50||m[2].length+decimal.length>80)throw Error('Слишком большое число');
    let n=BigInt(m[2]+decimal)*(m[1]==='-'?-1n:1n),d=1n;const power=decimal.length-exp;if(power>=0)d=ten(power);else n*=ten(-power);return {n,d};
  };
  function parseAmount(raw){
    let s=String(raw).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
    if(s==='')return {n:0n,d:1n,empty:true};
    if(!/^\d{1,15}(?:\.\d{0,3})?$/.test(s))throw Error('Введите неотрицательную сумму: до 15 цифр и 3 знаков после запятой.');
    s=s.replace(/\.$/,'');return fraction(s);
  }
  function rubRate(entry,key='value'){
    if(!entry)throw Error('Нет курса');
    const v=fraction(entry[key]),n=fraction(entry.nominal);
    if(v.n<=0n||n.n<=0n)throw Error('Курс должен быть положительным');
    return {n:v.n*n.d,d:v.d*n.n}
  }
  function cross(book,from,to,key='value'){
    const a=rubRate(book.entries[from],key),b=rubRate(book.entries[to],key);
    return {n:a.n*b.d,d:a.d*b.n}
  }
  function roundRatio(n,d,digits){
    if(d<=0n)throw Error('Недопустимый знаменатель'); const sign=n<0n?-1n:1n;const x=(n<0n?-n:n)*ten(digits);
    return sign*((x*2n+d)/(2n*d));
  }
  function convert(book,amount,from,to,digits=2){
    const p=typeof amount==='string'?parseAmount(amount):amount,rate=cross(book,from,to);
    return roundRatio(p.n*rate.n,p.d*rate.d,digits);
  }
  function formatMinor(minor,digits=2,trim=false){
    const sign=minor<0n?'-':'', abs=minor<0n?-minor:minor, scale=ten(digits);
    const whole=(abs/scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');
    let dec=digits?(abs%scale).toString().padStart(digits,'0'):'';if(trim)dec=dec.replace(/0+$/,'');
    return sign+whole+(dec?','+dec:'');
  }
  function formatRatio(r,digits=6){return formatMinor(roundRatio(r.n,r.d,digits),digits,true)}
  function fromApi(data){
    if(!data||typeof data.Date!=='string'||!/^\d{4}-\d{2}-\d{2}/.test(data.Date)||!data.Valute)throw Error('Ответ не содержит дату и валюты.');
    const entries={RUB:{value:'1',nominal:'1',previous:'1'}};
    for(const c of CURRENCIES){if(c.code==='RUB')continue;const q=data.Valute[c.code];if(!q)throw Error('Нет курса '+c.code);const e={value:String(q.Value),nominal:String(q.Nominal),previous:q.Previous==null?null:String(q.Previous)};rubRate(e);if(e.previous!=null)rubRate(e,'previous');entries[c.code]=e;}
    return {date:data.Date.slice(0,10),kind:'source',entries};
  }
  function checkBook(book){if(!book||book.kind!=='source'||!/^\d{4}-\d{2}-\d{2}$/.test(book.date||''))return false;try{for(const c of CURRENCIES)rubRate(book.entries[c.code]);return true}catch{return false}}
  function delta(entry){if(!entry?.previous)return null;const p=fraction(entry.previous),v=fraction(entry.value);return roundRatio((v.n*p.d-p.n*v.d)*100n,v.d*p.n,2)}
  return Object.freeze({CURRENCIES,DEMO,parseAmount,rubRate,cross,roundRatio,convert,formatMinor,formatRatio,fromApi,checkBook,delta});
});
