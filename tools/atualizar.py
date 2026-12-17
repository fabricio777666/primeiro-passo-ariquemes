"""Índice de links públicos de Ariquemes. Python 3.11+, somente biblioteca padrão."""
import datetime as dt
import html
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.robotparser import RobotFileParser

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


def fetch(url):
    host = urlsplit(url).netloc
    if host not in ROBOTS:
        robots = RobotFileParser()
        robots.parse(download("https://" + host + "/robots.txt").splitlines())
        ROBOTS[host] = robots
    if not ROBOTS[host].can_fetch(UA, url):
        raise PermissionError("A fonte restringiu acesso automatizado")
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


def parse_jobs(raw):
    data = json.loads(raw)
    if data.get("ok") is not True or not isinstance(data.get("jobs"), list):
        raise ValueError("Formato da busca de vagas mudou")
    items = {}
    for row in data["jobs"]:
        if not re.fullmatch(r"ariquemes,\s*ro(?:,\s*br)?", clean(row.get("location")), re.I):
            continue
        title, company = clean(row.get("title")), clean(row.get("company"))
        url = row.get("url", "")
        if not re.fullmatch(r"https://www\.123vagas\.com\.br/vaga/[a-zA-Z0-9_-]+", url):
            continue
        key = norm(company + " " + title)
        if not title or not company or not str(row.get("id")).isdigit():
            continue
        # Recorte para quem procura o primeiro emprego.
        if re.search(r"banco de talent|aposta|cassino|tabac|bebida|cervej|vape|motori|eletricis|diretor|gerente|supervisor|senior|vigilante|noturn|autonomo", key):
            continue
        try:
            date = dt.date.fromisoformat(row["postedAt"][:10])
        except (KeyError, TypeError, ValueError):
            continue
        if not 0 <= (TODAY-date).days <= 45:
            continue
        field = norm(title)
        group = "Outras áreas"
        for rx, name in [(r"aprendiz|estagi", "Aprendiz e estágio"),
                         (r"informatic|suporte|sistemas|tecnologia|\bti\b", "Tecnologia"),
                         (r"admin|assistente adm|contabil|financeir|escritorio|credito|crediarista", "Administrativo"),
                         (r"estoque|expedicao|logistica|almoxarif", "Estoque"),
                         (r"atend|vendas?|loja|comercial|caixa|recepc", "Comércio")]:
            if re.search(rx, field):
                group = name
                break
        item = dict(id="v"+str(row["id"]), title=title.strip(" -"), company=company,
                    date=date.isoformat(), group=group, url=url)
        if key not in items or item["date"] > items[key]["date"]:
            items[key] = item
    return sorted(items.values(), key=lambda v: v["date"], reverse=True)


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
        if not 200 <= price <= 3000:
            continue
        entry = dict(id="ad"+code, kind=kind.capitalize(), source="AD Imóveis", code=code,
                     price=price, rooms=int(rooms), zone=zone, street=street, area=area, urls=[url])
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
        zone = capture(r"bairro\s+([^,]+)", title)
        if not rooms or not zone or not re.fullmatch(r"[\d.,]+",str(offer.get("price",""))):
            continue
        price = amount(str(offer["price"]))
        if not 200 <= price <= 3000:
            continue
        code = capture(r'Ref:\s*([\d/.-]+)',clean(section)) or target[1]
        items[url] = dict(id="as"+target[1], kind=target[2].capitalize(), source="Aislan Santos",
                          code=code, price=price, rooms=int(rooms), zone=zone.title(), street="", urls=[url])
    if not found:
        raise ValueError("Catálogo sem dados estruturados")
    return list(items.values())


SOURCES = {
    "jobs": (VAGAS, parse_jobs),
    "ad": (AD, parse_ad),
    "casas": (AIS+"casa", parse_ais),
    "apartamentos": (AIS+"apartamento", parse_ais),
}


def update():
    feed = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    failures = []
    for key, (url, parser) in SOURCES.items():
        try:
            items = parser(fetch(url))
            feed[key] = dict(checked=TODAY.isoformat(),items=items)
            print(key, len(items), "registros")
        except Exception as exc:
            print(f"::warning::{key} sem atualização ({type(exc).__name__}). Mantida a data da última leitura.")
            failures.append(key)
            feed.setdefault(key,dict(checked=None,items=[]))["degraded"] = True
    OUT.write_text(json.dumps(feed,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    if len(failures)==len(SOURCES):
        raise SystemExit("Todos os catálogos falharam. Mantida a publicação anterior.")


if __name__=="__main__":
    update()

