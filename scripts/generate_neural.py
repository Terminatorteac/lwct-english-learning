"""Produce neural speech clips and model-derived timestamps for LWCT."""
import hashlib, json, os, re, subprocess, unicodedata
from pathlib import Path
import numpy as np
import torch
from kokoro import KPipeline

torch.set_num_threads(min(4, os.cpu_count() or 2))
ROOT=Path("neural-audio")
ROOT.mkdir(exist_ok=True)
texts=json.loads(Path("neural-input.json").read_text())
voices={"en-US":("a","af_heart"),"en-GB":("b","bf_emma")}
def key(text): return " ".join(text.split())
def norm(text): return unicodedata.normalize("NFKC", text).replace("’","'").casefold()
def render(pipe,text,voice,mp3):
    samples=[]; timings=[]; offset=0.0; cursor=0
    normalized=norm(text)
    for result in pipe(text,voice=voice,speed=1.0):
        arr=result.audio.detach().cpu().numpy().astype(np.float32).ravel()
        for token in result.tokens or []:
            raw=token.text
            pos=normalized.find(norm(raw),cursor)
            if pos<0: continue
            cursor=pos+len(raw)
            a=getattr(token,"start_ts",None); b=getattr(token,"end_ts",None)
            if a is not None and b is not None and b>a and re.search(r"\w",raw):
                timings.append([pos,cursor,round(offset+float(a),4),round(offset+float(b),4)])
        samples.append(arr); offset+=len(arr)/24000
    if not samples: raise RuntimeError("No audio")
    audio=np.concatenate(samples)
    tmp=mp3.with_suffix(".tmp.mp3")
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","f32le","-ar","24000","-ac","1","-i","pipe:0","-codec:a","libmp3lame","-b:a","48k",str(tmp)],input=audio.tobytes(),check=True)
    tmp.replace(mp3)
    return timings
for accent,(lang,voice) in voices.items():
    directory=ROOT/accent; directory.mkdir(exist_ok=True)
    manifest={}
    pipe=None
    for i,raw in enumerate(texts):
        text=key(raw)
        digest=hashlib.sha256((voice+"\n"+text).encode()).hexdigest()[:24]
        mp3=directory/(digest+".mp3"); meta=directory/(digest+".json")
        if mp3.exists() and meta.exists():
            timing=json.loads(meta.read_text())
        else:
            if pipe is None: pipe=KPipeline(lang_code=lang,repo_id="hexgrad/Kokoro-82M",device="cpu")
            timing=render(pipe,text,voice,mp3)
            meta.write_text(json.dumps(timing,separators=(",",":")))
        manifest[text]={"file":digest+".mp3","words":timing}
        if i%50==0: print(accent,i,len(texts),flush=True)
    if len(manifest)<100 or not any(x["words"] for x in manifest.values()): raise RuntimeError("Invalid neural manifest")
    (directory/"index.json").write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":")))
    print(accent,"complete",len(manifest),flush=True)
