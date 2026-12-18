export const norm = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const amount = (x) => x.price + (x.tax || 0) + (x.condo || 0) + (x.annual || 0) / 12;
export const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',
  minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
export const dateBR = s => s?.split('-').reverse().join('/') || 'sem leitura';
export const localDate = () => new Date(Date.now()-14400000).toISOString().slice(0,10);
export const fresh = (s,days,today=localDate()) => {
  const elapsed=(Date.parse(today)-Date.parse(s))/86400000;
  return Boolean(s)&&elapsed>=0&&elapsed<=days;
};
export const jobSources=['jobs','agencia','contratado','sine'];
export function combineJobs(feed,today=localDate()){
  const items=new Map();
  for(const name of jobSources){
    const block=feed[name];
    if(!block||!fresh(block.checked,4,today))continue;
    for(const x of block.items){
      if(!fresh(x.date,45,today)||x.until&&x.until<today)continue;
      const key=x.key||x.id;
      const prev=items.get(key);
      const via={name:x.source||'123Vagas',url:x.url,checked:block.checked,date:x.date};
      if(!prev){
        items.set(key,{...x,type:'vagas',source:via.name,checked:block.checked,via:[via],aliases:[]});
        continue;
      }
      if(!prev.via.some(v=>v.url===x.url))prev.via.push(via);
      prev.aliases.push(x.id);
      if(!prev.contract||prev.contract==='Não informado')prev.contract=x.contract;
      if(x.salary){prev.salary=x.salary;prev.salarySource=via.name}
      if(x.mode)prev.mode=x.mode;
      if(x.date>prev.date)prev.date=x.date;
    }
  }
  return [...items.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
export function matchHome(x,{max='',min='',kind='',rooms='',share='',people=1}){
  const minimum=rooms===''?Math.min(people,3):Number(rooms);
  return (!max||x.price<=Number(max))&&(!min||x.price>=Number(min))&&
    (!kind||kind===x.kind)&&x.rooms>=minimum&&(!share||amount(x)/people<=Number(share));
}
export function matchJob(x,{group,contract,age,mode,pay,source,experience},today=localDate()){
  return (!group||x.group===group)&&(!contract||x.contract===contract)&&
    (!age||fresh(x.date,Number(age)-1,today))&&(!mode||(x.mode||'unknown')===mode)&&
    (!pay||Boolean(x.salary))&&(!source||x.via.some(v=>v.name===source))&&
    (!experience||(experience==='none'?x.experience==='Sem experiência exigida':
      experience==='required'?Boolean(x.experience&&x.experience!=='Sem experiência exigida'):!x.experience));
}
export function listIds(ids) {
  return new Set(ids.filter(id=>/^[a-z0-9-]{1,40}$/.test(id)).slice(0,100));
}
export const listHash = ids => '#lista?ids='+[...listIds([...ids])].join(',');
export function catalogue(feed,manual,companies,zones,today=localDate()) {
  const homes=[];
  const links=new Set();
  for(const [block,checked,age] of [[manual,manual.reviewed,30],...[feed.ad,feed.casas,feed.apartamentos].map(x=>[x,x.checked,6])]){
    if(!fresh(checked,age,today)) continue;
    for(const x of block.items) {
      if(x.urls.some(a=>links.has(a))) continue;
      x.urls.forEach(a=>links.add(a));
      homes.push({...x,kind:x.kind||'Casa',type:'moradia',checked,pos:zones[norm(x.zone)]});
    }
  }
  const jobs=combineJobs(feed,today);
  const places=companies.map(x=>({...x,type:'empresas',checked:x.checked||'2026-12-13'}));
  return {homes,jobs,places,all:[...homes,...jobs,...places]};
}
export function compare(a,b,c,duoCosts,houseCosts) {
  const first=amount(a)+duoCosts, second=amount(b)+duoCosts, shared=amount(c)+houseCosts;
  return {first,second,shared,delta:shared-first-second};
}
export const route = (x,business) => 'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+
  encodeURIComponent([x.street,x.zone,'Ariquemes RO'].filter(Boolean).join(', '))+
  '&destination='+encodeURIComponent(business.name+', '+business.street+', Ariquemes RO');

