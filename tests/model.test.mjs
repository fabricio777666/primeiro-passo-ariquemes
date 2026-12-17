import {test} from 'node:test';
import assert from 'node:assert/strict';
import {amount, compare, fresh, route, catalogue, norm, listHash, listIds, combineJobs, matchJob, matchHome} from '../site/model.js';
test('a lista compartilhada leva apenas identificadores únicos do guia',()=>{
  const hash=listHash(['m-ap0027','e2','v24','e2','','?renda=90','<b>','a'.repeat(50)]);
  assert.equal(hash,'#lista?ids=m-ap0027,e2,v24');
  assert.deepEqual([...listIds(new URLSearchParams(hash.split('?')[1]).get('ids').split(','))],['m-ap0027','e2','v24']);
});
test('encargos anuais são rateados apenas uma vez',()=>{
  assert.equal(amount({price:700,tax:10,condo:20,annual:120}),740);
});
test('dois aluguéis incluem duas contas, uma por dupla',()=>{
  const v=compare({price:550},{price:850},{price:2000},100,150);
  assert.deepEqual(v,{first:650,second:950,shared:2150,delta:550});
});
test('fichas antigas saem da lista e links duplicados entram uma vez',()=>{
  const item={id:'x',zone:'Setor 02',urls:['https://example.org/imovel']};
  const data={checked:'2026-10-01',items:[item]};
  const feed={ad:data,casas:data,apartamentos:data,jobs:{...data,items:[]}};
  const manual={items:[item],reviewed:'2026-10-01'};
  assert.equal(catalogue(feed,manual,[],{},'2026-10-01').homes.length,1);
  assert.equal(catalogue(feed,manual,[],{},'2026-11-01').homes.length,0);
  assert.equal(fresh(undefined,3),false);
});
test('rotas nunca usam a posição do visitante',()=>{
  const q=new URL(route({zone:'BNH'},{name:'Empresa',street:'Rua A'})).searchParams;
  assert.equal(q.get('origin'),'BNH, Ariquemes RO');
  assert.match(q.get('destination'),/Empresa/);
  assert.equal(norm('  Manutenção '),'manutencao');
});

const today='2026-12-17';
const job={id:'v7',source:'Portal A',title:'Auxiliar',key:'empresa|auxiliar',date:'2026-12-14',url:'https://example.org/a',contract:'Não informado'};
test('um resultado pode apontar para mais de uma fonte sem perder os links antigos',()=>{
  const other={...job,id:'ak7',source:'Portal B',url:'https://example.org/b',salary:'R$ 2.000,00',date:today,contract:'Estágio'};
  const list=combineJobs({jobs:{checked:today,items:[job]},contratado:{checked:today,items:[other]}},today);
  assert.equal(list.length,1);
  assert.equal(list[0].via.length,2);
  assert.deepEqual(list[0].aliases,['ak7']);
  assert.equal(list[0].salarySource,'Portal B');
  assert.equal(list[0].date,today);
  assert.equal(matchJob(list[0],{source:'Portal B',contract:'Estágio',pay:'yes'},today),true);
  assert.equal(matchJob(list[0],{source:'Portal C'},today),false);
});
test('prazo segue a data local, e uma fonte vencida não oculta outra fonte válida',()=>{
  const feed={jobs:{checked:'2026-12-11',items:[job]},sine:{checked:today,items:[{...job,id:'ro1',until:today}]}};
  assert.deepEqual(combineJobs(feed,today).map(x=>x.id),['ro1']);
  assert.equal(combineJobs(feed,'2026-12-18').length,0);
  assert.equal(fresh('2026-12-18',4,today),false);
  assert.equal(fresh('indefinido',4,today),false);
  assert.equal(combineJobs({jobs:{checked:today,items:[{...job,date:'2026-10-10'}]}},today).length,0);
});
test('ausência de exigência precisa estar explícita e salário omitido fica de fora do filtro',()=>{
  assert.equal(matchJob(job,{experience:'none'},today),false);
  assert.equal(matchJob(job,{experience:'unknown'},today),true);
  assert.equal(matchJob(job,{pay:'yes'},today),false);
  assert.equal(matchJob({...job,experience:'Sem experiência exigida'},{experience:'none',age:'7'},today),true);
  assert.equal(matchJob({...job,experience:'mínimo de 1 ano'},{experience:'required'},today),true);
  assert.equal(matchJob(job,{age:'1'},today),false);
});
test('orçamento individual considera encargos e quartos podem ser ajustados',()=>{
  const home={kind:'Casa',rooms:2,price:1200,tax:40,condo:50,annual:120};
  assert.equal(matchHome(home,{people:2,share:'650',kind:'Casa',max:'1200'}),true);
  assert.equal(matchHome(home,{people:2,share:'649'}),false);
  assert.equal(matchHome(home,{people:2,min:'1500'}),false);
  assert.equal(matchHome(home,{people:4}),false);
  assert.equal(matchHome(home,{people:4,rooms:'0',share:'325'}),true);
  assert.equal(matchHome(home,{kind:'Apartamento'}),false);
});
