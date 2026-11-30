/* LWCT 2.0 enhancements. Classic script loaded after the original app. */
(function(){
'use strict';
const $q=(s,r=document)=>r.querySelector(s), qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn,cls='outline'){const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
function pref(key,def){try{return localStorage.getItem('lwct2-'+key)||def}catch{return def}}
function put(key,value){try{localStorage.setItem('lwct2-'+key,value)}catch{}}
const synth=window.speechSynthesis; const supported=!!(synth&&window.SpeechSynthesisUtterance);
let accent=pref('accent','en-US'),rate=Number(pref('rate','1'))||1, utterance=null, speechId=0, activeStatus=null;
if(!['en-US','en-GB'].includes(accent))accent='en-US';if(![.5,.75,1,1.25,1.5].includes(rate))rate=1;
const globalStatus=el('div','', 'lw-status');globalStatus.setAttribute('role','status');globalStatus.setAttribute('aria-live','polite');
let voiceMenu=null, activeFrame=null;
function englishVoices(){return supported?synth.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang)):[]}
function locale(v){return v.lang.replace(/_/g,'-').toLowerCase()}
// SpeechSynthesisVoice has no gender property: use a conservative allowlist
// of known female English voice names and explicit female labels.
function femaleVoice(v){
 const n=v.name.toLowerCase();
 if(/\b(?:male|man|guy|david|mark|george|james|daniel|alex|fred|tom|oliver|ryan|brian|arthur|christopher|eric|roger|stewie|davis|jason|tony|andrew)\b/.test(n))return false;
 return /\b(?:female|zira|jenny|aria|michelle|emma|sonia|libby|maisie|samantha|ava|serena|allison|susan|karen|moira|tessa|fiona|victoria|salli|joanna|kimberly|ivy|kendra|ruth|danielle|nancy|amber|ashley|elizabeth|kate|jessica|jane|sara|sarah|cora|natasha|clara|linda|aria|ana|neerja|priya|monica|stephanie|catherine|martha|heather|grace|emily)\b/.test(n)||/^google (?:us english|uk english female)$/i.test(v.name);
}
function voiceScore(v){const n=v.name.toLowerCase();return (/natural|neural|premium|enhanced|studio/.test(n)?200:0)+(/google/.test(n)?95:0)+(/jenny|aria|sonia|libby|emma|ava|samantha|allison|serena/.test(n)?30:0)+(!v.localService?10:0);}
function rankedVoices(){return englishVoices().filter(femaleVoice).sort((a,b)=>(Number(locale(b)===accent.toLowerCase())-Number(locale(a)===accent.toLowerCase()))||voiceScore(b)-voiceScore(a)||a.name.localeCompare(b.name))}
function updateVoices(){if(!voiceMenu)return;const selected=pref('female-voice-'+accent,'auto');const voices=rankedVoices();voiceMenu.replaceChildren();const auto=el('option','Otomatik · kadın İngilizce sesi');auto.value='auto';voiceMenu.append(auto);for(const v of voices){const o=el('option',v.name+' · '+v.lang+(/natural|neural|premium|enhanced|studio/i.test(v.name)?' · Doğal':''));o.value=v.voiceURI;voiceMenu.append(o)}voiceMenu.value=voices.some(v=>v.voiceURI===selected)?selected:'auto';}
function selectVoice(){const voices=rankedVoices();return voices.find(v=>v.voiceURI===voiceMenu?.value)||voices[0]||null}
function clearFrame(){if(activeFrame){activeFrame.classList.remove('lw-karaoke-current');qa('.lw-karaoke-word',activeFrame).forEach(n=>n.classList.remove('lw-karaoke-word'));}qa('.lw-karaoke-translation,.lw-karaoke-word,.lw-karaoke-current').forEach(n=>n.classList.remove('lw-karaoke-translation','lw-karaoke-word','lw-karaoke-current'));activeFrame=null;}
function stop(message='Ses durduruldu.'){speechId++;if(supported)synth.cancel();utterance=null;clearFrame();if(activeStatus)activeStatus.textContent=message;activeStatus=null;}
function splitSentences(text,lang='en'){if(typeof Intl.Segmenter==='function')return [...new Intl.Segmenter(lang,{granularity:'sentence'}).segment(text)].map(s=>s.segment.trim()).filter(Boolean);return (text.match(/[^.!?]+[.!?]*|[.!?]+/g)||[text]).map(s=>s.trim()).filter(Boolean)}
function highlightFrame(frame){clearFrame();if(!frame)return;activeFrame=frame.enNode||null;activeFrame?.classList.add('lw-karaoke-current');for(const n of frame.enNodes||[])n.classList.add('lw-karaoke-current');for(const n of frame.trNodes||[])n.classList.add('lw-karaoke-translation');if(frame.enNode&&!frame.enNode.closest('[hidden]')){const r=frame.enNode.getBoundingClientRect();if(r.top<80||r.bottom>window.innerHeight-95)frame.enNode.scrollIntoView({block:'center',behavior:'auto'});}}
function highlightWord(frame,index){if(!frame)return;qa('.lw-karaoke-word').forEach(n=>n.classList.remove('lw-karaoke-word'));const w=frame.words?.find(w=>index>=w.start&&index<w.end)||frame.words?.find(w=>w.start>=index);if(w){w.node.classList.add('lw-karaoke-word');for(const n of w.trNodes||[])n.classList.add('lw-karaoke-word')}}
function say(input,status=globalStatus){
 const frames=Array.isArray(input)?input:splitSentences(String(input||'')).map(text=>({text}));if(!frames.length||!frames.some(f=>f.text.trim()))return;
 if(!supported){status.textContent='Bu tarayıcı sesli okumayı desteklemiyor. Chrome, Edge veya Safari deneyin.';return;}
 stop('');if(typeof stopAlphabet==='function')stopAlphabet();
 const voice=selectVoice();if(!voice){updateVoices();status.textContent='Tanınan kadın İngilizce sesi bulunamadı. Microsoft Edge veya Chrome ile açın ya da cihazınıza İngilizce kadın sesi yükleyin (ör. Jenny, Sonia veya Samantha). Erkek veya Türkçe ses kullanılmayacak.';return;}
 const id=++speechId;activeStatus=status;status.textContent='Ses hazırlanıyor · '+voice.name;let index=0;
 function next(){if(id!==speechId)return;if(index>=frames.length){utterance=null;clearFrame();status.textContent='Dinleme tamamlandı · '+voice.name;activeStatus=null;return;}
 const frame=frames[index++];const u=new SpeechSynthesisUtterance(frame.text);utterance=u;u.lang=voice.lang;u.voice=voice;u.rate=rate;u.pitch=1;
 u.onstart=()=>{if(id===speechId){highlightFrame(frame);status.textContent='Dinleniyor · '+voice.name+' ('+voice.lang+') · '+index+'/'+frames.length;}};
 u.onboundary=e=>{if(id===speechId&&(!e.name||e.name==='word'))highlightWord(frame,e.charIndex)};
 u.onend=next;u.onerror=e=>{if(id===speechId){clearFrame();status.textContent='İngilizce ses oynatılamadı ('+e.error+'). Başka bir İngilizce ses seçin veya cihaz ses ayarını kontrol edin.';utterance=null;activeStatus=null;}};
 try{synth.speak(u)}catch{clearFrame();status.textContent='Ses başlatılamadı.';activeStatus=null;}}
 next();
}
function speakButton(text,status=globalStatus,label='🔊 Dinle'){const b=btn(label,()=>say(typeof text==='function'?text():text,status),'outline lw-speak');b.setAttribute('aria-label',label.replace('🔊 ','')+': '+(typeof text==='string'?text.slice(0,100):'İngilizce'));return b}
function audioControls(text,status=globalStatus){
 const bar=el('div',null,'lw-audio');
 bar.append(speakButton(text,status,'▶ Metni dinle'),btn('⏸ Duraklat',()=>{if(supported&&synth.speaking){synth.pause();if(activeStatus)activeStatus.textContent='Duraklatıldı.'}}),btn('▶ Devam et',()=>{if(supported&&synth.paused){synth.resume();if(activeStatus)activeStatus.textContent='Okuma sürüyor.'}}),btn('■ Durdur',()=>stop()),btn('↻ Tekrar',()=>say(typeof text==='function'?text():text,status)));
 return bar;
}
function settingSelect(values,selected,label,change){const s=el('select');s.setAttribute('aria-label',label);for(const [value,name] of values){const o=el('option',name);o.value=value;s.append(o)}s.value=selected;s.addEventListener('change',()=>change(s.value));return s}
const toolbar=el('div',null,'lw-toolbar');
const settings=el('div',null,'lw-settings');
settings.append(settingSelect([['en-US','🇺🇸 Amerikan'],['en-GB','🇬🇧 İngiliz']],accent,'İngilizce aksanı',v=>{stop();accent=v;put('accent',v);updateVoices()}),settingSelect([['0.5','0.5×'],['0.75','0.75×'],['1','1×'],['1.25','1.25×'],['1.5','1.5×']],String(rate),'Okuma hızı',v=>{stop();rate=Number(v);put('rate',v)}));
voiceMenu=settingSelect([['auto','Otomatik · kadın İngilizce sesi']],'auto','İngilizce konuşma sesi',v=>{stop();put('female-voice-'+accent,v)});settings.append(voiceMenu,btn('🔊 Sesi dene',()=>say('Hello! Welcome to your English lesson. Let’s learn together.'),'lw-mode'));updateVoices();if(supported)synth.addEventListener('voiceschanged',updateVoices);
const board=btn('▣ Akıllı tahta',()=>setBoard(!document.documentElement.classList.contains('lw-board')),'lw-mode');
function setBoard(on){document.documentElement.classList.toggle('lw-board',on);board.setAttribute('aria-pressed',String(on));board.textContent=on?'▣ Normal görünüm':'▣ Akıllı tahta';put('board',on?'1':'0')}
const full=btn('⛶ Tam ekran',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else globalStatus.textContent='Bu cihazda tam ekran desteklenmiyor.'}catch{globalStatus.textContent='Tam ekran açılamadı.'}},'lw-mode');
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'⛶ Tam ekrandan çık':'⛶ Tam ekran');
toolbar.append(board,full,settings,btn('■ Sesi durdur',()=>stop(),'lw-mode'));($q('.header-right')||$q('header')).append(toolbar);
$q('header').after(globalStatus);globalStatus.style.padding='0 12px';setBoard(pref('board','0')==='1');
let readings=null,loading=null,currentReading=null,readingMode='new',filterLevel='',filterCategory='',filterQuery='',filterPage=0;
const panelId='lw-new-reading';
function loadReadings(){if(readings)return Promise.resolve(readings);if(!loading)loading=fetch('reading-library.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>{if(!Array.isArray(d)||d.length<100)throw Error('Incomplete library');readings=d;return d}).catch(e=>{loading=null;throw e});return loading;}
function prepareReading(){
 const area=$q('#reading');if(!area||$q('#'+panelId,area))return;
 const original=Array.from(area.children);
 const modes=el('div',null,'lw-controls');
 const newTab=btn('Haberler ve makaleler',()=>switchMode('new'));
 const oldTab=btn('Masallar ve fabllar',()=>switchMode('old'));
 modes.append(newTab,oldTab);
 const panel=el('section');panel.id=panelId;area.prepend(modes,panel);
 function switchMode(mode){stop();readingMode=mode;newTab.setAttribute('aria-pressed',String(mode==='new'));oldTab.setAttribute('aria-pressed',String(mode==='old'));panel.hidden=mode!=='new';original.forEach(n=>{n.hidden=mode!=='old'});if(mode==='new')renderNew(panel);else enhance();}
 switchMode(readingMode);
}
function renderNew(panel){
 panel.replaceChildren(el('h1','Haberler ve makaleler'),el('p','100 yeni kısa İngilizce–Türkçe okuma · A1–C2 · Haber metinleri kaynaklıdır; diğerleri özgün öğretim yazılarıdır.'));
 const status=el('p','Kütüphane yükleniyor…','lw-status');status.setAttribute('role','status');panel.append(status);
 loadReadings().then(data=>{
 if(!panel.isConnected)return;
 const controls=el('div',null,'lw-controls');
 const input=el('input');input.type='search';input.placeholder='Başlık veya metinde ara…';input.setAttribute('aria-label','Metin ara');input.value=filterQuery;
 if(!filterLevel)filterLevel=typeof state!=='undefined'?state.level:'A1';
 const levels=settingSelect([['all','Tüm seviyeler'],...['A1','A2','B1','B2','C1','C2'].map(x=>[x,x])],filterLevel,'Okuma seviyesi',v=>{filterLevel=v;filterPage=0;draw()});
 const cats=settingSelect([['','Tüm kategoriler'],...Array.from(new Set(data.map(x=>x.category))).map(x=>[x,x])],filterCategory,'İçerik kategorisi',v=>{filterCategory=v;filterPage=0;draw()});
 const sort=settingSelect([['default','Varsayılan sıra'],['date','En yeni haberler']], 'default','Sıralama',()=>{filterPage=0;draw()});
 input.addEventListener('input',()=>{filterQuery=input.value;filterPage=0;draw()});
 controls.append(input,levels,cats,sort);const list=el('div',null,'lw-reading-list'),pages=el('div',null,'lw-controls'),reader=el('div',null,'lw-reader');panel.append(controls,list,pages,reader);
 function draw(){
  const q=filterQuery.toLocaleLowerCase('tr');let found=data.filter(x=>(filterLevel==='all'||x.level===filterLevel)&&(!filterCategory||x.category===filterCategory)&&[x.title,x.trTitle,x.en,x.tr].join(' ').toLocaleLowerCase('tr').includes(q));
  if(sort.value==='date')found.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const max=Math.max(1,Math.ceil(found.length/12));filterPage=Math.max(0,Math.min(filterPage,max-1));status.textContent=found.length+' / '+data.length+' metin · Sayfa '+(filterPage+1)+' / '+max;
  list.replaceChildren();pages.replaceChildren();
  found.slice(filterPage*12,(filterPage+1)*12).forEach(x=>{const b=btn('',()=>{currentReading=x.id;draw();openReading(x,reader);reader.scrollIntoView({block:'start',behavior:'auto'})},'card');b.setAttribute('aria-pressed',String(currentReading===x.id));b.append(el('small',x.level+' · '+x.category+(x.date?' · '+x.date:'')),el('strong',x.title),el('span',x.trTitle));list.append(b)});
  const prev=btn('← Önceki',()=>{filterPage--;draw()}),next=btn('Sonraki →',()=>{filterPage++;draw()});prev.disabled=filterPage===0;next.disabled=filterPage>=max-1;pages.append(prev,next);
  if(!found.length)list.append(el('p','Bu filtreyle metin bulunamadı.'));
  if(currentReading&&!found.some(x=>x.id===currentReading)){reader.replaceChildren();currentReading=null;}
 }
 draw();const selected=data.find(x=>x.id===currentReading);if(selected)openReading(selected,reader);
 }).catch(()=>{if(panel.isConnected){status.textContent='Kütüphane yüklenemedi. Bağlantıyı kontrol edin.';panel.append(btn('Yeniden dene',()=>renderNew(panel)))}})
}
function openReading(x,reader){
 stop();reader.replaceChildren();const card=el('article',null,'card');card.append(el('small',x.level+' · '+x.category+(x.date?' · '+x.date:'')),el('h2',x.title),el('p',x.trTitle));const status=el('p','','lw-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const frames=[];card.append(audioControls(()=>frames,status),status);
 const wordInfo=el('div','Bir İngilizce kelimeye dokunarak telaffuzunu ve sözlük bağlantısını aç.','lw-word-info');wordInfo.setAttribute('aria-live','polite');card.append(wordInfo);
 const columns=el('div',null,'story-columns'),english=el('section'),turkish=el('section');english.lang='en';turkish.lang='tr';english.append(el('h3','English'));turkish.append(el('h3','Türkçe'));
 const ens=splitSentences(x.en,'en'),trs=splitSentences(x.tr,'tr');
 const sentenceBar=el('div',null,'lw-controls');const pairs=el('div',null,'lw-karaoke-pairs');
 ens.forEach((sentence,i)=>{
 const p=el('p',null,'lw-paragraph lw-karaoke-sentence');const tp=el('p',ens.length===trs.length?trs[i]:'','lw-karaoke-sentence');const frame={text:sentence,enNode:p,trNodes:ens.length===trs.length?[tp]:[],words:[]};frames.push(frame);
 let cursor=0;const tokens=sentence.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*|[^A-Za-z]+/g)||[sentence];
 for(const t of tokens){const start=cursor;cursor+=t.length;if(!/^[A-Za-z]/.test(t)){p.append(document.createTextNode(t));continue}const b=btn(t,()=>{qa('.lw-token',pairs).forEach(n=>n.setAttribute('aria-pressed',String(n===b)));wordInfo.replaceChildren(el('strong',t+' '),speakButton(t,status),btn('Sözlükte aç',()=>{stop();if(typeof lookupWord==='function')lookupWord(t.toLowerCase())}));say(t,status);if(typeof loadLocalDictionary==='function'&&typeof localMeanings==='function'){const stamp=t;loadLocalDictionary().then(d=>{if(wordInfo.firstChild?.textContent!==stamp+' ')return;const meanings=localMeanings(t.toLowerCase(),d);if(meanings?.length)wordInfo.append(el('p',meanings.slice(0,4).join(' · ')));else wordInfo.append(el('p','Doğrudan kayıt yok; sözlükte yalın biçimi deneyin.'))}).catch(()=>{})}},'lw-token');b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',t+' kelimesini dinle ve incele');p.append(b);frame.words.push({start,end:cursor,node:b});}
 p.lang='en';tp.lang='tr';const pair=el('div',null,'lw-karaoke-pair');pair.append(p);if(ens.length===trs.length)pair.append(tp);pairs.append(pair);
 sentenceBar.append(speakButton(()=>[frame],status,(i+1)+'. cümleyi dinle'));
 });if(ens.length!==trs.length){const tp=el('p',x.tr,'lw-karaoke-sentence');tp.lang='tr';pairs.append(tp);frames.forEach(f=>f.trNodes=[tp]);}
 const pairHead=el('div',null,'lw-karaoke-pair lw-karaoke-head');pairHead.append(el('h3','English'),el('h3','Türkçe'));card.append(el('p','Karaoke: İngilizce okunan cümle ve Türkçe karşılığı birlikte işaretlenir. İngilizce kelime takibi, seçilen sesin kelime zamanlaması desteğine bağlıdır.','helper'),pairHead,pairs,sentenceBar);
 const exercise=el('details');exercise.append(el('summary','Okuduğunu anlama · Açık uçlu pratik'),el('p','1. What is the main idea of the text?'),el('p','2. Choose one detail and explain it in your own words.'));const answer=el('textarea');answer.rows=3;answer.placeholder='İngilizce cevabını yaz…';answer.setAttribute('aria-label','İngilizce cevap');exercise.append(answer,el('p','Yanıtlarını metinle karşılaştır. Bu açık uçlu alıştırma otomatik puanlanmaz.'));card.append(exercise);
 if(x.url){const a=el('a','Kaynak haber · '+x.date);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a)}else card.append(el('small','LWCT için özgün kısa eğitim metni · Seviye editoryal öneridir.'));
 reader.append(card);
}
function attach(target,text,label){if(!target||!text||target.dataset.lwSpeak===String(text))return;target.dataset.lwSpeak=String(text);const b=speakButton(text,globalStatus,label);target.after(b);}
function storyFrames(card){
 const story=typeof storyLibrary!=='undefined'?storyLibrary.find(s=>s.id===selectedStoryId):null;
 if(!story)return splitSentences(qa('.reading-en',card).map(n=>n.textContent).join(' ')).map(text=>({text}));
 return story.sentences.map(groups=>{
 const frame={text:'',enNode:null,enNodes:[],trNodes:[],words:[]};
 groups.forEach((group,i)=>{
 if(i)frame.text+=' ';const offset=frame.text.length;frame.text+=group.en;
 const phrase=qa('.reading-phrase',card).find(n=>n.dataset.key===group.id);const tr=qa('.reading-tr [data-key]',card).find(n=>n.dataset.key===group.id);if(!frame.enNode)frame.enNode=phrase||null;if(phrase)frame.enNodes.push(phrase);if(tr)frame.trNodes.push(tr);
 let from=0;qa('.reading-word',phrase||card).filter(n=>n.dataset.key===group.id).forEach(n=>{const token=n.textContent;const j=group.en.indexOf(token,from);if(j<0)return;from=j+token.length;const links=group.links?.[token.toLowerCase().replace(/[^a-z]/g,'')];const trNodes=tr?(links?links.map(k=>tr.querySelector('[data-index="'+k+'"]')).filter(Boolean):[tr]):[];frame.words.push({start:offset+j,end:offset+j+token.length,node:n,trNodes});});
 });return frame;});
}
function enhance(){
 qa('#library-list .word-open strong').forEach(n=>{const row=n.closest('.word-row');if(row&&!row.querySelector('.lw-speak'))row.append(speakButton(n.textContent))});
 qa('.lookup-entry h2,#word-grid .vocab h2,#word-grid .sense-group h2,.collection-card h3,.topic-grid .card h2').forEach(n=>attach(n,n.textContent,'🔊 Kelimeyi dinle'));
 qa('.topic-grid .card>p,.study-example p[lang=en],.study-table td[lang=en],.lookup-sense blockquote').forEach(n=>attach(n,n.textContent,'🔊 Cümleyi dinle'));
 qa('.story-reader .reading-card').forEach(card=>{if(card.querySelector('.lw-audio'))return;const title=card.querySelector('h2');if(title)title.after(audioControls(()=>storyFrames(card)));const selection=card.querySelector('.reading-selection');if(selection)selection.after(speakButton(()=>card.querySelector('.reading-word.selected')?.textContent||'',globalStatus,'🔊 Seçili kelimeyi dinle'));});
 const lookup=$q('#lookup');if(lookup&&!$q('#lw-lookup-speak')){const b=speakButton(()=>lookup.value,globalStatus,'🔊 Aranan kelimeyi dinle');b.id='lw-lookup-speak';lookup.parentElement.after(b);}
}
if(typeof renderReading==='function'){const oldRender=renderReading;renderReading=function(){oldRender();prepareReading();enhance()};}
if(typeof show==='function'){const oldShow=show;show=function(view){stop();oldShow(view);if(view==='reading')prepareReading();enhance()};}
if(typeof chooseLevel==='function'){const oldLevel=chooseLevel;chooseLevel=function(value){filterLevel=value;filterPage=0;currentReading=null;oldLevel(value);if(!$q('#reading')?.hidden)prepareReading()};}
let queued=false;const observer=new MutationObserver(records=>{if(queued||!records.some(r=>r.addedNodes.length))return;queued=true;requestAnimationFrame(()=>{queued=false;enhance()})});observer.observe(document.querySelector('main'),{childList:true,subtree:true});
document.addEventListener('play',event=>{if(event.target.tagName==='AUDIO'&&supported&&synth.speaking)stop('')},true);
document.addEventListener('click',e=>{if(e.target.closest('.letter-card'))stop('')},true);
const readingExplore=qa('.explore-card').find(c=>c.querySelector('h2')?.textContent==='Örnek Metinler');if(readingExplore){const p=readingExplore.querySelector('p');if(p)p.textContent='100 yeni haber ve makale + mevcut masal ve fabllar · Sesli dinleme'}
const release=$q('.release-label');if(release)release.textContent+=' · LWCT 2.3 · Kadın İngilizce sesi · Karaoke';
if(!$q('#reading')?.hidden)prepareReading();enhance();
})();