export const norm = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const amount = (x) => x.price + (x.tax || 0) + (x.condo || 0) + (x.annual || 0) / 12;
export const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL',
  minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
export const dateBR = s => s?.split('-').reverse().join('/') || 'sem leitura';
export const localDate = () => new Date(Date.now()-14400000).toISOString().slice(0,10);
export const fresh = (s,days,today=localDate()) => Boolean(s) && (Date.parse(today)-Date.parse(s))/86400000 <= days;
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
  const jobs = fresh(feed.jobs.checked,4,today)?feed.jobs.items.filter(x=>fresh(x.date,45,today)).map(x=>({...x,type:'vagas',checked:feed.jobs.checked})):[];
  const places=companies.map(x=>({...x,type:'empresas',checked:'2026-12-13'}));
  return {homes,jobs,places,all:[...homes,...jobs,...places]};
}
export function compare(a,b,c,duoCosts,houseCosts) {
  const first=amount(a)+duoCosts, second=amount(b)+duoCosts, shared=amount(c)+houseCosts;
  return {first,second,shared,delta:shared-first-second};
}
export const route = (x,business) => 'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+
  encodeURIComponent([x.street,x.zone,'Ariquemes RO'].filter(Boolean).join(', '))+
  '&destination='+encodeURIComponent(business.name+', '+business.street+', Ariquemes RO');

