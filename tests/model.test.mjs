import {test} from 'node:test';
import assert from 'node:assert/strict';
import {amount, compare, fresh, route, catalogue, norm, listHash, listIds} from '../site/model.js';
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
