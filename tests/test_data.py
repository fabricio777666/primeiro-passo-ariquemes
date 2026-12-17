import json
import unittest
from urllib.parse import urlsplit
from tools.atualizar import ROOT, TODAY, parse_ad, parse_jobs, parse_ais

def read(name):
    return json.loads((ROOT / 'site/data' / (name+'.json')).read_text(encoding='utf8'))


class Catalogo(unittest.TestCase):
    def test_anuncio_reservado(self):
        html = '''<div class="col-xs-12 imovel-box-single">
        <a href="https://adimoveisro.com.br/imovel/123/casa-2-ariquemes/"></a>
        <h3 itemprop="streetAddress">Rua A, 55, BNH - Ariquemes/RO</h3>
        <span itemprop="price">R$ 1.000,00</span>
        <span>2</span><small>Quartos</small>'''
        self.assertEqual(parse_ad(html)[0]['price'], 1000)
        self.assertFalse(parse_ad(html+'<img class="reserved-overlay-resbusca">'))
        self.assertFalse(parse_ad(html.replace('Ariquemes/RO','Outra/RO')))

    def test_vagas_da_cidade(self):
        a=dict(id=998,company='Empresa',location='Ariquemes, RO, BR',title='Auxiliar de estoque',
               url='https://www.123vagas.com.br/vaga/auxiliar-998',postedAt=str(TODAY))
        rows=[a,a,dict(a,location='Outra, RO'),dict(a,url='javascript:void(0)'),dict(a,title='Banco de talentos')]
        jobs=parse_jobs(json.dumps(dict(ok=True,jobs=rows)))
        self.assertEqual(len(jobs),1)
        self.assertEqual(jobs[0]['group'],'Estoque')

    def test_mudanca_de_formato(self):
        for parser in (parse_ais,parse_ad,parse_jobs):
            with self.assertRaises(ValueError):
                parser('{}')

    def test_dados_publicos(self):
        data=read('feed')
        rows=read('curadoria')['items']+read('empresas')
        for block in data.values():
            rows.extend(block['items'])
        self.assertEqual(len(rows),len({x['id'] for x in rows}))
        for item in rows:
            self.assertRegex(item['id'],r'^[a-z0-9-]+$')
            for url in item.get('urls',[])+[item.get(k) for k in ('site','url','whatsapp') if item.get(k)]:
                self.assertEqual(urlsplit(url).scheme,'https')
                self.assertNotIn('text=',url)
            if 'price' in item:
                self.assertTrue(item['price']>0 and item['rooms']>=1)
            self.assertFalse(set(item)&{'email','message','msg','income','cpf','curriculo'})
        for p in (ROOT/'site').rglob('*'):
            if p.is_file():
                self.assertNotIn(p.suffix.lower(),('.csv','.kml','.pdf','.docx','.zip','.env'))
                if p.suffix in ('.json','.html','.js','.css'):
                    self.assertNotRegex(p.read_text(encoding='utf8'),r'(?i)@(gmail\.com|estudante\.ifro\.edu\.br)|[a-z]:[\\/]Users[\\/]|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}')

