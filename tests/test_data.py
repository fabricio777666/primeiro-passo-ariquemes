import json
import unittest
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from urllib.parse import urlsplit
from tools.atualizar import (ROOT, TODAY, parse_ad, parse_jobs, parse_ais, parse_ak, parse_ag,
                             job_fields, collect, last_reading)
from tools.emprego_certo import parse_card, enrich, URL

def read(name):
    return json.loads((ROOT / 'site/data' / (name+'.json')).read_text(encoding='utf8'))


class Catalogo(unittest.TestCase):
    @patch("builtins.print")
    @patch("tools.atualizar.time.sleep")
    def test_respeita_limites_e_repete_apenas_erro_temporario(self,sleep,output):
        page="https://example.org/vagas"
        def error(code,headers=None):
            return HTTPError(page,code,"",headers or {},None)
        for code,headers in [(401,{}),(403,{}),(429,{}),(503,{"Retry-After":"3600"})]:
            reader=Mock(side_effect=error(code,headers))
            with self.assertRaises(ValueError):
                collect([page,page+"?pagina=2"],parse_ag,reader)
            reader.assert_called_once_with(page)
        sleep.assert_not_called()
        reader=Mock(side_effect=[error(503),"Nenhuma vaga"])
        block=collect([page],parse_ag,reader)
        self.assertEqual(reader.call_count,2)
        self.assertEqual(block["items"],[])
        self.assertNotIn("degraded",block)

    def test_anuncio_reservado(self):
        html = '''<div class="col-xs-12 imovel-box-single">
        <a href="https://adimoveisro.com.br/imovel/123/casa-2-ariquemes/"></a>
        <h3 itemprop="streetAddress">Rua A, 55, BNH - Ariquemes/RO</h3>
        <span itemprop="price">R$ 1.000,00</span>
        <span>2</span><small>Quartos</small>'''
        self.assertEqual(parse_ad(html)[0]['price'], 1000)
        self.assertFalse(parse_ad(html+'<img class="reserved-overlay-resbusca">'))
        self.assertFalse(parse_ad(html.replace('Ariquemes/RO','Outra/RO')))
        block = collect(['a','b'],parse_ad,reader=lambda url:html)
        self.assertEqual(len(block['items']),1)
        with patch('builtins.print'):
            block = collect(['a','b'],parse_ad,reader=lambda url:html if url=='a' else 'falhou')
        self.assertTrue(block['degraded'])

    def test_vagas_da_cidade(self):
        a=dict(id=998,company='Empresa',location='Ariquemes, RO, BR',title='Auxiliar de estoque',
               url='https://www.123vagas.com.br/vaga/auxiliar-998',postedAt=str(TODAY))
        rows=[a,a,dict(a,location='Outra, RO'),dict(a,url='javascript:void(0)'),dict(a,title='Banco de talentos')]
        jobs=parse_jobs(json.dumps(dict(ok=True,jobs=rows)))
        self.assertEqual(len(jobs),1)
        self.assertEqual(jobs[0]['group'],'Estoque')

    def test_mudanca_de_formato(self):
        for parser in (parse_ais,parse_ad,parse_jobs,parse_ag,parse_ak):
            with self.assertRaises(ValueError):
                parser('{}')

    def test_filtros_regionais(self):
        stamp = TODAY.strftime('%d/%m/%Y')
        ag = f'''<article class="job-card">
        <a href="https://agenciasertao.com/empregos/vaga/exemplo-ariquemes/"></a>
        <a class="job-city-link">Ariquemes - RO</a>
        <h3>Aprendiz de informática</h3><p class="company">Empresa</p>
        <span>Presencial</span>Publicado em {stamp}</article>'''
        ak = f'''<article class="job-card destaque">
        <a href="https://contratadoaki.com.br/ro/ariquemes/exemplo/"></a>
        <div class="job-meta"><span>Ariquemes, RO</span></div>
        <div class="job-cardtitle">Aprendiz de Informática na empresa Empresa</div>
        <div class="jh-company">Empresa</div><div class="jh-time">{stamp}</div>
        <span class="job-salary">R$ 1.100,00</span></article>'''
        self.assertEqual(parse_ak(ak)[0]['salary'],'R$ 1.100,00')
        self.assertEqual(parse_ag(ag)[0]['key'],parse_ak(ak)[0]['key'])
        old=(TODAY-timedelta(days=46)).strftime('%d/%m/%Y')
        for sample,parser in [(ag,parse_ag),(ak,parse_ak)]:
            self.assertEqual(parser(sample.replace('Ariquemes','Outra')),[])
            self.assertEqual(parser(sample.replace(stamp,old)),[])
            self.assertEqual(parser(sample+sample)[0]['contract'],'Aprendiz')
            self.assertEqual(len(parser(sample+sample)),1)
            with self.assertRaises(ValueError):
                parser(sample.replace('https://','https://example.org/'))

    def test_emprego_certo_e_prazo(self):
        day=date(2027,1,2)
        path='/empregocerto/vagas/00000000-0000-0000-0000-000000000001'
        card='Ariquemes - RO\nPublicado em 31/12\nCódigo 1\nAuxiliar de estoque\nR$ 1.700,00\nTempo integral\n4 vagas'
        with patch('tools.atualizar.TODAY',day):
            job=parse_card(path,card,day,job_fields)
            self.assertIsNone(parse_card(path+'?token=1',card,day,job_fields))
            self.assertIsNone(parse_card(path,card.replace('Ariquemes','Outra'),day,job_fields))
        self.assertEqual(job['date'],'2026-12-31')
        self.assertEqual(job['openings'],4)
        self.assertEqual(job['company'],'Empresa confidencial')
        self.assertNotIn('experience',job)
        detail='Ariquemes - RO\nDisponível até 02/01/2027\nPublicada em 31/12/2026\nExperiência anterior: mínimo de 6 meses\nPresencial'
        self.assertIsNone(enrich(job.copy(),detail,day+timedelta(days=1)))
        self.assertIsNone(enrich(job.copy(),detail+'\nVaga encerrada',day))
        self.assertIsNone(enrich(job.copy(),detail.replace('Ariquemes','Outra'),day))
        self.assertEqual(enrich(job,detail,day)['experience'],'mínimo de 6 meses')
        self.assertEqual(job['until'],'2027-01-02')
        self.assertEqual(job['mode'],'Presencial')

    def test_reserva_preserva_datas_por_fonte(self):
        with TemporaryDirectory() as tmp:
            a,b = Path(tmp)/'base.json',Path(tmp)/'reserva.json'
            old={'checked':str(TODAY-timedelta(days=2)), 'items':[]}
            new={'checked':str(TODAY), 'items':[]}
            a.write_text(json.dumps({'jobs':new,'sine':old}))
            b.write_text(json.dumps({'jobs':old,'sine':new}))
            self.assertEqual(last_reading(a,b),{'jobs':new,'sine':new})
            b.write_text('indisponível')
            with patch('builtins.print'):
                self.assertEqual(last_reading(a,b),{'jobs':new,'sine':old})

    def test_dados_publicos(self):
        data=read('feed')
        for key,host in [('sine','rondoniasocial.ro.gov.br'),('jobs','www.123vagas.com.br'),
                         ('agencia','agenciasertao.com'),('contratado','contratadoaki.com.br')]:
            for job in data[key]['items']:
                self.assertEqual(urlsplit(job['url']).netloc,host)
                self.assertLessEqual(job['date'],data[key]['checked'])
                if key=='sine':
                    self.assertTrue(URL.fullmatch(job['url']))
                    self.assertGreater(job['openings'],0)
                    self.assertNotIn('description',job)
                    if 'until' in job:
                        self.assertGreaterEqual(job['until'],job['date'])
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

