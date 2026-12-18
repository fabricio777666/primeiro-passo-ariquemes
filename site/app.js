import {icon,facade} from './icons.js?v=3';
import {catalogue,norm,amount,money,dateBR,fresh,compare,route,listIds,listHash,matchJob,matchHome,jobSources} from './model.js?v=3';
import {showMap,focusMarker} from './map.js?v=3';

const $=id=>document.getElementById(id);
const small=matchMedia('(max-width:860px)');
const tabs={
  moradia:{title:'Encontre seu lugar <br>em Ariquemes.',intro:'Compare aluguéis, descubra vagas e veja o que fica perto do trabalho.',heading:'Imóveis para alugar',term:'Busque por bairro ou rua'},
  vagas:{title:'Trabalho em <br>Ariquemes.',intro:'Encontre vagas por área e tipo de trabalho. Veja os requisitos e prepare seu currículo.',heading:'Anúncios de emprego',term:'Busque por cargo ou empresa'},
  empresas:{title:'Quem trabalha <br>perto de você?',intro:'Encontre empresas de informática, games e eletrônicos em Ariquemes. Consulte cada uma sobre contratações.',heading:'Empresas da cidade',term:'Busque por empresa ou rua'},
  salvos:{title:'Suas escolhas <br>em um só lugar.',intro:'Os favoritos ficam neste navegador. Filtre as opções e compartilhe a lista com seus amigos.',heading:'Seus favoritos',term:'Buscar nos favoritos'},
  lista:{title:'Uma lista <br>para você.',intro:'Veja a seleção compartilhada. Toque no coração para guardar o que gostar nos seus favoritos.',heading:'Lista compartilhada',term:'Buscar na lista'}
};
const types={moradia:'Moradia',vagas:'Vagas',empresas:'Empresas'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,title,style='btn border',id='')=>'<button type="button" data-action="'+action+'" data-id="'+esc(id)+'" class="'+style+'">'+title+'</button>';
const link=(url,title,cls='')=>/^https:\/\//i.test(url)?'<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+title+icon('external')+'</a>':'';
const select=(id,name,values)=>'<label class="input">'+name+'<select id="'+id+'">'+options(values)+'</select></label>';
const input=(id,name,placeholder='0,00')=>'<label class="input">'+name+'<input type="number" min="0" step="0.01" inputmode="decimal" placeholder="'+placeholder+'" id="'+id+'"></label>';
const options=values=>values.map(([v,label])=>'<option value="'+esc(v)+'">'+esc(label)+'</option>').join('');
const section=html=>'<div class="sectionBtns">'+html+'</div>';
const line=(name,value,cls='')=>'<div class="line '+cls+'"><span>'+name+'</span><strong>'+value+'</strong></div>';
const spec=(ic,text)=>'<span>'+icon(ic)+esc(text)+'</span>';
const beds=x=>x.rooms+(x.rooms===1?' quarto':' quartos');
const get=id=>db.all.find(x=>x.id===id||x.aliases?.includes(id));
const resolveIds=ids=>new Set([...ids].map(id=>get(id)?.id||id));
const distinct=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(x=>[x,x]);
const portals={
  sine:['Emprego Certo','https://rondoniasocial.ro.gov.br/empregocerto/vagas'],
  jobs:['123Vagas','https://www.123vagas.com.br/vagas/ariquemes-ro'],
  agencia:['Agência Sertão','https://agenciasertao.com/empregos/ariquemes-ro'],
  contratado:['ContratadoAKI','https://contratadoaki.com.br/ro/ariquemes/']
};
const filterFields={
  vagas:{fonte:'source',area:'people',tipo:'limit',experiencia:'experience',dias:'age',modalidade:'mode',salario:'pay',ordem:'order'},
  moradia:{pessoas:'people',teto:'limit',quartos:'rooms',parte:'shareCap',tipo:'kind',minimo:'minRent',ordem:'order'}
};
function searchHash(){
  const params=new URLSearchParams();
  for(const [name,id] of Object.entries(filterFields[tab]||{})){
    const element=$(id);
    if(element.selectedIndex>0)params.set(name,element.value);
  }
  return '#'+tab+(params.size?'?'+params:'');
}
const readNumber=id=>Math.max(0,Math.min(1e7,Number($(id)?.value)||0));
const caps=s=>s===s.toUpperCase()?s[0]+s.slice(1).toLocaleLowerCase('pt-BR').replace(/\b(?:ro|ti|rh|pcd|cn[h]|pj|clt)\b/g,t=>t.toUpperCase()):s;
const mlink=x=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(
  (x.type==='moradia'?[x.street,x.zone]:[x.name,x.street]).filter(Boolean).join(', ')+', Ariquemes RO');
const dbKey='primeiro-passo:ariquemes:salvos:v1';
let db,feed,manual,tab,displayed=[],limit=12,people=1,mapOpen=!small.matches,toastTimer;
const modal=$('detail'),container=$('content');
let saved=new Set(),sharedList=null;
try{saved=new Set(JSON.parse(localStorage.getItem(dbKey)||'[]'))}catch{}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);

async function start(){
  const read=async key=>{
    const r=await fetch('./data/'+key+'.json',{cache:'no-cache'});
    if(!r.ok)throw new Error('Falha nos dados');
    return r.json();
  };
  const [f,m,places,zones]=await Promise.all(['feed','curadoria','empresas','bairros'].map(read));
  feed=f;manual=m;db=catalogue(f,m,places,zones);
  saved=resolveIds(saved);
  window.addEventListener('hashchange',navigate);
  updateHeart();
  navigate();
}
function navigate(){
  const [target,id]=location.hash.slice(1).split('?')[0].split('/');
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const incoming=target==='lista'?resolveIds(listIds((params.get('ids')||'').split(','))):null;
  const next=incoming?'salvos':Object.hasOwn(tabs,target)?target:'moradia';
  if(next!==tab||(incoming&&listHash(incoming))!==(sharedList&&listHash(sharedList))||
      (!id&&filterFields[target]&&target===tab&&location.hash!==searchHash())){
    sharedList=incoming;
    tab=next;
    for(const a of document.querySelectorAll('[data-tab]')){
      if(!sharedList&&a.dataset.tab===tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    }
    const view=sharedList?tabs.lista:tabs[tab];
    $('title').innerHTML=view.title;
    $('intro').textContent=view.intro;
    $('heading').textContent=view.heading;
    document.title=(types[tab]?types[tab]+' em Ariquemes':view.heading)+' • Primeiro Passo';
    $('term').placeholder=view.term;
    $('term').setAttribute('aria-label',view.term);
    document.body.dataset.page=tab;
    setupFilters();
    const fields=filterFields[tab]||{};
    for(const [name,control] of Object.entries(fields)){
      const value=params.get(name),element=$(control);
      if(value&&[...element.options].some(o=>o.value===value))element.value=value;
    }
    filter();
    window.scrollTo(0,0);
  }
  const entry=get(id);
  if(target==='simular')simulate();
  else if(entry)openItem(entry);
  else if(id&&Object.hasOwn(tabs,target))show('<h2 id="dTitle">Este link ficou antigo</h2><p>O anúncio saiu da seleção. Confira as opções da lista ou tente a fonte original.</p>');
  else if(modal.open)modal.close();
}
function setupFilters(){
  $('term').value='';
  const home=tab==='moradia', jobs=tab==='vagas', places=tab==='empresas';
  const list=jobs?db.jobs:db.places;
  const groupNames=[...new Set(list.map(x=>x.group))].sort();
  $('people').innerHTML=options(home?[['1','Só eu'],['2','2 pessoas'],['3','3 pessoas'],['4','4 pessoas']]:
    tab==='salvos'?[['','Todas as seções'],...Object.entries(types)]:[['','Todas as áreas'],...groupNames.map(g=>[g,g])]);
  $('people').setAttribute('aria-label',home?'Dividir entre quantas pessoas':'Categoria');
  $('fieldIcon').innerHTML=icon(home?'users':jobs?'work':'store');
  $('limit').innerHTML=options(home?[['','Aluguel total'],...[600,700,800,900,1000,1200,1400,1500,1800,2000,2300,2500,3000,4000,5000,7000].map(n=>[n,'Até '+money(n)])]:
    jobs?[['','Tipo de vaga'],...distinct(db.jobs.map(x=>x.contract))]:
    places?[['','Todo contato'],['whatsapp','WhatsApp'],['phone','Telefone'],['site','Site da empresa']]:sharedList?[['','Ordem da lista'],['alpha','Ordem alfabética']]:[['','Qualquer ordem'],['new','Últimos salvos']]);
  $('limit').setAttribute('aria-label',home?'Aluguel máximo total':jobs?'Tipo de vaga':places?'Canal de contato':'Ordem dos favoritos');
  $('priceIcon').innerHTML=icon(home?'wallet':jobs?'clock':places?'external':'sort');
  $('order').innerHTML=options(home?[['main','Destaques'],['low','Menor custo'],['high','Maior custo'],['rooms','Mais quartos']]:
    jobs?[['date','Mais recentes'],['due','Prazo mais próximo'],['salary','Maior salário inicial'],['alpha','Por empresa']]:[['main','Destaques'],['alpha','Ordem alfabética']]);
  $('order').parentElement.hidden=tab==='salvos';
  $('mapToggle').hidden=!home&&!places;
  $('refine').hidden=!home&&!jobs;
  $('refine').setAttribute('aria-expanded','false');
  $('jobShortcuts').hidden=!jobs;
  $('advanced').hidden=true;
  $('advanced').innerHTML=home?
    select('kind','Tipo de imóvel',[['','Todos'],...distinct(db.homes.map(x=>x.kind))])+
    select('rooms','Quartos',[['','Por morador'],['0','Sem mínimo'],[2,'2 ou mais'],[3,'3 ou mais'],[4,'4 ou mais']])+
    select('minRent','Aluguel a partir de',[['','Sem mínimo'],...[600,700,800,900,1000,1200,1400,1500,1800,2000,2300,2500,3000,4000,5000].map(n=>[n,money(n)])])+
    select('shareCap','Limite por pessoa',[['','Sem limite'],...[300,400,500,600,700,800,900,1000,1200,1500,2000].map(n=>[n,money(n)])]):
    jobs?select('age','Data do anúncio',[['','Qualquer data'],[1,'Hoje'],[7,'Últimos 7 dias'],[15,'Últimos 15 dias'],[30,'Últimos 30 dias']])+
    select('source','Portal',[['','Todos'],...Object.values(portals).map(([name])=>[name,name])])+
    select('experience','Experiência',[['','Qualquer'],['none','Sem exigência'],['required','Exigida'],['unknown','Não informada']])+
    select('mode','Modalidade',[['','Todas'],...distinct(db.jobs.map(x=>x.mode)),['unknown','Não informada']])+
    select('pay','Salário',[['','Todas as vagas'],['yes','Divulgado']]):'';
  limit=12;
}
function advancedValues(){
  return Object.fromEntries([...$('advanced').querySelectorAll('select')].map(el=>[el.id,el.value]));
}
const picks={sine:['source','Emprego Certo'],first:['experience','none'],learn:['people','Aprendiz e estágio']};
$('advanced').onchange=()=>filter();
$('refine').onclick=()=>{
  $('advanced').hidden=!$('advanced').hidden;
  $('refine').setAttribute('aria-expanded',String(!$('advanced').hidden));
};
$('jobShortcuts').onclick=e=>{
  const b=e.target.closest('[data-pick]');
  if(!b)return;
  const [key,value]=picks[b.dataset.pick];
  $(key).value=$(key).value===value?'':value;
  filter();
};
function filter(){
  limit=12;
  const term=norm($('term').value),field=$('people').value,max=$('limit').value,order=$('order').value;
  people=tab==='moradia'?+field:1;
  const extra=advancedValues();
  const active=Object.values(extra).filter(Boolean).length;
  const canShare=filterFields[tab]&&(active||max||$('people').selectedIndex||$('order').selectedIndex);
  if(filterFields[tab]&&location.hash.split('?')[0]==='#'+tab&&location.hash!==searchHash()){
    history.replaceState(null,'',searchHash());
  }
  $('refine').querySelector('span').textContent=active?'Filtros ('+active+')':'Filtros';
  if(tab==='vagas')for(const b of $('jobShortcuts').querySelectorAll('[data-pick]')){
    const [key,value]=picks[b.dataset.pick];
    b.disabled=![...$(key).options].some(o=>o.value===value);
    b.setAttribute('aria-pressed',String($(key).value===value));
  }
  displayed=db.all.filter(x=>{
    if(tab==='salvos'){
      if(!(sharedList||saved).has(x.id)||(field&&field!==x.type))return false;
    }else if(x.type!==tab)return false;
    const haystack=norm([x.zone,x.kind,x.street,x.group,x.company,x.title,x.name,x.code,x.source,x.contract,x.mode,x.education,x.via?.map(a=>a.name).join(' ')].join(' '));
    if(term&&!term.split(/\s+/).every(t=>haystack.includes(t)))return false;
    if(tab==='moradia')return matchHome(x,{max,people,min:extra.minRent,share:extra.shareCap,...extra});
    if(tab==='vagas')return matchJob(x,{group:field,contract:max,...extra});
    if(tab==='empresas')return (!field||x.group===field)&&(!max||x[max]);
    return true;
  });
  const featured=people===4?['IM1053','CA0937','041/2026']:people===2?['044/2023','CA1316','CA1168']:['AP0039 e AP0038','AP0027','044/2023','IM1053','CA1316'];
  const priority=x=>featured.includes(x.code)?featured.indexOf(x.code):10;
  const alpha=x=>norm(x.name||x.company||x.zone);
  if(sharedList){
    const ids=[...sharedList];
    displayed.sort((x,y)=>max==='alpha'?alpha(x).localeCompare(alpha(y)):ids.indexOf(x.id)-ids.indexOf(y.id));
  }else if(tab==='salvos'&&max==='new'){const ids=[...saved];displayed.sort((x,y)=>ids.indexOf(y.id)-ids.indexOf(x.id))}
  else if(order==='alpha')displayed.sort((x,y)=>alpha(x).localeCompare(alpha(y)));
  else if(order==='due')displayed.sort((x,y)=>(x.until||'9999').localeCompare(y.until||'9999'));
  else if(order==='salary'){
    const base=x=>Number((x.salary?.match(/[\d.]+,?\d*/)?.[0]||'0').replaceAll('.','').replace(',','.'));
    displayed.sort((x,y)=>base(y)-base(x));
  }
  else if(tab==='moradia')displayed.sort((x,y)=>{
    if(order==='high')return amount(y)-amount(x);
    if(order==='rooms')return y.rooms-x.rooms||amount(x)-amount(y);
    return (order==='main'?priority(x)-priority(y):0)||amount(x)-amount(y);
  });
  $('count').textContent=displayed.length;
  const issues=[];
  if(tab==='vagas'){
    const pending=jobSources.filter(key=>(!extra.source||extra.source===portals[key][0])&&
      (feed[key]?.degraded||!fresh(feed[key]?.checked,4)));
    if(pending.length)issues.push('Consulta incompleta em '+pending.map(key=>portals[key][0]).join(', ')+'. Confira a data de cada anúncio.');
  }
  if(tab==='moradia'&&max&&+extra.minRent>+max)issues.push('O aluguel mínimo está acima do limite total. Ajuste os valores nos filtros.');
  if(tab==='moradia'&&[feed.ad,feed.casas,feed.apartamentos].some(s=>s.degraded||!fresh(s.checked,6)))issues.push('Parte dos catálogos não foi atualizada. Veja as datas em Fontes.');
  $('warning').textContent=issues.join(' ');$('warning').hidden=!issues.length;
  const hints=[];
  if(tab==='moradia'&&people>1&&!extra.rooms)hints.push(people===4?'A partir de 3 quartos. Ajuste em Filtros.':'Um quarto por pessoa ou mais. Ajuste em Filtros.');
  if(tab==='moradia'&&(extra.shareCap||people>1))hints.push('O valor por pessoa inclui os encargos conhecidos.');
  if(tab==='vagas'&&extra.experience==='none')hints.push('Apenas anúncios que a fonte classifica como sem exigência de experiência.');
  if(tab==='vagas'&&extra.source==='Emprego Certo'){
    const seats=displayed.reduce((sum,x)=>sum+(x.openings||0),0);
    if(seats)hints.push(seats+(seats===1?' vaga':' vagas')+' nos anúncios selecionados.');
  }
  if(tab==='empresas')hints.push('Diretório de contatos. A inclusão não indica vaga aberta.');
  if(sharedList&&[...sharedList].some(id=>!get(id)))hints.push('Algumas opções saíram do guia desde o envio.');
  $('filters').innerHTML=(sharedList?'<a href="#salvos" class="btn border">Meus favoritos</a>':'')+
    (tab==='salvos'&&displayed.length?btn('list',icon('share')+'Compartilhar lista','btn primary'):'')+
    (hints.length?'<span>'+hints.join(' ')+'</span>':'')+
    (canShare?btn('search',icon('share')+'Compartilhar filtros','plain'):'')+
    (term||max||active||$('people').selectedIndex||$('order').selectedIndex?btn('reset','Limpar filtros','plain'):'');
  renderList();
  mapState();
}
function mapState(){
  const visible=mapOpen&&!$('mapToggle').hidden&&displayed.some(x=>x.pos);
  $('mapToggle').setAttribute('aria-pressed',String(visible));
  $('mapToggle').innerHTML=visible&&small.matches?icon('list')+'Lista':icon('map')+(visible?'Ocultar mapa':'Ver mapa');
  $('mapToggle').disabled=!displayed.some(x=>x.pos);
  $('mapPane').hidden=!visible;
  $('layout').classList.toggle('full',!visible);
  if(visible)showMap(displayed,id=>openItem(get(id),true));
  $('more').hidden=visible&&small.matches;
}
function heart(id){
  const active=saved.has(id),label=active?'Remover dos salvos':'Salvar';
  return '<button class="round" data-action="heart" data-id="'+esc(id)+'" aria-pressed="'+active+'" aria-label="'+label+'" title="'+label+'">'+icon('heart')+'</button>';
}
function card(x,index){
  const home=x.type==='moradia',job=x.type==='vagas';
  const title=home?x.zone:job?caps(x.title):x.name;
  const subtitle=home?(x.kind+(x.street?' • '+x.street:'')):job?caps(x.company):x.street;
  const portal=job&&(x.via.find(v=>v.name===$('source')?.value)?.name||x.source);
  const ic=job?(x.group==='Tecnologia'?'pc':x.group==='Comércio'?'store':'work'):x.group==='Games'||x.group==='PC gamer'?'game':x.group==='Eletrônicos'?'store':'pc';
  const image=home?facade(x.kind,index):'<div class="symbol sym'+index%3+'">'+icon(ic)+'</div>';
  const desc=home?spec('bed',beds(x))+(x.area?spec('size',x.area+' m²'):''):'<span class="tag">'+esc(x.group)+'</span>'+
    (job&&x.contract&&x.contract!=='Não informado'?'<span>'+esc(x.contract)+'</span>':'')+
    (job&&x.experience==='Sem experiência exigida'?'<span class="entry">Sem experiência</span>':'');
  const right=home?'<div class="price">'+money(x.price)+'<small>/mês</small></div>'+(people>1?'<span class="shareprice">'+money(amount(x)/people)+' por pessoa</span>':''):
    job?spec('clock',dateBR(x.date))+'<span class="portalName">'+esc(portal)+(x.via.length>1?' +'+(x.via.length-1):'')+'</span>':spec('pin',x.whatsapp?'WhatsApp':x.phone?'Telefone':'Ver no mapa');
  const pay=job&&(x.salary||x.openings)?'<div class="jobPay">'+esc([x.salary,x.openings?x.openings+(x.openings===1?' vaga':' vagas'):''].filter(Boolean).join(' · '))+'</div>':'';
  return '<article class="card'+(job?' jobCard':'')+'" data-row="'+esc(x.id)+'" style="animation-delay:'+Math.min(index,5)*24+'ms">'+image+
    '<div class="body"><h3>'+btn('item',esc(title),'open',x.id)+'</h3>'+
    '<p class="sub">'+esc(subtitle)+'</p><div class="spec">'+desc+'</div>'+pay+'<div class="cardFoot">'+right+'</div></div>'+heart(x.id)+'</article>';
}
function renderList(){
  if(!displayed.length){
    const emptySaved=tab==='salvos'&&![...(sharedList||saved)].some(get);
    const msg=sharedList&&emptySaved?'Esta seleção não tem mais itens disponíveis. Explore os anúncios recentes no guia.':emptySaved?'Toque no coração de um imóvel, vaga ou empresa para encontrá-lo aqui.':'Limpe os filtros ou tente outro termo. Anúncios antigos saem da lista automaticamente.';
    $('list').innerHTML='<div class="empty"><h3>Nenhum resultado por aqui</h3><p>'+msg+'</p>'+
      (emptySaved?'<a href="#moradia" class="btn primary">Explorar imóveis</a>':btn('reset','Limpar filtros'))+'</div>';
  }else $('list').innerHTML=displayed.slice(0,limit).map(card).join('');
  $('more').innerHTML=(limit<displayed.length?btn('more','Ver mais resultados'):'')+
    (tab==='vagas'?link(portals.sine[1],'Ver portal estadual','btn border'):'');
}
function updateHeart(){
  const count=[...saved].filter(id=>get(id)).length;
  $('nSaved').textContent=count;$('nSaved').hidden=!count;
}
function notify(text){
  const box=$('toast');
  (modal.open?modal:document.body).append(box);
  box.textContent=text;box.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,2800);
}
function save(id){
  if(saved.has(id))saved.delete(id);else saved.add(id);
  let ok=true;
  try{localStorage.setItem(dbKey,JSON.stringify([...saved]))}catch{ok=false}
  updateHeart();
  if(tab==='salvos'&&!sharedList)filter();
  for(const b of document.querySelectorAll('[data-action=heart]'))if(b.dataset.id===id){
    b.setAttribute('aria-pressed',String(saved.has(id)));
    b.title=saved.has(id)?'Remover dos salvos':'Salvar';b.setAttribute('aria-label',b.title);
  }
  notify(!ok?'Salvo apenas nesta sessão':saved.has(id)?'Adicionado aos salvos':'Removido dos salvos');
}
function show(content){
  $('toast').hidden=true;
  container.innerHTML=content;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  $('close').focus({preventScroll:true});
}
function close(){
  modal.close();
}
function shareButton(){return btn('share',icon('share')+'Copiar link')}
function openItem(x,fromList=false){
  if(!x)return;
  if(fromList){
    const hash=sharedList?listHash(sharedList).replace('#lista?', '#lista/'+x.id+'?'):'#'+tab+'/'+x.id;
    history.pushState({ppDetail:true},'',hash);
  }
  const home=x.type==='moradia',job=x.type==='vagas';
  const title=home?x.kind+' • '+x.zone:job?caps(x.title):x.name;
  let html='<span class="tag">'+esc(home?x.source:x.group)+'</span><h2 id="dTitle">'+esc(title)+'</h2>';
  if(home){
    html+='<p>'+esc([x.street,beds(x),x.area&&x.area+' m²'].filter(Boolean).join(' • '))+'</p>'+
      '<div class="box">'+line('Aluguel anunciado',money(x.price))+
      (x.tax?line('IPTU mensal',money(x.tax)):'')+(x.condo?line('Condomínio',money(x.condo)):'')+
      (x.annual?line('Seguro de '+money(x.annual)+' ÷ 12',money(x.annual/12)):'')+
      line('Subtotal conhecido',money(amount(x)),'total')+
      (people>1?line('Por pessoa em '+people,money(amount(x)/people)):'')+'</div>'+
      '<p class="muted">'+(x.base?'Aluguel sem desconto de pontualidade: '+money(x.base)+'. ':'')+
      'Confirme o valor sem desconto e as taxas restantes. Não incluímos despesas sem preço publicado.</p>'+
      (x.extra?'<p>'+esc(x.extra)+'</p>':'')+
      section(x.urls.map((url,i)=>link(url,i?'Outra ficha':'Fotos e contato','btn '+(i?'border':'primary'))).join('')+heart(x.id)+shareButton())+
      '<p class="muted">Referência '+esc(x.code)+' • Consulta em '+dateBR(x.checked)+'. Ilustração simbólica. Confirme disponibilidade e estado no anúncio original.</p>'+
      '<h3>Como fica o trajeto?</h3>'+select('destination','Local de trabalho',db.places.map(t=>[t.id,t.name]))+
      section(link(mlink(x),'Ver no mapa','btn border')+'<span id="directions"></span>')+
      '<p class="muted">A rota parte da rua ou do bairro, sem o número da casa. Ajuste o endereço no mapa antes de sair.</p>'+
      btn('simulate',icon('calc')+'Calcular minha parte','btn dark',x.id);
  }else if(job){
    const sine=x.source==='Emprego Certo';
    const facts=[['Tipo de vaga',x.contract],['Modalidade',x.mode],['Postos anunciados',x.openings],
      ['Remuneração',x.salary],['Escolaridade mínima',x.education],['Experiência',x.experience],
      ['Inscrições até',x.until?dateBR(x.until):'']];
    const summary=facts.filter(([,val])=>val&&val!=='Não informado').map(([label,val])=>line(label,esc(val))).join('');
    const via=x.via.slice().sort((a,b)=>Number(b.name===$('source')?.value)-Number(a.name===$('source')?.value));
    html+='<h3>'+esc(caps(x.company))+'</h3><p>Ariquemes, RO · Publicação em '+dateBR(x.date)+'</p>'+
      (summary?'<div class="box">'+summary+'</div>':'')+
      (sine?'<p>O Emprego Certo exige login para mostrar o empregador e registrar seu interesse. A ficha pública pode ser consultada sem cadastro.</p>':'')+
      (x.salary&&x.salarySource?'<p class="muted">Faixa divulgada por '+esc(x.salarySource)+'.</p>':'')+
      '<p class="muted">Confira a idade exigida, os requisitos e a disponibilidade no portal de origem. A candidatura acontece por lá.</p>'+
      section(via.map((v,index)=>link(v.url,esc(v.name),index?'btn border':'btn primary')).join('')+heart(x.id)+shareButton())+
      '<p class="muted">'+via.map(v=>esc(v.name)+' consultado em '+dateBR(v.checked)).join(' · ')+'.</p>'+
      '<a class="resumeLink" href="./curriculo.html#'+encodeURIComponent(x.id)+'" target="_blank" rel="noopener">'+icon('resume')+'Montar currículo para esta vaga'+icon('external')+'</a>';
  }else{
    html+='<p>'+esc(x.street)+' • Ariquemes, RO</p><p class="notice">Este contato comercial não representa uma vaga aberta.</p>'+
      section((x.whatsapp?link(x.whatsapp,'WhatsApp','btn primary'):'')+(x.phone?'<a class="btn border" href="tel:+55'+x.phone.replace(/\D/g,'')+'">'+esc(x.phone)+'</a>':'')+
      (x.site?link(x.site,'Site da empresa','btn border'):'')+link(mlink(x),'Ver no mapa','btn border'))+
      '<h3>Antes de enviar currículo</h3><p>Confirme o nome do estabelecimento e pergunte pelo canal oficial de contratação.</p>'+
      '<div class="box">Olá! Gostaria de saber se vocês têm oportunidades para quem está começando. Qual é a melhor forma de enviar meu currículo?</div>'+
      '<p class="muted">Se o telefone não estiver aqui, abra a ficha no mapa para procurar um contato atualizado. Pesquisa de '+dateBR(x.checked)+'.</p>'+
      section(heart(x.id)+shareButton());
  }
  show(html);
  if(home){
    const routeBtn=()=>$('directions').innerHTML=link(route(x,get($('destination').value)),'Rota a pé','btn border');
    $('destination').onchange=routeBtn;routeBtn();
  }
}
function simulate(id){
  if(!db.homes.length){
    show('<h2 id="dTitle">Simular custos</h2><p>Sem imóveis recentes para a simulação.</p>');
    return;
  }
  const params=new URLSearchParams(location.hash.startsWith('#simular?')?location.hash.split('?')[1]:'');
  const optionsFor=n=>db.homes.filter(x=>x.rooms>=n).sort((a,b)=>a.price-b.price)
    .map(x=>[x.id,x.zone+' • '+money(x.price)+' • '+x.code]);
  const doubles=optionsFor(2),shared=optionsFor(3);
  const canCompare=doubles.length>=2&&shared.length;
  show('<h2 id="dTitle">Simular custos</h2><p>Quanto fica por pessoa a cada mês?</p>'+
    select('property','Escolha o imóvel',optionsFor(1))+
    '<div class="duo">'+select('residents','Moradores',[1,2,3,4,5,6].map(n=>[n,n===1?'Só eu':n+' pessoas']))+
    input('extras','Outras contas da casa (R$)')+'</div>'+
    '<div class="duo">'+input('income','Minha renda líquida (R$)','Opcional')+input('travel','Meu transporte (R$)')+'</div>'+
    '<div class="box" id="balance" aria-live="polite"></div>'+
    '<p class="muted">O subtotal inclui apenas os valores publicados. Some água, luz, internet e taxas que faltam em outras contas. Renda e transporte são individuais e ficam fora do link.</p>'+
    (canCompare?'<details id="pairs"><summary>Duas duplas ou uma casa para quatro?</summary>'+
      select('duoA','Imóvel da dupla A',doubles)+select('duoB','Imóvel da dupla B',doubles)+
      select('shared','Casa para os quatro',shared)+'<div class="duo">'+input('costD','Contas por dupla (R$)')+
      input('costS','Contas da casa maior (R$)')+'</div><div class="box" id="result" aria-live="polite"></div></details>':'')+
    section(btn('share',icon('share')+'Copiar simulação','btn primary'))+
    '<p class="muted">O link inclui as escolhas de imóveis, o número de moradores e as contas coletivas. Os preços acompanham o catálogo.</p>');
  let missing=false;
  const choose=(field,value,fb)=>{
    const el=$(field);
    if(value && ![...el.options].some(opt=>opt.value===value))missing=true;
    el.value=value||fb;
    if(el.selectedIndex<0)el.selectedIndex=0;
  };
  choose('property',id||params.get('casa'),db.homes[0].id);
  choose('residents',params.get('n'),people);
  const fields=canCompare?['extras','costD','costS']:['extras'];
  if(canCompare){
    choose('duoA',params.get('a'),doubles[0][0]);
    choose('duoB',params.get('b'),doubles.find(x=>x[0]!==$('duoA').value)?.[0]);
    choose('shared',params.get('juntos'),shared.find(x=>get(x[0]).rooms>=4)?.[0]||shared[0][0]);
    $('pairs').open=params.has('a');
  }
  if(missing) $('dTitle').insertAdjacentHTML('afterend','<p class="notice">Alguma opção deste link saiu da lista. Confira as substituições antes de comparar.</p>');
  for(const f of fields)if(params.has(f))$(f).value=Math.min(1e7,Math.max(0,Number(params.get(f))||0));
  const calculate=()=>{
    const x=get($('property').value),n=+$('residents').value;
    const total=amount(x)+readNumber('extras'), share=total/n, cost=share+readNumber('travel'),left=readNumber('income')-cost;
    $('balance').innerHTML=line('Aluguel e encargos informados',money(amount(x)))+line('Com as outras contas',money(total))+
      line('Sua parte na moradia',money(share),'total')+(readNumber('travel')?line('Com transporte',money(cost)):'')+
      ($('income').value!==''?line('Saldo antes das demais despesas',money(left),left<0?'bad':''):'')+
      (x.rooms<n?'<p class="muted">Há menos quartos que moradores. Verifique se é permitido compartilhar.</p>':'');
    if(!canCompare)return;
    const a=get($('duoA').value),b=get($('duoB').value),c=get($('shared').value);
    if(a===b){$('result').textContent='Escolha dois imóveis diferentes para as duplas.';return}
    const {first,second,shared,delta}=compare(a,b,c,readNumber('costD'),readNumber('costS'));
    $('result').innerHTML=line('Dupla A por pessoa',money(first/2))+line('Dupla B por pessoa',money(second/2))+
     line('Juntos por pessoa',money(shared/4))+
     '<p><b>'+(Math.abs(delta)<0.005?'Os totais são iguais.':(delta>0?'Em duas duplas, o grupo economizaria ':'Em uma casa, o grupo economizaria ')+money(Math.abs(delta))+' por mês.')+'</b></p>'+
     (c.rooms<4?'<p class="muted">Um dos quartos seria compartilhado.</p>':'');
  };
  container.oninput=calculate;
  calculate();
}
function shareURL(){
  const base=location.href.split('#')[0];
  if($('listURL'))return $('listURL').value;
  const item=get(location.hash.split('?')[0].split('/')[1]);
  if(item&&!$('property'))return base+'#'+item.type+'/'+item.id;
  if(!$('property'))return location.href;
  const p=new URLSearchParams({casa:$('property').value,n:$('residents').value});
  if(readNumber('extras'))p.set('extras',readNumber('extras'));
  if($('pairs')?.open){
    p.set('a',$('duoA').value);p.set('b',$('duoB').value);p.set('juntos',$('shared').value);
    for(const f of ['costD','costS'])if(readNumber(f))p.set(f,readNumber(f));
  }
  return base+'#simular?'+p.toString();
}
function shareList(){
  const url=location.href.split('#')[0]+listHash(displayed.map(x=>x.id));
  const total=displayed.length;
  show('<h2 id="dTitle">Compartilhar lista</h2><p>O link inclui '+(total===1?'a opção exibida.':'as '+total+' opções da busca atual.')+
    ' Quem abrir poderá escolher o que salvar. Alterações nos seus favoritos não mudam este link.</p>'+
    '<label class="input">Link da seleção<input id="listURL" readonly value="'+esc(url)+'"></label>'+
    section(shareButton()+(navigator.share?btn('native','Compartilhar…','btn primary'):''))+
    '<p class="muted">O link contém apenas códigos dos itens. Preços e disponibilidade acompanham o catálogo.</p>');
  $('listURL').onclick=()=>$('listURL').select();
}
function shareSearch(){
  const url=location.href.split('#')[0]+searchHash();
  show('<h2 id="dTitle">Compartilhar filtros</h2><p>Quem abrir verá os resultados atualizados com as opções selecionadas. O texto digitado na busca fica de fora.</p>'+
    '<label class="input">Link da busca<input id="listURL" readonly value="'+esc(url)+'"></label>'+
    section(shareButton()+(navigator.share?btn('native','Compartilhar…','btn primary'):'')));
  $('listURL').onclick=()=>$('listURL').select();
}
async function copy(){
  const url=shareURL();
  try{await navigator.clipboard.writeText(url);notify('Link copiado')}
  catch{
    if(!$('copyMe'))container.insertAdjacentHTML('beforeend','<label class="input">Copie este endereço<input readonly id="copyMe"></label>');
    $('copyMe').value=url;$('copyMe').select();
  }
}
function about(){
  const row=(title,s,days,url)=>line(link(url,title),fresh(s?.checked,days)?dateBR(s.checked):'Pausada')+
    (s?.degraded?'<p class="muted">A consulta mais recente ficou incompleta. Verifique a data das fichas.</p>':'');
  show('<h2 id="dTitle">Fontes e atualizações</h2><p>Este guia independente aponta para os anúncios originais. Não intermediamos aluguéis nem contratações.</p>'+
    '<h3>Última consulta automática</h3>'+
    Object.entries(portals).map(([key,[name,url]])=>row(name,feed[key],4,url)).join('')+
    row('AD Imóveis',feed.ad,6,'https://adimoveisro.com.br/aluguel/residencial/ariquemes/')+
    row('Aislan Santos • Casas',feed.casas,6,'https://aislansantosimoveis.com.br/imovel/locacao/casa')+
    row('Aislan Santos • Apartamentos',feed.apartamentos,6,'https://aislansantosimoveis.com.br/imovel/locacao/apartamento')+
    '<p class="muted">Duas consultas por dia cobrem uma seleção de anúncios de Ariquemes. Anúncios de cargo e empresa equivalentes são agrupados. A fonte pode manter uma ficha após o encerramento. A área é uma classificação do guia.</p>'+
    '<h3>Seleção manual</h3><p>Aluguéis da Mendes &amp; Campos, Bruni e OLX consultados em '+dateBR(manual.reviewed)+'. As fichas manuais saem após 30 dias sem revisão. Cada empresa informa a data de consulta de seus contatos comerciais, pesquisados em sites das empresas, guias locais e mapas.</p>'+
    '<h3>Mapa</h3><p>Marcadores residenciais são estimativas por bairro a partir de '+link('https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/11_RO/','IBGE • CNEFE 2022')+'. Empresas têm localização aproximada. Mapa © colaboradores do '+link('https://www.openstreetmap.org/copyright','OpenStreetMap')+'. As ilustrações não representam a aparência dos imóveis.</p>'+
    '<h3>Outros caminhos</h3>'+section(link('https://rondoniasocial.ro.gov.br/empregocerto/vagas','Emprego Certo','btn border')+
     link('https://portal.ifro.edu.br/ariquemes/editais/463-ariquemes/editais-ariquemes/assistencia-estudantil','Editais do IFRO','btn border')));
}
function privacy(){
  show('<h2 id="dTitle">Privacidade e cuidados</h2><h3>Suas informações</h3><p>O guia não pede cadastro. Os favoritos ficam no navegador. A renda e o transporte são usados somente enquanto a simulação está aberta. O link gerado inclui os gastos compartilhados, sem os campos pessoais.</p>'+
    '<p>O currículo é gerado no aparelho. O guia não armazena seus dados de contato e não envia o PDF a empregadores.</p>'+
    '<p>Esta página é hospedada no GitHub Pages. Ao carregar o mapa, o navegador solicita imagens do OpenStreetMap. Links externos levam a serviços com suas próprias políticas.</p>'+
    '<h3>Moradia</h3><p>Peça uma visita, confira endereço, taxas e condições de entrada. Evite pagamentos antecipados a desconhecidos. Se for menor de idade, envolva um responsável ao avaliar a locação.</p>'+
    '<h3>Trabalho</h3><p>Confira o canal oficial, a idade exigida e as atividades antes de se candidatar. Não pague taxas para participar de uma seleção. Não publique currículo, documentos ou telefones pessoais em sugestões no GitHub.</p>'+
    btn('erase','Limpar meus favoritos'));
}
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-action]');
  if(!b||!db)return;
  const {action,id}=b.dataset;
  switch(action){
    case 'reset':
      if(tab==='moradia'||tab==='vagas')history.replaceState(null,'','#'+tab);
      setupFilters();filter();break;
    case 'more': limit+=12;renderList();break;
    case 'item': openItem(get(id),true);break;
    case 'list': shareList();break;
    case 'search': shareSearch();break;
    case 'native': navigator.share({title:'Primeiro Passo • Ariquemes',url:shareURL()}).catch(e=>{if(e.name!=='AbortError')notify('Use o botão Copiar link')});break;
    case 'heart': save(id);break;
    case 'simulate': simulate(id);break;
    case 'share': copy();break;
    case 'about': about();break;
    case 'privacy': privacy();break;
    case 'erase':
      if(b.textContent==='Confirmar limpeza dos favoritos'){
        saved.clear();try{localStorage.removeItem(dbKey)}catch{}
        updateHeart();filter();notify('Favoritos removidos');b.disabled=true;
      }else b.textContent='Confirmar limpeza dos favoritos';
      break;
  }
});
$('close').onclick=close;
modal.addEventListener('close',()=>{
  if(location.hash.includes('/')||location.hash.startsWith('#simular?')){
    if(history.state?.ppDetail)history.back();
    else history.replaceState(null,'',sharedList?listHash(sharedList):'#'+tab);
  }
  container.oninput=null;container.replaceChildren();
});
modal.onclick=e=>{if(e.target===modal){
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
}};
$('mapToggle').onclick=()=>{mapOpen=!mapOpen;mapState()};
for(const id of ['people','limit','order'])$(id).onchange=()=>db&&filter();
$('term').oninput=()=>db&&filter();
$('busca').onsubmit=e=>{e.preventDefault();if(db){filter();$('explorar').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}};
small.onchange=()=>{mapOpen=!small.matches;if(db)mapState()};
for(const kind of ['mouseover','mouseout','focusin','focusout'])$('list').addEventListener(kind,e=>{
  const item=e.target.closest('[data-row]');
  if(item)focusMarker(item.dataset.row,kind==='mouseover'||kind==='focusin');
});
start().catch(err=>{
  console.error(err);
  $('list').innerHTML='<div class="empty"><h3>Não foi possível carregar a seleção.</h3><p>Confira a conexão e recarregue a página.</p><a class="btn primary" href="./">Tentar novamente</a></div>';
  $('mapPane').hidden=true;
});

