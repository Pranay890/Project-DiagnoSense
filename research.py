"""Public medical evidence retrieval. Only catalog topics leave this module."""

import json
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import asdict, dataclass
from datetime import datetime
from functools import lru_cache
from html import unescape
from threading import Lock
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

import httpx

# Fixed search vocabulary keeps report content, identifiers and free text out of URLs.
CATALOG = {
    "hemoglobin": r"ha?emoglobin(?! a1c)|hb|hgb|ana?emia",
    "complete blood count": r"cbc|complete blood count|white (blood )?cells?|red blood cells?|wbc|rbc|platelets?|plt|ha?ematocrit|hct",
    "A1C": r"hb\s*a1c|a1c|glycated h[ae]+moglobin|hemoglobin a1c",
    "blood glucose": r"glucose|blood sugar|fbs",
    "thyroid": r"tsh|thyroid|hypothyroidism|hyperthyroidism",
    "lab results": r"reference ranges?|lab results?",
    "headache": r"headaches?|head aches?|migraine[s]?|head hurts|cephalalgia",
    "fatigue": r"fatigue|tired(ness)?|exhausted|low energy",
    "fever": r"fever(ish)?|high temperature|pyrexia",
    "cough": r"cough(s|ing)?",
    "sore throat": r"sore throat|throat pain",
    "chest pain": r"chest (pain|pressure|tightness)",
    "breathing problems": r"shortness of breath|dyspn[oe]+a|breathless(ness)?",
    "abdominal pain": r"abdominal pain|stomach ?(ache|pain)|belly pain",
    "diarrhea": r"diarrh[o]?ea|loose stools?",
    "nausea": r"nausea|vomit(ing)?|nauseous",
    "dizziness": r"dizz(y|iness)|vertigo",
    "back pain": r"back (pain|ache)|backache",
    "pain": r"pain|aches?",
    "rash": r"rashes|rash|itching",
    "sleep": r"insomnia|sleep|sleeplessness",
    "allergy": r"allerg(y|ies|ic)",
    "blood pressure": r"blood pressure|hypertension|bp",
    "diabetes": r"diabet(es|ic)",
    "asthma": r"asthma",
    "influenza": r"flu|influenza",
    "COVID-19": r"covid([ -]?19)?|coronavirus",
    "cholesterol": r"cholesterol|ldl|hdl|lipids?|triglycerides?",
    "iron": r"ferritin|iron",
    "vitamin D": r"vitamin d",
    "vitamin B12": r"vitamin b12|b12",
    "kidney": r"kidneys?|creatinine|egfr|renal",
    "liver": r"liver|sgpt|sgot|bilirubin",
    "electrocardiogram": r"ecg|ekg|electrocardiogram",
    "heart": r"heart|palpitations?",
    "anxiety": r"anxiety|anxious",
    "depression": r"depression|depressed",
    "dehydration": r"dehydration|dehydrated",
    "pneumonia": r"pneumonia",
    "malaria": r"malaria",
    "dengue": r"dengue",
    "arthritis": r"arthritis|joint pain",
    "obesity": r"obesity|overweight",
    "nutrition": r"nutrition|healthy diet",
}
WHO = {
    "headache": "headache-disorders",
    "hemoglobin": "anaemia",
    "iron": "anaemia",
    "complete blood count": "anaemia",
    "blood pressure": "hypertension",
    "diabetes": "diabetes",
    "A1C": "diabetes",
    "blood glucose": "diabetes",
    "asthma": "asthma",
    "diarrhea": "diarrhoeal-disease",
    "malaria": "malaria",
    "COVID-19": "coronavirus-disease-(covid-19)",
    "dengue": "dengue-and-severe-dengue",
    "obesity": "obesity-and-overweight",
    "nutrition": "healthy-diet",
    "back pain": "low-back-pain",
    "depression": "depression",
    "influenza": "influenza-(seasonal)",
    "anxiety": "anxiety-disorders",
}
CLINIC = {
    "headache": "diseases/9639-headaches",
    "cough": "symptoms/17755-cough",
    "fatigue": "symptoms/21206-fatigue",
    "fever": "symptoms/10880-fever",
}
NHS = {
    "headache": "headaches",
    "fatigue": "tiredness-and-fatigue",
    "cough": "cough",
    "sore throat": "sore-throat",
    "dizziness": "dizziness",
    "abdominal pain": "stomach-ache",
    "back pain": "back-pain",
    "fever": "fever-in-adults",
    "breathing problems": "shortness-of-breath",
}
# Public patient education links and titles, no copies of third-party articles.
PUBLIC = {
    "headache": "headache",
    "fatigue": "fatigue",
    "fever": "fever",
    "cough": "cough",
    "diabetes": "diabetes",
    "asthma": "asthma",
    "blood pressure": "highbloodpressure",
    "thyroid": "thyroiddiseases",
    "blood glucose": "bloodsugar",
    "cholesterol": "cholesterol",
    "breathing problems": "breathingproblems",
    "hemoglobin": "anemia",
    "iron": "iron",
    "complete blood count": "lab-tests/complete-blood-count-cbc/",
    "A1C": "lab-tests/hemoglobin-a1c-hba1c-test/",
    "lab results": "lab-tests/how-to-understand-your-lab-results/",
}


def topics(text):
    matches = [
        (m.start(), name)
        for name, rx in CATALOG.items()
        if (m := re.search(r"\b(?:" + rx + r")\b", text, re.IGNORECASE))
    ]
    result = [name for _, name in sorted(matches)]
    if len(result) > 1 and "pain" in result:
        result.remove("pain")
    return result[:5]


@dataclass(frozen=True)
class Evidence:
    source: str
    text: str
    url: str
    kind: str
    date: str = ""


def clean(raw):
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", raw)).split())


def get(url, **params):
    with httpx.stream(
        "GET",
        url,
        params=params or None,
        timeout=6.0,
        headers={"User-Agent": "DiagnoSense/2.0 educational research"},
    ) as r:
        r.raise_for_status()
        body = bytearray()
        for chunk in r.iter_bytes():
            body.extend(chunk)
            if len(body) > 1300000:
                raise ValueError("Response too large")
        return body.decode("utf-8", errors="replace")


def medline(topic):
    root = ET.fromstring(
        get(
            "https://wsearch.nlm.nih.gov/ws/query",
            db="healthTopics",
            term=topic,
            retmax=3,
        )
    )
    out = []
    for doc in root.findall(".//document"):
        url = doc.get("url", "")
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.netloc != "medlineplus.gov":
            continue
        title = clean(doc.findtext("./content[@name='title']", ""))
        summary = clean(doc.findtext("./content[@name='FullSummary']", ""))
        if title and len(summary) > 55:
            out.append(Evidence(title, summary[:1300], url, "MedlinePlus"))
    return out


def web_page(topic, provider):
    if provider == "Cleveland Clinic":
        url = "https://my.clevelandclinic.org/health/" + CLINIC[topic]
    elif provider == "WHO":
        url = "https://www.who.int/news-room/fact-sheets/detail/" + WHO[topic]
    elif provider == "NHS":
        url = "https://www.nhs.uk/symptoms/" + NHS[topic] + "/"
    else:
        path = PUBLIC[topic]
        url = (
            "https://medlineplus.gov/" + path + ("" if path.endswith("/") else ".html")
        )
    html = get(url)
    title = re.search(r"<title[^>]*>(.*?)</title>", html, re.DOTALL | re.IGNORECASE)
    if not title:
        return []
    heading = clean(title[1])
    body = re.split(r"<h1\b", html, flags=re.IGNORECASE)[-1]
    body = re.sub(
        r"<(style|script|nav|footer)\b[^>]*>.*?</\1>",
        "",
        body,
        flags=re.IGNORECASE | re.DOTALL,
    )
    lines = [
        clean(p)
        for p in re.findall(r"<p\b[^>]*>(.*?)</p>", body, re.DOTALL | re.IGNORECASE)
    ]
    lines = [
        p
        for p in lines
        if len(p) > 55
        and not re.search(
            r"cookie|website|subscribe|javascript|page last|feedback|email address|share this|sign up",
            p,
            re.IGNORECASE,
        )
    ]
    if not lines:
        return []
    stamp = re.search(r'<time[^>]*datetime="([^"]+)"', html)
    return [
        Evidence(
            heading,
            " ".join(lines[:5])[:1300],
            url,
            provider,
            stamp[1][:10] if stamp else "",
        )
    ]


_ncbi = Lock()
_last = 0.0


def ncbi(endpoint, **params):
    global _last
    with _ncbi:
        time.sleep(max(0, 0.36 - (time.monotonic() - _last)))
        _last = time.monotonic()
        return get(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/" + endpoint + ".fcgi",
            db="pubmed",
            **params,
        )


def pubmed(topic):
    term = (
        '"'
        + topic
        + '"[Title] AND (systematic review[pt] OR meta-analysis[pt] OR review[pt]) '
        "AND hasabstract AND english[lang] NOT retracted publication[pt]"
    )
    ids = json.loads(
        ncbi("esearch", term=term, retmax=10, sort="relevance", retmode="json")
    )["esearchresult"]["idlist"]
    if not ids:
        return []
    articles = ET.fromstring(ncbi("efetch", id=",".join(ids), retmode="xml"))
    out = []
    for article in articles.findall("./PubmedArticle"):
        pmid = article.findtext("./MedlineCitation/PMID", "")
        title = article.find(".//ArticleTitle")
        abstract = article.findall(".//Abstract/AbstractText")
        if not pmid.isdecimal() or pmid not in ids or title is None or not abstract:
            continue
        year = article.findtext(".//PubDate/Year", "")
        if year.isdecimal() and int(year) < datetime.now().year - 10:
            continue
        text = " ".join(" ".join(p.itertext()) for p in abstract)
        out.append(
            Evidence(
                "".join(title.itertext()),
                text[:1800],
                "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/",
                "PubMed",
                year,
            )
        )
    return out


@lru_cache(maxsize=192)
def public_lookup(provider, topic, hour):
    if topic not in CATALOG:
        raise ValueError("Unknown topic")
    if provider == "PubMed":
        return pubmed(topic)
    if provider == "MedlinePlus":
        return medline(topic)
    return web_page(topic, provider)


pool = ThreadPoolExecutor(max_workers=8, thread_name_prefix="evidence")


def online(keys):
    jobs = {}
    for provider, available in [
        ("MedlinePlus", CATALOG),
        ("PubMed", CATALOG),
        ("WHO", WHO),
        ("NHS", NHS),
        ("NIH", PUBLIC),
        ("Cleveland Clinic", CLINIC),
    ]:
        limit = 3 if provider == "MedlinePlus" else 1
        for i, topic in enumerate([k for k in keys if k in available][:limit]):
            label = provider if not i else provider + " · " + topic
            jobs[
                pool.submit(public_lookup, provider, topic, int(time.time() / 3600))
            ] = label
    results = []
    status = {p: "unavailable" for p in jobs.values()}
    try:
        for job in as_completed(jobs, timeout=15):
            try:
                rows = job.result()
            except (
                httpx.HTTPError,
                ET.ParseError,
                ValueError,
                KeyError,
                TypeError,
                OSError,
            ):
                continue
            status[jobs[job]] = "retrieved" if rows else "no match"
            results.extend(rows)
    except TimeoutError:
        for job in jobs:
            job.cancel()
    return results, status


def rank(keys, sources):
    """Require topic overlap, favor patient guidance and limit redundant research."""

    def score(entry):
        title = set(topics(entry.source))
        # Prevent a mere symptom mention from introducing unrelated conditions.
        if entry.kind != "Local" and not title.intersection(keys):
            return 0
        found = title.union(topics(entry.text))
        overlap = sum(
            (3 if key in title else 1) / (1 + i)
            for i, key in enumerate(keys)
            if key in found
        )
        priority = {
            "Local": 1.85,
            "WHO": 1.45,
            "NHS": 1.3,
            "MedlinePlus": 1.35,
            "NIH": 1.25,
            "PubMed": 0.55,
            "Cleveland Clinic": 1.18,
        }
        if entry.kind == "PubMed":
            overlap /= 1 + 0.09 * len(entry.source.split())
            if re.search(
                r"\b(overview|evaluation|assessment|primary care|adults|guideline|approach)\b",
                entry.source,
                re.IGNORECASE,
            ):
                overlap *= 2
        return overlap * priority[entry.kind]

    accepted = []
    for item in sorted(sources, key=lambda e: (-score(e), e.url, e.kind)):
        if not score(item) or any(
            e.url == item.url or e.text == item.text for e in accepted
        ):
            continue
        if sum(e.kind == item.kind for e in accepted) >= (
            4 if item.kind == "Local" else 2
        ):
            continue
        accepted.append(item)
    return [asdict(item) for item in accepted[:9]]
