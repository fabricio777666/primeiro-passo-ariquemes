"""Leitura das fichas públicas do Emprego Certo, sem entrar em uma conta."""
from datetime import date, datetime
import hashlib
import os
import re
import shutil
import time
from urllib.parse import urlsplit

CITY = "Ariquemes"
SOURCE = "Emprego Certo"
ROOT = "https://rondoniasocial.ro.gov.br"
SEARCH = ROOT + "/empregocerto/vagas"
PUBLIC_PATH = r"/empregocerto/vagas/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}"
URL = re.compile(re.escape(ROOT) + PUBLIC_PATH)
CARD = 'a[href^="/empregocerto/vagas/"]'
LOCATION = re.compile(r"^Ariquemes\s*[-–]\s*RO$", re.I | re.M)
CLOSES = re.compile(r"Disponível até\s+(\d{2}/\d{2}/\d{4})", re.I)
MAX_PAGES = 6
MAX_DETAILS = 45


def part(pattern, data):
    match = re.search(pattern, data, re.I | re.M)
    return match[1].strip() if match else ""


def day(text):
    return datetime.strptime(text,"%d/%m/%Y").date()


def parse_card(path, text, today, make_job):
    """Usa apenas os campos públicos anteriores à descrição. Nunca deduz o empregador."""
    if not re.fullmatch(PUBLIC_PATH, path):
        return None
    lines = [" ".join(row.split()) for row in text.splitlines() if row.strip()]
    if len(lines)<6 or not LOCATION.fullmatch(lines[0]):
        return None
    posted = part(r"Publicado em (\d{2}/\d{2})\b",lines[1])
    if not posted:
        return None
    try:
        stamp=day(posted+"/"+str(today.year))
        if stamp>today and today.month==1 and stamp.month==12:
            stamp=date(today.year-1,stamp.month,stamp.day)
    except ValueError:
        return None
    slot = next((i for i,v in enumerate(lines[:12]) if re.fullmatch(r"\d+ vagas?",v,re.I)),0)
    if slot<6:
        return None
    salary, hours = lines[slot-2:slot]
    caption = lines[3]
    if not caption or not re.match(r"R\$|A combinar|N[aã]o informado",salary,re.I):
        return None
    caption=re.sub(r"\bVendendor\b","Vendedor",caption,flags=re.I)
    uid = "ro"+hashlib.sha256(path.encode()).hexdigest()[:14]
    job = make_job(caption, "Empresa confidencial", stamp, ROOT+path, uid, SOURCE, hours, "", salary)
    if job:
        job["openings"] = int(lines[slot].split()[0])
        # Duas empresas confidenciais podem ter vagas com o mesmo título.
        job["key"] = uid
    return job


def enrich(job, text, today):
    """Confere a cidade e a validade antes de incluir atributos da ficha."""
    if not LOCATION.search(text) or re.search(r"vaga (encerrada|expirada|indisponível)",text,re.I):
        return None
    until = CLOSES.search(text)
    if until:
        end = day(until[1])
        if end<today:
            return None
        job["until"] = end.isoformat()
    posted = part(r"Publicada em (\d{2}/\d{2}/\d{4})",text)
    if posted:
        stamp=day(posted)
        if not 0 <= (today-stamp).days <= 45:
            return None
        job["date"]=stamp.isoformat()
    degree = part(r"^Escolaridade mínima:[ \t]*([^\n]{1,55})",text)
    experience = part(r"^Experiência anterior:[ \t]*([^\n]{1,60})",text)
    if degree and not re.search(r"\d|[@/]",degree):
        job["education"]=degree
    if experience:
        if re.search(r"n[aã]o (?:é )?(?:exig|necess|precis)|dispens|sem experi",experience,re.I):
            job["experience"]="Sem experiência exigida"
        elif re.fullmatch(r"(?:mínimo de )?\d+ (?:ano|anos|m[eê]s|meses|dia|dias)",experience,re.I):
            job["experience"]=experience
    mode=part(r"^(Presencial|Híbrido|Remoto(?: / Home office)?|Sem endereço fixo)$",text)
    if mode:
        job["mode"]=mode.split(" / ")[0]
    return job


def browser_options():
    custom=os.environ.get("PP_BROWSER")
    chrome=custom or shutil.which("google-chrome") or shutil.which("chromium")
    return {"executable_path":chrome} if chrome else {}


def list_cards(page, timeout, first_job=False):
    """Segue o filtro e a paginação que um visitante sem conta consegue usar."""
    page.goto(SEARCH,wait_until="domcontentloaded",timeout=timeout)
    option=page.locator("option").filter(has_text=re.compile("^Ariquemes$"))
    option.first.wait_for(state="attached")
    if first_job:
        page.get_by_role("button",name="Não Precisa de Experiência",exact=True).first.click()
        page.wait_for_load_state("networkidle",timeout=9500)
    city=page.locator("select").filter(has=option).first
    city.select_option(label=CITY)
    cards=page.locator(CARD).filter(has_text=re.compile(r"Ariquemes\s*-\s*RO",re.I))
    empty=page.get_by_text(re.compile(r"^(?:0 vagas encontradas|Nenhuma vaga encontrada|Mostrando 0 vagas)",re.I))
    cards.first.or_(empty.first).first.wait_for(state="visible")
    if first_job:
        page.wait_for_load_state("networkidle",timeout=9500)
        applied=page.locator("body").inner_text().casefold().split("ordenar por")[0]
        if "não precisa de experiência" not in applied or "ariquemes" not in applied:
            raise ValueError("Não foi possível confirmar o filtro de experiência")
    if empty.count() and empty.first.is_visible() and not cards.count():
        return [],False
    collected={}
    for _ in range(MAX_PAGES):
        cards.first.wait_for(state="visible")
        first=cards.first.get_attribute("href")
        for card in cards.all():
            path=card.get_attribute("href")
            if path and re.fullmatch(PUBLIC_PATH,path):
                collected[path]=card.inner_text()
        count=part(r"Mostrando (\d+) vagas?",page.locator("body").inner_text())
        if count and len(collected)>=int(count):
            break
        next_button=page.get_by_text("Próxima página",exact=True).last
        if not next_button.count() or not next_button.is_visible():
            break
        if not first or not re.fullmatch(PUBLIC_PATH,first):
            raise ValueError("Página de vagas sem links válidos")
        next_button.click(timeout=4500)
        page.locator(f'a[href="{first}"]').wait_for(state="detached")
    if not collected:
        raise ValueError("A busca estadual não exibiu fichas reconhecíveis")
    return list(collected.items()), bool(count and int(count)>len(collected))


def collect_sine(today, make_job, allowed):
    from playwright.sync_api import sync_playwright, Error
    allowed(SEARCH)
    started=time.monotonic()
    with sync_playwright() as pl:
        browser=pl.chromium.launch(headless=True, **browser_options())
        try:
            page=browser.new_page(locale="pt-BR",timezone_id="America/Porto_Velho")
            page.set_default_timeout(18000)
            records, partial=list_cards(page,32000)
            # Apenas um resultado positivo no filtro oficial permite afirmar que
            # não é necessário ter experiência. O silêncio da ficha não basta.
            try:
                selected, incomplete=list_cards(page,32000,first_job=True)
                beginners={path for path,_ in selected} if not incomplete else set()
                partial = partial or incomplete
            except (Error,ValueError):
                beginners=set()
                partial=True
            result=[]
            for href,text in records:
                job=parse_card(href,text,today,make_job)
                if not job:
                    continue
                if len(result)>=MAX_DETAILS or time.monotonic()-started>155:
                    partial=True
                    break
                allowed(job["url"])
                try:
                    time.sleep(.45)
                    page.goto(job["url"],wait_until="domcontentloaded",timeout=15500)
                    page.get_by_text(re.compile(r"^Publicada em \d{2}/\d{2}/\d{4}",re.I)).first.wait_for(timeout=9500)
                    if not URL.fullmatch(page.url) or urlsplit(page.url).path!=href:
                        raise ValueError("Ficha redirecionada")
                    details=page.locator("body").inner_text()
                    job=enrich(job,details,today)
                except (Error,ValueError):
                    partial=True
                    continue
                if job:
                    if href in beginners and not job.get("experience"):
                        job["experience"]="Sem experiência exigida"
                    result.append(job)
            if records and not result:
                raise ValueError("Não foi possível confirmar as vagas estaduais")
            block={"checked":today.isoformat(),"items":result}
            if partial:
                block["degraded"]=True
            return block
        finally:
            browser.close()
