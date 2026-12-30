#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""أرشيف أهداف ميسي — alammna (بدون مكتبات خارجية)"""
import gzip, json, os, sys, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36"
BASE = "https://messi-goals-archive.pages.dev"
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".messi_cache")
os.makedirs(CACHE, exist_ok=True)
LOCK = threading.Lock()
GOALS = {"data": None, "ts": 0}
GZ = {"blob": None, "ts": 0}
ASSETS = ["hero.jpg","barcelona.jpg","psg.jpg","miami.jpg","argentina.jpg","favicon.ico",
          "icon-192.png","icon-512.png","apple-touch-icon.png","favicon-32.png","favicon-16.png",
          "icon-maskable-192.png","icon-maskable-512.png","plyr.css","plyr.min.js","hls.min.js"]
HTML = """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>أرشيف أهداف ميسي | alammna</title>
<meta name="description" content="Messi Goals Archive — أرشيف أهداف ميسي: كل أهداف ليونيل ميسي الرسمية، هدفاً هدفاً من 2005 إلى اليوم.">
<meta name="application-name" content="Messi Goals Archive">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Messi Goals Archive">
<meta property="og:title" content="Messi Goals Archive">
<meta property="og:description" content="أرشيف أهداف ميسي — كل أهداف ليونيل ميسي الرسمية، هدفاً هدفاً من 2005 إلى اليوم.">
<meta property="og:locale" content="ar_IQ">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Messi Goals Archive">
<meta name="twitter:description" content="أرشيف أهداف ميسي — كل أهداف ليونيل ميسي الرسمية، هدفاً هدفاً من 2005 إلى اليوم.">
<meta name="theme-color" content="#121826">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Messi Goals Archive">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/asset/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/asset/favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/asset/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;700;800;900&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<script>try{var f=localStorage.getItem('messi-font-size');if(f==='small'||f==='large')document.documentElement.dataset.fontSize=f}catch(e){}</script>
<style>
:root{--plyr-color-main:#e6c36a;--plyr-video-control-color:#fff;--plyr-video-background:#000;
  --plyr-menu-background:#10241e;--plyr-menu-color:#ecf7f0;--plyr-range-fill-background:#e6c36a;
  --plyr-video-controls-background:linear-gradient(transparent,rgba(0,0,0,.85));--fs:1;
  --bg:#07130f;--bg2:#0b1c17;--card:#10241e;--card2:#163027;--card3:#1d3c31;
  --text:#ecf7f0;--muted:#93b3a3;--muted2:#6d907f;--line:rgba(212,175,85,.22);
  --pink:#e6c36a;--pink2:#c9a44d;--blue:#4fd1a5;--blue2:#38b88e;--gold:#e6c36a;--btn:#e6c36a;--btn-text:#07130f;
  --shadow:0 22px 55px rgba(0,0,0,.42);--input:#0b1c17}
html[data-font-size="small"]{--fs:.9}
html[data-font-size="large"]{--fs:1.12}
body.light{
  --bg:#f4f7f2;--bg2:#e7efe7;--card:#ffffff;--card2:#eef5ee;--card3:#dfeadf;
  --text:#10241e;--muted:#5a7566;--muted2:#7c9587;--line:rgba(16,36,30,.14);
  --pink:#9a771f;--pink2:#7e6016;--blue:#1a8a68;--blue2:#137256;--gold:#9a771f;--btn:#1a8a68;--btn-text:#fff;
  --shadow:0 16px 38px rgba(10,40,25,.12);--input:#ffffff}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
::selection{background:rgba(230,195,106,.32);color:#fff}
@keyframes fadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes popIn{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
@keyframes glowPulse{0%,100%{box-shadow:0 0 0 0 rgba(79,209,165,.28)}50%{box-shadow:0 0 0 9px rgba(79,209,165,0)}}
.hero,.card,.settingsCard{animation:fadeUp .55s cubic-bezier(.2,.9,.25,1) both}
.goal,.mini,.team,.cat,.bar{animation:popIn .28s cubic-bezier(.2,.9,.25,1) both}
button,.cat,.team,.goal,.mini,.bar,.btn,.toggle button{transition:transform .18s ease,filter .18s ease,border-color .18s ease,background .18s ease}
button:active,.btn:active,.toggle button:active{transform:scale(.97)}
.btn:hover{transform:translateY(-2px)}
dialog[open]{animation:popIn .22s cubic-bezier(.2,.9,.25,1)}

html{scroll-behavior:smooth}
body{margin:0;overflow-x:hidden;background:radial-gradient(950px 540px at 85% -120px,rgba(230,195,106,.16),transparent 65%),radial-gradient(750px 480px at 5% 320px,rgba(79,209,165,.10),transparent 65%),linear-gradient(180deg,var(--bg2),var(--bg) 340px);color:var(--text);font-size:calc(16px*var(--fs,1));font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button,input,select{font:inherit}
button{cursor:pointer}
a{color:inherit}
h1,h2,h3,.display{font-family:"Cairo","IBM Plex Sans Arabic",sans-serif}
.wrap{width:min(1040px,100%);margin:auto;padding:18px 18px 64px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:2px 2px 14px}
.topControls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-inline-start:auto}
.settingsBtn{display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;margin-inline-start:auto;border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:999px;padding:10px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(15px*var(--fs,1));line-height:1;box-shadow:var(--shadow)}
.settingsBtn .burger{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
#settings{position:fixed;inset:0 0 auto 0;width:100%;max-width:none;height:auto;max-height:94dvh;overflow:auto;margin:0;border:0;border-bottom:1px solid var(--line);border-radius:0 0 28px 28px;padding:0;background:linear-gradient(180deg,var(--bg2),var(--bg) 340px);color:var(--text);box-shadow:0 24px 60px rgba(0,0,0,.45)}
#settings[open]{animation:settingsDrop .32s cubic-bezier(.2,.9,.25,1)}
@keyframes settingsDrop{from{transform:translateY(-105%);opacity:.4}to{transform:translateY(0);opacity:1}}
@media (prefers-reduced-motion:reduce){#settings[open]{animation:none}}
#settings::backdrop{background:rgba(2,8,20,.72)}
.settingsWrap{width:min(720px,100%);margin:auto;padding:18px 18px 26px}
.settingsHead{display:flex;align-items:center;gap:14px;margin:2px 0 26px}
.settingsHead h2{margin:0;font-size:clamp(calc(28px*var(--fs,1)),5vw,calc(38px*var(--fs,1)));font-weight:900}
.backBtn{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:999px;padding:10px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(15px*var(--fs,1));line-height:1;box-shadow:var(--shadow)}
.settingsCard{background:linear-gradient(180deg,color-mix(in srgb,var(--card) 96%,#fff 4%),var(--card));border:1px solid var(--line);border-radius:26px;padding:22px;box-shadow:var(--shadow);margin-bottom:16px}
.settingsCard h3{margin:0 0 16px;font-size:calc(21px*var(--fs,1));font-weight:900}
.settingsCard .toggle{width:100%}
.settingsCard .toggle button{flex:1;justify-content:center;padding:13px 14px;font-size:calc(16px*var(--fs,1))}
.toggle{display:flex;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:4px;box-shadow:var(--shadow)}
.toggle button{display:flex;align-items:center;gap:7px;border:0;background:transparent;color:var(--muted);padding:8px 17px;border-radius:999px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(15px*var(--fs,1));line-height:1}
.toggle button svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.toggle button.on{background:linear-gradient(135deg,var(--gold),var(--pink2));color:#07130f}
body.light .toggle button.on{background:var(--blue);color:#fff}
.hero{position:relative;border-radius:30px;overflow:hidden;aspect-ratio:16/8.7;background:var(--input);box-shadow:var(--shadow);isolation:isolate}
.hero img{width:100%;height:100%;object-fit:cover;object-position:center 36%;display:block}
.hero:after{content:"";position:absolute;z-index:1;inset:42% 0 0;background:linear-gradient(180deg,transparent,rgba(2,8,20,.18) 38%,rgba(2,8,20,.72));pointer-events:none}
.badge{position:absolute;z-index:2;top:18px;inset-inline-start:18px;display:flex;align-items:center;gap:7px;background:rgba(5,10,20,.66);backdrop-filter:blur(8px);color:#fff;border-radius:999px;padding:9px 15px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(15px*var(--fs,1))}
.badge .spark{color:var(--pink);font-size:calc(17px*var(--fs,1))}
.source{display:block;margin:6px 4px 0;text-align:end;color:var(--muted);font-size:calc(11px*var(--fs,1));font-weight:500;line-height:1.5;text-decoration:none;opacity:.85}
.source:hover{text-decoration:underline;text-underline-offset:3px}
.heroText{position:absolute;z-index:2;inset-inline:28px;bottom:24px;color:#fff;text-align:start;text-shadow:0 3px 18px rgba(0,0,0,.65)}
.heroCount{display:flex;align-items:baseline;gap:13px}
.heroCount .num{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:clamp(calc(72px*var(--fs,1)),11vw,calc(118px*var(--fs,1)));font-weight:900;line-height:.88;letter-spacing:-2px}
.heroCount .word{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:clamp(calc(28px*var(--fs,1)),4vw,calc(44px*var(--fs,1)));font-weight:900}
html[lang=en] .heroText p{white-space:normal;line-height:1.45;max-width:94%}
.heroText p{margin:10px 0 0;font-size:clamp(calc(15px*var(--fs,1)),2.25vw,calc(21px*var(--fs,1)));font-weight:600;white-space:nowrap}
.brand{display:flex;align-items:center;gap:10px;margin:10px 2px 16px}
.brandTitle{margin-inline-end:auto;min-width:0}
.brand h1{margin:0;color:var(--gold);font-size:clamp(calc(21px*var(--fs,1)),3.2vw,calc(31px*var(--fs,1)));font-weight:900;line-height:1.15;white-space:nowrap;direction:ltr;text-align:start}
.brandTitle span{display:block;margin-top:2px;color:var(--muted);font-family:"IBM Plex Sans Arabic",sans-serif;font-size:clamp(calc(14px*var(--fs,1)),2vw,calc(17px*var(--fs,1)));font-weight:800;line-height:1.35}
.pill{display:inline-flex;align-items:center;gap:8px;text-decoration:none;padding:10px;border-radius:999px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:700;font-size:calc(14px*var(--fs,1));border:1px solid var(--line);background:#07130f;color:#fff;white-space:nowrap;direction:ltr}
.pill .xmark{font-size:calc(17px*var(--fs,1));line-height:1}
.pill.tg{background:#229ed9;border-color:#229ed9}
.pill svg{width:16px;height:16px;fill:currentColor}
.card{background:linear-gradient(180deg,color-mix(in srgb,var(--card) 96%,#fff 4%),var(--card));border:1px solid var(--line);border-radius:30px;padding:26px 28px;box-shadow:var(--shadow)}
.latest{display:flex;justify-content:space-between;gap:24px;align-items:center}
.kicker{color:var(--pink);font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(16px*var(--fs,1))}
.latest h2{margin:5px 0 4px;font-size:clamp(calc(24px*var(--fs,1)),3.6vw,calc(35px*var(--fs,1)));line-height:1.35;font-weight:900}
.muted{color:var(--muted)}
.latestMeta{color:var(--muted);font-size:calc(15px*var(--fs,1));font-weight:500}
.latestActions{display:flex;gap:10px;flex-shrink:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;border:0;border-radius:999px;padding:13px 22px;background:var(--btn);color:var(--btn-text);text-decoration:none;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(15px*var(--fs,1));line-height:1;white-space:nowrap}
.btn.alt{background:var(--card2);color:var(--text)}
.btn.small{padding:10px;font-size:calc(14px*var(--fs,1))}
.hr{height:1px;background:var(--line);margin:24px 0 20px}
.progressHead{display:flex;justify-content:space-between;gap:14px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;font-size:calc(16px*var(--fs,1))}
.progress{height:13px;background:var(--card2);border-radius:999px;overflow:hidden;margin-top:11px;direction:ltr}
.progress i{display:block;height:100%;width:93.7%;border-radius:999px;background:linear-gradient(90deg,var(--blue),var(--gold))}
.updateRow{display:flex;align-items:center;gap:16px;margin:18px 2px 0}
.updateBtn{background:linear-gradient(135deg,var(--gold),var(--pink2));color:#07130f}
body.light .updateBtn{background:#3d6599;color:#fff}
.updateText{color:var(--muted);font-size:calc(14px*var(--fs,1));line-height:1.8}
.updateText a{color:var(--gold);font-weight:700;text-underline-offset:3px}
h2.section{font-size:clamp(calc(25px*var(--fs,1)),3.4vw,calc(32px*var(--fs,1)));font-weight:900;margin:38px 2px 17px}
.teams{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.team{position:relative;border:1px solid var(--line);padding:0;border-radius:26px;overflow:hidden;cursor:pointer;background:#0b1424;aspect-ratio:.8;text-align:start;color:#fff;box-shadow:var(--shadow)}
.team img{width:100%;height:100%;object-fit:cover;object-position:center top;display:block;transition:transform .35s ease}
.team:hover img{transform:scale(1.025)}
.team .teamText{position:absolute;inset:auto 0 0;padding:72px 18px 17px;background:linear-gradient(180deg,transparent,rgba(0,0,0,.34) 42%,rgba(0,0,0,.86));text-shadow:0 2px 12px rgba(0,0,0,.65)}
.team .teamName{display:block;font-family:"IBM Plex Sans Arabic",sans-serif;font-size:clamp(calc(19px*var(--fs,1)),2.35vw,calc(25px*var(--fs,1)));font-weight:900;line-height:1.25}
.team small{display:block;margin-top:3px;font-size:calc(15px*var(--fs,1));font-weight:700;color:#f2f6fc}
.cats{display:grid;grid-template-columns:repeat(3,1fr);gap:13px}
.cat{display:flex;align-items:center;gap:14px;background:var(--card);border:1px solid var(--line);color:var(--text);border-radius:22px;padding:18px;text-align:start;box-shadow:var(--shadow)}
.cat .catIcon{display:grid;place-items:center;width:46px;height:46px;flex:0 0 46px;border-radius:15px;background:var(--card2);color:var(--pink);font-size:calc(23px*var(--fs,1))}
.cat .catName{display:block;font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(19px*var(--fs,1));font-weight:900;line-height:1.3}
.cat small{display:block;color:var(--muted);margin-top:2px;font-weight:600}
.filters{display:grid;grid-template-columns:2.1fr 1fr 1.25fr .9fr 1fr;gap:10px}
.filters input,.filters select{width:100%;min-height:50px;padding:12px 14px;border-radius:15px;border:1px solid var(--line);background:var(--input);color:var(--text);font-size:calc(15px*var(--fs,1));outline:none}
.filters input:focus,.filters select:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(230,195,106,.16)}
.listHead{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:18px 0 4px}
.listHead .count{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(18px*var(--fs,1));font-weight:900}
.listTools{display:flex;gap:8px;flex-wrap:wrap}
.goal{display:flex;gap:16px;align-items:center;padding:17px 2px;border-bottom:1px solid var(--line)}
.goal:last-child{border-bottom:0}
.gnum{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(30px*var(--fs,1));font-weight:900;min-width:76px;color:var(--gold);line-height:1}
.goalMain{min-width:0}
.goal h3{margin:0 0 4px;font-size:calc(19px*var(--fs,1));font-weight:800;line-height:1.45}
.goal p{margin:0;color:var(--muted);line-height:1.75;font-size:calc(14px*var(--fs,1))}
.goalTags{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
.tag{border:1px solid var(--line);background:var(--card2);color:var(--muted);border-radius:999px;padding:3px 10px;font-size:calc(12px*var(--fs,1));font-weight:700}
.actions{margin-inline-start:auto;display:flex;gap:8px;align-items:center;flex-shrink:0}
.star{width:40px;height:40px;border-radius:50%;font-size:calc(22px*var(--fs,1));background:var(--card2);border:1px solid var(--line);color:var(--muted2);line-height:1}
.star.on{color:#f5b301}
.watch{display:inline-flex;align-items:center;gap:6px;text-decoration:none;background:var(--card2);color:var(--text);border:1px solid var(--line);padding:10px 15px;border-radius:999px;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:700;font-size:calc(14px*var(--fs,1));white-space:nowrap}
button.watch{cursor:pointer}
.moreWrap{text-align:center;margin-top:22px}
.chart{display:flex;align-items:flex-end;gap:7px;height:218px;overflow-x:auto;padding:8px 2px 2px;direction:ltr}
.bar{flex:1 0 34px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;align-self:stretch;padding:6px 2px 4px;border:0;border-radius:12px;background:transparent;text-align:center;color:var(--muted);font-size:calc(12px*var(--fs,1));font-weight:700;-webkit-tap-highlight-color:transparent}
.bar b{display:block;color:var(--text);font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(13px*var(--fs,1));margin-bottom:6px}
.bar i{display:block;width:100%;background:linear-gradient(180deg,var(--gold),var(--blue));border-radius:9px 9px 3px 3px;margin-bottom:7px;min-height:8px;transition:filter .15s ease,transform .15s ease}
.bar:hover,.bar:active{background:var(--card2)}
.bar:hover i,.bar:active i{filter:brightness(1.18)}
.bar:focus-visible{outline:2px solid var(--blue2);outline-offset:2px}
.bar.on{background:var(--card2);color:var(--blue)}
.bar.on b{color:var(--blue)}
.bar.on i{filter:brightness(1.22) saturate(1.15)}
.chartHint{margin:10px 2px 0;color:var(--muted);font-size:calc(13px*var(--fs,1));font-weight:600;text-align:center}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:11px}
.mini{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px 17px;box-shadow:var(--shadow)}
.mini .miniNum{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(27px*var(--fs,1));font-weight:900;color:var(--gold);line-height:1}
.mini h3{margin:6px 0 3px;font-size:calc(16.5px*var(--fs,1));font-weight:800;line-height:1.4}
.mini p{margin:0 0 10px;color:var(--muted);font-size:calc(13.5px*var(--fs,1));line-height:1.6}
#opponents .mini p{margin-bottom:0}
.mini .watch{min-height:38px;padding:7px 12px;font-size:calc(13px*var(--fs,1))}
.mini .watch + .watch{margin-inline-start:6px}
.mini button.miniMain{all:unset;cursor:pointer;display:block;width:100%}
#historic .mini,#opponents .mini{position:relative}
#historic .miniMain,#opponents .miniMain{display:flex;flex-wrap:wrap;align-items:center;column-gap:9px;row-gap:4px;width:100%;text-align:start}
#historic .miniNum,#opponents .miniNum{flex:0 0 auto}
#historic .mini h3,#opponents .mini h3{flex:1 1 0;min-width:0;margin:0}
#historic .mini p,#opponents .mini p{flex:0 0 100%;margin-bottom:0}
#historic .historicPlay{position:absolute;inset-inline-end:8px;bottom:7px;width:34px;height:34px;display:grid;place-items:center;border:0;background:transparent;color:var(--muted);font-size:calc(11px*var(--fs,1));line-height:1;cursor:pointer}
#historic .historicPlay:focus-visible{outline:2px solid var(--blue2);outline-offset:2px;border-radius:8px}
#historic .mini p{padding-inline-end:16px;white-space:nowrap}
.onDaySub{color:var(--muted);font-weight:600;margin:-8px 2px 14px}
#onThisDay .mini{position:relative}
#onThisDay .miniMain{display:flex;flex-wrap:wrap;align-items:center;column-gap:9px;row-gap:4px;width:100%;text-align:start}
#onThisDay .miniNum{flex:0 0 auto}
#onThisDay .mini h3{flex:1 1 0;min-width:0;margin:0}
#onThisDay .mini p{flex:0 0 100%;margin-bottom:0;padding-inline-end:16px;white-space:nowrap}
#onThisDay .historicPlay{position:absolute;inset-inline-end:8px;bottom:7px;width:34px;height:34px;display:grid;place-items:center;border:0;background:transparent;color:var(--muted);font-size:calc(11px*var(--fs,1));line-height:1;cursor:pointer}
.onDayEmpty{grid-column:1/-1;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:22px;text-align:center;color:var(--muted);font-weight:700;box-shadow:var(--shadow)}
#goals{display:flex;flex-direction:column;gap:8px;margin-top:14px}
#goals .mini{position:relative;height:62px;padding:8px 13px;border-radius:16px;background:var(--card2);box-shadow:none;overflow:hidden}
#goals .miniMain{display:flex;flex-wrap:nowrap;align-items:center;gap:11px;width:100%;height:100%;box-sizing:border-box;padding-inline-end:70px;text-align:start}
#goals .miniNum{flex:0 0 44px;min-width:44px;text-align:center;font-size:calc(23px*var(--fs,1))}
#goals .goalText{flex:1 1 auto;min-width:0}
#goals .mini h3{margin:0;font-size:calc(15.5px*var(--fs,1));line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#goals .mini p{margin:1px 0 0;font-size:calc(12.5px*var(--fs,1));line-height:1.45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.goalStar,.goalPlay{position:absolute;z-index:2;display:grid;place-items:center;border:0;background:transparent;color:var(--muted2);text-decoration:none;line-height:1}
.goalStar{inset-inline-end:8px;top:50%;transform:translateY(-50%);width:32px;height:40px;font-size:calc(19px*var(--fs,1))}
.goalStar.on{color:#f5b301}
.goalPlay{inset-inline-end:44px;top:50%;transform:translateY(-50%);width:30px;height:40px;font-size:calc(11px*var(--fs,1));color:var(--muted)}
.goalStar:focus-visible,.goalPlay:focus-visible,#goals .miniMain:focus-visible{outline:2px solid var(--blue2);outline-offset:2px;border-radius:8px}
dialog{border:1px solid var(--line);border-radius:28px;background:var(--card);color:var(--text);max-width:590px;width:calc(100% - 32px);padding:30px;box-shadow:0 30px 80px rgba(0,0,0,.45)}
dialog::backdrop{background:rgba(2,8,20,.72);backdrop-filter:blur(4px)}
dialog h2{margin:6px 0 14px;font-size:calc(30px*var(--fs,1));font-weight:900;line-height:1.4}
.detailGrid{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin:18px 0 22px}
.detailItem{background:var(--card2);border:1px solid var(--line);border-radius:16px;padding:13px 15px}
.detailItem span{display:block;color:var(--muted);font-size:calc(13px*var(--fs,1));font-weight:700;margin-bottom:3px}
.detailItem b{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:calc(16px*var(--fs,1))}
.dialogActions{display:flex;gap:10px;flex-wrap:wrap}
#player{max-width:880px;padding:22px}
.playerHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px}
.playerHead h2{margin:4px 0 3px;font-size:clamp(calc(22px*var(--fs,1)),4vw,calc(32px*var(--fs,1)))}
.playerMeta{color:var(--muted);font-weight:600}
.playerClose{flex:0 0 42px;width:42px;height:42px;border:1px solid var(--line);border-radius:50%;background:var(--card2);color:var(--text);font-size:calc(24px*var(--fs,1));line-height:1;cursor:pointer}
.videoWrap{position:relative;aspect-ratio:16/9;background:#000;border-radius:20px;overflow:hidden}
.videoWrap video{width:100%;height:100%;display:block;background:#000}
.videoStatus{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;background:rgba(0,0,0,.38);color:#fff;font-family:"IBM Plex Sans Arabic",sans-serif;font-weight:800;pointer-events:none}
.videoStatus[hidden]{display:none}
.playerActions{margin-top:16px;align-items:center}
.playerSource{color:var(--muted);font-size:calc(13px*var(--fs,1));font-weight:600}
footer{color:var(--muted);line-height:1.95;margin-top:42px;text-align:center;font-size:calc(14px*var(--fs,1))}
footer a{color:var(--gold);font-weight:700}
.empty{padding:34px 10px;text-align:center;color:var(--muted);font-size:calc(16px*var(--fs,1))}
@media(max-width:820px){
  .teams{grid-template-columns:repeat(2,1fr)}
  .cats{grid-template-columns:repeat(2,1fr)}
  .filters{grid-template-columns:1fr 1fr}
  .filters input{grid-column:1/-1}
  .grid{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:640px){
  .wrap{padding:14px 14px 52px}
  .top{margin-bottom:12px}
  .toggle button{padding:8px 14px;font-size:calc(14px*var(--fs,1))}
  .hero{aspect-ratio:1.42;border-radius:26px}
  .hero img{object-position:center 34%}
  .badge{top:12px;inset-inline-start:12px;padding:7px 10px;font-size:calc(12px*var(--fs,1))}
  .source{margin-top:5px;font-size:calc(10.5px*var(--fs,1))}
  .heroText{inset-inline:18px;bottom:16px}
  .heroCount{gap:9px}
  .heroCount .num{font-size:clamp(calc(58px*var(--fs,1)),17vw,calc(76px*var(--fs,1)))}
  .heroCount .word{font-size:calc(29px*var(--fs,1))}
  .heroText p{font-size:calc(13.5px*var(--fs,1));margin-top:7px}
  .brand{gap:7px;margin:16px 0 13px}
  .brand{gap:8px;flex-wrap:wrap;justify-content:flex-end}
  .brandTitle{flex:1 1 100%}
  .brand h1{font-size:calc(24px*var(--fs,1))}
  .brandTitle span{font-size:calc(15px*var(--fs,1))}
  .pill{padding:8px 12px;font-size:calc(11.5px*var(--fs,1));gap:5px;letter-spacing:-.2px}
  .pill .xmark{font-size:calc(14px*var(--fs,1))}
  .pill svg{width:13px;height:13px}
  .card{border-radius:26px;padding:21px 19px}
  .latest{flex-direction:column;align-items:stretch;gap:16px}
  .latest h2{font-size:calc(22px*var(--fs,1))}
  .latestMeta{font-size:calc(13.5px*var(--fs,1));line-height:1.75}
  .latestActions{flex-direction:row;gap:8px}
  .latestActions .btn{flex:1;padding:12px 15px;font-size:calc(14px*var(--fs,1))}
  .hr{margin:20px 0 17px}
  .progressHead{font-size:calc(14.5px*var(--fs,1))}
  .updateRow{align-items:flex-start;flex-wrap:wrap;gap:10px 14px}
    h2.section{font-size:calc(25px*var(--fs,1));margin-top:32px}
  .teams{gap:11px}
  .team{border-radius:23px;aspect-ratio:.79}
  .team .teamText{padding:58px 15px 14px}
  .team .teamName{font-size:calc(18.5px*var(--fs,1));letter-spacing:-.3px}
  .team small{font-size:calc(13.5px*var(--fs,1))}
  .cats{gap:10px}
  .cat{padding:13px 12px;gap:9px;border-radius:19px}
  .cat .catIcon{width:38px;height:38px;flex-basis:38px;border-radius:12px;font-size:calc(19px*var(--fs,1))}
  .cat .catName{font-size:calc(16px*var(--fs,1))}
  .cat small{font-size:calc(13px*var(--fs,1))}
  .goal{gap:11px;align-items:flex-start;padding:16px 0}
  .gnum{min-width:52px;font-size:calc(24px*var(--fs,1));padding-top:2px}
  .goal h3{font-size:calc(16.5px*var(--fs,1))}
  .goal p{font-size:calc(13px*var(--fs,1))}
  .actions{flex-direction:column;gap:7px}
  .watch{padding:8px 12px;font-size:calc(13px*var(--fs,1))}
  .star{width:36px;height:36px}
  h2.section{margin:26px 2px 12px}
  .grid{gap:8px}
  .mini{padding:13px 14px;border-radius:18px}
  .mini .miniNum{font-size:calc(25px*var(--fs,1))}
  .mini h3{margin:5px 0 3px;font-size:calc(15px*var(--fs,1));line-height:1.4}
  .mini p{margin-bottom:8px;font-size:calc(12.5px*var(--fs,1));line-height:1.55}
  #opponents .mini p{margin-bottom:0}
  .mini .watch{min-height:38px;padding:7px 11px;font-size:calc(12.5px*var(--fs,1))}
  #historic,#opponents,#onThisDay{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  #historic .mini,#opponents .mini,#onThisDay .mini{height:96px;padding:13px 14px;border-radius:18px}
  #historic .miniMain,#opponents .miniMain,#onThisDay .miniMain{column-gap:9px;row-gap:4px}
  #historic .miniNum,#opponents .miniNum,#onThisDay .miniNum{font-size:calc(25px*var(--fs,1))}
  #historic .mini h3,#opponents .mini h3,#onThisDay .mini h3{font-size:calc(15px*var(--fs,1));line-height:1.4}
  #historic .mini p,#opponents .mini p,#onThisDay .mini p{font-size:calc(12.5px*var(--fs,1));line-height:1.55}
  .listCard{padding-inline:14px}
  #goals{margin-inline:-15px}
  #historic .historicPlay{inset-inline-end:8px;bottom:7px}
  .detailGrid{grid-template-columns:1fr}
  dialog{padding:23px}
  #player{padding:18px}
}
@media(max-width:390px){
  .brand h1{font-size:calc(22px*var(--fs,1))}
  .pill{padding-inline:10px;font-size:calc(11px*var(--fs,1))}
  .heroText p{font-size:calc(12.5px*var(--fs,1))}
  .latest{flex-direction:column}
  .latestActions{flex-direction:row;width:100%}
  .latestActions .btn{flex:1}
}

/* وسام font-size table 2026-12-27 (Normal; --fs scales) */
body{font-size:calc(15px*var(--fs,1));font-weight:400;line-height:1.6}
h1,h2,h3{font-weight:700;line-height:1.3}
.heroCount .num{font-size:calc(64px*var(--fs,1));font-weight:700;line-height:1.3}
.brand h1{font-size:calc(22px*var(--fs,1));font-weight:700;line-height:1.3}
h2.section,.settingsCard h3{font-size:calc(18px*var(--fs,1));font-weight:700;line-height:1.3}
.latest h2,.goal h3,.mini h3,#historic .mini h3,#opponents .mini h3,#onThisDay .mini h3,#goals .mini h3,dialog h2,.playerHead h2,.cat .catName,.team .teamName{font-size:calc(16px*var(--fs,1));font-weight:700;line-height:1.3}
.latestMeta,.mini p,.goal p,#goals .mini p,#historic .mini p,#opponents .mini p,#onThisDay .mini p,.detailItem span,.detailItem b,.playerMeta,.playerSource,.updateText,footer,.chartHint,.cat small,.team small{font-size:calc(13px*var(--fs,1));line-height:1.6}
.btn,.btn.small,.toggle button,.settingsCard .toggle button,.settingsBtn,.backBtn,.pill,.watch,.mini .watch,.latestActions .btn{min-height:44px;font-size:calc(15px*var(--fs,1));font-weight:600}
@media(min-width:641px){
 body{font-size:calc(16px*var(--fs,1))}
 .heroCount .num{font-size:calc(88px*var(--fs,1))}
 .brand h1{font-size:calc(28px*var(--fs,1))}
 h2.section,.settingsCard h3{font-size:calc(22px*var(--fs,1))}
 .latest h2,.goal h3,.mini h3,#historic .mini h3,#opponents .mini h3,#onThisDay .mini h3,#goals .mini h3,dialog h2,.playerHead h2,.cat .catName,.team .teamName{font-size:calc(18px*var(--fs,1))}
 .latestMeta,.mini p,.goal p,#goals .mini p,#historic .mini p,#opponents .mini p,#onThisDay .mini p,.detailItem span,.detailItem b,.playerMeta,.playerSource,.updateText,footer,.chartHint,.cat small,.team small{font-size:calc(14px*var(--fs,1))}
}

/* intro counter */
#intro{position:fixed;inset:0;z-index:9999;background:#121826;color:#e4e7ec;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;text-align:center;padding:24px;transition:opacity .45s ease;cursor:pointer}
#intro.hide{opacity:0;pointer-events:none}
#intro .num{font-size:clamp(84px,24vw,150px);font-weight:900;color:#d9b86c;line-height:1;font-variant-numeric:tabular-nums}
#intro .label{font-size:24px;margin-top:10px}
#intro .introBar{flex:none;align-self:center;width:min(70vw,420px);height:8px;min-height:8px;max-height:8px;background:#1b2333;border-radius:99px;margin-top:28px;overflow:hidden;direction:ltr}
#intro .introFill{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--blue),var(--gold));border-radius:99px;transition:width 1.8s ease}
#intro .title{margin-top:26px;font-weight:700;letter-spacing:2px;opacity:0;transition:opacity .6s;font-size:18px}
#intro .sub{color:#9aa4b5;margin-top:6px;opacity:0;transition:opacity .6s}
#intro.done .title,#intro.done .sub{opacity:1}
</style>
<style>@charset "UTF-8";@keyframes plyr-progress{to{background-position:25px 0;background-position:var(--plyr-progress-loading-size,25px) 0}}@keyframes plyr-popup{0%{opacity:.5;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes plyr-fade-in{0%{opacity:0}to{opacity:1}}.plyr{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;align-items:center;direction:ltr;display:flex;flex-direction:column;font-family:inherit;font-family:var(--plyr-font-family,inherit);font-variant-numeric:tabular-nums;font-weight:400;font-weight:var(--plyr-font-weight-regular,400);line-height:1.7;line-height:var(--plyr-line-height,1.7);max-width:100%;min-width:200px;position:relative;text-shadow:none;transition:box-shadow .3s ease;z-index:0}.plyr audio,.plyr iframe,.plyr video{display:block;height:100%;width:100%}.plyr button{font:inherit;line-height:inherit;width:auto}.plyr:focus{outline:0}.plyr--full-ui{box-sizing:border-box}.plyr--full-ui *,.plyr--full-ui :after,.plyr--full-ui :before{box-sizing:inherit}.plyr--full-ui a,.plyr--full-ui button,.plyr--full-ui input,.plyr--full-ui label{touch-action:manipulation}.plyr__badge{background:#4a5464;background:var(--plyr-badge-background,#4a5464);border-radius:2px;border-radius:var(--plyr-badge-border-radius,2px);color:#fff;color:var(--plyr-badge-text-color,#fff);font-size:9px;font-size:var(--plyr-font-size-badge,9px);line-height:1;padding:3px 4px}.plyr--full-ui ::-webkit-media-text-track-container{display:none}.plyr__captions{animation:plyr-fade-in .3s ease;bottom:0;display:none;font-size:13px;font-size:var(--plyr-font-size-small,13px);left:0;padding:10px;padding:var(--plyr-control-spacing,10px);position:absolute;text-align:center;transition:transform .4s ease-in-out;width:100%}.plyr__captions span:empty{display:none}@media (min-width:480px){.plyr__captions{font-size:15px;font-size:var(--plyr-font-size-base,15px);padding:20px;padding:calc(var(--plyr-control-spacing, 10px)*2)}}@media (min-width:768px){.plyr__captions{font-size:18px;font-size:var(--plyr-font-size-large,18px)}}.plyr--captions-active .plyr__captions{display:block}.plyr:not(.plyr--hide-controls) .plyr__controls:not(:empty)~.plyr__captions{transform:translateY(-40px);transform:translateY(calc(var(--plyr-control-spacing, 10px)*-4))}.plyr__caption{background:#000c;background:var(--plyr-captions-background,#000c);border-radius:2px;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:#fff;color:var(--plyr-captions-text-color,#fff);line-height:185%;padding:.2em .5em;white-space:pre-wrap}.plyr__caption div{display:inline}.plyr__control{background:#0000;border:0;border-radius:4px;border-radius:var(--plyr-control-radius,4px);color:inherit;cursor:pointer;flex-shrink:0;overflow:visible;padding:7px;padding:calc(var(--plyr-control-spacing, 10px)*.7);position:relative;transition:all .3s ease}.plyr__control svg{fill:currentColor;display:block;height:18px;height:var(--plyr-control-icon-size,18px);pointer-events:none;width:18px;width:var(--plyr-control-icon-size,18px)}.plyr__control:focus{outline:0}.plyr__control:focus-visible{outline:2px dashed #00b2ff;outline:2px dashed var(--plyr-focus-visible-color,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));outline-offset:2px}a.plyr__control{text-decoration:none}.plyr__control.plyr__control--pressed .icon--not-pressed,.plyr__control.plyr__control--pressed .label--not-pressed,.plyr__control:not(.plyr__control--pressed) .icon--pressed,.plyr__control:not(.plyr__control--pressed) .label--pressed,a.plyr__control:after,a.plyr__control:before{display:none}.plyr--full-ui ::-webkit-media-controls{display:none}.plyr__controls{align-items:center;display:flex;justify-content:flex-end;text-align:center}.plyr__controls .plyr__progress__container{flex:1;min-width:0}.plyr__controls .plyr__controls__item{margin-left:2.5px;margin-left:calc(var(--plyr-control-spacing, 10px)/4)}.plyr__controls .plyr__controls__item:first-child{margin-left:0;margin-right:auto}.plyr__controls .plyr__controls__item.plyr__progress__container{padding-left:2.5px;padding-left:calc(var(--plyr-control-spacing, 10px)/4)}.plyr__controls .plyr__controls__item.plyr__time{padding:0 5px;padding:0 calc(var(--plyr-control-spacing, 10px)/2)}.plyr__controls .plyr__controls__item.plyr__progress__container:first-child,.plyr__controls .plyr__controls__item.plyr__time+.plyr__time,.plyr__controls .plyr__controls__item.plyr__time:first-child{padding-left:0}.plyr [data-plyr=airplay],.plyr [data-plyr=captions],.plyr [data-plyr=fullscreen],.plyr [data-plyr=pip],.plyr__controls:empty{display:none}.plyr--airplay-supported [data-plyr=airplay],.plyr--captions-enabled [data-plyr=captions],.plyr--fullscreen-enabled [data-plyr=fullscreen],.plyr--pip-supported [data-plyr=pip]{display:inline-block}.plyr__menu{display:flex;position:relative}.plyr__menu .plyr__control svg{transition:transform .3s ease}.plyr__menu .plyr__control[aria-expanded=true] svg{transform:rotate(90deg)}.plyr__menu .plyr__control[aria-expanded=true] .plyr__tooltip{display:none}.plyr__menu__container{animation:plyr-popup .2s ease;background:#ffffffe6;background:var(--plyr-menu-background,#ffffffe6);border-radius:8px;border-radius:var(--plyr-menu-radius,8px);bottom:100%;box-shadow:0 1px 2px #00000026;box-shadow:var(--plyr-menu-shadow,0 1px 2px #00000026);color:#4a5464;color:var(--plyr-menu-color,#4a5464);font-size:15px;font-size:var(--plyr-font-size-base,15px);margin-bottom:10px;position:absolute;right:-3px;text-align:left;white-space:nowrap;z-index:3}.plyr__menu__container>div{overflow:hidden;transition:height .35s cubic-bezier(.4,0,.2,1),width .35s cubic-bezier(.4,0,.2,1)}.plyr__menu__container:after{border:4px solid #0000;border-top-color:#ffffffe6;border:var(--plyr-menu-arrow-size,4px) solid #0000;border-top-color:var(--plyr-menu-background,#ffffffe6);content:"";height:0;position:absolute;right:14px;right:calc(var(--plyr-control-icon-size, 18px)/2 + var(--plyr-control-spacing, 10px)*.7 - var(--plyr-menu-arrow-size, 4px)/2);top:100%;width:0}.plyr__menu__container [role=menu]{padding:7px;padding:calc(var(--plyr-control-spacing, 10px)*.7)}.plyr__menu__container [role=menuitem],.plyr__menu__container [role=menuitemradio]{margin-top:2px}.plyr__menu__container [role=menuitem]:first-child,.plyr__menu__container [role=menuitemradio]:first-child{margin-top:0}.plyr__menu__container .plyr__control{align-items:center;color:#4a5464;color:var(--plyr-menu-color,#4a5464);display:flex;font-size:13px;font-size:var(--plyr-font-size-menu,var(--plyr-font-size-small,13px));padding:4.66667px 10.5px;padding:calc(var(--plyr-control-spacing, 10px)*.7/1.5) calc(var(--plyr-control-spacing, 10px)*.7*1.5);-webkit-user-select:none;user-select:none;width:100%}.plyr__menu__container .plyr__control>span{align-items:inherit;display:flex;width:100%}.plyr__menu__container .plyr__control:after{border:4px solid #0000;border:var(--plyr-menu-item-arrow-size,4px) solid #0000;content:"";position:absolute;top:50%;transform:translateY(-50%)}.plyr__menu__container .plyr__control--forward{padding-right:28px;padding-right:calc(var(--plyr-control-spacing, 10px)*.7*4)}.plyr__menu__container .plyr__control--forward:after{border-left-color:#728197;border-left-color:var(--plyr-menu-arrow-color,#728197);right:6.5px;right:calc(var(--plyr-control-spacing, 10px)*.7*1.5 - var(--plyr-menu-item-arrow-size, 4px))}.plyr__menu__container .plyr__control--forward:focus-visible:after,.plyr__menu__container .plyr__control--forward:hover:after{border-left-color:initial}.plyr__menu__container .plyr__control--back{font-weight:400;font-weight:var(--plyr-font-weight-regular,400);margin:7px;margin:calc(var(--plyr-control-spacing, 10px)*.7);margin-bottom:3.5px;margin-bottom:calc(var(--plyr-control-spacing, 10px)*.7/2);padding-left:28px;padding-left:calc(var(--plyr-control-spacing, 10px)*.7*4);position:relative;width:calc(100% - 14px);width:calc(100% - var(--plyr-control-spacing, 10px)*.7*2)}.plyr__menu__container .plyr__control--back:after{border-right-color:#728197;border-right-color:var(--plyr-menu-arrow-color,#728197);left:6.5px;left:calc(var(--plyr-control-spacing, 10px)*.7*1.5 - var(--plyr-menu-item-arrow-size, 4px))}.plyr__menu__container .plyr__control--back:before{background:#dcdfe5;background:var(--plyr-menu-back-border-color,#dcdfe5);box-shadow:0 1px 0 #fff;box-shadow:0 1px 0 var(--plyr-menu-back-border-shadow-color,#fff);content:"";height:1px;left:0;margin-top:3.5px;margin-top:calc(var(--plyr-control-spacing, 10px)*.7/2);overflow:hidden;position:absolute;right:0;top:100%}.plyr__menu__container .plyr__control--back:focus-visible:after,.plyr__menu__container .plyr__control--back:hover:after{border-right-color:initial}.plyr__menu__container .plyr__control[role=menuitemradio]{padding-left:7px;padding-left:calc(var(--plyr-control-spacing, 10px)*.7)}.plyr__menu__container .plyr__control[role=menuitemradio]:after,.plyr__menu__container .plyr__control[role=menuitemradio]:before{border-radius:100%}.plyr__menu__container .plyr__control[role=menuitemradio]:before{background:#0000001a;content:"";display:block;flex-shrink:0;height:16px;margin-right:10px;margin-right:var(--plyr-control-spacing,10px);transition:all .3s ease;width:16px}.plyr__menu__container .plyr__control[role=menuitemradio]:after{background:#fff;border:0;height:6px;left:12px;opacity:0;top:50%;transform:translateY(-50%) scale(0);transition:transform .3s ease,opacity .3s ease;width:6px}.plyr__menu__container .plyr__control[role=menuitemradio][aria-checked=true]:before{background:#00b2ff;background:var(--plyr-control-toggle-checked-background,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)))}.plyr__menu__container .plyr__control[role=menuitemradio][aria-checked=true]:after{opacity:1;transform:translateY(-50%) scale(1)}.plyr__menu__container .plyr__control[role=menuitemradio]:focus-visible:before,.plyr__menu__container .plyr__control[role=menuitemradio]:hover:before{background:#23282f1a}.plyr__menu__container .plyr__menu__value{align-items:center;display:flex;margin-left:auto;margin-right:-5px;margin-right:calc(var(--plyr-control-spacing, 10px)*.7*-1 - -2px);overflow:hidden;padding-left:24.5px;padding-left:calc(var(--plyr-control-spacing, 10px)*.7*3.5);pointer-events:none}.plyr--full-ui input[type=range]{-webkit-appearance:none;appearance:none;background:#0000;border:0;border-radius:26px;border-radius:calc(var(--plyr-range-thumb-height, 13px)*2);color:#00b2ff;color:var(--plyr-range-fill-background,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));display:block;height:19px;height:calc(var(--plyr-range-thumb-active-shadow-width, 3px)*2 + var(--plyr-range-thumb-height, 13px));margin:0;min-width:0;padding:0;transition:box-shadow .3s ease;width:100%}.plyr--full-ui input[type=range]::-webkit-slider-runnable-track{background:#0000;background-image:linear-gradient(90deg,currentColor 0,#0000 0);background-image:linear-gradient(to right,currentColor var(--value,0),#0000 var(--value,0));border:0;border-radius:2.5px;border-radius:calc(var(--plyr-range-track-height, 5px)/2);height:5px;height:var(--plyr-range-track-height,5px);-webkit-transition:box-shadow .3s ease;transition:box-shadow .3s ease;-webkit-user-select:none;user-select:none}.plyr--full-ui input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;background:#fff;background:var(--plyr-range-thumb-background,#fff);border:0;border-radius:100%;box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33);height:13px;height:var(--plyr-range-thumb-height,13px);margin-top:-4px;margin-top:calc((var(--plyr-range-thumb-height, 13px) - var(--plyr-range-track-height, 5px))/2*-1);position:relative;-webkit-transition:all .2s ease;transition:all .2s ease;width:13px;width:var(--plyr-range-thumb-height,13px)}.plyr--full-ui input[type=range]::-moz-range-track{background:#0000;border:0;border-radius:2.5px;border-radius:calc(var(--plyr-range-track-height, 5px)/2);height:5px;height:var(--plyr-range-track-height,5px);-moz-transition:box-shadow .3s ease;transition:box-shadow .3s ease;user-select:none}.plyr--full-ui input[type=range]::-moz-range-thumb{background:#fff;background:var(--plyr-range-thumb-background,#fff);border:0;border-radius:100%;box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33);height:13px;height:var(--plyr-range-thumb-height,13px);position:relative;-moz-transition:all .2s ease;transition:all .2s ease;width:13px;width:var(--plyr-range-thumb-height,13px)}.plyr--full-ui input[type=range]::-moz-range-progress{background:currentColor;border-radius:2.5px;border-radius:calc(var(--plyr-range-track-height, 5px)/2);height:5px;height:var(--plyr-range-track-height,5px)}.plyr--full-ui input[type=range]::-ms-track{color:#0000}.plyr--full-ui input[type=range]::-ms-fill-upper,.plyr--full-ui input[type=range]::-ms-track{background:#0000;border:0;border-radius:2.5px;border-radius:calc(var(--plyr-range-track-height, 5px)/2);height:5px;height:var(--plyr-range-track-height,5px);-ms-transition:box-shadow .3s ease;transition:box-shadow .3s ease;user-select:none}.plyr--full-ui input[type=range]::-ms-fill-lower{background:#0000;background:currentColor;border:0;border-radius:2.5px;border-radius:calc(var(--plyr-range-track-height, 5px)/2);height:5px;height:var(--plyr-range-track-height,5px);-ms-transition:box-shadow .3s ease;transition:box-shadow .3s ease;user-select:none}.plyr--full-ui input[type=range]::-ms-thumb{background:#fff;background:var(--plyr-range-thumb-background,#fff);border:0;border-radius:100%;box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33);height:13px;height:var(--plyr-range-thumb-height,13px);margin-top:0;position:relative;-ms-transition:all .2s ease;transition:all .2s ease;width:13px;width:var(--plyr-range-thumb-height,13px)}.plyr--full-ui input[type=range]::-ms-tooltip{display:none}.plyr--full-ui input[type=range]::-moz-focus-outer{border:0}.plyr--full-ui input[type=range]:focus{outline:0}.plyr--full-ui input[type=range]:focus-visible::-webkit-slider-runnable-track{outline:2px dashed #00b2ff;outline:2px dashed var(--plyr-focus-visible-color,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));outline-offset:2px}.plyr--full-ui input[type=range]:focus-visible::-moz-range-track{outline:2px dashed #00b2ff;outline:2px dashed var(--plyr-focus-visible-color,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));outline-offset:2px}.plyr--full-ui input[type=range]:focus-visible::-ms-track{outline:2px dashed #00b2ff;outline:2px dashed var(--plyr-focus-visible-color,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));outline-offset:2px}.plyr__poster{background-color:#000;background-color:var(--plyr-video-background,var(--plyr-video-background,#000));background-position:50% 50%;background-repeat:no-repeat;background-size:contain;height:100%;left:0;opacity:0;position:absolute;top:0;transition:opacity .2s ease;width:100%;z-index:1}.plyr--stopped.plyr__poster-enabled .plyr__poster{opacity:1}.plyr--youtube.plyr--paused.plyr__poster-enabled:not(.plyr--stopped) .plyr__poster{display:none}.plyr__time{font-size:13px;font-size:var(--plyr-font-size-time,var(--plyr-font-size-small,13px))}.plyr__time+.plyr__time:before{content:"⁄";margin-right:10px;margin-right:var(--plyr-control-spacing,10px)}@media (max-width:767px){.plyr__time+.plyr__time{display:none}}.plyr__tooltip{background:#fff;background:var(--plyr-tooltip-background,#fff);border-radius:5px;border-radius:var(--plyr-tooltip-radius,5px);bottom:100%;box-shadow:0 1px 2px #00000026;box-shadow:var(--plyr-tooltip-shadow,0 1px 2px #00000026);color:#4a5464;color:var(--plyr-tooltip-color,#4a5464);font-size:13px;font-size:var(--plyr-font-size-small,13px);font-weight:400;font-weight:var(--plyr-font-weight-regular,400);left:50%;line-height:1.3;margin-bottom:10px;margin-bottom:calc(var(--plyr-control-spacing, 10px)/2*2);opacity:0;padding:5px 7.5px;padding:calc(var(--plyr-control-spacing, 10px)/2) calc(var(--plyr-control-spacing, 10px)/2*1.5);pointer-events:none;position:absolute;transform:translate(-50%,10px) scale(.8);transform-origin:50% 100%;transition:transform .2s ease .1s,opacity .2s ease .1s;white-space:nowrap;z-index:2}.plyr__tooltip:before{border-left:4px solid #0000;border-left:var(--plyr-tooltip-arrow-size,4px) solid #0000;border-right:4px solid #0000;border-right:var(--plyr-tooltip-arrow-size,4px) solid #0000;border-top:4px solid #fff;border-top:var(--plyr-tooltip-arrow-size,4px) solid var(--plyr-tooltip-background,#fff);bottom:-4px;bottom:calc(var(--plyr-tooltip-arrow-size, 4px)*-1);content:"";height:0;left:50%;position:absolute;transform:translateX(-50%);width:0;z-index:2}.plyr .plyr__control:focus-visible .plyr__tooltip,.plyr .plyr__control:hover .plyr__tooltip,.plyr__tooltip--visible{opacity:1;transform:translate(-50%) scale(1)}.plyr .plyr__control:hover .plyr__tooltip{z-index:3}.plyr__controls>.plyr__control:first-child .plyr__tooltip,.plyr__controls>.plyr__control:first-child+.plyr__control .plyr__tooltip{left:0;transform:translateY(10px) scale(.8);transform-origin:0 100%}.plyr__controls>.plyr__control:first-child .plyr__tooltip:before,.plyr__controls>.plyr__control:first-child+.plyr__control .plyr__tooltip:before{left:16px;left:calc(var(--plyr-control-icon-size, 18px)/2 + var(--plyr-control-spacing, 10px)*.7)}.plyr__controls>.plyr__control:last-child .plyr__tooltip{left:auto;right:0;transform:translateY(10px) scale(.8);transform-origin:100% 100%}.plyr__controls>.plyr__control:last-child .plyr__tooltip:before{left:auto;right:16px;right:calc(var(--plyr-control-icon-size, 18px)/2 + var(--plyr-control-spacing, 10px)*.7);transform:translateX(50%)}.plyr__controls>.plyr__control:first-child .plyr__tooltip--visible,.plyr__controls>.plyr__control:first-child+.plyr__control .plyr__tooltip--visible,.plyr__controls>.plyr__control:first-child+.plyr__control:focus-visible .plyr__tooltip,.plyr__controls>.plyr__control:first-child+.plyr__control:hover .plyr__tooltip,.plyr__controls>.plyr__control:first-child:focus-visible .plyr__tooltip,.plyr__controls>.plyr__control:first-child:hover .plyr__tooltip,.plyr__controls>.plyr__control:last-child .plyr__tooltip--visible,.plyr__controls>.plyr__control:last-child:focus-visible .plyr__tooltip,.plyr__controls>.plyr__control:last-child:hover .plyr__tooltip{transform:translate(0) scale(1)}.plyr__progress{left:6.5px;left:calc(var(--plyr-range-thumb-height, 13px)*.5);margin-right:13px;margin-right:var(--plyr-range-thumb-height,13px);position:relative}.plyr__progress input[type=range],.plyr__progress__buffer{margin-left:-6.5px;margin-left:calc(var(--plyr-range-thumb-height, 13px)*-.5);margin-right:-6.5px;margin-right:calc(var(--plyr-range-thumb-height, 13px)*-.5);width:calc(100% + 13px);width:calc(100% + var(--plyr-range-thumb-height, 13px))}.plyr__progress input[type=range]{position:relative;z-index:2}.plyr__progress .plyr__tooltip{left:0;max-width:120px;overflow-wrap:break-word}.plyr__progress__buffer{-webkit-appearance:none;background:#0000;border:0;border-radius:100px;height:5px;height:var(--plyr-range-track-height,5px);left:0;margin-top:-2.5px;margin-top:calc((var(--plyr-range-track-height, 5px)/2)*-1);padding:0;position:absolute;top:50%}.plyr__progress__buffer::-webkit-progress-bar{background:#0000}.plyr__progress__buffer::-webkit-progress-value{background:currentColor;border-radius:100px;min-width:5px;min-width:var(--plyr-range-track-height,5px);-webkit-transition:width .2s ease;transition:width .2s ease}.plyr__progress__buffer::-moz-progress-bar{background:currentColor;border-radius:100px;min-width:5px;min-width:var(--plyr-range-track-height,5px);-moz-transition:width .2s ease;transition:width .2s ease}.plyr__progress__buffer::-ms-fill{border-radius:100px;-ms-transition:width .2s ease;transition:width .2s ease}.plyr--loading .plyr__progress__buffer{animation:plyr-progress 1s linear infinite;background-image:linear-gradient(-45deg,#23282f99 25%,#0000 0,#0000 50%,#23282f99 0,#23282f99 75%,#0000 0,#0000);background-image:linear-gradient(-45deg,var(--plyr-progress-loading-background,#23282f99) 25%,#0000 25%,#0000 50%,var(--plyr-progress-loading-background,#23282f99) 50%,var(--plyr-progress-loading-background,#23282f99) 75%,#0000 75%,#0000);background-repeat:repeat-x;background-size:25px 25px;background-size:var(--plyr-progress-loading-size,25px) var(--plyr-progress-loading-size,25px);color:#0000}.plyr--video.plyr--loading .plyr__progress__buffer{background-color:#ffffff40;background-color:var(--plyr-video-progress-buffered-background,#ffffff40)}.plyr--audio.plyr--loading .plyr__progress__buffer{background-color:#c1c8d199;background-color:var(--plyr-audio-progress-buffered-background,#c1c8d199)}.plyr__progress__marker{background-color:#fff;background-color:var(--plyr-progress-marker-background,#fff);border-radius:1px;height:5px;height:var(--plyr-range-track-height,5px);position:absolute;top:50%;transform:translate(-50%,-50%);width:3px;width:var(--plyr-progress-marker-width,3px);z-index:3}.plyr__volume{align-items:center;display:flex;position:relative}.plyr__volume input[type=range]{margin-left:5px;margin-left:calc(var(--plyr-control-spacing, 10px)/2);margin-right:5px;margin-right:calc(var(--plyr-control-spacing, 10px)/2);max-width:90px;min-width:60px;position:relative;z-index:2}.plyr--audio{display:block}.plyr--audio .plyr__controls{background:#fff;background:var(--plyr-audio-controls-background,#fff);border-radius:inherit;color:#4a5464;color:var(--plyr-audio-control-color,#4a5464);padding:10px;padding:var(--plyr-control-spacing,10px)}.plyr--audio .plyr__control:focus-visible,.plyr--audio .plyr__control:hover,.plyr--audio .plyr__control[aria-expanded=true]{background:#00b2ff;background:var(--plyr-audio-control-background-hover,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));color:#fff;color:var(--plyr-audio-control-color-hover,#fff)}.plyr--full-ui.plyr--audio input[type=range]::-webkit-slider-runnable-track{background-color:#c1c8d199;background-color:var(--plyr-audio-range-track-background,var(--plyr-audio-progress-buffered-background,#c1c8d199))}.plyr--full-ui.plyr--audio input[type=range]::-moz-range-track{background-color:#c1c8d199;background-color:var(--plyr-audio-range-track-background,var(--plyr-audio-progress-buffered-background,#c1c8d199))}.plyr--full-ui.plyr--audio input[type=range]::-ms-track{background-color:#c1c8d199;background-color:var(--plyr-audio-range-track-background,var(--plyr-audio-progress-buffered-background,#c1c8d199))}.plyr--full-ui.plyr--audio input[type=range]:active::-webkit-slider-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #23282f1a;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#23282f1a)}.plyr--full-ui.plyr--audio input[type=range]:active::-moz-range-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #23282f1a;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#23282f1a)}.plyr--full-ui.plyr--audio input[type=range]:active::-ms-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #23282f1a;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#23282f1a)}.plyr--audio .plyr__progress__buffer{color:#c1c8d199;color:var(--plyr-audio-progress-buffered-background,#c1c8d199)}.plyr--video{overflow:hidden}.plyr--video.plyr--menu-open{overflow:visible}.plyr__video-wrapper{background:#000;background:var(--plyr-video-background,var(--plyr-video-background,#000));border-radius:inherit;height:100%;margin:auto;overflow:hidden;position:relative;width:100%}.plyr__video-embed,.plyr__video-wrapper--fixed-ratio{aspect-ratio:16/9}@supports not (aspect-ratio:16/9){.plyr__video-embed,.plyr__video-wrapper--fixed-ratio{height:0;padding-bottom:56.25%;position:relative}}.plyr__video-embed iframe,.plyr__video-wrapper--fixed-ratio video{border:0;height:100%;left:0;position:absolute;top:0;width:100%}.plyr--full-ui .plyr__video-embed>.plyr__video-embed__container{padding-bottom:240%;position:relative;transform:translateY(-38.28125%)}.plyr--video .plyr__controls{background:linear-gradient(#0000,#000000bf);background:var(--plyr-video-controls-background,linear-gradient(#0000,#000000bf));border-bottom-left-radius:inherit;border-bottom-right-radius:inherit;bottom:0;color:#fff;color:var(--plyr-video-control-color,#fff);left:0;padding:5px;padding:calc(var(--plyr-control-spacing, 10px)/2);padding-top:20px;padding-top:calc(var(--plyr-control-spacing, 10px)*2);position:absolute;right:0;transition:opacity .4s ease-in-out,transform .4s ease-in-out;z-index:3}@media (min-width:480px){.plyr--video .plyr__controls{padding:10px;padding:var(--plyr-control-spacing,10px);padding-top:35px;padding-top:calc(var(--plyr-control-spacing, 10px)*3.5)}}.plyr--video.plyr--hide-controls .plyr__controls{opacity:0;pointer-events:none;transform:translateY(100%)}.plyr--video .plyr__control:focus-visible,.plyr--video .plyr__control:hover,.plyr--video .plyr__control[aria-expanded=true]{background:#00b2ff;background:var(--plyr-video-control-background-hover,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));color:#fff;color:var(--plyr-video-control-color-hover,#fff)}.plyr__control--overlaid{background:#00b2ff;background:var(--plyr-video-control-background-hover,var(--plyr-color-main,var(--plyr-color-main,#00b2ff)));border:0;border-radius:100%;color:#fff;color:var(--plyr-video-control-color,#fff);display:none;left:50%;opacity:.9;padding:15px;padding:calc(var(--plyr-control-spacing, 10px)*1.5);position:absolute;top:50%;transform:translate(-50%,-50%);transition:.3s;z-index:2}.plyr__control--overlaid svg{left:2px;position:relative}.plyr__control--overlaid:focus,.plyr__control--overlaid:hover{opacity:1}.plyr--playing .plyr__control--overlaid{opacity:0;visibility:hidden}.plyr--full-ui.plyr--video .plyr__control--overlaid{display:block}.plyr--full-ui.plyr--video input[type=range]::-webkit-slider-runnable-track{background-color:#ffffff40;background-color:var(--plyr-video-range-track-background,var(--plyr-video-progress-buffered-background,#ffffff40))}.plyr--full-ui.plyr--video input[type=range]::-moz-range-track{background-color:#ffffff40;background-color:var(--plyr-video-range-track-background,var(--plyr-video-progress-buffered-background,#ffffff40))}.plyr--full-ui.plyr--video input[type=range]::-ms-track{background-color:#ffffff40;background-color:var(--plyr-video-range-track-background,var(--plyr-video-progress-buffered-background,#ffffff40))}.plyr--full-ui.plyr--video input[type=range]:active::-webkit-slider-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #ffffff80;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#ffffff80)}.plyr--full-ui.plyr--video input[type=range]:active::-moz-range-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #ffffff80;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#ffffff80)}.plyr--full-ui.plyr--video input[type=range]:active::-ms-thumb{box-shadow:0 1px 1px #23282f26,0 0 0 1px #23282f33,0 0 0 3px #ffffff80;box-shadow:var(--plyr-range-thumb-shadow,0 1px 1px #23282f26,0 0 0 1px #23282f33),0 0 0 var(--plyr-range-thumb-active-shadow-width,3px) var(--plyr-audio-range-thumb-active-shadow-color,#ffffff80)}.plyr--video .plyr__progress__buffer{color:#ffffff40;color:var(--plyr-video-progress-buffered-background,#ffffff40)}.plyr:fullscreen{background:#000;border-radius:0!important;height:100%;margin:0;width:100%}.plyr:fullscreen video{height:100%}.plyr:fullscreen .plyr__control .icon--exit-fullscreen{display:block}.plyr:fullscreen .plyr__control .icon--exit-fullscreen+svg{display:none}.plyr:fullscreen.plyr--hide-controls{cursor:none}@media (min-width:1024px){.plyr:fullscreen .plyr__captions{font-size:21px;font-size:var(--plyr-font-size-xlarge,21px)}}.plyr--fullscreen-fallback{background:#000;border-radius:0!important;bottom:0;height:100%;left:0;margin:0;position:fixed;right:0;top:0;width:100%;z-index:10000000}.plyr--fullscreen-fallback video{height:100%}.plyr--fullscreen-fallback .plyr__control .icon--exit-fullscreen{display:block}.plyr--fullscreen-fallback .plyr__control .icon--exit-fullscreen+svg{display:none}.plyr--fullscreen-fallback.plyr--hide-controls{cursor:none}@media (min-width:1024px){.plyr--fullscreen-fallback .plyr__captions{font-size:21px;font-size:var(--plyr-font-size-xlarge,21px)}}.plyr__ads{border-radius:inherit;bottom:0;cursor:pointer;left:0;overflow:hidden;position:absolute;right:0;top:0;z-index:-1}.plyr__ads>div,.plyr__ads>div iframe{height:100%;position:absolute;width:100%}.plyr__ads:after{background:#23282f;border-radius:2px;bottom:10px;bottom:var(--plyr-control-spacing,10px);color:#fff;content:attr(data-badge-text);font-size:11px;padding:2px 6px;pointer-events:none;position:absolute;right:10px;right:var(--plyr-control-spacing,10px);z-index:3}.plyr__ads:empty:after{display:none}.plyr__cues{background:currentColor;display:block;height:5px;height:var(--plyr-range-track-height,5px);left:0;opacity:.8;position:absolute;top:50%;transform:translateY(-50%);width:3px;z-index:3}.plyr__preview-thumb{background-color:#fff;background-color:var(--plyr-tooltip-background,#fff);border-radius:8px;border-radius:var(--plyr-menu-radius,8px);bottom:100%;box-shadow:0 1px 2px #00000026;box-shadow:var(--plyr-tooltip-shadow,0 1px 2px #00000026);margin-bottom:10px;margin-bottom:calc(var(--plyr-control-spacing, 10px)/2*2);opacity:0;padding:3px;pointer-events:none;position:absolute;transform:translateY(10px) scale(.8);transform-origin:50% 100%;transition:transform .2s ease .1s,opacity .2s ease .1s;z-index:2}.plyr__preview-thumb--is-shown{opacity:1;transform:translate(0) scale(1)}.plyr__preview-thumb:before{border-left:4px solid #0000;border-left:var(--plyr-tooltip-arrow-size,4px) solid #0000;border-right:4px solid #0000;border-right:var(--plyr-tooltip-arrow-size,4px) solid #0000;border-top:4px solid #fff;border-top:var(--plyr-tooltip-arrow-size,4px) solid var(--plyr-tooltip-background,#fff);bottom:-4px;bottom:calc(var(--plyr-tooltip-arrow-size, 4px)*-1);content:"";height:0;left:calc(50% + var(--preview-arrow-offset));position:absolute;transform:translateX(-50%);width:0;z-index:2}.plyr__preview-thumb__image-container{background:#c1c8d1;border-radius:7px;border-radius:calc(var(--plyr-menu-radius, 8px) - 1px);overflow:hidden;position:relative;z-index:0}.plyr__preview-thumb__image-container img,.plyr__preview-thumb__image-container:after{height:100%;left:0;position:absolute;top:0;width:100%}.plyr__preview-thumb__image-container:after{border-radius:inherit;box-shadow:inset 0 0 0 1px #00000026;content:"";pointer-events:none}.plyr__preview-thumb__image-container img{max-height:none;max-width:none}.plyr__preview-thumb__time-container{background:linear-gradient(#0000,#000000bf);background:var(--plyr-video-controls-background,linear-gradient(#0000,#000000bf));border-bottom-left-radius:7px;border-bottom-left-radius:calc(var(--plyr-menu-radius, 8px) - 1px);border-bottom-right-radius:7px;border-bottom-right-radius:calc(var(--plyr-menu-radius, 8px) - 1px);bottom:0;left:0;line-height:1.1;padding:20px 6px 6px;position:absolute;right:0;z-index:3}.plyr__preview-thumb__time-container span{color:#fff;font-size:13px;font-size:var(--plyr-font-size-time,var(--plyr-font-size-small,13px))}.plyr__preview-scrubbing{bottom:0;filter:blur(1px);height:100%;left:0;margin:auto;opacity:0;overflow:hidden;pointer-events:none;position:absolute;right:0;top:0;transition:opacity .3s ease;width:100%;z-index:1}.plyr__preview-scrubbing--is-shown{opacity:1}.plyr__preview-scrubbing img{height:100%;left:0;max-height:none;max-width:none;object-fit:contain;position:absolute;top:0;width:100%}.plyr--no-transition{transition:none!important}.plyr__sr-only{clip:rect(1px,1px,1px,1px);border:0!important;height:1px!important;overflow:hidden;padding:0!important;position:absolute!important;width:1px!important}.plyr [hidden]{display:none!important}</style>
</head>
<body>
<div id="intro" role="presentation" aria-hidden="true"><div class="num" id="introNum">0</div><div class="label" id="introLabel">هدف رسمي</div><div class="introBar"><div class="introFill" id="introFill"></div></div><div class="title">MESSI GOALS ARCHIVE</div><div class="sub">أرشيف أهداف ميسي</div></div>
<script>
(function(){
 var el=document.getElementById('intro');
 function kill(){if(el&&el.parentNode)el.parentNode.removeChild(el)}
 try{
  if(sessionStorage.getItem('messi-intro-seen')||/^#goal-\d+/.test(location.hash)||matchMedia('(prefers-reduced-motion: reduce)').matches){kill();return}
  sessionStorage.setItem('messi-intro-seen','1');
 }catch(e){}
 var en=false;try{en=localStorage.getItem('messi-lang')==='en'}catch(e){}
 if(en)document.getElementById('introLabel').textContent='official goals';
 var num=document.getElementById('introNum'),fill=document.getElementById('introFill'),done=false;
 function finish(){if(done)return;done=true;el.classList.add('hide');setTimeout(kill,500)}
 el.addEventListener('click',finish);
 function run(total){
   total=total||937;
   requestAnimationFrame(function(){fill.style.width=Math.min(100,total/10)+'%'});
   var start=performance.now(),dur=1700;
   function tick(t){var p=Math.min(1,(t-start)/dur),e=1-Math.pow(1-p,3);num.textContent=Math.round(total*e);
     if(p<1&&!done)requestAnimationFrame(tick);
     else if(!done){num.textContent=total;el.classList.add('done');setTimeout(finish,650)}}
   requestAnimationFrame(tick);
 }
 fetch('goals.json').then(function(r){return r.json()}).then(function(d){run(Array.isArray(d)?d.length:(d.goals||[]).length)}).catch(function(){run(937)});
 setTimeout(finish,4000);
})();
</script>
<main class="wrap">
  <div class="top">
    <button class="settingsBtn" id="settingsBtn" type="button" aria-label="الإعدادات" aria-haspopup="dialog"><svg class="burger" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
  </div>

  <section class="hero" id="heroSection" aria-label="أحدث هدف لميسي">
    <img id="heroImg" src="/asset/hero.jpg" alt="احتفال ليونيل ميسي بهدفه رقم 937">
    <div class="badge"><span class="spark">✦</span><span id="heroBadge">احتفاله بالهدف رقم 937</span></div>
    <div class="heroText">
      <div class="heroCount"><span class="num">937</span><span class="word" id="heroWord">هدف</span></div>
      <p id="heroSub">كل أهداف ميسي الرسمية، هدفاً هدفاً من 2005 إلى اليوم.</p>
    </div>
  </section>
  

  <div class="brand">
    <div class="brandTitle"><h1>Messi Goals Archive</h1><span id="brandSubtitle">أرشيف أهداف ميسي</span></div>
    </div>

  <section class="card" id="latestCard" aria-label="أحدث هدف والطريق إلى الهدف ألف">
    <div class="latest">
      <div>
        <div class="kicker" id="latestKicker">✦ أحدث هدف · رقم 937</div>
        <h2 id="latestTitle">إنتر ميامي × نيو إنجلاند ريفولوشن</h2>
        <div class="latestMeta" id="latestMeta">الدوري الأمريكي MLS · 1 نوفمبر 2026 · الدقيقة 83</div>
      </div>
      <div class="latestActions">
        <button class="btn" type="button" id="latestWatch" onclick="playGoal(937)">▶ شاهد الهدف</button>
        <button class="btn alt" id="latestDetails" type="button" onclick="showGoal(937)">تفاصيل الهدف</button>
      </div>
    </div>
    <div class="hr"></div>
    <div class="progressHead"><span id="progressLabel">الطريق إلى الهدف 1000</span><span id="progressRemaining">باقي 63 هدف</span></div>
    <div class="progress" id="progressBar" aria-label="937 من 1000"><i></i></div>
  </section>

  <div class="updateRow">
    <button class="btn updateBtn" id="refreshBtn" type="button">↻ تحديث الأهداف</button>
    <div class="updateText" id="updateStatus">آخر تحديث: 2026/12/26، 7:19 ص</div>
  </div>

  <h2 class="section" id="onDayHeading">في مثل هذا اليوم</h2>
  <p class="onDaySub" id="onDaySub"></p>
  <section class="grid" id="onThisDay" aria-label="أهداف ميسي في مثل هذا اليوم"></section>

  <h2 class="section" id="teamsHeading">حسب الفريق</h2>
  <section class="teams" id="teams" aria-label="أهداف ميسي حسب الفريق"></section>

  <h2 class="section" id="catsHeading">أهداف حسب النوع</h2>
  <section class="cats" id="cats" aria-label="تصنيفات الأهداف"></section>

  <h2 class="section" id="yearsHeading">الأهداف حسب السنة</h2>
  <section class="card"><div class="chart" id="chart" aria-label="رسم بياني لأهداف ميسي حسب السنة"></div><p class="chartHint" id="chartHint">اضغط على أي سنة لعرض أهدافها</p></section>

  <h2 class="section" id="historicHeading">أهداف تاريخية</h2>
  <section class="grid" id="historic"></section>

  <h2 class="section" id="opponentsHeading">أكثر الفرق التي سجل ضدها</h2>
  <section class="grid" id="opponents"></section>

  <h2 class="section" id="listTitle">كل الأهداف</h2>
  <section class="card listCard" id="listCard" aria-label="قائمة الأهداف">
    <div class="filters">
      <input id="q" type="search" placeholder="ابحث برقم الهدف أو الخصم أو البطولة…" aria-label="البحث في الأهداف">
      <select id="team" aria-label="تصفية حسب الفريق"><option value="">كل الفرق</option></select>
      <select id="comp" aria-label="تصفية حسب البطولة"><option value="">كل البطولات</option></select>
      <select id="year" aria-label="تصفية حسب السنة"><option value="">كل السنوات</option></select>
      <select id="type" aria-label="تصفية حسب نوع الهدف"><option value="">كل الأنواع</option></select>
    </div>
    <div class="listHead">
      <div class="count" id="count">937 هدف</div>
      <div class="listTools">
        <button class="btn alt small" id="favOnly" type="button">★ المفضلة</button>
        <button class="btn alt small" id="reset" type="button">إلغاء الفلتر · كل الأهداف</button>
      </div>
    </div>
    <div id="goals"><div class="empty">جارٍ تحميل الأهداف…</div></div>
    <div class="moreWrap"><button class="btn" id="more" type="button">عرض المزيد</button></div>
  </section>

  <footer id="siteFooter">
    صُنع بواسطة <b style="color:var(--gold)">alammna</b> © 2026 — جميع الحقوق محفوظة
  </footer>
</main>
<dialog id="settings" aria-labelledby="settingsTitle">
  <div class="settingsWrap">
    <div class="settingsHead">
      <button class="backBtn" id="settingsBack" type="button"><span aria-hidden="true">✕</span><span id="settingsBackLabel">رجوع</span></button>
      <h2 id="settingsTitle">الإعدادات</h2>
    </div>
    <section class="settingsCard" aria-labelledby="appearanceLabel">
      <h3 id="appearanceLabel">المظهر</h3>
      <div class="toggle" id="themeToggle" aria-label="اختيار المظهر">
        <button id="lightBtn" type="button"><span id="lightLabel">نهاري</span> <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
        <button id="darkBtn" type="button"><span id="darkLabel">ليلي</span> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"/></svg></button>
      </div>
    </section>
    <section class="settingsCard" aria-labelledby="languageLabel">
      <h3 id="languageLabel">اللغة</h3>
      <div class="toggle" id="langToggle" aria-label="اختيار اللغة">
        <button id="arBtn" type="button">عربي</button>
        <button id="enBtn" type="button">English</button>
      </div>
    </section>
    <section class="settingsCard" aria-labelledby="fontSizeLabel">
      <h3 id="fontSizeLabel">حجم الخط</h3>
      <div class="toggle" id="fontToggle" aria-label="اختيار حجم الخط">
        <button id="fontSmallBtn" type="button"><span id="fontSmallLabel">صغير</span></button>
        <button id="fontNormalBtn" type="button"><span id="fontNormalLabel">عادي</span></button>
        <button id="fontLargeBtn" type="button"><span id="fontLargeLabel">كبير</span></button>
      </div>
    </section>
  </div>
</dialog>
<dialog id="detail"></dialog>
<dialog id="player" aria-labelledby="playerTitle">
  <div class="playerHead">
    <div><div class="kicker" id="playerKicker">✦ مشاهدة الهدف</div><h2 id="playerTitle"></h2><div class="playerMeta" id="playerMeta"></div></div>
    <button class="playerClose" id="playerClose" type="button" onclick="closePlayer()" aria-label="إغلاق المشغّل">×</button>
  </div>
  <div class="videoWrap">
    <video id="goalVideo" controls playsinline preload="metadata" controlslist="nodownload"></video>
    <div class="videoStatus" id="videoStatus">جارٍ تحميل الفيديو…</div>
  </div>
  <div class="dialogActions playerActions">
    <button class="btn alt" id="playerShareLink" type="button" onclick="copyGoalLink(currentPlayerGoal,this)">🔗 مشاركة الرابط</button>
    <button class="btn alt" id="playerShareImage" type="button" onclick="shareGoalImage(currentPlayerGoal)">🖼️ مشاركة كصورة</button>
    <span class="playerSource" id="playerSourceNote">الفيديو من Messipedia</span>
  </div>
</dialog>
<script>
const teamInfo={
  barcelona:{name:'برشلونة',nameEn:'Barcelona',short:'برشلونة',shortEn:'Barça',img:'/asset/barcelona.jpg',years:'2004–2021',yearsEn:'2004–2021'},
  psg:{name:'باريس سان جيرمان',nameEn:'Paris Saint-Germain',short:'باريس',shortEn:'PSG',img:'/asset/psg.jpg',years:'2021–2023',yearsEn:'2021–2023'},
  miami:{name:'إنتر ميامي',nameEn:'Inter Miami',short:'ميامي',shortEn:'Miami',img:'/asset/miami.jpg',years:'2023–الآن',yearsEn:'2023–Present'},
  argentina:{name:'الأرجنتين',nameEn:'Argentina',short:'الأرجنتين',shortEn:'Argentina',img:'/asset/argentina.jpg',years:'2005–2026',yearsEn:'2005–2026'}
};
const competitionNames={
  'La Liga':'الدوري الإسباني','UEFA Champions League':'دوري أبطال أوروبا','Major League Soccer':'الدوري الأمريكي MLS',
  'Copa del Rey':'كأس ملك إسبانيا','International friendly':'مباراة دولية ودية','Ligue 1':'الدوري الفرنسي',
  'Leagues Cup':'كأس الدوريات','Spanish Super Cup':'كأس السوبر الإسباني','Concacaf Champions Cup':'كأس أبطال الكونكاكاف',
  'Major League Soccer Play Offs':'الأدوار الإقصائية للدوري الأمريكي','FIFA Club World Cup':'كأس العالم للأندية',
  'UEFA European Super Cup':'كأس السوبر الأوروبي','Campeones Cup':'كأس الأبطال','Trophée des Champions':'كأس السوبر الفرنسي'
};
function competitionAr(name){
  if(competitionNames[name]) return competitionNames[name];
  let m=name.match(/^World Cup (\d{4}) Qualification$/); if(m) return 'تصفيات كأس العالم '+m[1];
  m=name.match(/^World Cup (\d{4})$/); if(m) return 'كأس العالم '+m[1];
  m=name.match(/^Copa América(?: Centenario)? ?(\d{4})?$/); if(m) return 'كوبا أمريكا'+(name.includes('Centenario')?' المئوية':'')+(m[1]?' '+m[1]:'');
  return name;
}
const typeNames={'Field goal':'هدف من اللعب المفتوح','Penalty':'ركلة جزاء','Free kick':'ركلة حرة','Rebound':'متابعة بعد ارتداد','Solo run':'انطلاقة فردية','':'هدف'};
const bodyNames={'Left foot':'بالقدم اليسرى','Right foot':'بالقدم اليمنى','Head':'بالرأس','Chest':'بالصدر','Hip':'بالورك','Hand':'باليد'};
const opponentNames={
'AC Ajaccio':'أجاكسيو','AC Milan':'ميلان','AD Ceuta':'سبتة','APOEL FC':'أبويل','AS Roma':'روما','Ajax':'أياكس','Alavés':'ألافيس','Albacete':'ألباسيتي','Albania':'ألبانيا','Algeria':'الجزائر','Angers SCO':'أنجيه','Angola':'أنغولا','Arsenal':'آرسنال','Athletic de Bilbao':'أتلتيك بلباو','Atlanta United FC':'أتلانتا يونايتد','Atlante':'أتلانتي','Atlético Madrid':'أتلتيكو مدريد','Atlético San Luis':'أتلتيكو سان لويس','Austin FC':'أوستن','Australia':'أستراليا','Austria':'النمسا','BATE Borisov':'باتي بوريسوف','Bayer Leverkusen':'باير ليفركوزن','Bayern München':'بايرن ميونخ','Benfica':'بنفيكا','Benidorm':'بنيدورم','Benin':'بنين','Bolivia':'بوليفيا','Borussia Dortmund':'بوروسيا دورتموند','Borussia Mönchengladbach':'بوروسيا مونشنغلادباخ','Bosnia-Herzegovina':'البوسنة والهرسك','Brazil':'البرازيل','CA River Plate':'ريفر بليت','CF Montreal':'سي إف مونتريال','Canada':'كندا','Cape Verde':'الرأس الأخضر','Cavalier F.C.':'كافاليير','Celtic':'سيلتيك','Charlotte FC':'شارلوت','Chelsea':'تشيلسي','Chile':'تشيلي','Clermont Foot 63':'كليرمون','Club Brugge':'كلوب بروج','Colombia':'كولومبيا','Colorado Rapids':'كولورادو رابيدز','Columbus Crew':'كولومبوس كرو','Croatia':'كرواتيا','Cruz Azul':'كروز أزول','Cultural Leonesa':'كولتورال ليونيسا','Curaçao':'كوراساو','Cádiz':'قادش','Córdoba':'قرطبة','D.C. United':'دي سي يونايتد','Deportivo La Coruña':'ديبورتيفو لاكورونيا','Dynamo Kyiv':'دينامو كييف','ES Troyes AC':'تروا','Ecuador':'الإكوادور','Egypt':'مصر','Eibar':'إيبار','Elche':'إلتشي','Espanyol':'إسبانيول','Estonia':'إستونيا','Estudiantes La Plata':'إستوديانتس','FC Basel':'بازل','FC Barcelona':'برشلونة','FC Cincinnati':'سينسيناتي','FC Copenhagen':'كوبنهاغن','FC Dallas':'دالاس','FC Lorient':'لوريان','FC Nantes':'نانت','FC Porto':'بورتو','Ferencváros':'فرينكفاروش','France':'فرنسا','Germany':'ألمانيا','Gimnàstic':'خيمناستيك','Girona':'جيرونا','Glasgow Rangers':'رينجرز','Granada':'غرناطة','Guatemala':'غواتيمالا','Haiti':'هايتي','Hercules Alicante':'هيركوليس أليكانتي','Honduras':'هندوراس','Hong Kong':'هونغ كونغ','Huesca':'ويسكا','Iceland':'آيسلندا','Inter Miami CF':'إنتر ميامي','Iran':'إيران','Jamaica':'جامايكا','Jordan':'الأردن','Juventus':'يوفنتوس','Las Palmas':'لاس بالماس','Leganés':'ليغانيس','Argentina':'الأرجنتين','RB Leipzig':'لايبزيغ','RC Lens':'لانس','RC Strasbourg Alsace':'ستراسبورغ','Racing Santander':'راسينغ سانتاندير','Rayo Vallecano':'رايو فايكانو','Real Betis':'ريال بيتيس','Real Madrid':'ريال مدريد','Real Mallorca':'مايوركا','Real Sociedad':'ريال سوسيداد','Real Valladolid':'بلد الوليد','Real Zaragoza':'ريال سرقسطة','Recreativo Huelva':'ريكرياتيفو ويلفا','San Diego FC':'سان دييغو','Santos':'سانتوس','Saudi Arabia':'السعودية','Seatlle Sounders':'سياتل ساوندرز','Serbia and Montenegro':'صربيا والجبل الأسود','Sevilla':'إشبيلية','Shakhtar Donetsk':'شاختار دونيتسك','Slavia Prague':'سلافيا براغ','Slovenia':'سلوفينيا','Spain':'إسبانيا','Spartak Moscow':'سبارتاك موسكو','Sporting Gijón':'سبورتينغ خيخون','Sporting Kansas City':'سبورتينغ كانساس سيتي','Sporting Lisbon':'سبورتينغ لشبونة','St. Louis City':'سانت لويس سيتي','Switzerland':'سويسرا','Tenerife':'تينيريفي','Toronto FC':'تورونتو','Tottenham Hotspur F.C.':'توتنهام','Toulouse FC':'تولوز','UD Almería':'ألميريا','United Arab Emirates':'الإمارات','United States':'الولايات المتحدة','Uruguay':'أوروغواي','Valencia':'فالنسيا','Venezuela':'فنزويلا','VfB Stuttgart':'شتوتغارت','Viktoria Plzen':'فيكتوريا بلزن','Villarreal':'فياريال','Werder Bremen':'فيردر بريمن','Zambia':'زامبيا','Lille OSC':'ليل','Liverpool':'ليفربول','Los Angeles FC':'لوس أنجلوس إف سي','Los Angeles Galaxy':'لوس أنجلوس غالاكسي','Maccabi Haifa':'مكابي حيفا','Manchester City':'مانشستر سيتي','Manchester United':'مانشستر يونايتد','Mexico':'المكسيك','Minnesota United FC':'مينيسوتا يونايتد','Montpellier Hérault SC':'مونبلييه','Málaga':'مالقة','Napoli':'نابولي','Nashville SC':'ناشفيل','Netherlands':'هولندا','New England Revolution':'نيو إنجلاند ريفولوشن','New York City FC':'نيويورك سيتي','New York Red Bulls':'نيويورك ريد بولز','Nicaragua':'نيكاراغوا','Nigeria':'نيجيريا','Numancia':'نومانسيا','OGC Nice':'نيس','Olympiacos':'أولمبياكوس','Olympique Lyonnais':'ليون','Olympique Marseille':'مارسيليا','Orlando City':'أورلاندو سيتي','Osasuna':'أوساسونا','PSV Eindhoven':'آيندهوفن','Panama':'بنما','Panathinaikos':'باناثينايكوس','Paraguay':'باراغواي','Paris Saint-Germain':'باريس سان جيرمان','Peru':'بيرو','Philadelphia Union':'فيلادلفيا يونيون','Portland Timbers':'بورتلاند تيمبرز','Portugal':'البرتغال','Celta de Vigo':'سيلتا فيغو','Getafe':'خيتافي','Levante':'ليفانتي'
};
const nameAr=name=>opponentNames[name]||name;
const cats=[
  ['ركلة جزاء','◎',g=>g.goalType==='Penalty','Penalty goals'],
  ['ركلة حرة','◐',g=>g.goalType==='Free kick','Free kicks'],
  ['بالرأس','⬢',g=>g.bodyPart==='Head','Headers'],
  ['باليسرى','◑',g=>g.bodyPart==='Left foot','Left foot'],
  ['انطلاقة فردية','➜',g=>g.goalType==='Solo run','Solo runs'],
  ['بكأس العالم','♛',g=>/^World Cup \d{4}$/.test(g.competition),'World Cup goals']
];
let goals=[],shown=60,favOnly=false,catFilter=null;
let favs=new Set(JSON.parse(localStorage.getItem('messi-favorites')||'[]'));
const $=id=>document.getElementById(id);
let lang=localStorage.getItem('messi-lang')==='en'?'en':'ar';
let listTitleState={kind:'all'};
let updatedDate='2026-12-26', loadFailed=false;
const T={
ar:{settings:'الإعدادات',back:'رجوع',language:'اللغة',appearance:'المظهر',light:'نهاري',dark:'ليلي',langLabel:'اختيار اللغة',themeLabel:'اختيار المظهر',fontSize:'حجم الخط',fontSmall:'صغير',fontNormal:'عادي',fontLarge:'كبير',fontLabel:'اختيار حجم الخط',
heroLabel:'أحدث هدف لميسي',heroAlt:'احتفال ليونيل ميسي بهدفه رقم 937',heroBadge:'احتفاله بالهدف رقم 937',heroWord:'هدف',
heroSub:'كل أهداف ميسي الرسمية، هدفاً هدفاً من 2005 إلى اليوم.',source:'من مباراة الهدف · مصدر الصورة',subtitle:'أرشيف أهداف ميسي',
latestCard:'أحدث هدف والطريق إلى الهدف ألف',latestKicker:'✦ أحدث هدف · رقم 937',latestTitle:'إنتر ميامي × نيو إنجلاند ريفولوشن',
latestMeta:'الدوري الأمريكي MLS · 1 نوفمبر 2026 · الدقيقة 83',watchGoal:'▶ شاهد الهدف',goalDetails:'تفاصيل الهدف',
progress:'الطريق إلى الهدف 1000',remaining:'باقي 63 هدف',progressAria:'937 من 1000',
refresh:'↻ تحديث الأهداف',refreshing:'↻ جارٍ التحديث…',
teamsH:'حسب الفريق',teamsAria:'أهداف ميسي حسب الفريق',catsH:'أهداف حسب النوع',catsAria:'تصنيفات الأهداف',
yearsH:'الأهداف حسب السنة',chartAria:'رسم بياني لأهداف ميسي حسب السنة',chartHint:'اضغط على أي سنة لعرض أهدافها',
historicH:'أهداف تاريخية',opponentsH:'أكثر الفرق التي سجل ضدها',listAria:'قائمة الأهداف',
searchPh:'ابحث بالخصم أو البطولة أو النوع أو التاريخ…',searchAria:'البحث في الأهداف',
teamAria:'تصفية حسب الفريق',compAria:'تصفية حسب البطولة',yearAria:'تصفية حسب السنة',typeAria:'تصفية حسب نوع الهدف',
allTeams:'كل الفرق',allComps:'كل البطولات',allYears:'كل السنوات',allTypes:'كل الأنواع',
favorites:'★ المفضلة',reset:'إلغاء الفلتر · كل الأهداف',more:'عرض المزيد',loading:'جارٍ تحميل الأهداف…',
noMatch:'لا توجد أهداف مطابقة.',loadError:'تعذّر تحميل الأهداف. حدّث الصفحة وحاول مرة أخرى.',
updateError:'تعذّر التحديث، والأهداف المعروضة هي آخر نسخة محفوظة.',
footer:'صُنع بواسطة <b style="color:var(--gold)">alammna</b> © 2026 — جميع الحقوق محفوظة',
playerKicker:'✦ مشاهدة الهدف',closePlayer:'إغلاق المشغّل',loadingVideo:'جارٍ تحميل الفيديو…',
openSource:'افتح المشاهدة بالمصدر',videoFrom:'الفيديو من Messipedia',
noPlayer:'المشغّل غير متاح لهذا الهدف.',
playError:'تعذّر تشغيل الفيديو، حاول مرة أخرى.',pressPlay:'اضغط زر التشغيل لمشاهدة الهدف',
allGoals:'كل الأهداف',favGoals:'الأهداف المفضلة',onDayH:'في مثل هذا اليوم',onDayAria:'أهداف ميسي في مثل هذا اليوم',onDayEmpty:'ما سجّل ميسي أي هدف بتاريخ اليوم.',shareLink:'🔗 مشاركة الرابط',shareImage:'🖼️ مشاركة كصورة',copied:'✓ تم نسخ الرابط'},
en:{settings:'Settings',back:'Back',language:'Language',appearance:'Appearance',light:'Light',dark:'Dark',langLabel:'Choose language',themeLabel:'Choose appearance',fontSize:'Font size',fontSmall:'Small',fontNormal:'Normal',fontLarge:'Large',fontLabel:'Choose font size',
heroLabel:"Messi's latest goal",heroAlt:'Lionel Messi celebrating goal number 937',heroBadge:'Celebrating goal No. 937',heroWord:'goals',
heroSub:'Every official Messi goal, one by one, from 2005 to today.',source:'From the goal match · Photo source',subtitle:'Lionel Messi Goals Archive',
latestCard:'Latest goal and the road to goal 1,000',latestKicker:'✦ Latest goal · No. 937',latestTitle:'Inter Miami vs New England Revolution',
latestMeta:'MLS · 1 November 2026 · Minute 83',watchGoal:'▶ Watch the goal',goalDetails:'Goal details',
progress:'Road to goal 1,000',remaining:'63 goals to go',progressAria:'937 of 1,000',
refresh:'↻ Update goals',refreshing:'↻ Updating…',
teamsH:'By team',teamsAria:'Messi goals by team',catsH:'Goals by type',catsAria:'Goal categories',
yearsH:'Goals by year',chartAria:'Chart of Messi goals by year',chartHint:'Tap any year to see its goals',
historicH:'Historic goals',opponentsH:'Teams he scored against most',listAria:'Goals list',
searchPh:'Search opponent, competition, type or date…',searchAria:'Search goals',
teamAria:'Filter by team',compAria:'Filter by competition',yearAria:'Filter by year',typeAria:'Filter by goal type',
allTeams:'All teams',allComps:'All competitions',allYears:'All years',allTypes:'All types',
favorites:'★ Favorites',reset:'Clear filter · All goals',more:'Show more',loading:'Loading goals…',
noMatch:'No matching goals.',loadError:'Could not load the goals. Refresh the page and try again.',
updateError:'Update failed; showing the last saved copy.',
footer:'صُنع بواسطة <b style="color:var(--gold)">alammna</b> © 2026 — جميع الحقوق محفوظة',
playerKicker:'✦ Watch the goal',closePlayer:'Close player',loadingVideo:'Loading video…',
openSource:'Open at source',videoFrom:'Video from Messipedia',
noPlayer:'The player is unavailable for this goal.',
playError:'Could not play the video; try again.',pressPlay:'Press play to watch the goal',
allGoals:'All goals',favGoals:'Favorite goals',onDayH:'On this day',onDayAria:'Messi goals on this day',onDayEmpty:'Messi did not score on this date.',shareLink:'🔗 Share link',shareImage:'🖼️ Share as image',copied:'✓ Link copied'}
};
const t=()=>T[lang];
const teamName=k=>lang==='en'?teamInfo[k].nameEn:teamInfo[k].name;
const teamShortName=k=>lang==='en'?teamInfo[k].shortEn:teamInfo[k].short;
const teamYears=k=>lang==='en'?teamInfo[k].yearsEn:teamInfo[k].years;
const oppName=n=>lang==='en'?(n==='Seatlle Sounders'?'Seattle Sounders':n):nameAr(n);
const compName=n=>lang==='en'?(n==='Major League Soccer Play Offs'?'MLS Playoffs':n):competitionAr(n);
const typeName=v=>lang==='en'?({'Field goal':'Open play','Penalty':'Penalty','Free kick':'Free kick','Rebound':'Rebound','Solo run':'Solo run','':'Goal'}[v]??v):(typeNames[v]||v||'هدف');
const typeNameEn=v=>({'Field goal':'Open play','':'Goal'}[v]??v);
const bodyName=v=>lang==='en'?(v||'—'):(bodyNames[v]||v||'—');
const goalCount=n=>lang==='en'?n+(n===1?' goal':' goals'):n+' هدف';
const minuteShort=m=>lang==='en'?m+"′":'د'+m;
const minuteLong=m=>lang==='en'?'Minute '+m:'الدقيقة '+m;
const vs=()=>lang==='en'?' vs ':' × ';
function listTitleText(){
  const st=listTitleState;
  if(st.kind==='team')return lang==='en'?teamName(st.key)+' goals':'أهداف '+teamName(st.key);
  if(st.kind==='cat')return lang==='en'?cats[st.index][3]:cats[st.index][0];
  if(st.kind==='year')return lang==='en'?'Goals in '+st.year:'أهداف سنة '+st.year;
  if(st.kind==='opponent')return lang==='en'?'Goals vs '+oppName(st.name):'أهدافه ضد '+oppName(st.name);
  if(st.kind==='favorites')return t().favGoals;
  return t().allGoals;
}
function renderUpdateStatus(){
  if(loadFailed){$('updateStatus').textContent=t().updateError;return}
  const [y,m,d]=updatedDate.split('-').map(Number);
  $('updateStatus').textContent=lang==='en'
    ?'Last updated: '+d+' '+monthsEn[m-1]+' '+y+', 7:19 AM'
    :'آخر تحديث: '+y+'/'+m+'/'+d+'، 7:19 ص';
}
function applyLang(){
  const x=t();
  document.documentElement.lang=lang;
  document.documentElement.dir=lang==='en'?'ltr':'rtl';
  localStorage.setItem('messi-lang',lang);
  $('arBtn').classList.toggle('on',lang==='ar');$('enBtn').classList.toggle('on',lang==='en');
  $('arBtn').setAttribute('aria-pressed',lang==='ar');$('enBtn').setAttribute('aria-pressed',lang==='en');
  $('settingsBtn').setAttribute('aria-label',x.settings);$('settingsTitle').textContent=x.settings;$('settingsBackLabel').textContent=x.back;$('languageLabel').textContent=x.language;$('appearanceLabel').textContent=x.appearance;$('lightLabel').textContent=x.light;$('darkLabel').textContent=x.dark;
  $('langToggle').setAttribute('aria-label',x.langLabel);$('themeToggle').setAttribute('aria-label',x.themeLabel);$('fontSizeLabel').textContent=x.fontSize;$('fontSmallLabel').textContent=x.fontSmall;$('fontNormalLabel').textContent=x.fontNormal;$('fontLargeLabel').textContent=x.fontLarge;$('fontToggle').setAttribute('aria-label',x.fontLabel);
  $('heroSection').setAttribute('aria-label',x.heroLabel);$('heroImg').alt=x.heroAlt;
  $('heroBadge').textContent=x.heroBadge;$('heroWord').textContent=x.heroWord;$('heroSub').textContent=x.heroSub;
  $('sourceLink').textContent=x.source;$('brandSubtitle').textContent=x.subtitle;
  $('latestCard').setAttribute('aria-label',x.latestCard);$('latestKicker').textContent=x.latestKicker;
  $('latestTitle').textContent=x.latestTitle;$('latestMeta').textContent=x.latestMeta;
  $('latestWatch').textContent=x.watchGoal;$('latestDetails').textContent=x.goalDetails;
  $('progressLabel').textContent=x.progress;$('progressRemaining').textContent=x.remaining;
  $('progressBar').setAttribute('aria-label',x.progressAria);
  if(!$('refreshBtn').disabled)$('refreshBtn').textContent=x.refresh;
  $('teamsHeading').textContent=x.teamsH;$('teams').setAttribute('aria-label',x.teamsAria);
  $('catsHeading').textContent=x.catsH;$('cats').setAttribute('aria-label',x.catsAria);
  $('yearsHeading').textContent=x.yearsH;$('chart').setAttribute('aria-label',x.chartAria);$('chartHint').textContent=x.chartHint;
  $('onDayHeading').textContent=x.onDayH;$('onThisDay').setAttribute('aria-label',x.onDayAria);renderOnThisDay();
  $('playerShareLink').textContent=x.shareLink;$('playerShareImage').textContent=x.shareImage;
  $('historicHeading').textContent=x.historicH;$('opponentsHeading').textContent=x.opponentsH;
  $('listCard').setAttribute('aria-label',x.listAria);
  $('q').placeholder=x.searchPh;$('q').setAttribute('aria-label',x.searchAria);
  $('team').setAttribute('aria-label',x.teamAria);$('comp').setAttribute('aria-label',x.compAria);
  $('year').setAttribute('aria-label',x.yearAria);$('type').setAttribute('aria-label',x.typeAria);
  $('favOnly').textContent=x.favorites;$('reset').textContent=x.reset;$('more').textContent=x.more;
  $('siteFooter').innerHTML=x.footer;
  $('playerClose').setAttribute('aria-label',x.closePlayer);
  
  if(!$('player').open)$('playerKicker').textContent=x.playerKicker;
  if(!goals.length&&!loadFailed)$('goals').innerHTML='<div class="empty">'+x.loading+'</div>';
  if(loadFailed&&!goals.length)$('goals').innerHTML='<div class="empty">'+x.loadError+'</div>';
  $('listTitle').textContent=listTitleText();
  renderUpdateStatus();
  if(goals.length){buildSections();render()}
}
$('arBtn').onclick=()=>{if(lang!=='ar'){lang='ar';applyLang()}};
$('enBtn').onclick=()=>{if(lang!=='en'){lang='en';applyLang()}};
$('settingsBtn').onclick=()=>{if(!$('settings').open){$('settings').showModal();$('settingsBack').focus()}};
$('settingsBack').onclick=()=>$('settings').close();
$('settings').addEventListener('click',e=>{if(e.target===$('settings'))$('settings').close()});
$('settings').addEventListener('close',()=>$('settingsBtn').focus({preventScroll:true}));
const months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const monthsEn=['January','February','March','April','May','June','July','August','September','October','November','December'];
function dateAr(iso){const [y,m,d]=String(iso).split('-').map(Number);return `${d} ${months[m-1]} ${y}`}
function dateFmt(iso){const [y,m,d]=String(iso).split('-').map(Number);return lang==='en'?`${d} ${monthsEn[m-1]} ${y}`:`${d} ${months[m-1]} ${y}`}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setTheme(light){document.body.classList.toggle('light',light);$('lightBtn').classList.toggle('on',light);$('darkBtn').classList.toggle('on',!light);localStorage.setItem('messi-theme',light?'light':'dark')}
$('lightBtn').onclick=()=>setTheme(true);
$('darkBtn').onclick=()=>setTheme(false);
setTheme(localStorage.getItem('messi-theme')==='light');
let fontSize=['small','normal','large'].includes(localStorage.getItem('messi-font-size'))?localStorage.getItem('messi-font-size'):'normal';
function setFontSize(v){fontSize=v;if(v==='normal')delete document.documentElement.dataset.fontSize;else document.documentElement.dataset.fontSize=v;localStorage.setItem('messi-font-size',v);[['fontSmallBtn','small'],['fontNormalBtn','normal'],['fontLargeBtn','large']].forEach(([id,val])=>{$(id).classList.toggle('on',v===val);$(id).setAttribute('aria-pressed',v===val)})}
$('fontSmallBtn').onclick=()=>setFontSize('small');
$('fontNormalBtn').onclick=()=>setFontSize('normal');
$('fontLargeBtn').onclick=()=>setFontSize('large');
setFontSize(fontSize);
function fill(id,options,label){
  $(id).innerHTML=`<option value="">${label}</option>`+options.map(([value,text])=>`<option value="${esc(value)}">${esc(text)}</option>`).join('');
}
const normText=v=>String(v??'').toLowerCase().replace(/[\u064B-\u065F\u0670]/g,'').replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي');
function searchText(g){
  const ti=teamInfo[g.team]||{};
  const [y,m,d]=String(g.date).split('-').map(Number);
  return normText([g.number,'#'+g.number,'goal '+g.number,'الهدف '+g.number,g.team,ti.name,ti.nameEn,ti.short,ti.shortEn,
    g.opponent,nameAr(g.opponent),g.homeTeam,nameAr(g.homeTeam),g.awayTeam,nameAr(g.awayTeam),
    g.competition,competitionAr(g.competition),g.goalType,typeNames[g.goalType],typeNameEn(g.goalType),
    g.bodyPart,bodyNames[g.bodyPart],g.date,g.year,minuteLong(g.minute),'minute '+g.minute,'الدقيقة '+g.minute,
    g.result,g.scoreAt,g.jersey,d+' '+months[m-1]+' '+y,d+' '+monthsEn[m-1]+' '+y,months[m-1],monthsEn[m-1]].join(' '));
}
function filtered(){
  const qTokens=normText($('q').value).split(/\s+/).filter(Boolean);
  return goals.filter(g=>(!catFilter||catFilter(g))&&(!favOnly||favs.has(g.number))&&
    (!$('team').value||g.team===$('team').value)&&
    (!$('comp').value||g.competition===$('comp').value)&&
    (!$('year').value||g.year===+$('year').value)&&
    (!$('type').value||g.goalType===$('type').value)&&
    qTokens.every(tok=>searchText(g).includes(tok)));
}
function goalTitle(g){return `${teamName(g.team)||g.team}${vs()}${oppName(g.opponent)}`}
function render(){
  const list=filtered();
  $('count').textContent=goalCount(list.length);
  document.querySelectorAll('#chart .bar').forEach(b=>{const on=b.dataset.year===$('year').value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  $('goals').innerHTML=list.slice(0,shown).map(g=>`
    <article class="mini goalCard" title="${esc(goalTitle(g))} · ${esc(compName(g.competition))} · ${esc(dateFmt(g.date))}">
      <button class="miniMain" type="button" onclick="showGoal(${g.number})" aria-label="${lang==='en'?'Details of goal '+g.number+' vs '+esc(oppName(g.opponent)):'تفاصيل الهدف رقم '+g.number+' ضد '+esc(oppName(g.opponent))}">
        <span class="miniNum">${g.number}</span><span class="goalText"><h3>${esc(oppName(g.opponent))}</h3><p>${esc(teamShortName(g.team)||g.team)} · ${esc(g.year)} · ${esc(minuteShort(g.minute))}</p></span>
      </button>
      <button class="goalStar ${favs.has(g.number)?'on':''}" type="button" aria-pressed="${favs.has(g.number)}" aria-label="${lang==='en'?(favs.has(g.number)?'Remove goal ':'Add goal ')+g.number+(favs.has(g.number)?' from favorites':' to favorites'):(favs.has(g.number)?'إزالة الهدف':'إضافة الهدف')+' '+g.number+' '+(favs.has(g.number)?'من':'إلى')+' المفضلة'}" onclick="toggleFav(${g.number})">★</button>
      ${g.watchUrl?`<button class="goalPlay" type="button" onclick="playGoal(${g.number})" aria-label="${lang==='en'?'Watch goal '+g.number+' on this site':'شاهد الهدف رقم '+g.number+' داخل الموقع'}">▶</button>`:''}
    </article>`).join('')||'<div class="empty">'+t().noMatch+'</div>';
  $('more').style.display=list.length>shown?'':'none';
}
function resetFilters(){
  $('q').value='';['team','comp','year','type'].forEach(id=>$(id).value='');
  catFilter=null;favOnly=false;shown=60;listTitleState={kind:'all'};$('listTitle').textContent=listTitleText();render();
}
function goList(state){listTitleState=state;$('listTitle').textContent=listTitleText();shown=60;render();$('listTitle').scrollIntoView({behavior:'smooth',block:'start'})}
window.toggleFav=n=>{
  favs.has(n)?favs.delete(n):favs.add(n);
  localStorage.setItem('messi-favorites',JSON.stringify([...favs]));render();
};
window.showGoal=n=>{
  const g=goals.find(x=>x.number===n);if(!g)return;
  const en=lang==='en';
  const item=(label,value)=>`<div class="detailItem"><span>${label}</span><b>${esc(value)}</b></div>`;
  $('detail').innerHTML=`
    <div class="kicker">✦ ${en?'Goal No. '+g.number:'الهدف رقم '+g.number}</div>
    <h2>${esc(goalTitle(g))}</h2>
    <div class="detailGrid">
      ${item(en?'Competition':'البطولة',compName(g.competition))}
      ${item(en?'Date':'التاريخ',dateFmt(g.date))}
      ${item(en?'Minute':'الدقيقة',g.minute)}
      ${item(en?'Match result':'نتيجة المباراة',g.result||'—')}
      ${item(en?'Match':'المباراة',oppName(g.homeTeam)+vs()+oppName(g.awayTeam))}
      ${item(en?'Score at the goal':'النتيجة عند الهدف',g.scoreAt||'—')}
      ${item(en?'Goal type':'نوع الهدف',typeName(g.goalType))}
      ${item(en?'Scored with':'طريقة التسجيل',bodyName(g.bodyPart))}
    </div>
    <div class="dialogActions">
      ${g.watchUrl?`<button class="btn" type="button" onclick="playGoal(${g.number})">${t().watchGoal}</button>`:''}
      <button class="btn alt" type="button" onclick="copyGoalLink(${g.number},this)">${t().shareLink}</button>
      <button class="btn alt" type="button" onclick="shareGoalImage(${g.number})">${t().shareImage}</button>
      <button class="btn alt" type="button" onclick="document.getElementById('detail').close()">${en?'Close':'إغلاق'}</button>
    </div>`;
  if(location.hash!=='#goal-'+g.number)history.replaceState(null,'','#goal-'+g.number);
  if(!$('detail').open)$('detail').showModal();
};
function setVideoStatus(text){const el=$('videoStatus');el.textContent=text||'';el.hidden=!text}
function stopVideo(){const v=$('goalVideo');if(HLS){HLS.destroy();HLS=null;}v.pause();v.removeAttribute('src');v.removeAttribute('poster');v.load();setVideoStatus('')}
window.closePlayer=()=>{stopVideo();if($('player').open)$('player').close()};
let currentPlayerGoal=null;
window.playGoal=(n,fallbackUrl)=>{
  const g=goals.find(x=>x.number===n);
  if(g)currentPlayerGoal=g.number;
  if(!g){if(fallbackUrl)window.open(fallbackUrl,'_blank','noopener');return}
  $('playerKicker').textContent=lang==='en'?'✦ Goal No. '+g.number:'✦ الهدف رقم '+g.number;
  $('playerTitle').textContent=goalTitle(g);
  $('playerMeta').textContent=compName(g.competition)+' · '+dateFmt(g.date)+' · '+minuteLong(g.minute);
  
  const v=$('goalVideo');
  stopVideo();
  if(g.videoUrl){
    const slug=(g.watchUrl||'').replace(/\/$/,'').split('/').pop();
    if(slug)v.poster=''+slug+'.jpg';
    const src=g.videoUrl;
    if(src.includes('.m3u8') && typeof Hls!=='undefined' && Hls.isSupported()){HLS=new Hls();HLS.loadSource(src);HLS.attachMedia(v);}
    else v.src=src;
    setVideoStatus(t().loadingVideo);
  }else{
    setVideoStatus(t().noPlayer);
  }
  if(!$('player').open)$('player').showModal();
  if(g.videoUrl){v.load();v.play().catch(()=>setVideoStatus(v.error?t().playError:t().pressPlay))}
};
let PLYR=null, HLS=null;
if(typeof Plyr!=='undefined'){PLYR=new Plyr('#goalVideo',{controls:['play-large','play','progress','current-time','duration','mute','volume','settings','pip','fullscreen'],settings:['speed','quality'],speed:{selected:1,options:[0.5,0.75,1,1.25,1.5,2]},ratio:'16:9'});}
$('goalVideo').addEventListener('waiting' ,()=>setVideoStatus(t().loadingVideo));
$('goalVideo').addEventListener('canplay',()=>setVideoStatus(''));
$('goalVideo').addEventListener('playing',()=>setVideoStatus(''));
$('goalVideo').addEventListener('error',()=>setVideoStatus(t().playError));
$('player').addEventListener('close',stopVideo);
$('detail').addEventListener('close',()=>{if(!$('player').open&&/^#goal-\d+$/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)});
$('player').addEventListener('click',e=>{if(e.target===$('player'))closePlayer()});
function goalUrl(n){return location.origin+location.pathname+'#goal-'+n}
window.copyGoalLink=async(n,btn)=>{
  if(!n)return;
  const g=goals.find(x=>x.number===n);
  const url=goalUrl(n);
  const title=g?(lang==='en'?'Messi goal No. '+n+' vs '+oppName(g.opponent):'هدف ميسي رقم '+n+' ضد '+oppName(g.opponent)):'Messi Goals Archive';
  try{
    if(navigator.share){await navigator.share({title,text:title,url});return}
    throw new Error('no share');
  }catch(e){
    if(e&&e.name==='AbortError')return;
    try{await navigator.clipboard.writeText(url)}catch(_){
      const ta=document.createElement('textarea');ta.value=url;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
    }
    if(btn){const old=btn.textContent;btn.textContent=t().copied;setTimeout(()=>btn.textContent=old,1800)}
  }
};
function wrapCanvasText(ctx,text,maxWidth){
  const words=String(text).split(/\s+/);const lines=[];let line='';
  for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=w}else line=test}
  if(line)lines.push(line);return lines;
}
window.shareGoalImage=async(n)=>{
  const g=goals.find(x=>x.number===n);if(!g)return;
  try{await Promise.all([document.fonts.load('700 54px IBM Plex Sans Arabic'),document.fonts.load('400 28px IBM Plex Sans Arabic')]);await document.fonts.ready}catch(_){}
  const en=lang==='en';
  const c=document.createElement('canvas');c.width=1024;c.height=1280;
  const ctx=c.getContext('2d');
  const grad=ctx.createLinearGradient(0,0,1024,1280);
  grad.addColorStop(0,'#1b2333');grad.addColorStop(.55,'#121826');grad.addColorStop(1,'#121826');
  ctx.fillStyle=grad;ctx.fillRect(0,0,1024,1280);
  ctx.strokeStyle='rgba(217,184,108,.85)';ctx.lineWidth=6;ctx.strokeRect(36,36,952,1208);
  ctx.fillStyle='rgba(217,184,108,.10)';ctx.font='900 560px IBM Plex Sans Arabic, sans-serif';ctx.textAlign='center';ctx.fillText('10',512,720);
  // Fixed Messi photo per club (وسام's choice), not a celebration frame.
  try{const img=new Image();img.src=(teamInfo[g.team]&&teamInfo[g.team].img)||'/asset/hero.jpg';await img.decode();ctx.save();const sc=Math.max(864/img.width,430/img.height),sw=864/sc,sh=430/sc;ctx.drawImage(img,(img.width-sw)/2,Math.max(0,(img.height-sh)/4),sw,sh,80,560,864,430);ctx.restore()}catch(_){}
  const x=en?80:944;ctx.direction=en?'ltr':'rtl';ctx.textAlign=en?'left':'right';
  ctx.fillStyle='#d9b86c';ctx.font='700 30px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(en?'✦ GOAL No. '+g.number:'✦ الهدف رقم '+g.number,x,130);
  ctx.fillStyle='#e4e7ec';ctx.font='700 54px IBM Plex Sans Arabic, sans-serif';
  let y=220;
  for(const line of wrapCanvasText(ctx,goalTitle(g),864).slice(0,2)){ctx.fillText(line,x,y);y+=70}
  ctx.fillStyle='#9aa4b5';ctx.font='400 28px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(compName(g.competition),x,y+30);
  ctx.fillText(dateFmt(g.date)+' · '+minuteLong(g.minute),x,y+82);
  const typeLine=(en?'Goal type: ':'نوع الهدف: ')+typeName(g.goalType)+' · '+bodyName(g.bodyPart);ctx.fillText(wrapCanvasText(ctx,typeLine,864)[0]||typeLine,x,y+134);
  ctx.direction='ltr';ctx.fillStyle='#d9b86c';ctx.font='700 34px IBM Plex Sans Arabic, sans-serif';ctx.textAlign='center';
  ctx.fillText('Messi Goals Archive',512,1085);
  ctx.fillStyle='#e4e7ec';ctx.font='600 28px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText('alammna',512,1145);
  ctx.fillStyle='#9aa4b5';ctx.font='400 22px IBM Plex Sans Arabic, sans-serif';
  
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));
  if(!blob)return;
  const file=new File([blob],'messi-goal-'+g.number+'.png',{type:'image/png'});
  const title=en?'Messi goal No. '+g.number:'هدف ميسي رقم '+g.number;
  try{
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title,text:title+' — '+goalUrl(g.number)});return}
    throw new Error('no file share');
  }catch(e){
    if(e&&e.name==='AbortError')return;
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
};
function onThisDayGoals(date=new Date()){
  const md=String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
  return goals.filter(g=>String(g.date).slice(5)===md).sort((a,b)=>b.number-a.number);
}
function renderOnThisDay(){
  const el=$('onThisDay');if(!el)return;
  const now=new Date();
  $('onDaySub').textContent=lang==='en'
    ?now.getDate()+' '+monthsEn[now.getMonth()]+' — goals Messi scored on this date in past years'
    :now.getDate()+' '+months[now.getMonth()]+' — أهداف سجّلها ميسي بهذا التاريخ بسنوات سابقة';
  if(!goals.length){el.innerHTML='';return}
  const card=g=>`
    <article class="mini"><button class="miniMain" type="button" onclick="showGoal(${g.number})" aria-label="${lang==='en'?'Details of goal '+g.number+' vs '+esc(oppName(g.opponent)):'تفاصيل الهدف رقم '+g.number+' ضد '+esc(oppName(g.opponent))}">
      <span class="miniNum">${g.number}</span><h3>${esc(oppName(g.opponent))}</h3><p>${esc(dateFmt(g.date))} · ${esc(minuteShort(g.minute))}</p>
    </button>${g.watchUrl?`<button class="historicPlay" type="button" onclick="playGoal(${g.number})" aria-label="${lang==='en'?'Watch goal '+g.number+' on this site':'شاهد الهدف رقم '+g.number+' داخل الموقع'}">▶</button>`:''}</article>`;
  const list=onThisDayGoals(now);
  if(list.length){el.innerHTML=list.map(card).join('');return}
  // No goal on today's date: show the nearest upcoming anniversary instead
  // of an empty state, wrapping into the new year when needed.
  let next=null;
  for(let i=1;i<=366&&!next;i++){
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i);
    const found=onThisDayGoals(d);
    if(found.length)next={date:d,days:i,list:found};
  }
  if(!next){el.innerHTML='<div class="onDayEmpty">'+t().onDayEmpty+'</div>';return}
  const nd=next.date;
  const inDays=lang==='en'
    ?(next.days===1?'tomorrow':'in '+next.days+' days')
    :(next.days===1?'باجر':next.days===2?'بعد يومين':'بعد '+next.days+' أيام');
  $('onDaySub').textContent=lang==='en'
    ?'Upcoming event: '+nd.getDate()+' '+monthsEn[nd.getMonth()]+' ('+inDays+')'
    :'الحدث القادم: '+nd.getDate()+' '+months[nd.getMonth()]+' ('+inDays+')';
  el.innerHTML=next.list.map(card).join('');
}
function openGoalFromHash(){
  const m=location.hash.match(/^#goal-(\d+)$/);
  if(m&&goals.length)showGoal(+m[1]);
}
window.addEventListener('hashchange',openGoalFromHash);
function buildSections(){
  renderOnThisDay();
  $('teams').innerHTML=Object.entries(teamInfo).map(([key,t])=>{
    const n=goals.filter(g=>g.team===key).length;
    return `<button class="team" type="button" data-team="${key}" aria-label="${lang==='en'?'Show '+teamName(key)+' goals':'عرض أهداف '+teamName(key)}"><img src="${t.img}" alt="${lang==='en'?'Lionel Messi in the '+teamName(key)+' shirt':'ليونيل ميسي بقميص '+teamName(key)}"><span class="teamText"><span class="teamName">${teamName(key)}</span><small>${goalCount(n)} · ${teamYears(key)}</small></span></button>`;
  }).join('');
  document.querySelectorAll('.team').forEach(b=>b.onclick=()=>{resetFilters();$('team').value=b.dataset.team;goList({kind:'team',key:b.dataset.team})});

  $('cats').innerHTML=cats.map(([name,icon,,nameEn],i)=>`<button class="cat" type="button" data-cat="${i}"><span class="catIcon">${icon}</span><span><span class="catName">${lang==='en'?nameEn:name}</span><small>${goalCount(goals.filter(cats[i][2]).length)}</small></span></button>`).join('');
  document.querySelectorAll('.cat').forEach(b=>b.onclick=()=>{resetFilters();catFilter=cats[+b.dataset.cat][2];goList({kind:'cat',index:+b.dataset.cat})});

  const keep={team:$('team').value,comp:$('comp').value,year:$('year').value,type:$('type').value};
  fill('team',Object.keys(teamInfo).map(k=>[k,teamName(k)]),t().allTeams);
  fill('comp',[...new Set(goals.map(g=>g.competition))].sort((a,b)=>compName(a).localeCompare(compName(b),lang)).map(v=>[v,compName(v)]),t().allComps);
  fill('year',[...new Set(goals.map(g=>g.year))].sort((a,b)=>b-a).map(v=>[v,v]),t().allYears);
  fill('type',[...new Set(goals.map(g=>g.goalType).filter(Boolean))].map(v=>[v,typeName(v)]),t().allTypes);
  for(const id in keep)$(id).value=keep[id];

  const years={};goals.forEach(g=>years[g.year]=(years[g.year]||0)+1);
  const max=Math.max(...Object.values(years));
  $('chart').innerHTML=Object.entries(years).sort((a,b)=>a[0]-b[0]).map(([y,n])=>`<button class="bar" type="button" data-year="${y}" aria-pressed="false" aria-label="${lang==='en'?'Show goals from '+y+', '+n+' goals':'عرض أهداف سنة '+y+'، '+n+' هدف'}"><b>${n}</b><i style="height:${Math.max(9,n/max*132)}px"></i><span>${y}</span></button>`).join('');
  document.querySelectorAll('#chart .bar').forEach(b=>b.onclick=()=>{resetFilters();$('year').value=b.dataset.year;goList({kind:'year',year:b.dataset.year})});

  const milestones=[1,100,200,300,400,500,600,700,800,900,937];
  $('historic').innerHTML=milestones.map(n=>goals.find(g=>g.number===n)).filter(Boolean).map(g=>`
    <article class="mini"><button class="miniMain" type="button" onclick="showGoal(${g.number})" aria-label="${lang==='en'?'Details of historic goal '+g.number+' vs '+esc(oppName(g.opponent)):'تفاصيل الهدف التاريخي رقم '+g.number+' ضد '+esc(oppName(g.opponent))}">
      <span class="miniNum">${g.number}</span><h3>${esc(oppName(g.opponent))}</h3><p>${esc(dateFmt(g.date))} · ${esc(minuteShort(g.minute))}</p>
    </button>${g.watchUrl?`<button class="historicPlay" type="button" onclick="playGoal(${g.number})" aria-label="${lang==='en'?'Watch historic goal '+g.number+' on this site':'شاهد الهدف التاريخي رقم '+g.number+' داخل الموقع'}">▶</button>`:''}</article>`).join('');

  const opp={};goals.forEach(g=>opp[g.opponent]=(opp[g.opponent]||0)+1);
  $('opponents').innerHTML=Object.entries(opp).sort((a,b)=>b[1]-a[1]).slice(0,9).map(([name,n])=>`
    <article class="mini"><button class="miniMain" type="button" data-opponent="${esc(name)}">
      <span class="miniNum">${n}</span><h3>${esc(oppName(name))}</h3><p>${lang==='en'?'goals against this team · tap to view':'هدفاً ضد هذا الفريق · اضغط لعرضها'}</p>
    </button></article>`).join('');
  document.querySelectorAll('[data-opponent]').forEach(b=>b.onclick=()=>{resetFilters();$('q').value=oppName(b.dataset.opponent);goList({kind:'opponent',name:b.dataset.opponent})});
}
async function loadGoals(force=false){
  if(goals.length){buildSections();render();openGoalFromHash();}
  const btn=$('refreshBtn');btn.disabled=true;btn.textContent=t().refreshing;
  try{
    const response=await fetch('/goals.gz?t='+Date.now(),{cache:'no-store'});
    if(!response.ok) throw new Error('load failed');
    const buf=await response.arrayBuffer();
    const u8=new Uint8Array(buf,0,2);
    const raw=(u8[0]===0x1f&&u8[1]===0x8b)?await(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')))).arrayBuffer():buf;
    const data=JSON.parse(new TextDecoder().decode(raw));
    goals=data.goals||[];loadFailed=false;updatedDate=data.updated||'2026-12-26';
    buildSections();render();renderUpdateStatus();openGoalFromHash();
  }catch(e){
    loadFailed=true;
    if(!goals.length)$('goals').innerHTML='<div class="empty">'+t().loadError+'</div>';
    renderUpdateStatus();
  }finally{btn.disabled=false;btn.textContent=t().refresh}
}
['q','team','comp','year','type'].forEach(id=>$(id).addEventListener('input',()=>{shown=60;render()}));
$('reset').onclick=resetFilters;
$('favOnly').onclick=()=>{favOnly=!favOnly;goList({kind:favOnly?'favorites':'all'})};
$('more').onclick=()=>{shown+=60;render()};
$('refreshBtn').onclick=()=>loadGoals(true);
applyLang();loadGoals();
if(!goals.length)loadGoals(true);
setInterval(()=>{if(!document.hidden)loadGoals(true);},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadGoals(true);});
</script>

<script src="/asset/hls.min.js"></script>
<script src="/asset/plyr.min.js"></script>
</body>
</html>
"""

def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*", "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            try: raw = gzip.decompress(raw)
            except Exception: pass
        return raw

def get_goals(force=False):
    with LOCK:
        now = time.time()
        if not force and GOALS["data"] and now - GOALS["ts"] < 90:
            return GOALS["data"]
        p = os.path.join(CACHE, "goals.json")
        try:
            raw = fetch(BASE + "/goals.json")
            d = json.loads(raw)
            GOALS["data"] = d; GOALS["ts"] = now
            with open(p, "wb") as f: f.write(raw)
            return d
        except Exception:
            if os.path.exists(p):
                d = json.load(open(p, encoding="utf-8"))
                GOALS["data"] = d; GOALS["ts"] = now
                return d
            raise

def get_gz():
    d = get_goals()
    if GZ["blob"] is None or GZ["ts"] != GOALS["ts"]:
        GZ["blob"] = gzip.compress(json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), 9)
        GZ["ts"] = GOALS["ts"]
    return GZ["blob"]

def get_asset(name):
    if name not in ASSETS: return None
    p = os.path.join(CACHE, name)
    if os.path.exists(p): return open(p, "rb").read()
    try:
        local = os.path.join(HERE, "static", name)
        if os.path.exists(local): return open(local, "rb").read()
        raw = fetch(BASE + "/assets/" + name)
        with open(p, "wb") as f: f.write(raw)
        return raw
    except Exception: return None

def ctype(name):
    if name.endswith((".jpg",".jpeg")): return "image/jpeg"
    if name.endswith(".png"): return "image/png"
    if name.endswith(".ico"): return "image/x-icon"
    if name.endswith(".css"): return "text/css; charset=utf-8"
    if name.endswith(".js"): return "text/javascript; charset=utf-8"
    return "application/octet-stream"

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *a): pass
    def send(self, data, ct="text/html; charset=utf-8", extra=None):
        if isinstance(data, str): data = data.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", ct)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        for k, v in (extra or {}).items(): self.send_header(k, v)
        self.end_headers()
        try: self.wfile.write(data)
        except Exception: pass
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        try:
            if path in ("/", "/index.html"):
                h = HTML.encode("utf-8")
                if "gzip" in self.headers.get("Accept-Encoding",""):
                    self.send(gzip.compress(h, 9), "text/html; charset=utf-8", {"Content-Encoding": "gzip"})
                else:
                    self.send(h)
            elif path == "/goals.gz":
                self.send(get_gz(), "application/gzip", {"Content-Encoding": "gzip"})
            elif path == "/api/goals":
                self.send(json.dumps(get_goals(True), ensure_ascii=False, separators=(",", ":")), "application/json; charset=utf-8")
            elif path.startswith("/asset/"):
                n = path[len("/asset/"):]
                d = get_asset(n)
                if d: self.send(d, ctype(n))
                else: self.send("404", "text/plain")
            else: self.send("404", "text/plain")
        except Exception as e:
            self.send(json.dumps({"ok": False, "error": str(e)}), "application/json; charset=utf-8")

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    s = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    s.daemon_threads = True
    print("أرشيف أهداف ميسي | alammna → http://localhost:%d" % port)
    try: s.serve_forever()
    except KeyboardInterrupt: pass
