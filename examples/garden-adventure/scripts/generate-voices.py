#!/usr/bin/env python3
"""Build a private, self-contained Persian narration review; never modify game assets."""
import argparse
import base64
import hashlib
import html
import json
from pathlib import Path
import re
import subprocess
import wave


SPEAKERS = {"narrator": ("نقال", 140, 38), "simurgh": ("سیمرغ", 127, 48)}
KINDS = {"original": "داستان و گفت‌وگوی ابداعی بازی", "retelling": "بازگویی آزاد شاهنامه"}


def load_manifest(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if data["schemaVersion"] != 1 or data["status"] != "draft":
        raise ValueError("Expected version-1 draft manifest")
    if not re.fullmatch(r"[a-z0-9-]+", data["revision"]):
        raise ValueError("Invalid revision")
    sources = data["sources"]
    if not all(url.startswith("https://www.iranicaonline.org/articles/") for url in sources.values()):
        raise ValueError("Unrecognized literary source")
    seen = set()
    for line in data["lines"]:
        ident = line["id"]
        if not re.fullmatch(r"[a-z0-9-]+", ident) or ident in seen:
            raise ValueError("Invalid or duplicate line ID")
        seen.add(ident)
        if line["speaker"] not in SPEAKERS or line["kind"] not in KINDS:
            raise ValueError("Unknown speaker or adaptation kind")
        if not line["scene"].strip() or not re.search(r"[\u0600-\u06ff]", line["text"]):
            raise ValueError("Missing Persian scene or text")
        if not all(source in sources for source in line["sources"]):
            raise ValueError("Unknown source reference")
        if line["kind"] == "retelling" and not line["sources"]:
            raise ValueError("Retellings must cite a source")
    if not seen:
        raise ValueError("No narration lines")
    return data


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def synthesize(line, destination, args):
    speaker, rate, pitch = SPEAKERS[line["speaker"]]
    if args.engine == "espeak":
        command = [args.espeak, "-v", "fa", "-s", str(rate), "-p", str(pitch), "-w", str(destination), "--stdin"]
    else:
        model = args.narrator_model if line["speaker"] == "narrator" else args.simurgh_model
        command = [args.piper, "-m", str(model), "-f", str(destination)]
    subprocess.run(command, input=line["text"], encoding="utf-8", check=True, timeout=180)
    with wave.open(str(destination), "rb") as wav:
        if wav.getnframes() == 0:
            raise ValueError(f"Empty audio for {speaker}: {line['id']}")
        return round(wav.getnframes() / wav.getframerate(), 2)


def render_review(data, output, records, engine):
    esc = html.escape
    by_id = {record["id"]: record for record in records}
    cards = []
    for line in data["lines"]:
        ident = line["id"]
        record = by_id.get(ident)
        audio = ""
        if record:
            payload = base64.b64encode((output / record["file"]).read_bytes()).decode("ascii")
            audio = f'<audio controls preload="none" src="data:audio/wav;base64,{payload}"></audio>'
        refs = " · ".join(f'<a href="{esc(data["sources"][key], quote=True)}">{esc(key)}</a>' for key in line["sources"])
        cards.append(f'''<article data-line="{ident}"><small dir="ltr">{ident}</small>
<h2>{esc(line['scene'])}</h2><p class="meta">{SPEAKERS[line['speaker']][0]} · {KINDS[line['kind']]}</p>
<p class="script">{esc(line['text'])}</p>{audio}<p class="meta">{refs}</p>
<label>نظر شما <select><option value="pending">در انتظار بررسی</option><option value="approve">تأیید متن</option><option value="revise">نیاز به بازنویسی</option><option value="pronunciation">اصلاح تلفظ</option></select></label>
<textarea aria-label="یادداشت برای {ident}" placeholder="اصلاح متن، لحن یا تلفظ"></textarea></article>''')
    page = f'''<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(data['title'])}</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#f5efdf;color:#253f36;font:18px/1.9 Tahoma,Arial,sans-serif}}main{{max-width:880px;margin:auto;padding:24px}}article,header{{background:#fffaf0;border:1px solid #d6c6a5;border-radius:16px;padding:20px;margin:16px 0}}h1,h2,p{{margin:0 0 12px}}h2{{font-size:20px}}.meta,small{{color:#52675d;font-size:14px}}.script{{font-size:21px}}audio,textarea{{display:block;width:100%;margin:12px 0}}textarea,select,button{{font:inherit;padding:8px;border:1px solid #9aab9e;border-radius:8px}}textarea{{min-height:80px}}button{{background:#285b49;color:white;cursor:pointer}}a{{color:#246550}}:focus-visible{{outline:3px solid #bb743c;outline-offset:3px}}
</style><main><header><small>پیش‌نویس برای بازبینی · {esc(data['revision'])}</small><h1>{esc(data['title'])}</h1>
<p>همهٔ متن‌ها بازگویی آزاد یا داستان ابداعی‌اند، نه نقل قول مستقیم فردوسی. صداهای آزمایشی مصنوعی‌اند و هنوز تأیید نشده‌اند.</p><p dir="ltr">Engine: {esc(engine)}</p><button id="export">دریافت نظرهای بازبینی</button></header>{''.join(cards)}<p>نظرها را پیش از بستن صفحه دریافت کنید. این صفحه داده‌ای به سرور نمی‌فرستد.</p></main>
<script>
document.addEventListener('play',e=>{{if(e.target instanceof HTMLAudioElement)for(const a of document.querySelectorAll('audio'))if(a!==e.target)a.pause()}},true);
document.getElementById('export').onclick=()=>{{const reviews=Array.from(document.querySelectorAll('article'),a=>({{id:a.dataset.line,decision:a.querySelector('select').value,note:a.querySelector('textarea').value}}));const blob=new Blob([JSON.stringify({{revision:{json.dumps(data['revision'])},reviews}},null,2)],{{type:'application/json'}});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='narrative-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}};
</script></html>'''
    (output / "review.html").write_text(page, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, default=Path(__file__).resolve().parent.parent / "src/content/voice/narration.json")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--engine", choices=["none", "espeak", "piper"], default="none")
    parser.add_argument("--espeak", default="espeak")
    parser.add_argument("--piper", default="piper")
    parser.add_argument("--narrator-model", type=Path)
    parser.add_argument("--simurgh-model", type=Path)
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    data = load_manifest(args.manifest)
    print(f"Validated {len(data['lines'])} draft narration lines")
    if args.validate_only:
        return
    if args.output is None:
        parser.error("--output is required")
    if args.engine == "piper":
        for model in (args.narrator_model, args.simurgh_model):
            if model is None or not model.is_file() or not Path(str(model) + ".json").is_file():
                parser.error("Piper requires two local model paths and matching .onnx.json files (may be the same model)")
    output = args.output.resolve()
    if output.exists():
        parser.error("Output directory must not already exist")
    output.mkdir(parents=True)
    records = []
    for line in data["lines"]:
        if args.engine == "none":
            continue
        dest = output / (line["id"] + ".wav")
        duration = synthesize(line, dest, args)
        records.append({"id": line["id"], "file": dest.name, "seconds": duration, "sha256": digest(dest), "textSha256": hashlib.sha256(line["text"].encode()).hexdigest()})
    provenance = {"status": "draft-not-approved", "engine": args.engine, "manifestSha256": digest(args.manifest), "clips": records}
    if args.engine == "piper":
        provenance["models"] = {key: {"sha256": digest(model), "configSha256": digest(Path(str(model) + ".json"))} for key, model in (("narrator", args.narrator_model), ("simurgh", args.simurgh_model))}
    (output / "provenance.json").write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    (output / "narration.json").write_bytes(args.manifest.read_bytes())
    render_review(data, output, records, args.engine)
    print(f"Review: {output / 'review.html'}")


if __name__ == "__main__":
    main()
