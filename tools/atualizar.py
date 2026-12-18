"""Índice de links públicos de Ariquemes. O portal estadual utiliza Playwright."""
import datetime as dt
import hashlib
import time
import html
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError

if __package__:
    from .emprego_certo import collect_sine
else:
    from emprego_certo import collect_sine

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "site/data/feed.json"
UA = "PrimeiroPassoAriquemes/1.0 (+https://github.com/fabricio777666/primeiro-passo-ariquemes)"
VAGAS = "https://www.123vagas.com.br/api/jobs/search?location=Ariquemes%2C%20RO&limit=50"
AD = "https://adimoveisro.com.br/aluguel/residencial/ariquemes/"
AIS = "https://aislansantosimoveis.com.br/imovel/locacao/"
RO = dt.timezone(dt.timedelta(hours=-4))
TODAY = dt.datetime.now(RO).date()
ROBOTS = {}


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        addr = urlsplit(newurl)
        if addr.scheme != "https" or addr.netloc != urlsplit(req.full_url).netloc:
            raise ValueError("Redirecionamento fora do domínio de origem")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url):
    req = Request(url, headers={"User-Agent": UA, "Accept-Language": "pt-BR"})
    with build_opener(SameHost()).open(req, timeout=16) as res:
        raw = res.read(4000001)
    if len(raw) > 4000000:
        raise ValueError("Resposta fora do tamanho esperado")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("latin1")


def allowed(url):
    host = urlsplit(url).netloc
    if host not in ROBOTS:
        robots = RobotFileParser()
        try:
            rules=download("https://" + host + "/robots.txt")
        except HTTPError as exc:
            if exc.code!=404:
                raise
            rules=""
        robots.parse(rules.splitlines())
        ROBOTS[host] = robots
    if not ROBOTS[host].can_fetch(UA, url):
        raise PermissionError("A fonte restringiu acesso automatizado")


def fetch(url):
    allowed(url)
    return download(url)


def clean(value):
    if not isinstance(value, str):
        return ""
    text = html.unescape(re.sub(r"<[^>]*>", " ", value))
    return " ".join(text.split())[:160]


def norm(value):
    return unicodedata.normalize("NFD", value.casefold()).encode("ascii", "ignore").decode()


def amount(value):
    return float(value.replace(".", "").replace(",", "."))


def capture(pattern, text):
    m = re.search(pattern, text, re.I | re.S)
    return clean(m[1]) if m else ""


def job_fields(title, company, date, url, uid, source, contract="", mode="", salary=""):
    title = clean(title).strip(" -<>")
    company = clean(company)
    if not title or not company or not 0 <= (TODAY-date).days <= 45:
        return None
    field = norm(title)
    # O diretório é geral, mas o recorte exclui atividades restritas e bancos sem vaga.
    if re.search(r"banc[oa] de talent|apostas? |cassino|tabac|bebidas?|cervej|chopp?|vape|petropolis|cigarro|"
                 r"vigilante|motori[sz]ta|moto entreg|motoboy|eletricis|noturn|maior de 18|armamento",
                 norm(title+" "+company+" "+contract)):
        return None
    if re.search(r"\b(alta floresta|ji.parana|vilhena|jaru|porto velho|cacoal|guajara.mirim)\b",field):
        return None
    cases = [
        (r"aprendiz|estagi","Aprendiz e estágio"),
        (r"informatica|suporte|sistemas|tecnologia|\bti\b|software|desenvolvedor|dados|programador|instalacao|telecom|e.commerce","Tecnologia"),
        (r"almoxarif|estoque|repositor|conferente|deposito|expedicao|separador|logistica|carga e descarga","Estoque"),
        (r"advogad|juridic|contabil|financeir|fiscal|credito|crediarista|cobranca","Finanças e jurídico"),
        (r"administrativ|\badm\b|escritorio|recursos humanos|\brh\b|secretari","Administrativo"),
        (r"saude|farmac|terapeuta|medic|enferm|psicolog|odontolog","Saúde"),
        (r"marketing|conteudo|designer|comunicacao","Comunicação"),
        (r"professor|tutor|pedagog|instrutor","Educação"),
        (r"atend|recepc|operador.*caixa|caixa loja|passagen|balconista","Atendimento"),
        (r"padeiro|cozinheir|confeitei|panific","Alimentação"),
        (r"venda|vendedor|loja|comercial|promotor|negocios|consultor|representante|gerente","Comércio"),
        (r"mecanico|manutencao|tecnic|producao|industrial|operador","Operações e manutenção"),
        (r"limpeza|servicos gerais|camareira|zelador|passeador|portaria","Serviços"),
    ]
    group = next((name for rx,name in cases if re.search(rx,field)), "Outras áreas")
    kind = norm(contract)
    if "aprendiz" in field or "aprendiz" in kind:
        kind = "Aprendiz"
    elif "estagi" in field or "estagio" in kind:
        kind = "Estágio"
    elif "temporari" in kind or "temporari" in field:
        kind = "Temporário"
    elif "autonom" in field or kind.startswith(("pj","autonom","pessoa juridica")):
        kind = "PJ ou autônomo"
    elif kind in ("clt","efetivo","efetivo (clt)"):
        kind = "Efetivo ou CLT"
    elif "freela" in kind:
        kind = "Freelance"
    elif "trainee" in kind:
        kind = "Trainee"
    elif kind in ("tempo integral","meio periodo","voluntario"):
        kind = {"tempo integral":"Tempo integral","meio periodo":"Meio período","voluntario":"Voluntário"}[kind]
    else:
        kind = "Não informado"
    model = {"presencial":"Presencial","onsite":"Presencial","hibrido":"Híbrido","hybrid":"Híbrido",
             "remoto":"Remoto","remote":"Remoto","home office":"Remoto"}.get(norm(mode))
    # A mesma vaga aparece com diferenças de acentuação e sufixos de cidade.
    def key(s):
        s = re.sub(r"\b(?:ariquemes|ro|ltda|me|sa|eireli|contrata se|na empresa)\b", " ", norm(s))
        return " ".join(re.findall(r"[a-z0-9]+",s))
    role = key(re.sub(r"^contrata\s*-\s*se\s+", "", field))
    role = re.sub(r"^(?:norte ambiental|norteambiental) ", "",role)
    role = re.sub(r"^(atendente de venda direta) o boticario$", r"\1",role)
    role = re.sub(r"\badm\b","administrativo",role)
    org = key(company)
    org = re.sub(r"^oke (?:consultoria )?solucao em gestao de pessoas$","oke rh",org)
    if org.startswith("neo tempus"):
        org="neo tempus"
        role=re.sub(r"^supervisor (?:a |de )?vendas$","supervisor de vendas",role)
    if not role or not org:
        return None
    result = dict(id=uid, source=source, title=title, company=company, date=date.isoformat(),
                  group=group, url=url, contract=kind, key=org+"|"+role)
    if model:
        result["mode"] = model
    if re.fullmatch(r"R\$\s*[\d.,]+(?:\s+a\s+R\$\s*[\d.,]+)?", salary):
        result["salary"] = salary
    return result


def grouped(rows):
    records = {}
    for row in sorted((x for x in rows if x), key=lambda j:j["date"], reverse=True):
        records.setdefault(row["key"],row)
    return list(records.values())


def parse_jobs(raw):
    data = json.loads(raw)
    if data.get("ok") is not True or not isinstance(data.get("jobs"), list):
        raise ValueError("Formato da busca de vagas mudou")
    items = []
    for row in data["jobs"]:
        if not re.fullmatch(r"ariquemes,\s*ro(?:,\s*br)?",clean(row.get("location")),re.I):
            continue
        url = row.get("url","")
        if not re.fullmatch(r"https://www\.123vagas\.com\.br/vaga/[a-zA-Z0-9_-]+",url) or not str(row.get("id")).isdigit():
            continue
        try:
            date = dt.date.fromisoformat(row["postedAt"][:10])
        except (KeyError, TypeError, ValueError):
            continue
        items.append(job_fields(row.get("title"),row.get("company"),date,url,"v"+str(row["id"]),
                                "123Vagas",clean(row.get("employmentType")),clean(row.get("workModel"))))
    return grouped(items)


def parse_city_jobs(raw, portal):
    aki = portal == "ContratadoAKI"
    entries = re.findall(r'<article\b[^>]*class="job-card(?: [^"]*)?"[^>]*>(.*?)</article>',raw,re.S)
    if not entries and not re.search(r"(nenhum anúncio|nenhuma vaga|0 vagas ativas agora\b)",raw,re.I):
        raise ValueError("O formato da lista de vagas mudou")
    items = []
    recognized = 0
    for card in entries:
        if aki:
            url = capture(r'href="(https://contratadoaki\.com\.br/ro/ariquemes/[a-z0-9-]+/)"',card)
            city = capture(r'class="job-meta">\s*<span>(.*?)</span>',card)
            title = re.split(r" na empresa |, Ariquemes/RO",capture(r'class="job-cardtitle">(.*?)</div>',card),flags=re.I)[0]
            company = capture(r'class="jh-company">(.*?)</div>',card)
            date = capture(r'class="jh-time">(\d{2}/\d{2}/\d{4})',card)
            contract = capture(r'class="tag tag-[^"]+">([^<]+)',card)
            salary = capture(r'class="job-salary[^"]*">([^<]+)',card)
            mode = ""
        else:
            url = capture(r'href="(https://agenciasertao\.com/empregos/vaga/[a-z0-9-]+/)"',card)
            city = capture(r'class="job-city-link"[^>]*>(.*?)</a>',card)
            title = capture(r'<h3>(.*?)</h3>',card).replace("<","").replace(">","")
            company = capture(r'class="company">(.*?)</p>',card)
            date = capture(r'Publicado em (\d{2}/\d{2}/\d{4})',card)
            contract = capture(r'class="badge">([^<]+)',card)
            mode = capture(r'<span>(Presencial|Híbrido|Remoto|Home office)</span>',card)
            salary = ""
        if not all((city,title,company,date,url)) or len(url)>=160:
            continue
        recognized += 1
        if not re.fullmatch(r"Ariquemes\s*[,-]\s*RO",city,re.I):
            continue
        try:
            posted = dt.datetime.strptime(date,"%d/%m/%Y").date()
        except ValueError:
            continue
        uid = ("ak" if aki else "ag")+hashlib.sha256(url.encode()).hexdigest()[:13]
        items.append(job_fields(title,company,posted,url,uid,portal,contract,mode,salary))
    if entries and not recognized:
        raise ValueError("Fichas sem campos essenciais")
    return grouped(items)


def parse_ag(raw):
    return parse_city_jobs(raw,"Agência Sertão")


def parse_ak(raw):
    return parse_city_jobs(raw,"ContratadoAKI")



def parse_ad(raw):
    cards = re.split(r'<div [^>]*class="[^"]*imovel-box-single[^"]*"', raw)[1:]
    if not cards:
        raise ValueError("Catálogo AD sem fichas reconhecidas")
    entries = {}
    for card in cards:
        if re.search(r"reserved-overlay|imóvel reservado|proposta-1\.png|imóvel indisponível", card, re.I):
            continue
        url = capture(r'href="(https://adimoveisro\.com\.br/imovel/\d+/[a-z0-9-]+/)"', card)
        code = capture(r'/imovel/(\d+)/', url)
        kind = capture(r'/imovel/\d+/(apartamento|casa|sobrado|kitnet)-', url)
        raw_price = capture(r'itemprop="price">\s*R\$\s*([\d.,]+)', card)
        rooms = capture(r'<span>\s*(\d+)\s*</span>\s*<small>Quarto', card)
        suites = capture(r'<span>\s*(\d+)\s*</span>\s*<small>Suíte', card)
        advertised = capture(r'(\d+) quartos? sendo', clean(card))
        if advertised:
            rooms = advertised
        elif re.search(r'1 suíte, 1 quarto',clean(card),re.I):
            rooms = '2'
        if not rooms:
            rooms = suites
        area = capture(r'fa-compress-arrows-alt"></i>\s*<span>([\d.,]+)', card)
        location = capture(r'itemprop="streetAddress">(.*?)</h3>', card)
        if not all((code, kind, rooms, raw_price)) or not re.search(r"-\s*Ariquemes\s*/\s*RO", location, re.I):
            continue
        addr = location.split(" - ")[0].split(",")
        if len(addr)<2:
            continue
        zone = addr[-1].strip().replace("Bnh","BNH")
        street = addr[0].strip()
        price = amount(raw_price)
        if not 200 <= price <= 50000:
            continue
        entry = dict(id="ad"+code, kind=kind.capitalize(), source="AD Imóveis", code=code,
                     price=price, rooms=int(rooms), zone=zone, street=street, area=area, urls=[url])
        if suites and int(suites)>int(rooms):
            entry["extra"]="A ficha diverge sobre o número de suítes. Confirme a distribuição dos quartos."
        for name, pattern in (("annual", r"Seguro Incêndio \(Anual\):\s*R\$\s*([\d.,]+)"),
                              ("tax", r"IPTU\s*R\$\s*([\d.,]+)"),
                              ("condo", r"Condomínio\s*R\$\s*([\d.,]+)")):
            value = capture(pattern, card)
            if value:
                entry[name] = amount(value)
        key = (location, rooms, price, area, entry.get("annual"), entry.get("tax"), entry.get("condo"))
        if key in entries:
            if url not in entries[key]["urls"]:
                entries[key]["urls"].append(url)
        else:
            entries[key] = entry
    return list(entries.values())


def parse_ais(raw):
    found, items = False, {}
    for section in re.split(r"<!--\s*item\s*-->", raw,flags=re.I)[1:]:
        script = re.search(r'<script type="application/ld\+json">\s*(.*?)</script>', section,re.S|re.I)
        if not script:
            continue
        try:
            offer = json.loads(script[1])
        except ValueError:
            continue
        if str(offer.get("@type","")).lower()!="rentaction":
            continue
        found = True
        obj = offer.get("object",{})
        title = clean(obj.get("name"))
        url = obj.get("url","")
        loc = obj.get("address",{})
        target = re.fullmatch(r"https://aislansantosimoveis\.com\.br/imovel/(\d+)/(casa|apartamento)-locacao-ariquemes-ro-[a-z0-9-]+",url)
        if not target or loc.get("addressLocality")!="Ariquemes" or loc.get("addressRegion")!="RO":
            continue
        if re.search(r"\breservad[oa]\b|indisponível|ponto comercial|imóvel comercial",clean(section),re.I):
            continue
        rooms = capture(r"(\d+)\s*dormit", title)
        if not rooms and re.search(r"\b0?1 quarto sendo su[ií]te\b",clean(section.split('<script type="application/ld+json">')[0])+" "+clean(re.sub(r"<script.+?</script>"," ",section,flags=re.S|re.I)),re.I):
            rooms = "1"
        zone = capture(r"bairro\s+([^,]+)", title)
        if not rooms or not zone or not re.fullmatch(r"[\d.,]+",str(offer.get("price",""))):
            continue
        price = amount(str(offer["price"]))
        if not 200 <= price <= 50000:
            continue
        code = capture(r'Ref:\s*([\d/.-]+)',clean(section)) or target[1]
        items[url] = dict(id="as"+target[1], kind=target[2].capitalize(), source="Aislan Santos",
                          code=code, price=price, rooms=int(rooms), zone=zone.title(), street="", urls=[url])
    if not found:
        raise ValueError("Catálogo sem dados estruturados")
    return list(items.values())


AGENCIA = "https://agenciasertao.com/empregos/ariquemes-ro"
AKI = "https://contratadoaki.com.br/ro/ariquemes/"
AD_CIDADE = "https://adimoveisro.com.br/aluguel/"
SOURCES = {
    "jobs": ([VAGAS],parse_jobs),
    "agencia": ([AGENCIA, AGENCIA+"?pagina=2", AGENCIA+"?pagina=3"],parse_ag),
    "contratado": ([AKI, AKI+"?page=2", AKI+"?page=3"],parse_ak),
    "ad": ([AD_CIDADE+p for p in ("casa/ariquemes/","apartamento/ariquemes/",
                                  "casa/ariquemes/com-suite/","casa/ariquemes/2-vagas/")],parse_ad),
    "casas": ([AIS+"casa"],parse_ais),
    "apartamentos": ([AIS+"apartamento"],parse_ais),
}


def collect(urls,parser,reader=fetch):
    jobs = parser in (parse_jobs,parse_ak,parse_ag)
    rows=[]
    missing=0
    for i,url in enumerate(urls):
        if i and reader is fetch:
            time.sleep(1)
        try:
            try:
                page=reader(url)
            except HTTPError as err:
                # Só repetir uma vez em caso de erro temporário do servidor.
                # Uma recusa de acesso ou um limite de uso encerra a consulta.
                if err.code not in (500, 502, 503, 504) or err.headers.get("Retry-After"):
                    raise
                time.sleep(2)
                page=reader(url)
            rows.extend(parser(page))
        except Exception as exc:
            missing+=1
            cause = f"HTTP {exc.code}" if isinstance(exc, HTTPError) else type(exc).__name__
            print(f"{urlsplit(url).hostname} · leitura {i+1} indisponível ({cause})")
            if isinstance(exc, PermissionError) or (isinstance(exc, HTTPError) and
                    (exc.code in (401, 403, 429) or exc.headers.get("Retry-After"))):
                break
            continue
        if parser in (parse_ag,parse_ak) and i+1 < len(urls) and urls[i+1] not in page:
            break
    if missing and not rows:
        raise ValueError("Nenhum resultado válido após falha")
    if jobs:
        rows=grouped(rows)
    else:
        # Um anúncio pode aparecer em várias categorias.
        seen=set()
        unique=[]
        for row in rows:
            if seen.intersection(row["urls"]):
                continue
            seen.update(row["urls"])
            unique.append(row)
        rows=unique
    block=dict(checked=TODAY.isoformat(),items=rows)
    if missing:
        block["degraded"]=True
    return block


def last_reading(reference=OUT, cached=ROOT / ".ultimo" / "feed.json"):
    """Só usa uma cópia anterior se a coleta daquela fonte for mais recente."""
    feed = json.loads(reference.read_text(encoding="utf-8")) if reference.exists() else {}
    if not cached.exists():
        return feed
    try:
        previous = json.loads(cached.read_text(encoding="utf-8"))
        for key in (*SOURCES, "sine"):
            block = previous.get(key) or {}
            checked = block.get("checked") or ""
            original = feed.get(key, {}).get("checked") or ""
            if (original < checked <= TODAY.isoformat() and
                    isinstance(block.get("items"), list) and
                    all(isinstance(row, dict) for row in block["items"])):
                feed[key] = block
    except (ValueError, AttributeError, TypeError, OSError):
        print("::warning::Não foi possível ler parte da cópia anterior.")
    return feed


def update():
    feed = last_reading()
    failures=[]
    for key,(urls,parser) in SOURCES.items():
        try:
            feed[key]=collect(urls,parser)
            print(key,len(feed[key]["items"]),"registros")
            if feed[key].get("degraded"):
                print(f"::warning::Consulta parcial em {key}.")
        except Exception as exc:
            print(f"::warning::{key} sem atualização ({type(exc).__name__}). Mantida a data da leitura anterior.")
            failures.append(key)
            feed.setdefault(key,dict(checked=None,items=[]))["degraded"]=True
    try:
        feed["sine"]=collect_sine(TODAY,job_fields,allowed)
        print("Emprego Certo",len(feed["sine"]["items"]),"anúncios públicos")
        if feed["sine"].get("degraded"):
            print("::warning::Parte das fichas estaduais não pôde ser confirmada.")
    except Exception as exc:
        failures.append("sine")
        feed.setdefault("sine",dict(checked=None,items=[]))["degraded"]=True
        print(f"::warning::Emprego Certo sem atualização ({type(exc).__name__}). Mantida a leitura anterior.")
    if len(failures)==len(SOURCES)+1:
        raise SystemExit("Todos os catálogos falharam. Mantida a publicação anterior.")
    OUT.write_text(json.dumps(feed,ensure_ascii=False,indent=2)+"\n",encoding="utf8")


if __name__=="__main__":
    update()
