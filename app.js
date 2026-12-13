
/* Telegram Mini App hooks — active inside Telegram, harmless in a browser. */
(function(){
  try{
    var tg = window.Telegram && window.Telegram.WebApp;
    if(tg){
      tg.ready();
      tg.expand();
      if(tg.themeParams && tg.themeParams.bg_color){
        document.documentElement.style.setProperty('--bg', tg.themeParams.bg_color);
      }
      if(tg.setHeaderColor){ try{ tg.setHeaderColor('#0B0E14'); }catch(e){} }
    }
  }catch(e){}
})();

/* ---------- Seed data: real rows from the Dec 10, 2026 YouTube Data API scans ----------
   views / subs / multiple / viewsPerSub copied from the scan files in
   ~/workspace/youtube-panel/scans (cat-*.json, en-*.json, live-test-badges.json).
   Views/day is computed below from views + published date vs the scan date.
   Video titles and channel names stay in the original English, exactly as on YouTube;
   all analysis text (why / remake) is in Persian. */
var SCAN_DATE = new Date((window.__DATA__ && window.__DATA__.LIVE && window.__DATA__.LIVE.generated_at) || Date.now());
/* ===== LIVE datacenter — sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var LIVE = window.__DATA__.LIVE;
var BOT_SAVED = window.__DATA__.BOT_SAVED;
/* ===== رادار کانال‌ها — sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var RADAR = window.__DATA__.RADAR;
/* ===== رقیب‌های من — competitors_refresh.py هر روز و sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var MY_COMPETITORS = window.__DATA__.MY_COMPETITORS;
/* سهمیه‌ی YouTube Data API — اسکن روزانه این مقادیر را تازه می‌کند */
var QUOTA = window.__DATA__.QUOTA;
var SPARKS = window.__DATA__.SPARKS
var BASE_RATE = window.__DATA__.BASE_RATE;;
var VIDEOS = window.__DATA__.VIDEOS;
/* ---------- تقسیم شورت / بلند بر اساس مدت واقعی ویدیوها (آستانه: ۱۸۰ ثانیه) ----------
   منبع: ~/workspace/youtube-panel/scans/duration-classification.json
   ویدیوهایی که در هیچ‌کدام از دو فهرست طبقه‌بندی نیستند، «بلند» حساب می‌شوند. */
var SHORT_IDS = window.__DATA__.SHORT_IDS;
var DURATIONS = window.__DATA__.DURATIONS;
VIDEOS.forEach(function(v){
  v.fmt = (typeof DURATIONS !== "undefined" && DURATIONS[v.id] != null) ? (DURATIONS[v.id] <= 180 ? "short" : "long") : (SHORT_IDS[v.id] ? "short" : "long");
  v.dur = DURATIONS[v.id] || null;
});
/* ===== قانون سخت کاربر: فقط ویدیوهای زیر ۳ ماه (انتشار از ۹۰ روز اخیر به بعد، نسبت به اسکن زنده ۱۴۰۵) =====
   ویدیوی بدون تاریخ انتشار هم حذف می‌شود، چون تازگی‌اش قابل اثبات نیست. */
var FRESH_CUTOFF = new Date(Date.now() - 90*86400000).toISOString().slice(0,10);
var FRESH_EXCLUDED = { old:0, noDate:0 };
VIDEOS = VIDEOS.filter(function(v){   if(!v.pub){ FRESH_EXCLUDED.noDate++; return false; }   if(v.pub < FRESH_CUTOFF){ FRESH_EXCLUDED.old++; return false; }   /* گیت سن کانال روی بخش ایده‌ها اعمال نمی‌شود؛ فقط تازگی خود ویدیو (زیر ۹۰ روز) شرط است */   return true; });
VIDEOS.sort(function(a,b){ var _ts=(typeof TIM_SCORES!=="undefined"?TIM_SCORES:{}); var ga=(_ts.videos_low_gain||{})[a.id]?1:0, gb=(_ts.videos_low_gain||{})[b.id]?1:0; return ga-gb || b.views-a.views; });
function durFmt(sec){
  if(!sec) return null;
  var h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60), s = sec%60;
  function p(n){ return (n<10 ? "0" : "") + n; }
  return h > 0 ? h + ":" + p(m) + ":" + p(s) : m + ":" + p(s);
}

var CATEGORIES = window.__DATA__.CATEGORIES;

/* ---------- helpers ---------- */
var FA_DIGITS = ["۰","۱","۲","۳","۴","۵","۶","۷","۸","۹"];
function faNum(s){
  return ("" + s).replace(/,/g, "٬").replace(/\./g, "٫").replace(/[0-9]/g, function(d){ return FA_DIGITS[+d]; });
}
function bdi(s){ return '<bdi>' + esc(s) + '</bdi>'; }
function faText(s){
  var t = esc(s), keep = [];
  t = t.replace(/\d+\s?(?:BC|AD|BCE|CE)(?:\s?[\u2013\u2014-]\s?\d+\s?(?:BC|AD|BCE|CE))?/g, function(m){ keep.push('<bdi dir="ltr">' + m + '</bdi>'); return "\u0001" + (keep.length - 1) + "\u0002"; });
  /* R5 P2.10: niche why-text numerals render Persian; data untouched */
  t = t.replace(/(\d),(\d)/g, "$1\u066c$2").replace(/(\d)\.(\d)/g, "$1\u066b$2");
  t = faNum(t);
  t = t.replace(/\u0001(\d+)\u0002/g, function(m, i){ return keep[+i]; });
  t = t.replace(/\bnon-AI\b/g, '<bdi dir="ltr">non-AI</bdi>');
  return t;
}
function fmt(n){
  if(n >= 999500000){ var b = n/1e9;
    return (b >= 1000 ? Math.round(b).toLocaleString("en-US")
      : b.toFixed(2).replace(/\.?0+$/,"")) + " میلیارد"; }
  if(n >= 999500) return (n/1e6).toFixed(1).replace(/\.0$/,"") + " میلیون";
  if(n >= 1e3) return (n/1e3).toFixed(1).replace(/\.0$/,"") + " هزار";
  return "" + Math.round(n);
}
function fmtFull(n){ return faNum(n.toLocaleString("en-US")); }
function multFmt(m){ if(m == null || !(m > 0)) return "—"; return faNum(m >= 100 ? Math.round(m) : Math.round(m*10)/10) + "×"; }
function daysSince(pub){
  if(!pub) return null;
  var d = (Date.now() - new Date(pub + "T00:00:00Z")) / 86400000;
  return Math.max(1, Math.round(d));
}
function viewsPerDay(v){
  if(v.vpd) return v.vpd;
  var d = daysSince(v.pub);
  return d ? Math.round(v.views / d) : null;
}
function ageText(v){
  var d = daysSince(v.pub);
  if(d === null) return null;
  if(d < 90) return faNum(d) + " روز پیش";
  if(d < 365){
    var m = Math.max(3, Math.round(d/30.44));
    return faNum(m) + " ماه پیش";
  }
  var y = (d/365).toFixed(1).replace(/\.0$/,"");
  return faNum(y) + " سال پیش";
}
function verdict(m){
  if(m == null || !(m > 0)) return ["انفجار تازه","outlier"];
  if(m >= 300) return ["انفجاری","explosive"];
  if(m >= 100) return ["پدیده","outlier"];
  return ["جالب","interesting"];
}
function esc(s){
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

/* ===== Loop R1 helpers: vidIQ badge scale + tri-state AI ===== */
var __CI_MAP=null;
function ciOf(x){
  if(!x||typeof x!=="object") return null;
  var cid=x.channel_id||x.cid||null; if(!cid) return null;
  if(!__CI_MAP){ __CI_MAP={}; ((window.__DATA__&&window.__DATA__.CHANNEL_INDEX)||[]).forEach(function(r){__CI_MAP[r.channel_id]=r;}); }
  return __CI_MAP[cid]||null;
}
function aiState(x){
  /* R2 tri-state, one rule everywhere: AI true anywhere wins; verified
     false only from CHANNEL_INDEX (sync-built truth) or a screened
     object with no channel id (VIDEOS/PACK rows); a payload ai:false
     with ai:null / no index row is UNKNOWN, never silent non-AI. */
  if(x===true) return true; if(x===false) return false;
  if(!x||typeof x!=="object") return null;
  function flag(v){return v===true||v===1||v==="true";}
  if(flag(x.ai)||flag(x.ai_labeled)||flag(x.is_ai)) return true;
  var ci=ciOf(x);
  if(ci){ if(ci.ai===true) return true; return ci.ai===false ? false : null; }
  if(x.channel_id||x.cid) return null;
  if(x.ai===false||x.is_ai===false||x.ai_labeled===false) return false;
  return null;
}
function multPill(m){
  if(m==null||!(m>0)) return "";
  /* bucket by the DISPLAYED (rounded) value; <1.5 neutral, >100x cap stays */
  var disp=m>100?101:(m>=10?Math.round(m):Math.round(m*10)/10);
  var cls=disp<1.5?"mult-neutral":(disp<5?"mult-blue":(disp<15?"mult-purple":"mult-red"));
  var txt=m>100?">100x":((m>=10?String(Math.round(m)):String(Math.round(m*10)/10).replace(/\.0$/,""))+"x");
  return '<span class="mult-pill '+cls+'" dir="ltr" title="ضریب نسبت به میانه‌ی کانال">'+txt+'</span>';
}
function vphPill(v){
  if(!v||!(v>0)) return "";
  var n=v>=1e6?(Math.round(v/1e5)/10)+"M":(v>=1e3?(Math.round(v/100)/10)+"K":String(Math.round(v)));
  return '<span class="vph-pill" dir="ltr" title="بازدید در ساعت">'+faNum(String(n).replace(/\.0(?=[KM]$)/,""))+' VPH</span>'; /* R5 P2.10 Persian numerals */
}
function bookmarkBtn(id){
  return '<button class="save-btn bookmark-btn" type="button" data-save="' + esc(id)
    + '" aria-pressed="false" aria-label="ذخیره در ایده‌های من">'
    + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>'
    + '<span class="sr-only">ذخیره در ایده‌های من</span></button>';
}
function badgeRow(mult,vph,aiObj,saveId,isShort){
  /* identical anatomy card-to-card: unknown multiple = neutral outline
     chip, never an invented number (P0.6); R3: 32px bookmark at row end;
     R4 P0.4: Short ai-unknown chip is ❔-only (full text aria/title/why) */
  var mp=(mult==null||!(mult>0))
    ? '<span class="mult-pill mult-unk" title="ضریب نسبت به میانه هنوز حساب نشده">❔ ضریب</span>'
    : multPill(mult);
  return '<span class="badge-row">'+mp+vphPill(vph)+aiChip(aiObj,!!isShort)
    +(saveId?bookmarkBtn(saveId):'')+'</span>';
}
function whyDetails(innerHTML){
  return innerHTML ? '<details class="why"><summary>چرا ترکید؟</summary>'+innerHTML+'</details>' : '';
}
/* R3 why for live/radar rows: only fields the payload already carries */
function whyLive(d,mult){
  var bits=[];
  if(d.kind_fa) bits.push(cleanLabel(d.kind_fa));
  if(d.rep_label_fa) bits.push(cleanLabel(d.rep_label_fa));
  if(mult!=null&&mult>0) bits.push(faNum(String(Math.round(mult*10)/10).replace(".", "٫"))+'× میانه‌ی کانال');
  if(d.velocity_vph) bits.push(faNum(fmt(Math.round(d.velocity_vph)))+' بازدید در ساعت');
  if(d.views_to_subs) bits.push(faNum(fmt(Math.round(d.views_to_subs)))+'× بازدید به ازای هر مشترک');
  if(d.note_fa) bits.push(cleanLabel(d.note_fa));
  if(aiState(d)===null) bits.push('❔ نامشخص — وضعیت AI هنوز بررسی نشده');
  return whyDetails(bits.length?'<p>'+esc(bits.join(' • '))+'</p>':'');
}
function cleanLabel(s){ return String(s==null?"":s).replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,"").replace(/\s+/g," ").trim(); }
function pubAgeFa(pub,ageHours){
  var d=null;
  if(ageHours!=null) d=ageHours/24;
  else if(pub) d=(Date.now()-new Date(String(pub).slice(0,10)+"T00:00:00Z").getTime())/86400000;
  if(d==null||isNaN(d)) return "";
  if(d<1) return "امروز";
  if(d<7) return faNum(Math.max(1,Math.round(d)))+" روز پیش";
  if(d<30) return faNum(Math.round(d/7))+" هفته پیش";
  if(d<365) return faNum(Math.max(1,Math.round(d/30.44)))+" ماه پیش";
  return faNum(Math.round(d/365*10)/10)+" سال پیش";
}
/* R2 single resolver precedence (subs + effective age, every surface):
   CHANNEL_INDEX (rebuilt each sync, freshest) > payload object > panel
   card snapshot. Data untouched; UI reads one way everywhere. */
function subsOf(d){
  var ci=ciOf(d); if(ci&&ci.subs!=null) return ci.subs;
  return (d&&d.subs!=null)?d.subs:null;
}
function effAgeOf(d){
  var ci=ciOf(d); if(ci&&ci.effective_age_days!=null) return ci.effective_age_days;
  return (d&&d.effective_age_days!=null)?d.effective_age_days:null;
}
function chanLine(name,subs,extra){
  var bits=['<span class="ltr">'+esc(String(name||"").trim())+'</span>'];
  if(subs!=null) bits.push(faNum(fmt(subs))+" مشترک");
  if(extra) bits.push(extra);
  return bits.join(" • ");
}
function viewsLine(views,pub,ageHours){
  var bits=[];
  if(views!=null) bits.push(faNum(fmt(views))+" بازدید");
  var a=pubAgeFa(pub,ageHours); if(a) bits.push(a);
  return bits.join(" • ");
}

function aiChip(x,compact){
  var st=aiState(x);
  if(st===true) return '<span class="ai-chip" dir="ltr" title="محتوای AI باکیفیت — با برچسب AI">AI</span>';
  if(st===false) return "";
  if(compact) return '<span class="ai-chip ai-unk" role="img"'
    + ' aria-label="❔ نامشخص — وضعیت AI هنوز بررسی نشده"'
    + ' title="❔ نامشخص — وضعیت AI هنوز بررسی نشده">❔</span>';
  return '<span class="ai-chip ai-unk" title="وضعیت AI هنوز بررسی نشده">❔ نامشخص</span>';
}

/* R2 P2.3 empty states: line icon + one-line why + one action CTA */
var ES_ICONS = {
  filter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6.5 7.5V19l-3 1.5v-8z"/><path d="m4 4 16 16"/></svg>',
  bookmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>'
};
function emptyState(icon, title, why, ctaLabel, ctaAction, extraHTML){
  return '<div class="empty-state" role="status">'
    + '<span class="es-ico" aria-hidden="true">' + (ES_ICONS[icon]||ES_ICONS.filter) + '</span>'
    + '<h3>' + title + '</h3><p>' + why + '</p>'
    + (extraHTML || "")
    + (ctaLabel ? '<button class="es-cta" type="button" data-es-action="' + ctaAction + '">' + ctaLabel + '</button>' : '')
    + '</div>';
}
function esSaved(folder){
  return emptyState('bookmark',
    folder ? 'پوشه‌ی «' + esc(folder) + '» خالی است' : 'هنوز چیزی ذخیره نکردی',
    'روی آیکون ذخیره‌ی هر کارت بزن تا ایده‌اش این‌جا بماند.',
    'دیدن ایده‌های امروز', 'goto-ideas');
}

/* اسپارک‌لاین سرعت: فقط از اسنپ‌شات‌های واقعی دیتاسنتر؛ سری کم‌نقطه «داده کم» */
function sparkHTML(id){
  if(typeof SPARKS === "undefined") return "";
  var s = SPARKS[id];
  if(!s) return "";
  if(!s.vph || s.vph.length < 2){
    return '<span class="spark"><span class="spark-lab"> روند سرعت: داده کم — اسنپ‌شات در حال جمع‌آوری (' + faNum(s.n || 0) + ' نقطه)</span></span>';
  }
  var w = 96, h = 26, pad = 2;
  var max = Math.max.apply(null, s.vph.concat([1]));
  var pts = s.vph.map(function(v, i){
    var x = pad + (w - 2 * pad) * (s.vph.length === 1 ? 0 : i / (s.vph.length - 1));
    var y = h - pad - (h - 2 * pad) * Math.sqrt(v / max);
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  var last = s.vph[s.vph.length - 1];
  var lab = "روند سرعت — آخرین: " + faNum(fmtFull(Math.round(last))) + " بازدید/ساعت"
    + " (" + faNum(s.n) + " اسنپ‌شات در " + faNum(Math.round(s.span_h)) + " ساعت"
    + (s.sparse ? "، داده کم" : "") + ")";
  return '<span class="spark" title="' + esc(lab) + '">'
    + '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">'
    + '<polyline points="' + pts + '" fill="none" stroke="var(--hot,#F59E0B)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>'
    + '<span class="spark-lab"> ' + esc(lab) + '</span></span>';
}

/* Wave-2 signals: retention proxy + sub conversion + base rate */
function retentionHTML(d){
  if(!d || d.retention_s72 == null) return "";
  var lab = "ماندگاری S72: " + faNum(String(d.retention_s72).replace(".", "٫")) + "×";
  if(d.retention_label_fa) lab += " — " + d.retention_label_fa;
  return '<span class="spark"><span class="spark-lab"> ' + esc(lab) + '</span></span>';
}
function subConvHTML(a){
  var out = "";
  if(a && a.sub_conv_per_1k != null)
    out += '<span class="stat"> جذب ساب: <b>' + faNum(String(a.sub_conv_per_1k).replace(".", "٫")) + '</b> /هزار بازدید</span>';
  if(a && a.first_hit_video_num != null)
    out += '<span class="stat"> اولین هیت: ویدیوی <b>' + faNum(a.first_hit_video_num) + '</b></span>';
  return out;
}
function baseRateHTML(styleFa, topicFa){
  if(typeof BASE_RATE === "undefined" || !BASE_RATE.niches) return "";
  var key = styleFa + "×" + topicFa;
  var hit = BASE_RATE.niches.filter(function(n){ return n.niche_key === key; })[0];
  if(!hit || hit.hit_rate == null) return "";
  return '<span class="e-meta"> نرخ پایه‌ی شکست (ممیزی هفتگی): فقط ' + faNum(hit.hits) + ' از '
    + faNum(hit.sampled_n) + ' کانال تازه‌ی هم‌فرمت به ویدیوی بالای ۵۰هزار رسیدن (نرخ اصابت '
    + faNum(String(Math.round(hit.hit_rate * 100))) + '٪)</span>';
}
function watchUrl(id){ return "https://www.youtube.com/watch?v=" + id; }
function openVideo(id){
  var url = watchUrl(id);
  var tg = window.Telegram && window.Telegram.WebApp;
  if(tg && tg.openLink){ tg.openLink(url); }
  else{ window.open(url, "_blank", "noopener"); }
}

/* ---------- state ---------- */
var state = { fmt:"short", cat:"all", q:"", sort:"views", faceless:true, under100k:false,
              youngActive:false, youngAge:false, youngViews:false, maxAgeDays:85, minViews:4000000 };
var lastExcludedNoDate = 0;
function catLabels(v){
  return v.cat.map(function(k){
    var c = CATEGORIES.filter(function(x){ return x.key === k; })[0];
    return c ? c.label : k;
  }).join(" ");
}
function syncChips(){
  var chips = document.querySelectorAll("[data-cat]");
  for(var i=0;i<chips.length;i++) chips[i].setAttribute("aria-pressed", chips[i].getAttribute("data-cat") === state.cat ? "true" : "false");
}

/* ---------- hero: top 3 of the CURRENT filtered set; grid dedupes these ids ---------- */
var heroIds = {};
function renderHero(list){
  var top = list.slice().sort(function(a,b){ return (b.mult || -1) - (a.mult || -1); }).slice(0,3);
  heroIds = {};
  top.forEach(function(v){ heroIds[v.id] = 1; });
  var html = "";
  top.forEach(function(v,i){
    var dur = durFmt(v.dur);
    var isShort = v.fmt === "short";
    html += '<article class="hero-card' + (isShort ? ' is-short' : '') + '" data-open="' + v.id + '">'
      + '<span class="thumbwrap' + (isShort ? ' is-short' : '') + '" data-open="' + v.id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
      + '<img src="https://i.ytimg.com/vi/' + v.id + '/' + (isShort ? 'mqdefault' : 'hqdefault') + '.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
      + '<span class="thumb-fallback">' + multFmt(v.mult) + '<small>' + esc(v.channel) + '</small></span>'
      + (dur ? '<span class="dur-badge">' + dur + '</span>' : '')
      + '</span>'
      + '<span class="hbody">'
      + badgeRow(v.mult, viewsPerDay(v) ? viewsPerDay(v)/24 : null, v, v.id, isShort)
      + '<span class="htitle ltr" data-open="' + v.id + '">' + esc(v.title) + '</span>'
      + (isShort ? '' : '<span class="hmeta">' + chanLine(v.channel, v.subs, 'رتبه‌ی ' + faNum(i+1)) + '</span>')
      + '<span class="meta-row">'
      + (isShort
        ? '<span class="smeta"><span class="ltr">' + esc(v.channel) + '</span> • ' + viewsLine(v.views, v.pub) + '</span>'
        : '<span class="hmeta">' + viewsLine(v.views, v.pub) + '</span>')
      + whyDetails((viewsPerDay(v) ? '<p class="card-extra">' + fmtFull(viewsPerDay(v)) + ' بازدید در روز</p>' : '')
        + '<p>' + esc(v.why) + '</p><p class="remake"><b>زاویه‌ی بازسازی:</b> ' + esc(v.remake) + '</p>')
      + '</span></span></article>';
  });
  document.getElementById("heroGrid").innerHTML = html;
  document.querySelector(".hero").style.display = top.length ? "" : "none";
  document.getElementById("heroTitle").innerHTML = state.fmt === "short"
    ? 'بزرگ‌ترین <span class="hot">انفجارهای شورت</span>'
    : 'بزرگ‌ترین <span class="hot">انفجارهای بلند</span>';
  document.getElementById("heroSub").textContent = 'سه ضریب برتر نتایج فعلی — در شبکه‌ی پایین تکرار نمی‌شوند.';
}

/* ---------- format tabs ---------- */
(function renderTabs(){
  var nShort = VIDEOS.filter(function(v){ return v.fmt === "short"; }).length;
  var nLong = VIDEOS.length - nShort;
  document.getElementById("countShort").textContent = faNum(nShort);
  document.getElementById("countLong").textContent = faNum(nLong);
})();
function setFmt(f){
  state.fmt = f;
  document.getElementById("tabShort").setAttribute("aria-pressed", f === "short" ? "true" : "false");
  document.getElementById("tabLong").setAttribute("aria-pressed", f === "long" ? "true" : "false");
  render();
}

/* ---------- chips with live counts ---------- */
function renderChips(){
  var q = state.q.trim().toLowerCase();
  var savedCat = state.cat;
  var html = "";
  CATEGORIES.forEach(function(c){
    state.cat = c.key;
    var n = VIDEOS.filter(function(v){
      if(!passesBase(v, q)) return false;
      if(state.youngActive && !passesYoung(v)) return false;
      return true;
    }).length;
    if(n === 0 && savedCat !== c.key) return; /* P2.6: no dead zero-count chips */
    html += '<button class="chip" type="button" data-cat="' + c.key + '" aria-pressed="' + (savedCat === c.key) + '">' + c.label + ' <span class="chip-count">(' + faNum(n) + ')</span></button>';
  });
  state.cat = savedCat;
  document.getElementById("chips").innerHTML = html;
}

/* ---------- cards ---------- */
function cardHTML(v){
  var vpd = viewsPerDay(v);
  var dur = durFmt(v.dur);
  var isShort = v.fmt === "short";
  var thumb = '<div class="thumbwrap' + (isShort ? ' is-short' : '') + '" data-open="' + v.id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
    + '<img src="https://i.ytimg.com/vi/' + v.id + '/' + (isShort ? 'mqdefault' : 'hqdefault') + '.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
    + '<span class="thumb-fallback">' + multFmt(v.mult) + '<small>' + esc(v.channel) + '</small></span>'
    + (dur ? '<span class="dur-badge">' + dur + '</span>' : '')
    + '</div>';
  var why = whyDetails('<p class="card-extra">' + (v.faceless ? 'بدون چهره • ' : '') + (isShort ? 'شورت' : 'ویدیوی بلند')
    + (vpd ? ' • ' + fmtFull(vpd) + ' بازدید در روز' : '')
    + (v.subs && v.vps ? ' • ' + fmtFull(Math.round(v.vps)) + '× بازدید به ازای هر مشترک' : '')
    + (v.mult ? ' • میانه‌ی کانال ' + faNum(fmt(Math.round(v.views / v.mult))) : '')
    + (typeof timGainChip === "function" ? ' ' + timGainChip(v) : '') + '</p>'
    + sparkHTML(v.id)
    + '<p>' + esc(v.why) + '</p>'
    + '<p class="remake"><b>زاویه‌ی بازسازی:</b> ' + esc(v.remake) + '</p>');
  /* R3 P1.1: bookmark in badge row (both forms), why = text link on the
     meta row; full-width save text button deleted, content preserved */
  return '<article class="card' + (isShort ? ' is-short' : '') + '">' + thumb
    + '<div class="card-body">'
    + badgeRow(v.mult, vpd ? vpd/24 : null, v, v.id, isShort)
    + '<h3 class="card-title ltr" data-open="' + v.id + '">' + esc(v.title) + '</h3>'
    + (isShort ? '' : '<p class="channel">' + chanLine(v.channel, v.subs) + '</p>')
    + '<div class="meta-row">'
    + (isShort
      ? '<p class="smeta"><span class="ltr">' + esc(v.channel) + '</span>'
        + (v.views != null ? ' • ' + faNum(fmt(v.views)) + ' بازدید' : '')
        + (pubAgeFa(v.pub) ? ' • ' + pubAgeFa(v.pub) : '') + '</p>'
      : '<p class="meta">' + viewsLine(v.views, v.pub) + '</p>')
    + why
    + '</div></div></article>';
}

var KW_CAT_MAP = {"reddit stories":["story"], "animated geography":["geo"], "true crime stories":["crime"], "psychology explained":["psych"], "history mysteries":["history"], "faceless history":["history"]};
function matchesQuery(v, q){
  var hay = (v.title + " " + v.channel + " " + catLabels(v) + " " + (v.why || "") + " " + (v.remake || "")).toLowerCase();
  if(hay.indexOf(q) !== -1) return true;
  for(var kw in KW_CAT_MAP){
    if(kw.indexOf(q) !== -1 || q.indexOf(kw) !== -1){
      for(var i=0;i<KW_CAT_MAP[kw].length;i++) if(v.cat.indexOf(KW_CAT_MAP[kw][i]) !== -1) return true;
    }
  }
  return false;
}
function passesBase(v, q){
  if(v.fmt !== state.fmt) return false;
  if(state.cat !== "all" && v.cat.indexOf(state.cat) === -1) return false;
  if(state.faceless && !v.faceless) return false;
  if(state.under100k && (!v.subs || v.subs >= 50000)) return false;
  if(q && !matchesQuery(v, q)) return false;
  return true;
}
/* R3 P0.2: each dimension filters only when the user actually set it
   (views-only / age-only / preset=both); force=true = hypothetical preset */
function passesYoung(v, force){
  if((force || state.youngViews) && v.views < state.minViews) return false;
  if(force || state.youngAge){
    var d = daysSince(v.pub);
    if(d === null) return false;
    if(d > state.maxAgeDays) return false;
  }
  return true;
}
function youngCause(){
  var preset = state.youngAge && state.youngViews && state.maxAgeDays === 85 && state.minViews === 4000000;
  var parts = [];
  if(state.youngAge) parts.push('حداکثر ' + faNum(state.maxAgeDays) + ' روز عمر');
  if(state.youngViews) parts.push('حداقل ' + faNum(fmtFull(state.minViews)) + ' بازدید');
  return { preset:preset, parts:parts,
    name: preset ? 'فیلتر «جوان و پربازدید»'
      : (state.youngViews && !state.youngAge) ? 'فیلتر حداقل بازدید'
      : (state.youngAge && !state.youngViews) ? 'فیلتر حداکثر عمر' : 'فیلتر عمر و بازدید' };
}
function filtered(){
  var q = state.q.trim().toLowerCase();
  lastExcludedNoDate = 0;
  var list = VIDEOS.filter(function(v){
    if(!passesBase(v, q)) return false;
    if(state.youngActive){
      if(state.youngAge && v.pub === null && (!state.youngViews || v.views >= state.minViews)) lastExcludedNoDate++;
      if(!passesYoung(v)) return false;
    }
    return true;
  });
  list.sort(function(a,b){
    if(state.sort === "youngHuge"){
      var da = daysSince(a.pub), db = daysSince(b.pub);
      return (da === null ? 1e9 : da) - (db === null ? 1e9 : db);
    }
    if(state.sort === "velocity") return (viewsPerDay(b)||0) - (viewsPerDay(a)||0);
    if(state.sort === "views") return b.views - a.views;
    if(state.sort === "smallest") return a.subs - b.subs;
    return (b.mult || -1) - (a.mult || -1);
  });
  return list;
}
function youngPotentialCount(){
  var q = state.q.trim().toLowerCase();
  return VIDEOS.filter(function(v){ return passesBase(v, q) && passesYoung(v, true); }).length;
}

function render(){
  renderChips();
  var list = filtered();
  renderHero(list);
  var gridList = list.filter(function(v){ return !heroIds[v.id]; });
  document.getElementById("grid").innerHTML = gridList.map(cardHTML).join("") + (list.length && !gridList.length ? '<p class="spark-note" style="grid-column:1/-1">همه‌ی نتیجه‌ها در بخش «برترها»ی بالای صفحه‌اند.</p>' : "");
  /* dynamic empty state that names the cause (C-3) */
  var es = document.getElementById("emptyState");
  if(list.length){
    es.style.display = "none"; es.innerHTML = "";
  }else{
    es.style.display = "block";
    var q = state.q.trim();
    var msg, btns = "";
    if(q){
      var fmtAll = VIDEOS.filter(function(v){ return v.fmt === state.fmt; });
      var hitNoYoung = fmtAll.filter(function(v){ return matchesQuery(v, q.toLowerCase()); });
      var hitAnyFmt = VIDEOS.filter(function(v){ return matchesQuery(v, q.toLowerCase()); });
      if(state.youngActive && hitNoYoung.length){
        msg = "«" + esc(q) + "» در پنل هست، ولی " + youngCause().name + " (" + youngCause().parts.join(' • ') + ") پنهانش کرده است.";
        btns = '<br><button class="clear-btn" type="button" data-fix="noYoung" style="margin-top:12px">جستجو بدون فیلتر</button>';
      }else if(!state.youngActive && hitAnyFmt.length && !hitNoYoung.length){
        msg = "«" + esc(q) + "» در بخش دیگر است (شورت‌ها / ویدیوهای بلند) یا دسته‌اش فیلتر شده است.";
        btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
      }else if(state.cat !== "all" && hitNoYoung.length){
        msg = "«" + esc(q) + "» پیدا شد ولی دسته‌ی انتخاب‌شده پنهانش کرده است.";
        btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
      }else{
        msg = "برای «" + esc(q) + "» چیزی در پنل نیست — املای دیگری را امتحان کن یا اسم کانال را جستجو کن.";
        btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
      }
    }else if(state.cat !== "all" && !VIDEOS.filter(function(v){ return v.fmt === state.fmt && v.cat.indexOf(state.cat) !== -1; }).length){
      msg = "در دسته‌ی «" + esc((CATEGORIES.filter(function(c){return c.key===state.cat;})[0] || {}).label || "") + "» در این بخش ویدیویی نیست — دسته‌ی دیگری را امتحان کن.";
      btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
    }else if(state.youngActive){
      var yc2 = youngCause();
      msg = "به‌خاطر " + yc2.name + " چیزی پیدا نشد — در این بخش ویدیویی با " + yc2.parts.join(' و ') + " نیست.";
      btns = '<br><button class="clear-btn" type="button" data-fix="noYoung" style="margin-top:12px">حذف ' + yc2.name + '</button>';
    }else{
      msg = "با این فیلترها چیزی پیدا نشد.";
      btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
    }
    es.innerHTML = emptyState(q ? 'search' : 'filter', 'چیزی پیدا نشد', msg, null, null, btns);
  }
  var catLabel = state.cat === "all" ? "همه‌ی دسته‌ها" : (CATEGORIES.filter(function(c){return c.key===state.cat;})[0] || {}).label;
  var fmtLabel = state.fmt === "short" ? "شورت‌ها" : "ویدیوهای بلند";
  var baseCount = VIDEOS.filter(function(v){ var keepY = state.youngActive; state.youngActive = false; var okB = passesBase(v, state.q.trim().toLowerCase()); state.youngActive = keepY; return okB; }).length;
  document.getElementById("countNote").textContent = faNum(list.length) + " ویدیو (" + faNum(Math.min(3,list.length)) + " برتر بالا + " + faNum(gridList.length) + " در شبکه) از " + faNum(baseCount) + " واجد شرایط • " + fmtLabel + " • " + catLabel;
  /* slim active-filter bar (C-2) */
  var bar = document.getElementById("activeBar");
  if(state.youngActive){
    var totalFmt = VIDEOS.filter(function(v){
      var keep = state.youngActive; state.youngActive = false;
      var ok = passesBase(v, state.q.trim().toLowerCase());
      state.youngActive = keep;
      return ok;
    }).length;
    bar.classList.add("show");
    bar.innerHTML = "<span>فیلتر فعال: " + youngCause().parts.join(' • ') + " — " + faNum(list.length) + " از " + faNum(totalFmt) + " ویدیو</span>"
      + '<button type="button" data-fix="noYoung">حذف فیلتر؟</button>';
  }else{
    bar.classList.remove("show");
    bar.innerHTML = "";
  }
  /* discovery panel live count + notes */
  var yc = document.getElementById("youngCount");
  var ys = document.getElementById("youngState");
  var en = document.getElementById("excludedNote");
  if(state.youngActive){
    yc.textContent = faNum(list.length) + " ویدیو پیدا شد";
    ys.textContent = "فیلتر فعاله: " + youngCause().parts.join(' • ');
    ys.classList.add("on");
  }else{
    yc.textContent = faNum(youngPotentialCount()) + " ویدیو با عددهای فعلی جور درمیاد";
    ys.textContent = "فیلتر غیرفعاله — برای شکار، دکمه‌ی « جوان و پربازدید» رو بزن یا عددی رو تغییر بده";
    ys.classList.remove("on");
  }
  var pb = document.getElementById("youngPresetBtn");
  var presetOn = state.youngAge && state.youngViews && state.maxAgeDays === 85 && state.minViews === 4000000;
  pb.classList.toggle("on", presetOn);
  pb.setAttribute("aria-pressed", presetOn ? "true" : "false");
  pb.textContent = presetOn ? " جوان و پربازدید ✓" : " جوان و پربازدید";
  /* R3 P2.3: faceless/small toggles report the resulting count */
  [["facelessToggle", state.faceless], ["smallToggle", state.under100k]].forEach(function(pair){
    var tb = document.getElementById(pair[0]); if(!tb) return;
    var tc = tb.querySelector(".toggle-count");
    if(!tc){ tc = document.createElement("span"); tc.className = "toggle-count"; tb.appendChild(tc); }
    tc.textContent = " (" + faNum(list.length) + " ویدیو)";
  });
  if(state.youngActive && lastExcludedNoDate > 0){
    en.style.display = "block";
    en.textContent = faNum(lastExcludedNoDate) + " ویدیو به‌خاطر نامشخص بودن تاریخ انتشار، فقط وقتی فیلتر عمر فعاله کنار گذاشته شد.";
  }else{
    en.style.display = "none";
    en.textContent = "";
  }
}

/* ---------- events ---------- */
document.addEventListener("click", function(e){
  if(e.target.closest && e.target.closest("[data-save],[data-savech],[data-savekw],details.why")) return;
  var opener = e.target.closest ? e.target.closest("[data-open]") : null;
  if(opener){ openVideo(opener.getAttribute("data-open")); return; }
  var ftab = e.target.closest ? e.target.closest("[data-fmt]") : null;
  if(ftab){ setFmt(ftab.getAttribute("data-fmt")); return; }
  var chip = e.target.closest ? e.target.closest("[data-cat]") : null;
  if(chip){
    state.cat = chip.getAttribute("data-cat");
    syncChips();
    render();
  }
});
document.addEventListener("keydown", function(e){
  if((e.key === "Enter" || e.key === " ") && e.target.hasAttribute && e.target.hasAttribute("data-open") && e.target.getAttribute("role") === "button"){
    e.preventDefault();
    openVideo(e.target.getAttribute("data-open"));
  }
});
function applySearch(scroll){
  state.q = document.getElementById("searchInput").value;
  render();
  if(scroll) document.getElementById("grid").scrollIntoView({behavior:"smooth", block:"start"});
}
document.getElementById("searchInput").addEventListener("input", function(e){ state.q = e.target.value; render(); });
document.getElementById("searchInput").addEventListener("keydown", function(e){
  if(e.key === "Enter"){ e.preventDefault(); applySearch(true); }
});
document.getElementById("searchBtn").addEventListener("click", function(){ applySearch(true); });

/* ---------- discovery filter controls ---------- */
function clampAge(n){ n = parseInt(n,10); if(isNaN(n)) n = 85; return Math.min(365, Math.max(1, n)); }
function syncYoungControls(){
  /* R3 P2.3: controls never contradict state — an inactive dimension
     shows an empty input (placeholder = preset hint), not preset values */
  document.getElementById("ageRange").value = state.maxAgeDays;
  document.getElementById("ageInput").value = state.youngAge ? state.maxAgeDays : "";
  document.getElementById("viewsInput").value = state.youngViews ? state.minViews : "";
  document.getElementById("ageValLabel").textContent = state.youngAge ? faNum(state.maxAgeDays) + " روز" : "—";
  document.getElementById("viewsValLabel").textContent = state.youngViews ? faNum(fmtFull(state.minViews)) + " بازدید" : "—";
  var chips = document.querySelectorAll("[data-views]");
  for(var i=0;i<chips.length;i++) chips[i].setAttribute("aria-pressed", state.youngViews && parseInt(chips[i].getAttribute("data-views"),10) === state.minViews ? "true" : "false");
}
function activateYoung(kind){
  if(kind === "age" || kind === "both") state.youngAge = true;
  if(kind === "views" || kind === "both") state.youngViews = true;
  state.youngActive = state.youngAge || state.youngViews;
  syncYoungControls(); render();
}
function deactivateYoung(){
  state.youngActive = false; state.youngAge = false; state.youngViews = false;
  syncYoungControls();
}
document.getElementById("ageRange").addEventListener("input", function(e){
  state.maxAgeDays = clampAge(e.target.value); activateYoung("age");
});
document.getElementById("ageInput").addEventListener("input", function(e){
  var n = parseInt(e.target.value, 10);
  if(e.target.value === "" || isNaN(n) || n <= 0){
    /* R4 P2.1: empty/abc/0/negative = no age filter, never a phantom one */
    state.youngAge = false; state.youngActive = state.youngViews;
    document.getElementById("ageValLabel").textContent = "—"; render(); return;
  }
  if(n > 365){
    /* R5 P1.3: above the clamp ceiling the filter would be a no-op;
       never announce it as active — age dimension off, like <=0 */
    state.youngAge = false; state.youngActive = state.youngViews;
    document.getElementById("ageValLabel").textContent = "—"; render(); return;
  }
  state.maxAgeDays = clampAge(n); activateYoung("age");
});
document.getElementById("ageInput").addEventListener("change", function(){ syncYoungControls(); });
document.getElementById("viewsInput").addEventListener("input", function(e){
  var n = parseInt(e.target.value,10);
  if(e.target.value === "" || isNaN(n) || n <= 0){
    /* R4 P2.1: empty/abc/0/negative = no views filter, no active bar */
    state.youngViews = false; state.youngActive = state.youngAge;
    document.getElementById("viewsValLabel").textContent = "—";
    var ch0 = document.querySelectorAll("[data-views]");
    for(var i0=0;i0<ch0.length;i0++) ch0[i0].setAttribute("aria-pressed","false");
    render(); return;
  }
  state.minViews = Math.min(1000000000, n);
  if(n > 1000000000) e.target.value = state.minViews; /* R5 P1.3 input = effective */
  state.youngViews = true; state.youngActive = true;
  document.getElementById("viewsValLabel").textContent = faNum(fmtFull(state.minViews)) + " بازدید";
  var chips = document.querySelectorAll("[data-views]");
  for(var i=0;i<chips.length;i++) chips[i].setAttribute("aria-pressed", parseInt(chips[i].getAttribute("data-views"),10) === state.minViews ? "true" : "false");
  render();
});
document.getElementById("viewsInput").addEventListener("change", function(){ syncYoungControls(); });
document.getElementById("viewsChips").addEventListener("click", function(e){
  var chip = e.target.closest ? e.target.closest("[data-views]") : null;
  if(!chip) return;
  state.minViews = parseInt(chip.getAttribute("data-views"),10);
  activateYoung("views");
});
document.getElementById("youngPresetBtn").addEventListener("click", function(){
  var presetOn = state.youngAge && state.youngViews && state.maxAgeDays === 85 && state.minViews === 4000000;
  if(presetOn){
    state.youngActive = false; state.youngAge = false; state.youngViews = false;
    syncYoungControls();
    render();
    return;
  }
  state.maxAgeDays = 85;
  state.minViews = 4000000;
  activateYoung("both");
  document.getElementById("grid").scrollIntoView({behavior:"smooth", block:"start"});
});
document.addEventListener("click", function(e){
  var fx = e.target.closest ? e.target.closest("[data-fix]") : null;
  if(!fx) return;
  if(fx.getAttribute("data-fix") === "noYoung"){
    deactivateYoung();
    render();
  }else if(fx.getAttribute("data-fix") === "clearAll"){
    document.getElementById("clearFiltersBtn").click();
  }
});
document.getElementById("clearFiltersBtn").addEventListener("click", function(){
  state.youngActive = false; state.youngAge = false; state.youngViews = false;
  state.maxAgeDays = 85;
  state.minViews = 4000000;
  state.cat = "all";
  state.q = "";
  state.sort = "multiple";
  document.getElementById("sortSel").value = "multiple";
  state.faceless = true;
  state.under100k = false;
  document.getElementById("searchInput").value = "";
  document.getElementById("facelessToggle").setAttribute("aria-pressed","true");
  document.getElementById("smallToggle").setAttribute("aria-pressed","false");
  syncChips();
  syncYoungControls();
  render();
});
document.getElementById("sortSel").addEventListener("change", function(e){ state.sort = e.target.value; render(); });
document.getElementById("facelessToggle").addEventListener("click", function(){
  state.faceless = !state.faceless;
  this.setAttribute("aria-pressed", state.faceless ? "true" : "false");
  render();
});
document.getElementById("smallToggle").addEventListener("click", function(){
  state.under100k = !state.under100k;
  this.setAttribute("aria-pressed", state.under100k ? "true" : "false");
  render();
});

/* ---------- quota pill ---------- */
(function renderQuota(){
  var pill = document.getElementById("quotaPill");
  var pop = document.getElementById("quotaPop");
  if(!pill || !pop) return;
  var sp = Math.round(QUOTA.searches_used / QUOTA.searches_limit * 100);
  var up = Math.min(100, Math.round(QUOTA.units_used_approx / QUOTA.units_limit * 100));
  var unitsShown = Math.min(QUOTA.units_display != null ? QUOTA.units_display : QUOTA.units_used_approx, QUOTA.units_limit);
  pill.innerHTML = "سهمیه یوتیوب امروز: جستجو <b>" + faNum(QUOTA.searches_used) + " از " + faNum(QUOTA.searches_limit) + "</b> • واحد <b>حدود " + faNum(fmtFull(unitsShown)) + "</b> ▾";
  pop.innerHTML = "<h4>سهمیه یوتیوب امروز</h4>"
    + "<div>جستجو: <b>" + faNum(QUOTA.searches_used) + " از " + faNum(QUOTA.searches_limit) + "</b> — باقی‌مانده: " + faNum(QUOTA.searches_limit - QUOTA.searches_used) + "</div>"
    + '<div class="qbar"><i style="width:' + sp + '%"></i></div>'
    + "<div>واحد (تقریبی): <b>حدود " + faNum(fmtFull(unitsShown)) + " از " + faNum(fmtFull(QUOTA.units_limit)) + "</b> — باقی‌مانده: حدود " + faNum(fmtFull(Math.max(0, QUOTA.units_limit - unitsShown))) + "</div>"
    + '<div class="qbar"><i style="width:' + Math.min(100, up) + '%"></i></div>'
    + "<div>به‌روز شده در آخرین اسکن: <b>" + (function(){ try{ return new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',day:'numeric',month:'long',year:'numeric'}).format(new Date((LIVE&&LIVE.generated_at)||Date.now())); }catch(e){ return 'امروز'; } })() + "</b></div>"
    + '<p class="qnote">' + esc(QUOTA.units_note_fa || "سهمیه هر روز نیمه‌شب به وقت اقیانوس آرام بازنشانی می‌شود؛ باکت جستجو جداست و واحدها فقط تماس‌های غیرجستجو را می‌شمارند.") + '</p>';
  pill.addEventListener("click", function(){
    var open = !pop.hidden;
    pop.hidden = open;
    pill.setAttribute("aria-expanded", open ? "false" : "true");
  });
  document.addEventListener("click", function(e){
    if(!pop.hidden && !document.getElementById("quotaBox").contains(e.target)){
      pop.hidden = true;
      pill.setAttribute("aria-expanded", "false");
    }
  });
})();

/* ---------- LIVE datacenter rendering ---------- */
var LIVE_KIND = {fresh_explosion:"انفجار تازه", velocity_spike:"جهش سرعت", outlier:"ویدیوی ترکیده", patrol_find:"انفجار تازه", repeat_breakout:"انفجار تکراری", accelerating:"شتاب‌گرفته", zero_to_one:" انفجار ۰ به ۱", all_hits_channel:" کل‌کانال‌ترکیده", sustained_winner:"پایدار و موفق"};
function liveRelative(foundAt){
  var diffMs = Date.now() - new Date(foundAt).getTime();
  var mins = Math.max(0, Math.round(diffMs / 60000));
  if(mins < 1) return "همین الان";
  if(mins < 60) return faNum(mins) + " دقیقه پیش";
  var hrs = Math.floor(mins / 60);
  if(hrs < 24){
    var rem = mins % 60;
    if(rem === 0) return faNum(hrs) + " ساعت پیش";
    return faNum(hrs) + " ساعت و " + faNum(rem) + " دقیقه پیش";
  }
  var days = Math.floor(hrs / 24);
  var remH = hrs % 24;
  if(remH === 0) return faNum(days) + " روز پیش";
  return faNum(days) + " روز و " + faNum(remH) + " ساعت پیش";
}
function thumbErr(img){
  var src = img.getAttribute("src") || "";
  if(src.indexOf("mqdefault") !== -1){ img.setAttribute("src", src.replace("mqdefault", "hqdefault")); return; }
  if(src.indexOf("hqdefault") !== -1){ img.setAttribute("src", src.replace("hqdefault", "maxresdefault")); return; }
  if(img.parentNode && img.parentNode.classList && img.parentNode.classList.contains("thumbwrap")){ img.parentNode.classList.add("noimg"); return; }
  img.style.visibility = "hidden";
}
function thumbFix(img){
  try{
    if(img.dataset.tf) return; img.dataset.tf = "1";
    var cv = document.createElement("canvas"); cv.width = 8; cv.height = 8;
    var ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0, 8, 8);
    var px = ctx.getImageData(0, 0, 8, 8).data, sum = 0;
    for(var i = 0; i < px.length; i += 4) sum += (px[i] + px[i+1] + px[i+2]) / 3;
    if(sum / (px.length / 4) < 14) thumbErr(img);
  }catch(e){}
}
function renderLive(){
  var grid = document.getElementById("liveGrid");
  var status = document.getElementById("liveStatus");
  var btn = document.getElementById("liveMoreBtn");
  if(!grid || !status || typeof LIVE === "undefined") return;
  var st = LIVE.stats || {};
  var cycFa = "";
  if(st.last_run || LIVE.generated_at){ var lr = new Date(st.last_run || LIVE.generated_at); if(!isNaN(lr.getTime())){ try{ cycFa = new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",hour:"2-digit",minute:"2-digit"}).format(lr); }catch(e){} } }
  var sd = document.getElementById("scanDateFa");
  if(sd && LIVE.generated_at){ try{ sd.textContent = new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",day:"numeric",month:"long",year:"numeric"}).format(new Date(LIVE.generated_at)); }catch(e){} }
  var hotN = ((window.__DATA__ && window.__DATA__.CHANNEL_INDEX) || []).filter(function(r){ return r.all_hits || r.zero_to_one; }).length;
  /* R3 P1.4: two segments only; freshness never truncated. Dropped
     segments live in #liveFreshNote (below the expand button). */
  status.innerHTML = '<span class="dot-live" aria-hidden="true"></span>'
    + '<span class="seg">' + faNum(st.channels_under_radar || st.channels_tracked || 0) + ' کانال زیر رادار</span>'
    + (cycFa ? '<span class="sep" aria-hidden="true">•</span><span class="seg">آخرین چرخه ' + esc(cycFa) + '</span>' : '');
  status.title = (LIVE.stats_line_fa || status.textContent);
  var liveExcludedOld = 0;
  var freshDiscoveries = (LIVE.discoveries || []).filter(function(d){
    if(d.age_hours != null && !(d.age_hours < 2160)){ liveExcludedOld++; return false; }
    if(d.age_days != null && d.age_days > 90){ liveExcludedOld++; return false; }
    return true;
  });
  var fnote = document.getElementById("liveFreshNote");
  if(fnote) fnote.textContent =
    (hotN ? faNum(hotN) + " کل‌کانال‌ترکیده + ۰ به ۱ • " : "")
    + "فقط ویدیوهای زیر ۳ ماه نمایش داده می‌شوند"
    + (liveExcludedOld ? " — " + faNum(liveExcludedOld) + " یافته‌ی قدیمی‌تر پنهان شد." : ".");
  var byId = {};
  freshDiscoveries.forEach(function(d){
    var cur = byId[d.video_id];
    if(!cur || d.score > cur.score || (d.score === cur.score && d.found_at > cur.found_at)) byId[d.video_id] = d;
  });
  var seenOrder = {};
  freshDiscoveries.forEach(function(d){ if(!(d.video_id in seenOrder)) seenOrder[d.video_id] = Object.keys(seenOrder).length; });
  var list = Object.keys(byId).map(function(k){ return byId[k]; });
  list.sort(function(a,b){ return seenOrder[a.video_id] - seenOrder[b.video_id]; });
  list = list.slice(0,12);
  window.__LIVE_IDS__ = {}; list.forEach(function(d){ window.__LIVE_IDS__[d.video_id]=1; });
  var html = "";
  list.forEach(function(d, idx){
    var isShort = d.duration_sec != null && d.duration_sec <= 180;
    var thumb = d.thumbnail || ("https://i.ytimg.com/vi/" + d.video_id + "/" + (isShort ? "mqdefault" : "hqdefault") + ".jpg");
    if(!isShort) thumb = thumb.replace("mqdefault", "hqdefault");
    var dur = durFmt(d.duration_sec);
    var found = d.relative_fa || ((d.found_at && !isNaN(new Date(d.found_at).getTime())) ? liveRelative(d.found_at) : '');
    var effD = effAgeOf(d);
    var eff = effD != null ? 'سن مؤثر ' + faNum(Math.round(effD)) + ' روز' : '';
    html += '<article class="live-card' + (isShort ? ' is-short' : '') + (idx >= 6 ? ' extra' : '') + '" data-open="' + d.video_id + '" data-score="' + (d.score != null ? d.score : '') + '">'
      + '<span class="lthumb" data-open="' + d.video_id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(d.title) + '"><img src="' + esc(thumb) + '" alt="تامبنیل: ' + esc(d.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
      + (dur ? '<span class="dur-badge">' + dur + '</span>' : '') + '</span>'
      + '<span class="lbody">'
      + badgeRow(d.multiple, d.velocity_vph, d, d.video_id, isShort)
      + '<span class="ltitle ltr" data-open="' + d.video_id + '">' + esc(d.title) + '</span>'
      + (isShort ? '' : '<span class="lchan">' + chanLine(d.channel, subsOf(d), eff) + '</span>')
      + '<span class="meta-row">'
      + (isShort
        ? '<span class="smeta"><span class="ltr">' + esc(String(d.channel || "").trim()) + '</span> • ' + viewsLine(d.views_now, d.pub_date, d.age_hours) + '</span>'
        : '<span class="lmeta">' + viewsLine(d.views_now, d.pub_date, d.age_hours) + (found ? ' • پیدا شد ' + esc(found) : '') + '</span>')
      + whyLive(d, d.multiple)
      + '</span></span></article>';
  });
  grid.innerHTML = html || '<p class="empty-note">هنوز یافته‌ی تازه‌ای نیست — چرخه‌ی بعدی تا ' + faNum(LIVE.cycle_minutes || 20) + ' دقیقه‌ی دیگر.</p>';
  if(btn){
    if(list.length <= 6){ btn.style.display = "none"; }
    else{
      btn.style.display = "";
      btn.textContent = "مشاهده همه‌ی تازه‌ها (" + faNum(list.length) + ")";
      btn.setAttribute("aria-expanded","false");
    }
  }
}
(function(){
  var btn = document.getElementById("liveMoreBtn");
  var sec = document.getElementById("liveSection");
  if(btn && sec){
    btn.addEventListener("click", function(){
      if(document.body.classList.contains("spec-filtered")) return; /* P0.1 guard */
      var expanded = sec.classList.toggle("expanded");
      btn.setAttribute("aria-expanded", expanded ? "true" : "false");
      var total = sec.querySelectorAll(".live-card").length;
      btn.textContent = expanded ? "بستن — فقط تازه‌ترین‌ها" : ("مشاهده همه‌ی تازه‌ها (" + faNum(total) + ")");
    });
  }
})();
renderLive();

/* ---------- RADAR channel radar rendering ---------- */
function renderRadar(){
  var grid = document.getElementById("radarGrid");
  if(!grid || typeof RADAR === "undefined") return;
  var noteEl = document.getElementById("radarNote");
  if(noteEl && RADAR.note_fa){ noteEl.textContent = RADAR.note_fa; noteEl.title = RADAR.note_fa; }
  var liveIds = window.__LIVE_IDS__ || {};
  var seen = {};
  var velocity = (RADAR.velocity_leaders || []).filter(function(d){
    if(liveIds[d.video_id] || seen[d.video_id]) return false;
    seen[d.video_id] = 1; return true;
  });
  /* P2.7 strong_new_finds surface here too, deduped vs live + radar;
     pill counts read the DOM, so counts stay honest */
  var strong = ((typeof LIVE !== "undefined" && LIVE.strong_new_finds) || []).filter(function(d){
    if(liveIds[d.video_id] || seen[d.video_id]) return false;
    seen[d.video_id] = 1; return true;
  });
  function radarCard(d, isStrong){
    var isShort = d.duration_sec != null && d.duration_sec <= 180;
    var thumb = d.thumbnail || ("https://i.ytimg.com/vi/" + d.video_id + "/" + (isShort ? "mqdefault" : "hqdefault") + ".jpg");
    if(!isShort) thumb = thumb.replace("mqdefault", "hqdefault");
    var dur = durFmt(d.duration_sec);
    var med = isShort ? (d.median_short || d.median_views) : (d.median_long || d.median_views);
    var mult = d.multiple != null ? d.multiple : (med ? d.views_now / med : null);
    var effD = effAgeOf(d);
    return '<article class="live-card' + (isShort ? ' is-short' : '') + '" data-open="' + d.video_id + '"'
      + (isStrong ? ' data-strong="1"' : '') + '>'
      + '<span class="lthumb" data-open="' + d.video_id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(d.title) + '"><img src="' + esc(thumb) + '" alt="تامبنیل: ' + esc(d.title) + '" loading="lazy" onerror="thumbErr(this)" />'
      + (dur ? '<span class="dur-badge">' + dur + '</span>' : '') + '</span>'
      + '<span class="lbody">'
      + badgeRow(mult, d.velocity_vph, d, d.video_id, isShort)
      + '<span class="ltitle ltr" data-open="' + d.video_id + '">' + esc(d.title) + '</span>'
      + (isShort ? '' : '<span class="lchan">' + chanLine(d.channel, subsOf(d), effD != null ? 'سن مؤثر ' + faNum(Math.round(effD)) + ' روز' : '') + '</span>')
      + '<span class="meta-row">'
      + (isShort
        ? '<span class="smeta"><span class="ltr">' + esc(String(d.channel || "").trim()) + '</span> • ' + viewsLine(d.views_now, d.pub_date, d.age_hours) + '</span>'
        : '<span class="lmeta">' + viewsLine(d.views_now, d.pub_date, d.age_hours) + '</span>')
      + whyLive(d, mult)
      + '</span></span></article>';
  }
  var html = velocity.map(function(d){ return radarCard(d, false); }).join("")
    + strong.map(function(d){ return radarCard(d, true); }).join("");
  grid.innerHTML = html || '<p class="empty-note">ویدیوی راداری جدا از تازه‌ها نیست.</p>';
  var alertsEl = document.getElementById("radarAlerts");
  if(alertsEl){
    /* P1.7 row list: avatar 40 circle (photo injected by spec layer when
       known, initial otherwise) + name once + one meta line */
    alertsEl.innerHTML = (RADAR.channel_alerts || []).map(function(a){
      var name = String(a.channel || "").trim();
      var effD = effAgeOf(a);
      var meta = [];
      var subs = subsOf(a);
      if(subs != null) meta.push(faNum(fmt(subs)) + ' مشترک');
      if(effD != null) meta.push('سن مؤثر ' + faNum(Math.round(effD)) + ' روز');
      meta.push('+' + faNum(fmtFull(Math.round(a.subs_per_day || 0))) + ' ساب/روز');
      if(a.growth_pct_day != null) meta.push('رشد ' + faNum(String(a.growth_pct_day).replace(".", "٫")) + '٪ در روز');
      /* R3: article + channel bookmark; alert-badges single row, max one
         chip (AI honesty chip wins over tag; tag stays in the sheet) */
      var alertChip = aiChip(a) || (a.all_hits ? '<span class="tag-pill">کل‌کانال‌ترکیده</span>'
        : (a.super_young ? '<span class="tag-pill">فوق‌جوان</span>' : ''));
      return '<article class="live-card chan-alert" data-opench="' + esc(a.channel_id) + '">'
        + '<span class="alert-ava" aria-hidden="true">' + esc(name.charAt(0).toUpperCase()) + '</span>'
        + '<span class="alert-main" data-opench="' + esc(a.channel_id) + '" role="button" tabindex="0" aria-label="باز کردن کانال: ' + esc(name) + '"><span class="alert-name ltr">' + esc(name) + '</span>'
        + '<span class="alert-meta">' + meta.join(' • ') + '</span></span>'
        + '<span class="badge-row alert-badges">' + alertChip
        + '<button class="chan-save" type="button" data-savech="' + esc(a.channel_id) + '" aria-pressed="false" aria-label="ذخیره‌ی کانال">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>'
        + '</span></article>';
    }).join("");
  }
}
renderRadar();
(function(){
  var el = document.getElementById("freshNoteIdeas");
  if(el && (FRESH_EXCLUDED.old || FRESH_EXCLUDED.noDate)){
    var bits = [];
    if(FRESH_EXCLUDED.old) bits.push(faNum(FRESH_EXCLUDED.old) + " ویدیوی قدیمی‌تر از ۹۰ روز از بخش ایده‌ها حذف شد");
    if(FRESH_EXCLUDED.noDate) bits.push(faNum(FRESH_EXCLUDED.noDate) + " ویدیو به‌خاطر نامشخص بودن تاریخ انتشار حذف شد");
    el.textContent = bits.join(" • ") + ".";
  }
})();

syncYoungControls();
render();

;

var PACK = window.__DATA__.PACK;

;

var CHANNELS = window.__DATA__.CHANNELS;
var NICHES = window.__DATA__.NICHES;
var NICHES_PENDING = window.__DATA__.NICHES_PENDING;
var NICHE_META = window.__DATA__.NICHE_META;
var NICHES_REJECTED = window.__DATA__.NICHES_REJECTED;

;

/* ================= Extension-inspired features (data: PACK, baked 2026-12-11) ================= */
(function(){
"use strict";
function haptic(){
  try{
    var tg = window.Telegram && window.Telegram.WebApp;
    if(tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred) tg.HapticFeedback.impactOccurred("light");
  }catch(e){}
}
var toastTimer = null;
function toast(msg){
  var t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove("show"); }, 1900);
}
function copyText(text, okMsg){
  function done(){ toast(okMsg || "کپی شد ✓"); haptic(); }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, function(){ fallback(); });
  } else fallback();
  function fallback(){
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); done(); }catch(e){ toast("کپی نشد — دستی انتخابش کن"); }
    document.body.removeChild(ta);
  }
}

/* ---------- view switching ---------- */
var currentView = "channels";
var tgBB = (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.BackButton) || null;
function syncBackButton(){
  if(!tgBB) return;
  try{
    if(currentView === "channels"){ tgBB.hide(); }
    else{
      tgBB.show();
      tgBB.onClick(function(){ setView("channels"); });
    }
  }catch(e){}
}
function setView(name, fromHash){
  if(typeof disarmDeletes === "function" && typeof _delArm !== "undefined" && _delArm) disarmDeletes(); /* R5 P0.1 */
  currentView = name;
  if(!fromHash){ try{ history.pushState(null, "", "#" + name); }catch(e){} }
  var _t = document.getElementById("toast"); if(_t) _t.classList.remove("show");
  var views = document.querySelectorAll(".view");
  for(var i=0;i<views.length;i++) views[i].classList.toggle("active", views[i].id === "view-" + name);
  var btns = document.querySelectorAll("[data-nav]");
  for(var j=0;j<btns.length;j++) btns[j].setAttribute("aria-pressed", btns[j].getAttribute("data-nav") === name ? "true" : "false");
  window.scrollTo(0,0);
  syncBackButton();
  haptic();
}
window.addEventListener("hashchange", function(){
  var h = (location.hash || "").replace("#", "");
  if(h && h !== currentView && document.getElementById("view-" + h)) setView(h, true);
});
(function(){ var h0 = (location.hash || "").replace("#", ""); if(h0 && document.getElementById("view-" + h0)) setView(h0, true); })();
document.querySelector(".bnav").addEventListener("click", function(e){
  var b = e.target.closest ? e.target.closest("[data-nav]") : null;
  if(b) setView(b.getAttribute("data-nav"));
});
document.getElementById("searchInput").addEventListener("input", function(){
  if(currentView !== "ideas") setView("ideas");
});

/* ---------- keywords ---------- */
function scoreClass(s){ return s >= 60 ? "g" : (s >= 40 ? "y" : "r"); }
function kwVideoHTML(v){
  return '<div class="kw-video">'
    + '<img src="https://i.ytimg.com/vi/' + v.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" data-open="' + v.video_id + '" onerror="this.style.visibility=\'hidden\'" />'
    + '<div class="kv-body">'
    + '<p class="kv-title" data-open="' + v.video_id + '">' + esc(v.title) + '</p>'
    + '<p class="kv-meta"><span class="ltr">' + esc(v.channel_title) + '</span> ' + aiChip(v) + ' • ' + faNum(fmt(v.views)) + ' بازدید • ' + (durFmt(v.duration_sec) ? 'مدت: <span class="num" dir="ltr">' + durFmt(v.duration_sec) + '</span> • ' : '') + 'نسبت بازدید به مشترک: ' + faNum(v.views_to_subs) + '×</p>'
    + '<button class="save-btn" type="button" data-savekw="' + v.video_id + '" data-kwtitle="' + esc(v.title) + '" data-kwchannel="' + esc(v.channel_title) + '" data-kwviews="' + v.views + '" data-kwsubs="' + v.subs + '" data-kwvps="' + v.views_to_subs + '"> ذخیره</button>'
    + '</div></div>';
}
function renderKeywords(){
  document.getElementById("kwFormula").innerHTML =
    "<b>فرمول نمره‌ی فرصت:</b> " + esc(PACK.meta.opportunity_formula_fa)
    + "<br><b>صادقانه:</b> حجم جستجوی واقعی را یوتیوب منتشر نمی‌کند؛ این نمره از داده‌ی واقعی نتایج جستجو ساخته شده است، نه از حجم جستجوی حدسی.";
  var kwWarn = PACK.keywords.filter(function(k){return k.face_led_warning_fa;}).map(function(k){return '<div class="kw-warn">' + esc(k.keyword) + ': ' + esc(k.face_led_warning_fa) + '</div>';}).join(''); document.getElementById("kwFormula").innerHTML += kwWarn; var list = PACK.keywords.slice().sort(function(a,b){ return b.opportunity_score - a.opportunity_score; });
  var html = "";
  var JUNK_PHRASES = {"step step":1,"way build":1,"explained bananas":1,"build person business":1,"person business ai":1,"hours programming ai":1,"programming ai learned":1,"spent hours programming":1,"money explained seconds":1,"explained seconds":1,"entire game money":1,"game money explained":1,"money minutes":1,"psychology money minutes":1,"way launder":1,"fit teller":1,"fit teller window":1,"way launder money":1,"ka option":1,"agent ka":1,"ho rha":1,"rha hai":1};
  list.forEach(function(k){
    var rel = k.related_keywords.filter(function(r){ return !JUNK_PHRASES[r.phrase]; }).map(function(r){ return '<span class="relchip">' + esc(r.phrase) + ' <b>×' + faNum(r.count) + '</b></span>'; }).join("");
    var tags = k.face_led_excluded
      ? k.top_tags.map(function(t){ return '<span class="relchip" title="تگ موضوعی — تگ‌های اسم اشخاص از نمایش چهره‌محور حذف شدند">' + esc(t.tag) + ' <b>×' + faNum(t.count) + '</b></span>'; }).join("")
      : k.top_tags.map(function(t){ return '<button class="tagchip" type="button" data-tag="' + esc(t.tag) + '">' + esc(t.tag) + ' <b>×' + faNum(t.count) + '</b></button>'; }).join("");
    var freshKw = k.top3.filter(function(v){ return v.published_at && v.published_at.slice(0,10) >= CH_CUTOFF; });
    var hiddenKw = k.top3.length - freshKw.length;
    var vids = freshKw.length
      ? freshKw.map(kwVideoHTML).join("")
      : '<p class="spark-note">در ویدیوهای برتر این کلمه، ویدیوی زیر ۳ ماه نیست — ' + faNum(hiddenKw) + ' ویدیوی قدیمی‌تر از ۹۰ روز پنهان شد.</p>';
    html += '<article class="kw-card">'
      + '<div class="kw-top"><h3 class="kw-name">' + esc(k.keyword) + '</h3>'
      + '<span class="score-badge ' + scoreClass(k.opportunity_score) + '">' + faNum(k.opportunity_score) + '<small>نمره‌ی فرصت از ۱۰۰</small></span></div>'
      + '<div class="kw-stats">'
      + '<span class="stat">میانه‌ی بازدید <b>' + faNum(fmt(k.median_views)) + '</b></span>'
      + '<span class="stat">میانه‌ی مشترک رقبا <b>' + faNum(fmt(k.median_subs)) + '</b></span>'
      + '<span class="stat">تازگی (۹۰ روز اخیر) <b>' + faNum(k.recency_pct) + '٪</b></span>'
      + '<span class="stat">سهم انفجارها <b>' + faNum(k.outlier_share_pct) + '٪</b></span>'
      + '<span class="stat">سهم شورت‌ها <b>' + faNum(k.shorts_share_pct) + '٪</b></span>'
      + '<span class="stat">تطابق دقیق عنوان <b>' + faNum(k.exact_match_pct) + '٪</b></span>'
      + '<span class="stat"><b>' + faNum(k.results_analyzed) + '</b> نتیجه تحلیل شد</span>'
      + '</div>'
      + '<details class="kw-more"><summary>کلمات مرتبط، تگ‌ها و ویدیوهای برتر</summary>'
      + '<p class="kw-sec-title">کلمات مرتبط (از عنوان ویدیوهای برتر)</p><div class="tagchips">' + rel + '</div>'
      + '<p class="kw-sec-title">' + (k.face_led_excluded ? 'تگ‌های موضوعی (تگ‌های اسم اشخاصِ نمایش چهره‌محور حذف شدند و قابل‌کپی نیستند)' : 'تگ‌های پرتکرار — لمس کن تا کپی شود') + '</p><div class="tagchips">' + tags + '</div>'
      + '<p class="kw-sec-title">ویدیوهای برترِ زیر ۳ ماه این کلمه' + (hiddenKw && freshKw.length ? ' (' + faNum(hiddenKw) + ' ویدیوی قدیمی پنهان شد)' : '') + '</p>' + vids
      + '</details></article>';
  });
  document.getElementById("kwList").innerHTML = html;
}

/* ---------- competitors ---------- */
function sparklineSVG(series){
  var vals = series.map(function(p){ return p.views; });
  var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
  var range = (max - min) || 1;
  var pts = vals.map(function(v, i){
    var x = vals.length === 1 ? 50 : (i / (vals.length - 1)) * 96 + 2;
    var y = 38 - ((v - min) / range) * 32;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  return '<svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">'
    + '<polyline points="' + pts + '" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
}
function ageLabel(days){
  if(days >= 365) return faNum((days/365).toFixed(1).replace(/\.0$/,"")) + " سال";
  return faNum(days) + " روز";
}
function renderCompetitors(){
  var html = "";
  PACK.competitors.forEach(function(c){
    var ranked = (c.ranked && c.ranked.length) ? c.ranked : c.last10.filter(function(v){ return v.views > 0; }).slice().sort(function(a,b){ return b.views - a.views; });
    var rows = ranked.map(function(v, ri){
      var dstr = v.published_at ? v.published_at.slice(0,10) : "";
      var mult = v.multiple_vs_median != null ? v.multiple_vs_median : null;
      return '<div class="lrow" data-open="' + v.video_id + '" role="button" tabindex="0" title="' + esc(v.title) + '" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
        + '<img src="https://i.ytimg.com/vi/' + v.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" />'
        + '<span class="lt ltr">' + esc(v.title) + '<span class="lv">' + viewsLine(v.views, dstr) + (v.velocity_vph > 0 ? ' • ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : '') + '</span></span>'
        + multPill(mult) + '</div>';
    }).join("");
    var vt = c.views_over_time;
    var trendHTML;
    if(!vt.series || vt.series.length < 3){
      var f1 = vt.series && vt.series.length ? vt.series[vt.series.length-1].views : 0;
      trendHTML = '<div class="spark-wrap"><p class="sp-title">روند بهترین ویدیو: <b class="ltr">' + esc(vt.title) + '</b></p>'
        + '<p class="spark-note">روند در حال انباشته‌شدن است — ' + faNum(vt.series ? vt.series.length : 0) + ' نقطه‌ی واقعی، آخرین عدد ' + fmtFull(f1) + ' بازدید.</p></div>';
    }else{
      trendHTML = '<div class="spark-wrap"><p class="sp-title">روند بهترین ویدیو: <b class="ltr">' + esc(vt.title) + '</b> — ' + faNum(fmtFull(vt.series[vt.series.length-1].views)) + ' بازدید</p>' + sparklineSVG(vt.series) + '</div>';
    }
    var best = ranked[0];
    html += '<article class="comp-card" data-cid="' + esc(c.channel_id || "") + '">'
      + '<div class="comp-head">' + (c.avatar_url ? '<img class="mycomp-ava" src="' + esc(c.avatar_url) + '" alt="آواتار کانال ' + esc(c.channel_title) + '" loading="lazy" onerror="this.style.display=\'none\'" />' : '')
      + '<div><h3 class="comp-name ltr">' + esc(c.channel_title) + '</h3><p class="mycomp-handle">' + esc(c.handle || "") + '</p></div>'
      + '<span class="faceless">بدون چهره</span>' + aiChip(c) + '</div>'
      + '<p class="chan-sub">' + faNum(fmt(subsOf(c) != null ? subsOf(c) : c.subs)) + ' مشترک • ' + faNum(Math.round(c.subs_per_day)) + ' ساب/روز • عمر ' + ageLabel(c.age_days) + ' • میانه ' + faNum(fmt(c.median_views_last20)) + '</p>'
      + (best ? '<div class="lrow" data-open="' + best.video_id + '" role="button" tabindex="0"><img src="https://i.ytimg.com/vi/' + best.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(best.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" /><span class="lt ltr">' + esc(best.title) + '<span class="lv">' + viewsLine(best.views, best.published_at ? best.published_at.slice(0,10) : "") + '</span></span>' + multPill(best.multiple_vs_median) + '</div>' : '')
      + '<details class="why"><summary>تحلیل و ویدیوهای ردیابی‌شده (' + faNum(ranked.length) + ')</summary>'
      + '<div class="comp-stats">'
      + (c.explosion_score != null ? '<span class="stat">نمره‌ی انفجار: <b>' + faNum(c.explosion_score) + '</b></span>' : '')
      + (c.best_excluded_old ? '<span class="stat">بهترین ویدیوی کلی قدیمی‌تر از ۳ ماه است</span>' : '')
      + (c.zero_view_count ? '<span class="stat">' + faNum(c.zero_view_count) + ' ویدیوی بدون بازدید کنار گذاشته شد</span>' : '')
      + '</div>' + trendHTML
      + '<div class="last10">' + (rows || '<p class="spark-note">ویدیوی ردیابی‌شده‌ای نیست.</p>') + '</div>'
      + '</details></article>';
  });
  document.getElementById("compList").innerHTML = html;
}

/* ---------- رقیب‌های من (کانال‌های انتخابی یوسف + گزارش روزانه) ---------- */
function myCompAgeLabel(days){
  if(days == null) return "";
  if(days < 1) return "امروز";
  if(days < 2) return "دیروز";
  if(days < 90) return faNum(Math.round(days)) + " روز پیش";
  if(days < 365) return faNum(Math.max(3, Math.round(days / 30.44))) + " ماه پیش";
  return faNum((days / 365).toFixed(1).replace(/\.0$/, "")) + " سال پیش";
}
function myCompFreshVideos(c){
  return (c.recent_videos || []).filter(function(v){ return v.age_days != null && v.age_days <= 90; });
}
function myCompVideoRow(v){
  var mult = v.multiple != null ? v.multiple : null;
  return '<div class="lrow mycomp-vid" data-open="' + v.video_id + '" role="button" tabindex="0" title="' + esc(v.title) + '" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
    + '<img src="https://i.ytimg.com/vi/' + v.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" />'
    + '<span class="lt ltr">' + esc(v.title)
    + '<span class="lv">' + faNum(fmt(v.views)) + ' بازدید • ' + myCompAgeLabel(v.age_days) + ' • ' + (v.is_short ? 'شورت' : 'بلند')
    + (v.velocity_vph > 0 ? ' • ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : '') + '</span></span>'
    + multPill(mult) + '</div>';
}
function renderDailyReport(list){
  var box = document.getElementById("dailyReport");
  if(!box) return;
  if(!list.length){ box.innerHTML = '<h3> گزارش امروز رقبا</h3><p class="report-row">هنوز رقیبی ثبت نشده — از فرم پایین اولین رقیبت را اضافه کن.</p>'; return; }
  var rows = [];
  /* تازه‌ترین آپلودها */
  var byUpload = list.slice().sort(function(a, b){ return (a.last_upload_age_days || 999) - (b.last_upload_age_days || 999); });
  var freshUploads = byUpload.filter(function(c){ return c.last_upload_age_days != null && c.last_upload_age_days <= 2; });
  if(freshUploads.length){
    rows.push('<p class="report-row"><span class="ric"></span><span>آپلود تازه: ' + freshUploads.map(function(c){
      var v = (c.recent_videos || [])[0];
      return '<span class="ltr">' + esc(c.title) + '</span> ' + myCompAgeLabel(c.last_upload_age_days) + ' ویدیو گذاشته'
        + (v ? ' — «<span class="ltr">' + esc(v.title) + '</span>» تا حالا <b>' + faNum(fmt(v.views)) + '</b> بازدید گرفته' : '');
    }).join('؛ ') + '.</span></p>');
  } else if(byUpload[0]){
    rows.push('<p class="report-row"><span class="ric"></span><span>در دو روز گذشته هیچ‌کدام آپلود تازه‌ای نداشته‌اند؛ تازه‌ترین آپلود مال <span class="ltr">' + esc(byUpload[0].title) + '</span> است (' + myCompAgeLabel(byUpload[0].last_upload_age_days) + ').</span></p>');
  }
  /* داغ‌ترین ویدیوی در حال رشد */
  var hot = null;
  list.forEach(function(c){ myCompFreshVideos(c).forEach(function(v){
    if(v.velocity_vph && (!hot || v.velocity_vph > hot.v.velocity_vph)) hot = { c: c, v: v };
  }); });
  if(hot){
    rows.push('<p class="report-row"><span class="ric"></span><span>داغ‌ترین ویدیوی در حال رشد: «<span class="ltr">' + esc(hot.v.title) + '</span>» از <span class="ltr">' + esc(hot.c.title) + '</span> با سرعت <span class="hot-num">' + faNum(fmtFull(hot.v.velocity_vph)) + ' بازدید در ساعت</span> می‌چرخد و تا حالا <b>' + faNum(fmt(hot.v.views)) + '</b> بازدید گرفته است.</span></p>');
  }
  /* بهترین ضریب نسبت به میانه */
  var bestMult = null;
  list.forEach(function(c){ myCompFreshVideos(c).forEach(function(v){
    if(v.multiple != null && (!bestMult || v.multiple > bestMult.v.multiple)) bestMult = { c: c, v: v };
  }); });
  if(bestMult){
    rows.push('<p class="report-row"><span class="ric"></span><span>بزرگ‌ترین انفجار اخیر: «<span class="ltr">' + esc(bestMult.v.title) + '</span>» از <span class="ltr">' + esc(bestMult.c.title) + '</span> — <span class="hot-num">' + faNum(Math.round(bestMult.v.multiple * 10) / 10) + ' برابر</span> میانه‌ی همان کانال (' + faNum(fmt(bestMult.v.views)) + ' بازدید، ' + myCompAgeLabel(bestMult.v.age_days) + ').</span></p>');
  }
  /* ریتم انتشار + رشد */
  var byCadence = list.slice().sort(function(a, b){ return (b.uploads_per_week || 0) - (a.uploads_per_week || 0); });
  if(byCadence[0] && byCadence[0].uploads_per_week){
    rows.push('<p class="report-row"><span class="ric"></span><span>پرکارترین رقیب <span class="ltr">' + esc(byCadence[0].title) + '</span> است با حدود <b>' + faNum(byCadence[0].uploads_per_week) + ' آپلود در هفته</b>'
      + (byCadence[byCadence.length - 1] && byCadence.length > 1 ? '؛ کم‌کارترینشان <span class="ltr">' + esc(byCadence[byCadence.length - 1].title) + '</span> با ' + faNum(byCadence[byCadence.length - 1].uploads_per_week) + ' آپلود در هفته' : '') + '.</span></p>');
  }
  var growthKnown = list.filter(function(c){ return c.growth && c.growth.span_hours >= 24; });
  if(growthKnown.length){
    rows.push('<p class="report-row"><span class="ric"></span><span>رشد ثبت‌شده: ' + growthKnown.map(function(c){
      return '<span class="ltr">' + esc(c.title) + '</span> <b class="hot-num">' + (c.growth.subs_delta >= 0 ? '+' : '') + faNum(fmtFull(c.growth.subs_delta)) + ' ساب</b> در ' + faNum(Math.round(c.growth.span_hours)) + ' ساعت گذشته';
    }).join('؛ ') + '.</span></p>');
  } else {
    rows.push('<p class="report-row"><span class="ric"></span><span>ردیابی رشد در حال جمع‌آوری است؛ گزارش رشد روزانه‌ی هر رقیب وقتی اسنپ‌شات‌ها به ۲۴ ساعت برسند با عدد واقعی همین‌جا می‌آید.</span></p>');
  }
  box.innerHTML = '<h3> گزارش امروز رقبا</h3>' + rows.join("");
}
function renderMyCompetitors(){
  var data = (typeof MY_COMPETITORS !== "undefined" && MY_COMPETITORS) ? MY_COMPETITORS : { competitors: [] };
  var hiddenSeeded = [];
  try{ hiddenSeeded = JSON.parse(localStorage.getItem("hiddenSeededCompetitors") || "[]"); }catch(e){}
  var list = (data.competitors || []).filter(function(c){ return hiddenSeeded.indexOf(c.channel_id) === -1; });
  var dateEl = document.getElementById("myCompDate");
  if(dateEl && data.generated_at){
    var when = "";
    try{
      var d = new Date(data.generated_at);
      when = d.toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran", day: "numeric", month: "long", year: "numeric" })
        + "، ساعت " + d.toLocaleTimeString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" });
    }catch(e){ when = data.generated_at.slice(0, 10); }
    dateEl.textContent = "آخرین تحلیل: " + when + " • هر روز خودکار تازه می‌شود";
  }
  renderDailyReport(list);
  var html = list.map(function(c){
    var fresh = myCompFreshVideos(c);
    var hidden = (c.recent_videos || []).length - fresh.length;
    var faceBadge = c.faceless === false
      ? '<span class="face-badge">چهره‌محور — بنچمارک</span>'
      : (c.faceless === true ? '<span class="faceless">بدون چهره</span>' : '<span class="fbadge unk">❔ نامشخص</span>');
    var g = c.growth || {};
    var growthHTML = (g.span_hours >= 24)
      ? '<p class="growth-note">رشد در ' + faNum(Math.round(g.span_hours)) + ' ساعت گذشته: <b>' + (g.subs_delta >= 0 ? '+' : '') + faNum(fmtFull(g.subs_delta || 0)) + ' ساب</b> و <b>' + (g.total_views_delta >= 0 ? '+' : '') + faNum(fmt(g.total_views_delta || 0)) + ' بازدید کل</b>.</p>'
      : '<p class="growth-note">ردیابی رشد در حال جمع‌آوری (' + faNum(g.snapshots || 0) + ' اسنپ‌شات)؛ گزارش روزانه وقتی بازه به ۲۴ ساعت برسد می‌آید.</p>';
    var best = c.best_recent;
    var bestHTML = (best && best.age_days != null && best.age_days <= 90)
      ? '<div class="lrow" data-open="' + best.video_id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(best.title) + '">'
        + '<img src="https://i.ytimg.com/vi/' + best.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(best.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" />'
        + '<span class="lt ltr">' + esc(best.title) + '<span class="lv">بهترین ۳ ماه اخیر • ' + faNum(fmt(best.views)) + ' بازدید • ' + myCompAgeLabel(best.age_days) + '</span></span>'
        + multPill(best.multiple) + '</div>'
      : '';
    var patterns = (c.title_patterns || []).length
      ? '<p class="mycomp-sec">قالب‌های عنوانی که تکرار می‌کند</p><div class="pattern-row">'
        + c.title_patterns.map(function(p){ return '<span class="pattern-chip">' + esc(p.pattern_fa) + ' <b>×' + faNum(p.count) + '</b></span>'; }).join("") + '</div>' : '';
    var ideas = (c.ideas_fa || []).length
      ? '<p class="mycomp-sec">ایده‌های قابل برداشت</p><ul class="idea-list">'
        + c.ideas_fa.map(function(i){ return '<li>' + esc(i) + '</li>'; }).join("") + '</ul>' : '';
    var lu = (c.recent_videos || [])[0];
    return '<article class="comp-card" data-cid="' + c.channel_id + '">'
      + '<div class="mycomp-head">'
      + (c.avatar ? '<img class="mycomp-ava" src="' + esc(c.avatar) + '" alt="آواتار کانال ' + esc(c.title) + '" loading="lazy" onerror="this.style.display=\'none\'" />' : '')
      + '<div><h3 class="comp-name ltr">' + esc(c.title) + '</h3><p class="mycomp-handle">' + esc(c.handle || "") + '</p></div>'
      + faceBadge + aiChip(c)
      + '<button class="mycomp-open" type="button" data-opench="' + c.channel_id + '">باز کردن</button>'
      + '<button class="mycomp-open comp-remove" type="button" data-remove-seeded="' + c.channel_id + '" title="حذف از رقیب‌های من (فقط روی این دستگاه)">حذف</button>'
      + '</div>'
      + '<p class="chan-sub">' + faNum(fmt(c.subs)) + ' مشترک • میانه‌ی اخیر ' + faNum(fmt(c.median_recent_views))
      + (c.uploads_per_week ? ' • ' + faNum(c.uploads_per_week) + ' آپلود/هفته' : '')
      + ' • آخرین آپلود ' + myCompAgeLabel(c.last_upload_age_days) + '</p>'
      + bestHTML
      + '<details class="why"><summary>تحلیل روزانه و ویدیوهای اخیر (' + faNum(fresh.length) + ')</summary>'
      + (c.faceless === false && c.faceless_note_fa ? '<p class="spark-note">' + esc(c.faceless_note_fa) + '</p>' : '')
      + '<div class="comp-stats">'
      + '<span class="stat">بازدید کل: <b>' + faNum(fmt(c.total_views)) + '</b></span>'
      + '<span class="stat"><b>' + faNum(fmtFull(c.video_count)) + '</b> ویدیو</span>'
      + (c.views_per_sub_median != null ? '<span class="stat">بازدید/ساب میانه: <b>' + faNum(c.views_per_sub_median) + '×</b></span>' : '')
      + (c.shorts_share_recent != null ? '<span class="stat">سهم شورت‌ها: <b>' + faNum(Math.round(c.shorts_share_recent * 100)) + '٪</b></span>' : '')
      + '</div>'
      + growthHTML
      + (c.analysis_fa ? '<p class="mycomp-analysis">' + esc(c.analysis_fa) + '</p>' : '')
      + (lu ? '<p class="mycomp-sec">آخرین آپلود</p><div class="lrow" data-open="' + lu.video_id + '" role="button" tabindex="0"><img src="https://i.ytimg.com/vi/' + lu.video_id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(lu.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" /><span class="lt ltr">' + esc(lu.title) + '<span class="lv">' + faNum(fmt(lu.views)) + ' بازدید • ' + myCompAgeLabel(lu.age_days) + '</span></span></div>' : '')
      + patterns + ideas
      + '<p class="spark-note">' + faNum(fresh.length) + ' ویدیوی زیر ۳ ماه از ' + faNum((c.recent_videos || []).length) + ' ویدیوی اخیر'
      + (hidden > 0 ? ' (' + faNum(hidden) + ' قدیمی‌تر پنهان شد)' : '') + '</p>'
      + '<div class="last10">' + (fresh.slice(0, 10).map(myCompVideoRow).join("") || '<p class="spark-note">ویدیوی زیر ۳ ماه در فهرست اخیرش نیست.</p>') + '</div>'
      + '</details></article>';
  }).join("");
  document.getElementById("myCompList").innerHTML = html;
}
/* ---------- افزودن رقیب: لینک/هندل → دستور بات → تحلیل روزانه ---------- */
var pendingCompetitors = [];
function parseCompetitorInput(raw){
  /* R5 P2.9: a handle is never silently truncated/mangled — over-long or
     dirty input is rejected with the reason, not queued as another handle */
  var s = (raw || "").trim();
  if(!s) return null;
  function handleOf(tok){
    if(tok.length > 30) return { error: "هندل یوتیوب حداکثر ۳۰ حرف است و این یکی " + faNum(tok.length) + " حرف دارد — کوتاه‌شده‌اش را صف نکردم؛ هندل درست را از یوتیوب کپی کن." };
    if(tok.length < 3) return { error: "هندل یوتیوب حداقل ۳ حرف است — این یکی کوتاه‌تر از آن است." };
    return { handle: "@" + tok };
  }
  var m = s.match(/@([^\s\/?&#]+)/);
  if(m){
    if(!/^[A-Za-z0-9._-]+$/.test(m[1])) return { error: "در هندل نویسه‌ی نامعتبر هست — فقط حرف و عدد و نقطه و زیرخط و خط تیره مجاز است؛ چیزی صف نشد." };
    if(/\s/.test(s.replace(/^https?:\/\/\S+$/, ""))) return { error: "بعد از هندل متن اضافه هست — فقط خود هندل یا لینک کانال را بفرست؛ چیزی صف نشد." };
    return handleOf(m[1]);
  }
  m = s.match(/(UC[A-Za-z0-9_-]{20,})/);
  if(m) return { handle: m[1] };
  m = s.match(/youtube\.com\/(?:c|user)\/([^\s\/?&#]+)/i);
  if(m){
    if(!/^[A-Za-z0-9._-]+$/.test(m[1])) return { error: "در اسم کانالِ لینک نویسه‌ی نامعتبر هست؛ چیزی صف نشد." };
    return handleOf(m[1]);
  }
  if(/^[A-Za-z0-9._-]+$/.test(s)) return handleOf(s);
  return null;
}
function renderPendingCompetitors(){
  var box = document.getElementById("myCompPending");
  if(!box) return;
  box.innerHTML = pendingCompetitors.map(function(h, i){
    return '<div class="pending-card"><span class="ltr">' + esc(h) + '</span>'
      + '<p class="pend-note">در صف تحلیل روزانه — بعد از فرستادن دستور به بات، کارت کاملش در به‌روزرسانی بعدی پنل همین‌جا می‌آید.</p>'
      + '<button class="mini-btn danger" type="button" data-pend-remove="' + i + '">حذف از صف</button></div>';
  }).join("");
}
(function initAddCompetitor(){
  var form = document.getElementById("addCompForm");
  if(!form) return;
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var input = document.getElementById("addCompInput");
    var result = document.getElementById("addCompResult");
    var parsed = parseCompetitorInput(input.value);
    var handle = parsed && parsed.handle;
    if(parsed && parsed.error){
      result.hidden = false;
      result.classList.add("comp-err");
      result.textContent = " " + parsed.error;
      return;
    }
    if(!handle){
      result.hidden = false;
      result.classList.add("comp-err");
      result.innerHTML = " این لینک یا هندل خوانا نیست — لینک کانال را از یوتیوب کپی کن (مثل <span dir=\"ltr\">youtube.com/@channel</span>) یا فقط هندلش را بنویس (مثل <span dir=\"ltr\">@channel</span>).";
      return;
    }
    var existingC = ((typeof MY_COMPETITORS !== "undefined" && MY_COMPETITORS.competitors) || [])
      .filter(function(c){ return (c.handle || "").toLowerCase() === handle.toLowerCase() || c.channel_id === handle; })[0];
    if(existingC){
      /* R5 P0.2: a competitor the user removed (hiddenSeeded) comes back
         on re-add; never claim a card exists while it is hidden */
      var hs0 = [];
      try{ hs0 = JSON.parse(localStorage.getItem("hiddenSeededCompetitors") || "[]"); }catch(err){}
      if(hs0.indexOf(existingC.channel_id) !== -1){
        hs0 = hs0.filter(function(x){ return x !== existingC.channel_id; });
        try{ localStorage.setItem("hiddenSeededCompetitors", JSON.stringify(hs0)); }catch(err){}
        renderMyCompetitors();
        result.hidden = false;
        result.classList.remove("comp-err");
        result.innerHTML = " <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> برگشت به «رقیب‌های من» — کارتش پایین همین بخش دوباره هست و هر روز تحلیل می‌شود.";
        input.value = "";
        haptic();
        return;
      }
      result.hidden = false;
      result.classList.remove("comp-err");
      result.innerHTML = " <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> همین حالا توی «رقیب‌های من» هست و هر روز تحلیل می‌شود — کارت کاملش پایین همین بخش است.";
      return;
    }
    if(pendingCompetitors.some(function(h){ return h.toLowerCase() === handle.toLowerCase(); })){
      result.hidden = false;
      result.classList.remove("comp-err");
      result.innerHTML = " <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> همین حالا در صف رقیب‌هاست — دوباره اضافه نشد. دستور <span dir=\"ltr\">/add " + esc(handle) + "</span> را به بات تلگرام بفرست تا تحلیل روزانه‌اش شروع شود.";
      return;
    }
    pendingCompetitors.push(handle);
    renderPendingCompetitors();
    var cmd = "/add " + handle;
    result.hidden = false;
    result.innerHTML = " <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> به صف رقیب‌ها اضافه شد. برای اینکه هر روز خودکار تحلیل شود، این دستور را به بات تلگرام بفرست:"
      + '<div class="add-cmd">' + esc(cmd) + '</div>'
      + '<div class="add-actions">'
      + '<button class="small-btn gold" type="button" id="addCompCopyBtn"> کپی دستور</button>'
      + '<button class="small-btn" type="button" id="addCompBotBtn"> باز کردن بات تلگرام</button>'
      + '</div>'
      + '<p style="margin:8px 0 0">بعد از فرستادن، کارت کامل رقیب با گزارش روزانه در به‌روزرسانی بعدی پنل (هر ۳۰ دقیقه) همین‌جا ظاهر می‌شود.</p>';
    document.getElementById("addCompCopyBtn").addEventListener("click", function(){ copyText(cmd, "دستور کپی شد — توی بات پیستش کن ✓"); });
    document.getElementById("addCompBotBtn").addEventListener("click", function(){
      copyText(cmd, "دستور کپی شد — توی بات پیستش کن ✓");
      var url = "https://t.me/you1313bot";
      var tg = window.Telegram && window.Telegram.WebApp;
      if(tg && tg.openTelegramLink){ tg.openTelegramLink(url); }
      else if(tg && tg.openLink){ tg.openLink(url); }
      else{ window.open(url, "_blank", "noopener"); }
    });
    input.value = "";
    haptic();
  });
  document.addEventListener("click", function(e){
    var rb = e.target.closest ? e.target.closest("[data-remove-seeded]") : null;
    if(!rb) return;
    if(!armDelete(rb, "seeded:" + rb.getAttribute("data-remove-seeded"))) return;
    var hs = [];
    try{ hs = JSON.parse(localStorage.getItem("hiddenSeededCompetitors") || "[]"); }catch(err){}
    hs.push(rb.getAttribute("data-remove-seeded"));
    try{ localStorage.setItem("hiddenSeededCompetitors", JSON.stringify(hs)); }catch(err){}
    toast("رقیب از فهرست تو حذف شد (روی این دستگاه)");
    renderMyCompetitors();
  });
  document.getElementById("myCompPending").addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("[data-pend-remove]") : null;
    if(!b) return;
    pendingCompetitors.splice(parseInt(b.getAttribute("data-pend-remove"), 10), 1);
    renderPendingCompetitors();
  });
})();

/* ---------- comment topics ---------- */
function renderComments(){
  var html = "";
  var freshIds = {};
  (typeof VIDEOS !== "undefined" ? VIDEOS : []).forEach(function(v){ freshIds[v.id] = 1; });
  PACK.comment_topics.filter(function(ct){ return freshIds[ct.video_id]; }).forEach(function(ct){
    var chips = ct.frequent_bigrams.filter(function(b){
      var ph = String(b.phrase || "");
      if(ph.indexOf("'") !== -1) return false;
      var toks = ph.trim().split(/\s+/);
      return toks.length >= 2 && toks.every(function(t){ return t.length >= 2 && /^[A-Za-z]+$/.test(t); });
    }).map(function(b){
      return '<span class="relchip">' + esc(b.phrase) + ' <b>×' + faNum(b.count) + '</b></span>';
    }).join("");
    var tops = ct.top5_by_likes.map(function(cm){ cm.text = String(cm.text || "").replace(/&(#39|quot|amp|lt|gt);/g, function(m0, g){ return {"#39":"'", "quot":'"', "amp":"&", "lt":"<", "gt":">"}[g]; }).replace(/<br\s*\/?>/gi, " ");
      var ctext = cm.text.length > 240 ? cm.text.slice(0, 240).replace(/\s+\S*$/, "") + "…" : cm.text;
      return '<div class="comment"><span class="ca">' + esc(cm.author) + '</span>'
        + '<p class="ct">' + esc(ctext) + '</p>'
        + '<span class="cl"> ' + fmtFull(cm.likes) + ' پسند</span></div>';
    }).join("");
    html += '<article class="ct-card">'
      + '<h4><span class="ltr">' + esc(ct.label) + '</span></h4>'
      + '<p class="ct-meta">' + faNum(ct.comments_analyzed) + ' کامنت تحلیل شد • ' + faNum(ct.question_count) + ' سوال مستقیم از مخاطب‌ها — <span style="cursor:pointer;text-decoration:underline" data-open="' + ct.video_id + '">تماشای ویدیو</span></p>'
      + '<p class="kw-sec-title">عبارت‌های پرتکرار در کامنت‌ها</p><div class="tagchips">' + chips + '</div>'
      + '<p class="kw-sec-title">محبوب‌ترین کامنت‌ها</p>' + tops
      + '</article>';
  });
  document.getElementById("commentTopics").innerHTML = html;
}

/* ---------- swipe file (localStorage) ---------- */
var SWIPE_KEY = "explodedSwipeV1";
var activeFolder = "all";
function loadSwipe(){
  try{
    var s = JSON.parse(localStorage.getItem(SWIPE_KEY));
    if(s && s.folders && s.folders.length && s.items) return s;
  }catch(e){}
  return { folders:[{id:"f_default", name:"عمومی"}], items:[] };
}
var swipe = loadSwipe();
function persistSwipe(){
  try{ localStorage.setItem(SWIPE_KEY, JSON.stringify(swipe)); }catch(e){}
}
function findItem(key){
  for(var i=0;i<swipe.items.length;i++) if(swipe.items[i].key === key) return swipe.items[i];
  return null;
}
function findByVideoId(id){
  /* R4 P0.1: a channel save carries its top video id incidentally; it is
     NOT a save of that video and must never dedupe bot/video saves
     (that hid a bot item and froze the «همه» folder total). */
  for(var i=0;i<swipe.items.length;i++)
    if(swipe.items[i].id === id && swipe.items[i].kind !== "channel") return swipe.items[i];
  return null;
}
function defaultFolderId(){ return swipe.folders[0].id; }
function syncSaveButtons(){
  var btns = document.querySelectorAll("[data-save],[data-savekw]");
  for(var i=0;i<btns.length;i++){
    var b = btns[i];
    var vid = b.hasAttribute("data-save") ? b.getAttribute("data-save") : b.getAttribute("data-savekw");
    var saved = !!findByVideoId(vid) || (typeof BOT_SAVED !== "undefined" && (BOT_SAVED || []).some(function(x){ return x.video_id === vid; }));
    b.classList.toggle("saved", saved);
    b.setAttribute("aria-pressed", saved ? "true" : "false");
    if(b.querySelector("svg")) continue; /* icon form: class + aria only */
    if(b.textContent === (saved ? " ذخیره شد" : " ذخیره") || b.textContent === (saved ? " در ایده‌های من ذخیره شد" : " ذخیره در ایده‌های من")) continue;
    if(b.hasAttribute("data-save")) b.textContent = saved ? " در ایده‌های من ذخیره شد" : " ذخیره در ایده‌های من";
    else b.textContent = saved ? " ذخیره شد" : " ذخیره";
  }
  var cbtns = document.querySelectorAll("[data-savech]");
  for(var j=0;j<cbtns.length;j++){
    var cb = cbtns[j];
    var csaved = !!findItem("ch:" + cb.getAttribute("data-savech"));
    cb.classList.toggle("saved", csaved);
    cb.setAttribute("aria-pressed", csaved ? "true" : "false");
    if(!cb.querySelector("svg")) cb.textContent = csaved ? " در ایده‌های من ذخیره شد" : " ذخیره‌ی کانال";
  }
}
function toggleIdeaSave(id){
  var key = "v:" + id;
  var ex = findByVideoId(id);
  if(ex){ swipe.items = swipe.items.filter(function(x){ return x.id !== id; }); persistSwipe(); toast("از ایده‌های من حذف شد"); }
  else if(typeof BOT_SAVED !== "undefined" && (BOT_SAVED || []).some(function(x){ return x.video_id === id; })){
    toast("این ایده از تلگرام ذخیره شده؛ برای حذفش در بات دستور /saved را بزن"); return;
  }
  else{
    var v = null;
    for(var i=0;i<VIDEOS.length;i++) if(VIDEOS[i].id === id) v = VIDEOS[i];
    if(!v){ /* R3: live/radar bookmarks resolve from their payload rows */
      var rows = ((typeof LIVE!=="undefined"&&LIVE.discoveries)||[])
        .concat((typeof LIVE!=="undefined"&&LIVE.strong_new_finds)||[])
        .concat((typeof RADAR!=="undefined"&&RADAR.velocity_leaders)||[]);
      for(var j=0;j<rows.length;j++) if(rows[j].video_id === id){
        var r = rows[j];
        v = { title:r.title, channel:r.channel, views:r.views_now, subs:subsOf(r),
              mult:r.multiple, vps:r.views_to_subs,
              why:cleanLabel(r.rep_label_fa||""), remake:"" };
        break;
      }
    }
    if(!v) return;
    swipe.items.push({ key:key, id:id, title:v.title, channel:v.channel, views:v.views, subs:v.subs,
      mult:(v.mult!=null?multFmt(v.mult).replace("×",""):null), vps:v.vps, why:v.why, remake:v.remake, folder:defaultFolderId() });
    persistSwipe(); toast("به ایده‌های من اضافه شد "); haptic();
  }
  syncSaveButtons(); renderSaved();
}
function toggleKwSave(btn){
  var id = btn.getAttribute("data-savekw");
  var key = "kw:" + id;
  var ex = findByVideoId(id);
  if(ex){ swipe.items = swipe.items.filter(function(x){ return x.id !== id; }); persistSwipe(); toast("از ایده‌های من حذف شد"); }
  else{
    swipe.items.push({ key:key, id:id, title:btn.getAttribute("data-kwtitle"), channel:btn.getAttribute("data-kwchannel"),
      views:parseInt(btn.getAttribute("data-kwviews"),10), subs:parseInt(btn.getAttribute("data-kwsubs"),10),
      mult:null, vps:parseFloat(btn.getAttribute("data-kwvps")), why:"", remake:"", folder:defaultFolderId() });
    persistSwipe(); toast("به ایده‌های من اضافه شد "); haptic();
  }
  syncSaveButtons(); renderSaved();
}
document.addEventListener("click", function(e){
  var t = e.target.closest ? e.target : null;
  if(!t || !t.closest) return;
  var sc = t.closest("[data-savech]");
  if(sc){ toggleChannelSave(sc.getAttribute("data-savech")); return; }
  var sb = t.closest("[data-save]");
  if(sb){ toggleIdeaSave(sb.getAttribute("data-save")); return; }
  var kb = t.closest("[data-savekw]");
  if(kb){ toggleKwSave(kb); return; }
  var tg = t.closest("[data-tag]");
  if(tg){ copyText(tg.getAttribute("data-tag"), "تگ کپی شد ✓"); return; }
});
/* idea grid re-renders often; keep star states in sync */
if(window.MutationObserver){
  var mo = new MutationObserver(function(){ syncSaveButtons(); });
  mo.observe(document.getElementById("grid"), { childList:true });
  var chanEl = document.getElementById("chanList");
  if(chanEl) mo.observe(chanEl, { childList:true });
}

function renderBotSaved(){
  var box = document.getElementById("botSavedSection");
  if(!box) return;
  /* P0.5 folder honesty: bot items belong to «همه» only, never leak
     into a named folder (عمومی (۰) must show its empty state alone) */
  if(activeFolder !== "all"){ box.innerHTML = ""; return; }
  var bot = (typeof BOT_SAVED !== "undefined" && BOT_SAVED) ? BOT_SAVED : [];
  var items = bot.filter(function(x){ return !findByVideoId(x.video_id); });
  if(!items.length){ box.innerHTML = ""; return; }
  box.innerHTML = '<h3 style="margin:18px 0 10px"> ذخیره‌شده از تلگرام</h3>'
    + '<p class="spark-note" style="margin:0 0 10px">ایده‌هایی که با دکمه‌ی ذخیره‌ی بات تلگرام نگه داشته‌ای؛ برای حذف هر کدام در بات دستور <span dir="ltr">/saved</span> را بزن.</p>'
    + '<div class="saved-list">' + items.map(function(it){
      return '<article class="saved-item">'
        + '<img src="' + esc(it.thumbnail || ("https://i.ytimg.com/vi/" + it.video_id + "/mqdefault.jpg")) + '" alt="تامبنیل: ' + esc(it.title) + '" loading="lazy" data-open="' + it.video_id + '" onerror="thumbErr(this)" />'
        + '<div class="s-body"><p class="s-title" data-open="' + it.video_id + '">' + esc(it.title) + '</p>'
        + '<p class="s-meta">' + bdi(it.channel) + (it.views != null ? ' • ' + faNum(fmtFull(it.views)) + ' بازدید' : '') + (it.saved_rel_fa ? ' • ذخیره‌شده ' + esc(it.saved_rel_fa) : '') + '</p>'
        + '<div class="s-actions"><button class="mini-btn" type="button" data-bot-unsave="' + it.video_id + '"> ذخیره‌شده از تلگرام</button></div>'
        + '</div></article>';
    }).join("") + '</div>';
}
document.addEventListener("click", function(e){
  var b = e.target.closest ? e.target.closest("[data-bot-unsave]") : null;
  if(b) toast("برای حذف این ذخیره در بات تلگرام دستور /saved را بزن");
});
function renderSaved(){
  /* folder chips */
  var fb = document.getElementById("folderBar");
  var botN = ((typeof BOT_SAVED !== "undefined" && BOT_SAVED) || []).filter(function(x){ return !findByVideoId(x.video_id); }).length;
  var html = '<button class="fchip" type="button" data-folder="all" aria-pressed="' + (activeFolder === "all") + '">همه (' + faNum(swipe.items.length + botN) + ')</button>';
  swipe.folders.forEach(function(f){
    var n = swipe.items.filter(function(x){ return x.folder === f.id; }).length;
    html += '<button class="fchip" type="button" data-folder="' + f.id + '" aria-pressed="' + (activeFolder === f.id) + '">' + esc(f.name) + ' (' + faNum(n) + ')</button>';
  });
  fb.innerHTML = html;
  var manage = document.getElementById("folderManage");
  var activeF = null;
  swipe.folders.forEach(function(f){ if(f.id === activeFolder) activeF = f; });
  if(activeF){
    manage.style.display = "flex";
    document.getElementById("renameFolderInput").value = activeF.name;
    var _dfb = document.getElementById("deleteFolderBtn");
    _dfb.style.display = swipe.folders.length > 1 ? "" : "none";
    /* R5 P0.1: label/class always mirror THIS folder's arm state */
    var _armed = typeof _delArm !== "undefined" && _delArm && _delArm["folder:" + activeFolder];
    _dfb.textContent = _armed ? "مطمئنی؟ دوباره بزن" : "حذف پوشه";
    _dfb.classList.toggle("armed", !!_armed);
  } else manage.style.display = "none";
  /* items */
  var items = swipe.items.filter(function(x){ return activeFolder === "all" || x.folder === activeFolder; });
  var list = document.getElementById("savedList");
  var se = document.getElementById("savedEmpty");
  if(activeFolder === "all" && !swipe.items.length && botN){
    se.style.display = "none";
  }else if(!items.length){
    se.style.display = "block";
    se.innerHTML = esSaved(activeF ? activeF.name : null);
  }else se.style.display = "none";
  list.innerHTML = items.map(function(it){
    var opts = swipe.folders.map(function(f){
      return '<option value="' + f.id + '"' + (it.folder === f.id ? " selected" : "") + '>' + esc(f.name) + '</option>';
    }).join("");
    var meta = [];
    if(it.channel) meta.push(esc(it.channel));
    if(it.views != null) meta.push(faNum(fmt(it.views)) + " بازدید");
    if(it.mult != null) meta.push(faNum(it.mult) + "× ضریب انفجار");
    return '<article class="saved-item">'
      + '<img src="https://i.ytimg.com/vi/' + it.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(it.title) + '" loading="lazy" data-open="' + it.id + '" onerror="this.style.visibility=\'hidden\'" />'
      + '<div class="s-body"><p class="s-title" data-open="' + it.id + '">' + esc(it.title) + '</p>'
      + '<p class="s-meta">' + meta.join(" • ") + '</p>'
      + '<div class="s-actions">'
      + '<select data-move="' + esc(it.key) + '" aria-label="پوشه‌ی این ایده">' + opts + '</select>'
      
      + '<button class="mini-btn danger' + (_delArm["item:" + it.key] ? ' armed' : '') + '" type="button" data-unsave="' + esc(it.key) + '">' + (_delArm["item:" + it.key] ? 'مطمئنی؟ دوباره بزن' : 'حذف') + '</button>'
      + '</div></div></article>';
  }).join("");
  renderBotSaved();
}
document.getElementById("folderBar").addEventListener("click", function(e){
  var b = e.target.closest ? e.target.closest("[data-folder]") : null;
  if(!b) return;
  disarmDeletes(); /* R5 P0.1: switching folder disarms every delete */
  activeFolder = b.getAttribute("data-folder");
  renderSaved(); haptic();
});
function folderNameTaken(name, exceptId){
  /* R5 P1.4: «همه» is the pseudo-folder — reserved on create+rename */
  if(name.trim().replace(/[\u200c\s]/g, "") === "همه") return true;
  return swipe.folders.some(function(f){ return f.id !== exceptId && f.name.trim().toLowerCase() === name.trim().toLowerCase(); });
}
document.getElementById("addFolderBtn").addEventListener("click", function(){
  var inp = document.getElementById("newFolderInput");
  var name = inp.value.trim();
  if(!name){ toast("اول اسم پوشه رو بنویس"); return; }
  if(name.length > 24){ toast("اسم پوشه حداکثر ۲۴ حرف باشد — کوتاه‌ترش کن"); return; }
  var id = "f_" + Date.now();
  if(folderNameTaken(name)){ toast(name.trim().replace(/[\u200c\s]/g, "") === "همه" ? "«همه» اسم پوشه‌ی همه‌ی ایده‌هاست — اسم دیگری انتخاب کن" : "پوشه‌ای با این اسم هست — اسم دیگری انتخاب کن"); return; }
  swipe.folders.push({ id:id, name:name });
  inp.value = ""; activeFolder = id;
  persistSwipe(); renderSaved(); toast("پوشه ساخته شد ✓"); haptic();
});
document.getElementById("renameFolderBtn").addEventListener("click", function(){
  var name = document.getElementById("renameFolderInput").value.trim();
  if(!name){ toast("اسم تازه خالیه"); return; }
  if(name.length > 24){ toast("اسم پوشه حداکثر ۲۴ حرف باشد — کوتاه‌ترش کن"); return; }
  if(folderNameTaken(name, activeFolder)){ toast(name.trim().replace(/[\u200c\s]/g, "") === "همه" ? "«همه» اسم پوشه‌ی همه‌ی ایده‌هاست — اسم دیگری انتخاب کن" : "پوشه‌ای با این اسم هست — اسم دیگری انتخاب کن"); return; }
  swipe.folders.forEach(function(f){ if(f.id === activeFolder) f.name = name; });
  persistSwipe(); renderSaved(); toast("نام پوشه عوض شد ✓");
});
var _delArm = {};
function armDelete(btn, key){
  if(_delArm[key]){ delete _delArm[key]; return true; }
  _delArm[key] = 1;
  btn.textContent = "مطمئنی؟ دوباره بزن";
  btn.classList.add("armed");
  return false;
}
function disarmDeletes(exceptKey){
  Object.keys(_delArm).forEach(function(k){ if(k !== exceptKey) delete _delArm[k]; });
  /* R5 P0.1: reset visible armed labels too, not just state */
  var dfb = document.getElementById("deleteFolderBtn");
  if(dfb && !(exceptKey && exceptKey.indexOf("folder:") === 0)){ dfb.textContent = "حذف پوشه"; dfb.classList.remove("armed"); }
  document.querySelectorAll("[data-unsave].armed").forEach(function(b){
    if(exceptKey !== "item:" + b.getAttribute("data-unsave")){ b.textContent = "حذف"; b.classList.remove("armed"); }
  });
  document.querySelectorAll("[data-remove-seeded].armed").forEach(function(b){
    if(exceptKey !== "seeded:" + b.getAttribute("data-remove-seeded")){ b.textContent = "حذف"; b.classList.remove("armed"); }
  });
}
document.getElementById("deleteFolderBtn").addEventListener("click", function(){
  if(swipe.folders.length <= 1) return;
  var target = defaultFolderId() === activeFolder ? swipe.folders[1].id : defaultFolderId();
      if(!armDelete(this, "folder:" + activeFolder)) return; /* R5 P0.1 per-folder arm */
    swipe.items.forEach(function(x){ if(x.folder === activeFolder) x.folder = target; });
  swipe.folders = swipe.folders.filter(function(f){ return f.id !== activeFolder; });
  activeFolder = "all";
  persistSwipe(); renderSaved(); toast("پوشه حذف شد؛ ایده‌هاش رفتن به پوشه‌ی دیگر");
});
document.getElementById("savedList").addEventListener("click", function(e){
  var t = e.target.closest ? e.target : null;
  if(!t || !t.closest) return;
  
  var un = t.closest("[data-unsave]");
  if(un){
    if(!armDelete(un, "item:" + un.getAttribute("data-unsave"))) return;
    swipe.items = swipe.items.filter(function(x){ return x.key !== un.getAttribute("data-unsave"); });
    persistSwipe(); renderSaved(); syncSaveButtons(); toast("حذف شد");
  }
});
document.getElementById("savedList").addEventListener("change", function(e){
  var sel = e.target.closest ? e.target.closest("[data-move]") : null;
  if(!sel) return;
  var it = findItem(sel.getAttribute("data-move"));
  if(it){ it.folder = sel.value; persistSwipe(); renderSaved(); toast("به پوشه‌ی تازه رفت ✓"); }
});
document.getElementById("exportBtn").addEventListener("click", function(){
  var blob = new Blob([JSON.stringify(swipe, null, 2)], { type:"application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "exploded-ideas-swipe.json";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  toast("فایل ایده‌ها دانلود شد ");
});
document.getElementById("importBtn").addEventListener("click", function(){
  document.getElementById("importFile").click();
});
document.getElementById("importFile").addEventListener("change", function(e){
  var file = e.target.files && e.target.files[0];
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    try{
      var data = JSON.parse(reader.result);
      if(!data || !Array.isArray(data.folders) || !Array.isArray(data.items) || !data.folders.length) throw new Error("bad");
      data.items = data.items.filter(function(it){ return it && typeof it.id === "string" && typeof it.title === "string"; });
      data.folders = data.folders.filter(function(f){ return f && typeof f.name === "string"; }).map(function(f, i){
        var nm = f.name.trim().replace(/[\u200c\s]/g, "") === "همه" ? "همه‌ی واردشده" : f.name; /* R5 P1.4 */
        return { id: "f_imp_" + i + "_" + Date.now(), name: nm };
      });
      if(!data.folders.length) throw new Error("bad");
      data.items.forEach(function(it){ it.key = typeof it.key === "string" ? it.key : "v:" + it.id; it.folder = data.folders[0].id; });
      if(!window.confirm) {}
      swipe = data; activeFolder = "all";
      persistSwipe(); renderSaved(); syncSaveButtons();
      toast("ایده‌ها وارد شدن ✓");
    }catch(err){ toast("این فایل درست نیست "); }
    e.target.value = "";
  };
  reader.readAsText(file);
});

/* ---------- SEO checklist ---------- */
function seoNorm(s){
  return String(s || "").replace(/[\u200c\u200f\u200e]/g, " ").replace(/ه ی /g, "ه ").replace(/[۰-۹]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/\s+/g, " ").trim().toLowerCase();
}
function seoDigits(s){
  return String(s || "").replace(/[۰-۹]/g, function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); });
}
function seoCompact(s){ return seoNorm(s).replace(/\s+/g, ""); }
function seoEvaluate(){
  var kw = seoNorm(document.getElementById("seoKeyword").value);
  var title = document.getElementById("seoTitle").value;
  var desc = document.getElementById("seoDesc").value;
  var tagsRaw = document.getElementById("seoTags").value;
  var tags = tagsRaw.split(/[,،]/).map(function(s){ return s.trim().toLowerCase(); }).filter(function(s){ return s; });
  var tl = seoNorm(title);
  var kwInTitle = kw && (tl.indexOf(kw) !== -1 || seoCompact(tl).indexOf(seoCompact(kw)) !== -1);
  var kwFront = kw && ((tl.indexOf(kw) !== -1 && tl.indexOf(kw) < 30) || (seoCompact(tl).indexOf(seoCompact(kw)) !== -1 && seoCompact(tl).indexOf(seoCompact(kw)) < 30));
  var titleLenOk = title.length >= 30 && title.length <= 60;
  var hasNumOrBracket = /[0-9]/.test(seoNorm(title)) || /[\[\(\{]/.test(title);
  var descLenOk = desc.length >= 200;
  var kwInDesc = kw && seoNorm(desc).indexOf(kw) !== -1;
  var hasLink = /https?:\/\//.test(desc) || /\b[\w-]+\.(com|net|org|io|ir|co|me|tv|gg|link)(\/[\w@\-\.\/]*)?/.test(desc);
  var hasTs = /(?:^|[\s\u200c\u200f\u200e])\d{1,2}:\d{2}(?::\d{2})?\b/.test(seoDigits(desc).replace(/[\u200c\u200f\u200e]/g, " "));
  var tagCountOk = tags.length >= 5 && tags.length <= 15;
  var kwInTags = kw && tags.map(seoNorm).indexOf(kw) !== -1;
  var checks = [
    { ok:!!kwInTitle, pts:15, label:"کلمه‌ی کلیدی در عنوان هست", why:"عنوان مهم‌ترین سیگنال جستجوست؛ بدون کلمه‌ی کلیدی، یوتیوب موضوع ویدیو را دیر می‌فهمد." },
    { ok:!!kwFront, pts:10, label:"کلمه‌ی کلیدی در ابتدای عنوان (۳۰ کاراکتر اول)", why:"در نتایج موبایل عنوان بریده می‌شود؛ کلمه‌ی کلیدیِ اولِ عنوان هم دیده می‌شود هم وزن بیشتری دارد." },
    { ok:titleLenOk, pts:15, label:"طول عنوان بین ۳۰ تا ۶۰ کاراکتر (الان: " + faNum(title.length) + ")", why:"کوتاه‌تر یعنی مبهم، بلندتر یعنی در موبایل بریده و ناخوانا." },
    { ok:hasNumOrBracket, pts:10, label:"عدد یا [براکت] در عنوان (پاداش کلیک)", why:"عدد و براکت در فید چشم را می‌گیرند و نرخ کلیک را بالا می‌برند." },
    { ok:descLenOk, pts:15, label:"توضیحات حداقل ۲۰۰ کاراکتر (الان: " + faNum(desc.length) + ")", why:"توضیحات بلندتر = کلمات و زمینه‌ی بیشتر برای الگوریتم و جستجو." },
    { ok:!!kwInDesc, pts:10, label:"کلمه‌ی کلیدی در توضیحات", why:"تکرار طبیعی کلمه‌ی کلیدی در توضیحات، تطابق موضوعی را تقویت می‌کند." },
    { ok:hasLink, pts:5, label:"لینک در توضیحات", why:"لینک به ویدیوهای دیگر یا شبکه‌های اجتماعی، بیننده را در اکوسیستم تو نگه می‌دارد." },
    { ok:hasTs, pts:5, label:"تایم‌استمپ / فصل‌بندی در توضیحات", why:"فصل‌ها (مثل 00:00) هم تجربه‌ی بیننده‌اند هم در جستجوی گوگل نمایش داده می‌شوند." },
    { ok:tagCountOk, pts:10, label:"بین ۵ تا ۱۵ تگ (الان: " + faNum(tags.length) + ")", why:"کمتر از ۵ یعنی سیگنال کم؛ بیشتر از ۱۵ یعنی رقیق و بی‌اثر." },
    { ok:!!kwInTags, pts:5, label:"کلمه‌ی کلیدی بین تگ‌ها", why:"تگِ دقیقِ کلمه‌ی کلیدی به یوتیوب در غلط‌های املایی و جستجوهای نزدیک کمک می‌کند." }
  ];
  var untouched = !kw && !title.trim() && !desc.trim() && !tags.length;
  if(untouched){
    document.getElementById("seoNum").textContent = "—";
    document.getElementById("seoBar").style.width = "0";
    document.getElementById("seoChecks").innerHTML = '<li class="fail"><span class="ck">•</span><span>عنوان و کلمه‌ی کلیدی ویدیوت را بنویس تا نمره بگیری — هر مورد پایین جداگانه امتیاز دارد و دلیلش نوشته می‌شود.</span></li>';
    return;
  }
  var score = 0;
  checks.forEach(function(c){ if(c.ok) score += c.pts; });
  var num = document.getElementById("seoNum");
  num.textContent = faNum(score);
  num.style.color = score >= 70 ? "#10B981" : (score >= 40 ? "#F59E0B" : "#EF4444");
  var bar = document.getElementById("seoBar");
  bar.style.width = score + "%";
  bar.style.background = score >= 70 ? "#10B981" : (score >= 40 ? "#F59E0B" : "#EF4444");
  document.getElementById("seoChecks").innerHTML = checks.map(function(c){
    return '<li class="' + (c.ok ? "pass" : "fail") + '"><span class="ck">' + (c.ok ? "✓" : "") + '</span>'
      + '<span>' + esc(c.label) + '<span class="why-t">' + esc(c.why) + '</span></span>'
      + '<span class="pts">' + faNum(c.pts) + ' امتیاز</span></li>';
  }).join("");
}
["seoKeyword","seoTitle","seoDesc","seoTags"].forEach(function(id){
  document.getElementById(id).addEventListener("input", seoEvaluate);
});

/* ---------- thumbnail previewer ---------- */
var thumbDataUrl = null;
function renderMock(){
  var title = document.getElementById("thumbTitle").value.trim() || "عنوان ویدیوی تو اینجا می‌آید";
  var ch = document.getElementById("thumbChannel").value.trim() || "کانال تو";
  document.getElementById("mockHomeTitle").textContent = title;
  document.getElementById("mockSearchTitle").textContent = title;
  document.getElementById("mockHomeCh").textContent = ch;
  document.getElementById("mockSearchCh").textContent = ch;
  var imgHTML = thumbDataUrl
    ? '<img src="' + thumbDataUrl + '" alt="پیش‌نمایش تامبنیل تو" />'
    : '<div class="noimg-ph">عکس تامبنیل را انتخاب کن</div>';
  document.getElementById("mockHomeImg").innerHTML = imgHTML;
  document.getElementById("mockSearchImg").innerHTML = thumbDataUrl ? imgHTML : '<div class="noimg-ph">تامبنیل</div>';
}
document.getElementById("thumbFile").addEventListener("change", function(e){
  var file = e.target.files && e.target.files[0];
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(){ thumbDataUrl = reader.result; renderMock(); toast("تامبنیل بارگذاری شد — فقط روی همین دستگاه"); };
  reader.readAsDataURL(file);
});
document.getElementById("thumbTitle").addEventListener("input", renderMock);
document.getElementById("thumbChannel").addEventListener("input", renderMock);
function setMockMode(dark){
  var m = document.getElementById("thumbMock");
  m.classList.toggle("dark", dark);
  m.classList.toggle("light", !dark);
  document.getElementById("mockDarkBtn").setAttribute("aria-pressed", dark ? "true" : "false");
  document.getElementById("mockLightBtn").setAttribute("aria-pressed", dark ? "false" : "true");
  haptic();
}
document.getElementById("mockDarkBtn").addEventListener("click", function(){ setMockMode(true); });
document.getElementById("mockLightBtn").addEventListener("click", function(){ setMockMode(false); });


/* ---------- exploded channels view ---------- */
var chState = { facelessOnly:true, maxAge:365, minSpd:0, minRep:0, sort:"bp" };
/* ===== قانون سخت زیر ۳ ماه برای ویدیوهای روی کارت کانال‌ها — بدون هیچ استنباطی =====
   نقشه‌ی تاریخ انتشار از همه‌ی منابع تاریخ‌دار پنل ساخته می‌شود (ایده‌ها، رقبا، کلمات کلیدی، دیتاسنتر زنده).
   ویدیو فقط وقتی تازه حساب می‌شود که تاریخ انتشار خودش به‌طور صریح معلوم و از ۹۰ روز اخیر به بعد باشد
   (یا برای یافته‌های زنده، age_hours خودش صریحاً ثبت شده و کمتر از ۲۱۶۰ باشد).
   ویدیوی بدون تاریخ انتشار همیشه حذف می‌شود؛ سن کانال هرگز جای تاریخ انتشار ویدیو را نمی‌گیرد. */
var PUBMAP = window.__DATA__.PUBMAP;
(function buildPubMap(){
  try{
    (typeof VIDEOS !== "undefined" ? VIDEOS : []).forEach(function(v){ if(v.pub) PUBMAP[v.id] = v.pub; });
    (PACK.competitors || []).forEach(function(c){ (c.last10 || []).forEach(function(v){ if(v.published_at) PUBMAP[v.video_id] = v.published_at.slice(0,10); }); });
    (PACK.keywords || []).forEach(function(k){ (k.top3 || []).forEach(function(v){ if(v.published_at) PUBMAP[v.video_id] = v.published_at.slice(0,10); }); });
    if(typeof LIVE !== "undefined" && LIVE.discoveries){
      var gen = new Date(LIVE.generated_at);
      LIVE.discoveries.forEach(function(d){
        if(d.age_hours == null || d.age_hours >= 2160) return;
        var dt = new Date(gen.getTime() - d.age_hours * 3600000);
        PUBMAP[d.video_id] = dt.toISOString().slice(0,10);
      });
    }
    if(typeof CHANNELS !== "undefined" && CHANNELS){
      [CHANNELS.truly || [], CHANNELS.sustained || []].forEach(function(arr){
        arr.forEach(function(c){
          if(c.top && c.top.id && c.top.pub) PUBMAP[c.top.id] = c.top.pub;
          (c.last10 || []).forEach(function(v){ if(v.id && v.pub) PUBMAP[v.id] = v.pub; });
        });
      });
    }
    [(typeof NICHES !== "undefined" ? NICHES : []), (typeof NICHES_PENDING !== "undefined" ? NICHES_PENDING : [])].forEach(function(arr){
      arr.forEach(function(n){
        (n.top3_videos || []).forEach(function(v){
          if(v.id && v.age_days != null && typeof SCAN_DATE !== "undefined"){
            PUBMAP[v.id] = new Date(SCAN_DATE.getTime() - v.age_days * 86400000).toISOString().slice(0,10);
          }
        });
      });
    });
  }catch(e){}
})();
var CH_CUTOFF = (typeof FRESH_CUTOFF !== "undefined" && FRESH_CUTOFF) ? FRESH_CUTOFF : new Date(Date.now() - 90*86400000).toISOString().slice(0,10);
function videoFresh(id, pub){
  var d = pub || PUBMAP[id];
  if(!d) return false;
  return d >= CH_CUTOFF;
}
function freshChannelVideos(c){
  return (c.last10 || []).filter(function(v){ return videoFresh(v.id, v.pub); });
}
function freshTopFor(c, freshRows){
  var top = c.top || {};
  if(top.id && videoFresh(top.id, top.pub)) return { top:top, replaced:false };
  var best = null;
  (freshRows || []).forEach(function(v){ if(!best || v.v > best.v) best = v; });
  if(best) return { top:{ id:best.id, t:best.t, v:best.v, m:best.m, pub:best.pub, dur:best.dur }, replaced:true };
  return { top:null, replaced:true };
}
function scoreCls(sc){ return sc >= 70 ? "g" : (sc >= 55 ? "y" : "r"); }
function facelessBadge(c){
  if(c.faceless === true) return '<span class="fbadge ok">بدون چهره ✓</span>';
  if(c.faceless === false) return '<span class="fbadge face">چهره‌محور</span>';
  return '<span class="fbadge unk">بررسی نشده</span>';
}
function gradeOf(score){
  if(score >= 80) return ["افسانه‌ای","g70"];
  if(score >= 65) return ["خیلی خوب","g55"];
  if(score >= 50) return ["خوب","g40"];
  return ["متوسط","g0"];
}
function chanMeta(c){
  return [c.cat || "کانال ترکیده", c.style || "ویدیو"];
}
function shortDesc(c){
  var t = (c.why || c.remake || "").trim();
  if(!t) return "";
  if(t.length <= 90) return t;
  var cut = t.slice(0, 90);
  var sp = Math.max(cut.lastIndexOf("؛"), cut.lastIndexOf(" "));
  return cut.slice(0, sp > 40 ? sp : 90) + "…";
}
function enCompact(n){
  if(n == null) return "";
  if(n >= 1e6) return (Math.round(n / 1e5) / 10).toString().replace(/\.0$/, "") + "M";
  if(n >= 1e3) return (Math.round(n / 1e2) / 10).toString().replace(/\.0$/, "") + "K";
  return "" + n;
}
function agoEn(d){
  if(d == null) return "";
  if(d <= 0) return "today";
  if(d === 1) return "1 day ago";
  if(d < 7) return d + " days ago";
  if(d < 30){ var w = Math.floor(d / 7); return w === 1 ? "1 week ago" : w + " weeks ago"; }
  if(d < 365){ var mo = Math.max(1, Math.floor(d / 30.44)); return mo === 1 ? "1 month ago" : mo + " months ago"; }
  var y = Math.floor(d / 365); return y === 1 ? "1 year ago" : y + " years ago";
}
/* هدر روشنِ شبیه اسکرین‌شات صفحه‌ی کانال یوتیوب — کامپوننت مشترک کارت کانال و نیچ */
function shotHeaderHTML(vm, rank){
  var initial = esc((vm.name || "?").charAt(0).toUpperCase());
  var ava = vm.avatar
    ? '<img class="yt-ava" src="' + esc(vm.avatar) + '" alt="آواتار کانال ' + esc(vm.name) + '" loading="lazy" onerror="this.outerHTML=\'<span class=yt-ava-fb>' + initial + '</span>\'" />'
    : '<span class="yt-ava-fb">' + initial + '</span>';
  var metaBits = [];
  if(vm.handle) metaBits.push(esc(vm.handle));
  if(vm.subs != null) metaBits.push(faNum(fmt(vm.subs)) + " مشترک");
  if(vm.vcount != null) metaBits.push(faNum(vm.vcount) + " ویدیو");
  var vidsHTML = "";
  for(var i = 0; i < 3; i++){
    var v = (vm.videos || [])[i];
    if(v){
      /* P1.3: thumb + views only; titles live in the sheet */
      vidsHTML += '<div class="yt-vid' + (v.dur && v.dur <= 180 ? ' short' : '') + '" data-open="' + v.id + '" role="button" tabindex="0" title="' + esc(v.title || "") + '">'
        + '<div class="th"><img src="https://i.ytimg.com/vi/' + v.id + '/' + (v.dur && v.dur > 180 ? 'hqdefault' : 'mqdefault') + '.jpg" alt="تامبنیل: ' + esc(v.title || "") + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
        + (v.dur ? '<span class="dur">' + durFmt(v.dur) + '</span>' : '') + '</div>'
        + '<p class="vm">' + faNum(fmt(v.views || 0)) + ' بازدید' + (v.ageDays != null ? ' • ' + faNum(Math.round(v.ageDays)) + ' روز پیش' : '') + '</p></div>';
    }
  }
  return '<div class="yt-shot">'
    + '<div class="yt-head">' + ava + '<div class="yt-hinfo"><p class="yt-name ltr">' + esc(String(vm.name || "").trim()) + '</p>'
    + (metaBits.length ? '<p class="yt-meta">' + metaBits.join(" • ") + '</p>' : '')
    + '</div>'
    + '<span class="yt-rank" dir="ltr">#' + faNum(rank || 0) + '</span>'
    + (vm.saveCid ? '<button class="chan-save" type="button" data-savech="' + vm.saveCid + '" aria-pressed="false" aria-label="ذخیره‌ی کانال">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>' : '')
    + '</div>'
    + (vidsHTML ? '<div class="yt-vids" style="grid-template-columns:repeat(' + Math.max(1, Math.min(3, (vm.videos || []).length)) + ',1fr)">' + vidsHTML + '</div>' : '')
    + '</div>';
}
function bpBoxHTML(c){
  if(c.bp_score == null) return "";
  return '<div class="bp-box"><div class="bp-head"><span>احتمال انفجار بعدی</span>'
    + '<span class="bp-val">' + faNum(c.bp_score) + '٪ • ' + esc(c.bp_label_fa || "") + '</span>'
    + (c.rep_label_fa ? '<span class="rep-chip">' + esc(cleanLabel(c.rep_label_fa)) + '</span>' : '')
    + '</div><div class="bp-bar" role="img" aria-label="احتمال انفجار بعدی ' + faNum(c.bp_score) + ' درصد"><i style="width:' + Math.max(0, Math.min(100, c.bp_score)) + '%"></i></div></div>';
}
function chanCardHTML(c, sustained, rank){
  var freshRows = freshChannelVideos(c);
  var ft = freshTopFor(c, freshRows);
  var top = ft.top;
  var shotSeen = {}, shotCand = [];
  if(top) shotCand.push({ id:top.id, t:top.t, v:top.v, pub:top.pub, dur:top.dur });
  freshRows.forEach(function(v){ shotCand.push(v); });
  var shotVids = [];
  shotCand.forEach(function(v){ if(v.id && !shotSeen[v.id]){ shotSeen[v.id] = 1; shotVids.push(v); } });
  shotVids.sort(function(a,b){ return (b.v || 0) - (a.v || 0); });
  shotVids = shotVids.slice(0, 3).map(function(v){
    return { id:v.id, title:v.t, views:v.v,
      ageDays: v.pub ? Math.max(0, Math.round((Date.now() - new Date(v.pub + "T00:00:00Z")) / 86400000)) : null,
      dur: v.dur || (typeof DURATIONS !== "undefined" ? DURATIONS[v.id] : null) };
  });
  var shotVM = { name:c.name, cid:c.cid, saveCid:c.cid, avatar:c.avatar, handle:c.handle || null, subs:subsOf(c), vcount:(c.vcount != null ? c.vcount : null), videos:shotVids };
  var meta = chanMeta(c);
  var grade = gradeOf(c.score || 0);
  var desc = shortDesc(c);
  var rows = freshRows.map(function(v){
    return '<div class="lrow" data-open="' + v.id + '" role="button" tabindex="0" title="' + esc(v.t) + '">'
      + '<img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.t) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" />'
      + '<span class="lt ltr">' + esc(v.t) + '<span class="lv">' + faNum(fmt(v.v)) + ' بازدید</span></span>'
      + multPill(v.m) + '</div>';
  }).join("");
  var topHTML;
  if(top){
    topHTML = '<div class="topvid">'
      + '<img src="https://i.ytimg.com/vi/' + top.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(top.t || "") + '" loading="lazy" data-open="' + top.id + '" onerror="this.style.visibility=\'hidden\'" />'
      + '<div><p class="tv-t ltr" data-open="' + top.id + '">' + esc(top.t || "") + '</p>'
      + '<p class="tv-m">بهترین ویدیوی ۳ ماه اخیر • ' + viewsLine(top.v || 0, top.pub) + '</p>' + multPill(top.m) + '</div></div>';
  }else{
    topHTML = '<p class="tv-m">ویدیوی زیر ۳ ماهِ قابل‌اثباتی در داده‌ی این اسکن برای این کانال نیست.</p>';
  }
  var evid = '<div class="evid">'
    + '<span class="stat">ساب در روز: <b>' + faNum(Math.round(c.spd)) + '</b></span>'
    + '<span class="stat">تکرار انفجار: <b>' + faNum(c.rep) + ' از ' + faNum(c.repOf) + '</b></span>'
    + '<span class="stat">میانه‌ی بازدید: <b>' + faNum(fmt(c.median || 0)) + '</b></span>'
    + '<span class="stat">ویدیوی تازه: <b>' + faNum(freshRows.length) + ' از ' + faNum((c.last10 || []).length) + '</b></span>'
    + (c.bp_score != null ? '<span class="stat">مدرک احتمال: <b>' + faNum(c.bp_hits) + ' از ' + faNum(c.repOf != null ? c.repOf : 10) + '</b> بالای ۵ برابر میانه</span>' : '')
    + '</div>';
  return '<article class="chan-card" id="chan-' + c.cid + '" data-cid="' + c.cid + '">'
    + shotHeaderHTML(shotVM, rank)
    + '<div class="chan-main">'
    + '<p class="chan-sub">' + (effAgeOf(c) != null ? 'سن مؤثر ' + faNum(Math.round(effAgeOf(c))) + ' روز • ' : '') + faNum(Math.round(c.spd)) + ' ساب در روز'
    + (sustained ? ' • ترکیده و تثبیت‌شده' : '') + '</p>'
    /* P1.3 visible chips <= 3: grade + faceless + AI; labels in details */
    + '<div class="tagchips-row">'
    + '<span class="gchip ' + grade[1] + '" title="امتیاز کانال">' + grade[0] + ' • ' + faNum(c.score) + '</span>'
    + facelessBadge(c) + aiChip(c)
    + '</div>'
    + bpBoxHTML(c)
    + '<details class="why"><summary>مدرک انفجار و ویدیوهای ۳ ماه اخیر</summary>'
    + '<div class="tagchips-row"><span class="nchip">' + esc(meta[0]) + '</span><span class="nchip">' + esc(meta[1]) + '</span></div>'
    + timChanHTML(c.cid)
    + evid + topHTML
    + (freshRows.length ? '<div class="mini10">' + rows + '</div>' : '')
    + (c.verdict_note_fa ? '<p class="verdict-note">' + esc(c.verdict_note_fa) + '</p>' : '')
    + (c.faceless_note_fa ? '<p class="verdict-note">' + esc(c.faceless_note_fa) + '</p>' : '')
    + (c.ai_labeled && c.ai_note_fa ? '<p class="ai-note">' + esc(c.ai_note_fa) + '</p>' : '')
    + (c.why ? '<p><b>چرا ترکیده؟</b> ' + esc(c.why) + '</p>' : '')
    + (c.remake ? '<p class="remake"><b>زاویه‌ی بازسازی:</b> ' + esc(c.remake) + '</p>' : '')
    + '</details>'
    + '<div class="chan-foot"><span class="sheet-hint">برای جزئیات روی کارت بزن</span>'
    + '<button class="chan-open" type="button" data-opench="' + c.cid + '">باز کردن کانال</button></div>'
    + '</div></article>';
}

function renderChannels(){
  var list = CHANNELS.truly.filter(function(c){
    if(chState.facelessOnly && c.faceless !== true) return false;
    if(c.age > chState.maxAge) return false;
    if(c.spd < chState.minSpd) return false;
    if(c.rep < chState.minRep) return false;
    return true;
  });
  list.sort(function(a,b){
    if(chState.sort === "bp") return (b.bp_score || 0) - (a.bp_score || 0);
    /* کانال‌های بدون ویدیوی تازه همیشه زیر کانال‌های دارای ویدیوی تازه می‌نشینند */
    var fa = freshTopFor(a, freshChannelVideos(a)).top || freshChannelVideos(a).length ? 0 : 1;
    var fb = freshTopFor(b, freshChannelVideos(b)).top || freshChannelVideos(b).length ? 0 : 1;
    if(fa !== fb) return fa - fb;
    if(chState.sort === "spd") return b.spd - a.spd;
    if(chState.sort === "mult") return ((b.top && b.top.m) || 0) - ((a.top && a.top.m) || 0);
    if(chState.sort === "young") return a.age - b.age;
    return b.score - a.score;
  });
  document.getElementById("chanList").innerHTML = list.map(function(c, i){ return chanCardHTML(c, false, i + 1); }).join("");
  document.getElementById("chanEmpty").style.display = list.length ? "none" : "block";
  if(!list.length){
    /* R5 P1.3: name the filter(s) actually causing the empty state —
       a filter is a cause if relaxing it alone brings channels back */
    var _pass = function(c, skip){
      if(skip !== "faceless" && chState.facelessOnly && c.faceless !== true) return false;
      if(skip !== "age" && c.age > chState.maxAge) return false;
      if(skip !== "spd" && c.spd < chState.minSpd) return false;
      if(skip !== "rep" && c.rep < chState.minRep) return false;
      return true;
    };
    var _names = { faceless: "«فقط بدون چهره»", age: "حداکثر سن " + faNum(chState.maxAge) + " روز",
      spd: "حداقل " + faNum(chState.minSpd) + " ساب در روز", rep: "تکرار انفجار حداقل " + faNum(chState.minRep) };
    var _active = [];
    if(chState.facelessOnly) _active.push("faceless");
    if(chState.maxAge < 1000) _active.push("age");
    if(chState.minSpd > 0) _active.push("spd");
    if(chState.minRep > 0) _active.push("rep");
    var _causes = _active.filter(function(k){
      return CHANNELS.truly.some(function(c){ return _pass(c, k); });
    });
    var _shown = (_causes.length ? _causes : _active).map(function(k){ return _names[k]; });
    document.getElementById("chanEmpty").innerHTML = emptyState('filter', 'با این فیلترها کانالی نیست',
      _shown.length ? ("علت خالی بودن: فیلتر " + _shown.join(" و ") + " — همان را شل کن یا همه‌ی فیلترها را حذف کن.")
        : "با این فیلترها کانال ترکیده‌ای نیست — فیلترها را حذف کن تا همه بیایند.",
      'حذف فیلترها', 'clear-chan');
  }

  var sustFiltered = CHANNELS.sustained.filter(function(c){
    if(chState.facelessOnly && c.faceless !== true) return false;
    if(c.age > chState.maxAge) return false;
    if(c.spd < chState.minSpd) return false;
    if(c.rep < chState.minRep) return false;
    return true;
  });
  var sustSorted = sustFiltered.slice().sort(function(a,b){
    if(chState.sort === "bp") return (b.bp_score || 0) - (a.bp_score || 0);
    if(chState.sort === "score") return b.score - a.score;
    if(chState.sort === "spd") return b.spd - a.spd;
    if(chState.sort === "mult") return ((b.top && b.top.m) || 0) - ((a.top && a.top.m) || 0);
    if(chState.sort === "young") return a.age - b.age;
    var fa = freshChannelVideos(a).length ? 0 : 1;
    var fb = freshChannelVideos(b).length ? 0 : 1;
    return fa - fb;
  });
  document.getElementById("sustainedList").innerHTML = sustSorted.map(function(c, i){ return chanCardHTML(c, true, CHANNELS.truly.length + i + 1); }).join("") || '<p class="spark-note">با این فیلترها کانال پایداری نیست.</p>';
  var _ft = document.getElementById("chFacelessToggle");
  if(_ft){ var _tc = _ft.querySelector(".toggle-count");
    if(!_tc){ _tc = document.createElement("span"); _tc.className = "toggle-count"; _ft.appendChild(_tc); }
    _tc.textContent = " (" + faNum(list.length + sustFiltered.length) + " کانال)"; }
  var _cc = document.getElementById("chCount"); _cc.textContent = faNum(list.length + sustFiltered.length) + " کانال • " + faNum(list.length) + " ترکیده + " + faNum(sustFiltered.length) + " پایدار"; _cc.title = "رتبه بر اساس: " + ({bp:"احتمال انفجار بعدی", score:"امتیاز کانال", spd:"ساب در روز", mult:"بهترین ضریب", young:"جوان‌ترین"}[chState.sort] || chState.sort);
  (function(){
    var note = document.getElementById("chanFreshNote");
    if(!note) return;
    var total = 0, shown = 0;
    CHANNELS.truly.concat(CHANNELS.sustained).forEach(function(c){
      total += (c.last10 || []).length;
      shown += freshChannelVideos(c).length;
    });
    if(total > shown) note.textContent = "در کارت‌های کانال‌ها " + faNum(total - shown) + " ویدیو به‌خاطر قدیمی بودن یا نامشخص بودن تاریخ انتشار پنهان شد.";
  })();
  document.getElementById("rejectedList").innerHTML = CHANNELS.rejected.map(function(r){
    return '<div class="rej-row"><span class="rn">' + bdi(r.name) + '</span><span class="rr">' + esc(r.reason) + (r.score != null ? ' (امتیاز کانال: ' + faNum(r.score) + ')' : '') + '</span></div>';
  }).join("");
  syncSaveButtons();
}
function renderBpStrip(){
  var el = document.getElementById("bpTop");
  if(!el || typeof CHANNELS === "undefined") return;
  var top5 = CHANNELS.truly.concat(CHANNELS.sustained).slice()
    .sort(function(x,y){ return (y.bp_score || 0) - (x.bp_score || 0); }).slice(0, 5);
  el.innerHTML = top5.map(function(c, i){
    return '<button class="bp-row" type="button" data-bpgo="' + c.cid + '">'
      + '<span class="bp-rank">#' + faNum(i + 1) + '</span>'
      + '<span class="bp-name">' + esc(c.name) + '</span>' + aiChip(c)
      + '<span class="bp-score">' + faNum(c.bp_score) + '٪ • ' + esc(c.bp_label_fa || "") + '</span>'
      + '<span class="bp-ev">' + faNum(c.bp_hits) + ' از ' + faNum(c.repOf != null ? c.repOf : 10) + ' آپلود اخیر بالای ۵ برابر میانه</span>'
      + '</button>';
  }).join("");
}
document.addEventListener("click", function(e){
  var go = e.target.closest ? e.target.closest("[data-bpgo]") : null;
  if(!go) return;
  var cid = go.getAttribute("data-bpgo");
  var c = null;
  CHANNELS.truly.concat(CHANNELS.sustained).forEach(function(x){ if(x.cid === cid) c = x; });
  if(c){
    /* اگر فیلترها کارت را پنهان کرده‌اند، اول فیلترها را باز کن تا کارت دیده شود */
    chState.facelessOnly = false;
    chState.maxAge = Math.max(chState.maxAge, c.age || 0, 365);
    chState.minSpd = 0; chState.minRep = 0;
    syncChControls(); renderChannels();
  }
  var card = document.getElementById("chan-" + cid);
  if(card){
    card.scrollIntoView({ behavior:"smooth", block:"start" });
    card.classList.add("flash");
    setTimeout(function(){ card.classList.remove("flash"); }, 2200);
  }
});
function toggleChannelSave(cid){
  var key = "ch:" + cid;
  var ex = findItem(key);
  if(ex){ swipe.items = swipe.items.filter(function(x){ return x.key !== key; }); persistSwipe(); toast("کانال از ایده‌های من حذف شد"); }
  else{
    var c = null;
    CHANNELS.truly.concat(CHANNELS.sustained).forEach(function(x){ if(x.cid === cid) c = x; });
    if(!c){ /* R3: radar-alert channels save from their alert row */
      var al = ((typeof RADAR!=="undefined"&&RADAR.channel_alerts)||[]).filter(function(x){ return x.channel_id === cid; })[0];
      if(al) c = { cid:cid, name:al.channel, score:"—", subs:subsOf(al), cat:"کانال در حال جهش",
                   why:cleanLabel(al.rep_label_fa||""), remake:"", last10:[], top:null };
    }
    if(!c){ /* R4 P0.6: all-hits / search / CHANNEL_INDEX channels save from their row */
      var ci = ((window.__DATA__ && window.__DATA__.CHANNEL_INDEX) || [])
        .filter(function(x){ return x.channel_id === cid; })[0];
      if(ci) c = { cid:cid, name:ci.channel, score:"—", subs:ci.subs,
                   cat:"کل‌کانال‌ترکیده", why:cleanLabel(ci.rep_label_fa || ""),
                   remake:"", last10:[], top:null };
    }
    if(!c) return;
    var ftSave = freshTopFor(c, freshChannelVideos(c));
    var saveTop = ftSave.top || {};
    swipe.items.push({ key:key, kind:"channel", id:saveTop.id, title:" کانال ذخیره‌شده: " + c.name + " (امتیاز کانال " + (typeof c.score === "number" ? faNum(c.score) : c.score) + ")", channel:c.cat || "کانال ترکیده",
      views:saveTop.v, subs:c.subs, mult:Math.round((saveTop.m || 0)*100)/100, vps:null, why:c.why, remake:c.remake, folder:defaultFolderId() });
    persistSwipe(); toast("کانال به ایده‌های من اضافه شد "); haptic();
  }
  syncSaveButtons(); renderSaved();
}
function syncChControls(){
  document.getElementById("chAgeRange").value = Math.min(1000, chState.maxAge);
  document.getElementById("chAgeInput").value = chState.maxAge;
  document.getElementById("chAgeLabel").textContent = faNum(chState.maxAge) + " روز";
  document.getElementById("chSpdInput").value = chState.minSpd;
  document.getElementById("chRepSel").value = chState.minRep;
  document.getElementById("chSortSel").value = chState.sort;
  var t = document.getElementById("chFacelessToggle");
  t.setAttribute("aria-pressed", chState.facelessOnly ? "true" : "false");
  var dot = t.querySelector(".dot"); if(dot) dot.style.display = "none"; /* R3 P0.3 red dot gone */
}
document.getElementById("chFacelessToggle").addEventListener("click", function(){
  chState.facelessOnly = !chState.facelessOnly; syncChControls(); renderChannels();
});
document.getElementById("chAgeRange").addEventListener("input", function(e){
  chState.maxAge = parseInt(e.target.value, 10) || 365; syncChControls(); renderChannels();
});
document.getElementById("chAgeInput").addEventListener("input", function(e){
  if(e.target.value === "") return;
  var _n = parseInt(e.target.value, 10);
  /* R5 P1.3: negative = no age filter (like ideas), never strictest;
     1000 = clamp ceiling shown in the input, i.e. effective value */
  chState.maxAge = _n < 0 ? 1000 : Math.min(1000, Math.max(1, _n || 365));
  syncChControls(); renderChannels();
});
document.getElementById("chSpdInput").addEventListener("input", function(e){
  var _n = parseInt(e.target.value, 10);
  if(_n < 0){ e.target.value = ""; chState.minSpd = 0; } /* R5 P1.3 negative cleared, not left sitting */
  else chState.minSpd = Math.max(0, _n || 0);
  renderChannels();
});
document.getElementById("chRepSel").addEventListener("change", function(e){
  chState.minRep = parseInt(e.target.value, 10) || 0; renderChannels();
});
document.getElementById("chSortSel").addEventListener("change", function(e){
  chState.sort = e.target.value; renderChannels();
});
document.getElementById("chClearBtn").addEventListener("click", function(){
  chState = { facelessOnly:true, maxAge:365, minSpd:0, minRep:0, sort:"bp" };
  syncChControls(); renderChannels();
  /* R4 P2.1: clear blanks inputs like ideas clear (placeholder = default) */
  document.getElementById("chAgeInput").value = "";
  document.getElementById("chSpdInput").value = "";
});

document.addEventListener("click", function(e){
  if(e.target.closest && e.target.closest("[data-save],[data-savech],details.why")) return;
  var oc = e.target.closest ? e.target.closest("[data-opench]") : null;
  if(!oc) return;
  if(oc.closest && oc.closest(".chan-alert")) return; /* R3: alert opens sheet in spec layer */
  var url = "https://www.youtube.com/channel/" + oc.getAttribute("data-opench");
  var tg = window.Telegram && window.Telegram.WebApp;
  if(tg && tg.openLink){ tg.openLink(url); }
  else{ window.open(url, "_blank", "noopener"); }
});

/* ===== لایه‌ی متدولوژی تیم دانیلوف — خروجی datacenter/tim_rules.py ===== */
var TIM_SCORES = window.__DATA__.TIM_SCORES;
var TIM_BY_CID = {}; (TIM_SCORES.niches || []).forEach(function(n){ TIM_BY_CID[n.cid] = n; });
/* wave-3 timfix: TIM_SCORES now defined — re-apply low-gain demotion sort + rerender ideas */
if(typeof VIDEOS !== "undefined"){ VIDEOS.sort(function(a,b){ var _ts=(typeof TIM_SCORES!=="undefined"?TIM_SCORES:{}); var ga=(_ts.videos_low_gain||{})[a.id]?1:0, gb=(_ts.videos_low_gain||{})[b.id]?1:0; return ga-gb || b.views-a.views; }); if(typeof render === "function") render(); if(typeof renderChannels === "function") renderChannels(); } /* wave-3 timfix rerender */
function timOf(cid){ return TIM_BY_CID[cid] || null; }
function timFa(x){ return faNum(String(x).replace(".", "٫")); }
function timChipsHTML(cid){
  var t = timOf(cid); if(!t) return "";
  var parts = t.tim9_parts || {};
  var crit = Object.keys(t.tim10_criteria || {}).map(function(k){ return k + ": " + t.tim10_criteria[k]; }).join("، ");
  var s = '<span class="entry-chip" title="نمره‌ی ۹ تیم: سن فرمت ' + parts.age + ' + انفجار ' + parts.breakouts + ' + تعداد ویدیو ' + parts.videos + '"> تیم ' + timFa(t.tim9) + '/۹</span>'
    + '<span class="entry-chip" title="نمره‌ی ۱۰ معیاره‌ی تیم (بازسازی‌شده از منطق دوره): ' + esc(crit) + '"> تیم ' + timFa(t.tim10) + '/۱۰</span>';
  if(t.below_tim_threshold) s += '<span class="fbadge face">زیر آستانه‌ی تیم (۷٫۰) — فقط هشدار</span>';
  if(t.format_age_days != null) s += '<span class="nchip" title="سن فرمت از اولین انفجار ثبت‌شده؛ عمر فرمت از نظر تیم ۲ تا ۳ ماه است"> سن فرمت: ' + timFa(t.format_age_days) + ' روز • ' + esc(t.freshness_fa) + '</span>';
  s += '<span class="nchip"> کانال منفجرشده: ' + timFa(t.breakout_channels) + '</span>'
    + '<span class="nchip"> رقیب فعال: ' + timFa(t.competitors) + '</span>';
  if(t.video_cap_flag) s += '<span class="fbadge face">اشباع ویدیو/رقیب (سقف تیم)</span>';
  if(t.course_score != null) s += '<span class="entry-chip" title="نمره‌ای که تیم در دوره‌ی ۵ ساعته به این نیچ داده"> نمره‌ی دوره‌ی تیم: ' + timFa(t.course_score) + '/۱۰</span>';
  if(t.source_tim) s += '<span class="nchip">منبع: تیم</span>';
  return s;
}
function timChanHTML(cid){
  var c = (TIM_SCORES.channels || {})[cid]; if(!c) return "";
  var s = "";
  if(c.swap_flag) s += '<span class="fbadge face" title="شباهت عنوان‌های اخیر با کانال لیدر نیچ: ' + c.swap_sim + ' — محرک محتوای غیراصیل از نظر تیم"> شباهت بالا با رقیب (تست تعویض تیم)</span>';
  if(c.repeat_flag) s += '<span class="fbadge face">تکرار فرمت (' + timFa(c.max_template_repeat) + ' بار)</span>';
  else if(c.diversity_ok) s += '<span class="fbadge ok" title="دست‌کم ۵ فرمت چرخشی در آپلودهای اخیر — راه‌حل تیم برای تکرار فرمت">تنوع فرمت ✓ (' + timFa(c.distinct_formats) + ')</span>';
  var t = timOf(cid);
  if(t) s += '<span class="nchip"> رقیب فعال نیچ: ' + timFa(t.competitors) + '</span>';
  return s ? '<div class="tagchips-row">' + s + '</div>' : "";
}
function timGainChip(v){
  var g = (TIM_SCORES.videos_low_gain || {})[v.id];
  return g ? '<span class="fbadge face" title="هم‌پوشانی موضوعی ' + g.overlap + ' با ویدیوهای موجود نیچ — از نظر تیم سود اطلاعاتی خالصش کم است؛ در رتبه‌بندی پایین‌تر رفت">سود اطلاعاتی کم</span>' : "";
}
/* ===== شاخص ورود صفرساب + موج‌های ۱۴ روزه — خروجی datacenter/entry_score.py و title_clusters.py (بدون جستجوی API) ===== */
var ENTRY_SCORES = window.__DATA__.ENTRY_SCORES;
var WAVES_14D = window.__DATA__.WAVES_14D;
var ENTRY_BY_CID = {"UCQ3NZqK3nxU5EbjAygRc8LA": {"entry_score": 70.0}, "UCYB7HLqXglZ84RCDAlPVMhQ": {"entry_score": 65.0}, "UCJvUEELQilCGdh-2riqqukQ": {"entry_score": 61.7}, "UCWv8XjtSpZgvNPBsrjHvMhg": {"entry_score": 61.7}, "UCDtw3GuUK-vnQMWHdSAi3sg": {"entry_score": 60.8}, "UCyD2hsqSZvBAsrzLGeyupGg": {"entry_score": 58.8}, "UCXDHt3iKx917D-69hVwQrAw": {"entry_score": 58.3}, "UCBDguRsbobP2_yBwAgqrU9A": {"entry_score": 56.2}, "UC_E3SfN9uMxV9UFfnf2B9yg": {"entry_score": 55.2}, "UCxbkssR8aPcfOEDyTu7bAQA": {"entry_score": 54.0}, "UCgW8GfVtxaOLBLP6WBYCRNg": {"entry_score": 54.0}, "UCVKFlaYZbprcdxGNobojZnA": {"entry_score": 52.6}, "UCMKfD-TM9abBRMDk_e1J4-A": {"entry_score": 52.0}, "UCpNZuivAo01XDO7y6Lu1MZA": {"entry_score": 51.3}, "UCPwyilZp90Z03DGc5JfmXRQ": {"entry_score": 51.2}, "UCuyKlvQhPbPKdENL8y1lDrA": {"entry_score": 51.1}, "UCbtcMFuRIpCfgLI9rHwRCXw": {"entry_score": 50.7}, "UCTIySjLA2XBB47jSZP4rdpQ": {"entry_score": 49.7}, "UCacdujoq1h8aoxhTvIu35Gw": {"entry_score": 49.5}, "UCqz0JXd0GSAUnATofwjpZqA": {"entry_score": 49.3}, "UCoJzAY97F-c74lVRoOlZZcQ": {"entry_score": 49.0}, "UCCZXpvVWvHx5AWBbOdoDXcw": {"entry_score": 47.8}, "UC0x6S18IiuQnyRPDdYSfRjg": {"entry_score": 47.8}, "UCS8QYONxVsvrRiFamTeZYqA": {"entry_score": 47.8}, "UCKBpy4zGKh4nvi5LgtiOrPQ": {"entry_score": 47.8}, "UCIeB5unxYRSRvQWJ25asTiQ": {"entry_score": 47.8}, "UC5Sc0sX1NjHHv4-F34GNZYw": {"entry_score": 47.8}, "UCShl9FNWC772CHSp3SgolcA": {"entry_score": 47.8}, "UCBws7EnQtTD5wn_SZvO7ftA": {"entry_score": 47.8}, "UCpTfkkDFcyqjUQVQDqAH7ZQ": {"entry_score": 47.8}, "UCOepAe5TL9Ka6KxdKMTranA": {"entry_score": 47.0}, "UCbwcZK_BPsOG_RlLj_4fjkw": {"entry_score": 45.0}, "UCvbLrOzsAz51WQ38Nffq6zQ": {"entry_score": 45.0}, "UCqvQxDXOqy-QO8guedANNFA": {"entry_score": 45.0}, "UCkF597cv6R5Sa570_CxPoTw": {"entry_score": 45.0}, "UCYL2e6zsBAfULa0A1pKWYYA": {"entry_score": 44.0}, "UCTPaH5uxhK1dq5fFaG5ob7Q": {"entry_score": 43.7}, "UCpQatmSSC7IL-UAD9wjxgTg": {"entry_score": 41.5}, "UCpIWVf6GQzlrQHYVHPryGaA": {"entry_score": 41.0}, "UCUq1B_mpEgWiNujdZkY0x5w": {"entry_score": 40.9}, "UCheP9dlTQQV664Q96u_m_hg": {"entry_score": 40.7}, "UC829k-GFRbRPrhePnRSq30A": {"entry_score": 40.0}, "UC35fL9KdO0OSC9CoQk5MLfg": {"entry_score": 39.7}, "UCITrr8LlQyk-laF82MpNfMg": {"entry_score": 39.5}, "UCZxclQWik0mhrRUYFPJ3HEA": {"entry_score": 39.5}, "UC1ToRh47YtHWFQuqDhEix-g": {"entry_score": 39.5}, "UCTVYaQJd4YZUuP3FonfvNcQ": {"entry_score": 39.5}, "UCKqEnBgqyHACPgp_7XA3eIA": {"entry_score": 39.5}, "UCbK3I-X6f7WQrQ0fOfX0qFw": {"entry_score": 39.5}, "UCY0VMCLKF6FiYFYGSQmUuNw": {"entry_score": 39.5}, "UCfM0RwKxj7egEj3_vV1e7ng": {"entry_score": 39.5}, "UC12V3VVq05Dbf1YxVUEKL-A": {"entry_score": 39.5}, "UC_j9s4_d1-RMnXS-sOTeu8Q": {"entry_score": 39.5}, "UCR-al7A37vdSbl4pzJyJCOw": {"entry_score": 39.5}, "UCGS69dRPjl0rFZvjhBVtyGg": {"entry_score": 39.5}, "UCo9Ec_kZRDETu7t3eSAYwxw": {"entry_score": 39.5}, "UCQgsGeOh0rTJpkpioweEFSQ": {"entry_score": 39.5}, "UC68cmWoRP7SRlghZSUZABZg": {"entry_score": 37.9}, "UCuLk-hSYgmFrLwwlba_yTOw": {"entry_score": 37.8}, "UCJuiHPZ7JqStcEtBbHFwOWw": {"entry_score": 34.5}, "UC9wPKJgYkqFJL0-pwdhK60Q": {"entry_score": 34.5}, "UCM9sb2EHsPe0-zLLfVC3vgw": {"entry_score": 34.5}, "UCHc2Zhw4_RYMuWAHScNFvGA": {"entry_score": 34.5}, "UCIkUa31d0m8JqOtNEEek-DA": {"entry_score": 34.5}, "UC6BqYkmp-7DaJIVYJNnolRQ": {"entry_score": 34.5}, "UC_tizAcMS7RSnD4Dpp12qaw": {"entry_score": 34.5}, "UCXEpq4_CMnCWJJN5f7O4pYw": {"entry_score": 34.5}, "UC9z2s7FDfAMwSqhJIx816BQ": {"entry_score": 31.0}, "UCKkvTzcxADWP9flCTnOAkAA": {"entry_score": 29.0}, "UChEgPkHtK-fumEdGkIkZsqQ": {"entry_score": 28.5}, "UCjqdZVyn1MuQHuB1k-ymT-g": {"entry_score": 26.2}, "UCG8bgHNtZm22QdV80_sbO5Q": {"entry_score": 26.2}, "UC45zIMjzgZkH62EceydDzFw": {"entry_score": 26.2}, "UC4KpvtxDmXg2aU7M-MLqgpw": {"entry_score": 26.2}, "UCmcDGBz7nrqkGAfYfVWX4UQ": {"entry_score": 26.2}, "UCNC_QK4LqyzCnxUBn292HMg": {"entry_score": 24.5}};
(ENTRY_SCORES.niches || []).forEach(function(n){ ENTRY_BY_CID[n.channel_id] = n; });
function entryOf(cid){ var n = ENTRY_BY_CID[cid]; return n ? n.entry_score : -1; }

/* ---------- نمای نیچ‌های برتر ---------- */
var nicheState = { q:"", topic:"all", sort:"score" };
var PICKS_KEY = "explodedNichePicksV1";
function loadPicks(){
  try{
    var p = JSON.parse(localStorage.getItem(PICKS_KEY));
    return Array.isArray(p) ? p.filter(function(x){ return typeof x === "string"; }).slice(0, 3) : [];
  }catch(e){ return []; }
}
var nichePicks = loadPicks();
function savePicks(){ try{ localStorage.setItem(PICKS_KEY, JSON.stringify(nichePicks)); }catch(e){} }
function medianOf(arr){
  if(!arr.length) return 0;
  var s = arr.slice().sort(function(a,b){ return a - b; });
  var mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}
function nicheCardHTML(n, rank){
  var vm = { name:n.name, cid:n.cid, avatar:n.avatar_url, handle:n.handle, subs:subsOf(n), vcount:n.video_count,
    videos:(n.top3_videos || []).filter(function(v){ var ad = v.age_days != null ? v.age_days : (PUBMAP[v.id] ? daysSince(PUBMAP[v.id]) : null); return ad != null && ad <= 90; }).map(function(v){ return { id:v.id, title:v.title, views:v.views, ageDays:(v.age_days != null ? v.age_days : daysSince(PUBMAP[v.id])), dur:(v.duration_sec || (typeof DURATIONS !== "undefined" ? DURATIONS[v.id] : null)) }; }) };
  var picked = nichePicks.indexOf(n.cid) !== -1;
  var grade = gradeOf(n.score || 0);
  return '<article class="chan-card niche-card" data-cid="' + n.cid + '">'
    + shotHeaderHTML(vm, rank)
    + '<div class="chan-main">'
    + '<p class="chan-sub">' + esc(n.topic_fa) + ' • ' + esc(n.style_fa) + '</p>'
    /* visible chips <= 3: grade + repeatability verdict + AI */
    + '<div class="tagchips-row">'
    + '<span class="gchip ' + grade[1] + '" title="امتیاز نیچ">' + esc(n.quality_fa) + ' • ' + faNum(n.score) + '</span>'
    + (n.single_hit ? '<span class="fbadge face">تک‌ضربه</span>' : (n.rep_label_fa ? '<span class="fbadge ok">' + esc(cleanLabel(n.rep_label_fa)) + '</span>' : ''))
    + aiChip(n)
    + '</div>'
    + (n.top_views ? '<p class="niche-top">بهترین ویدیوی ۳ ماه اخیر: <b>' + faNum(fmt(n.top_views)) + ' بازدید</b></p>' : '')
    + '<details class="why"><summary>جزئیات نیچ</summary><div class="tagchips-row">'
    + (n.bp_score != null ? '<span class="entry-chip">احتمال انفجار ' + faNum(n.bp_score) + '٪</span>' : '')
    + (entryOf(n.cid) >= 0 ? '<span class="entry-chip">شاخص ورود ' + faNum(String(entryOf(n.cid)).replace(".", "٫")) + '</span>' : '')
    + timChipsHTML(n.cid) + '</div>'
    + (n.description_fa ? '<p>' + faText(n.description_fa) + '</p>' : '')
    + (n.channels_rejected_reason ? '<p class="verdict-note">در رتبه‌بندی کانال‌ها رد شده: ' + faText(n.channels_rejected_reason) + '</p>' : '')
    + (n.gta_gate_fa ? '<p class="verdict-note">' + faText(n.gta_gate_fa) + '</p>' : '')
    + (n.repurposed_note_fa ? '<p class="verdict-note">' + faText(n.repurposed_note_fa) + '</p>' : '')
    + (n.ai_labeled && n.ai_note_fa ? '<p class="ai-note">' + esc(n.ai_note_fa) + '</p>' : '')
    + (n.added_date ? '<p class="chan-added">افزوده‌شده: ' + faNum(esc(n.added_date)) + '</p>' /* R5 P2.10 */ : '')
    + '</details>'
    + '<div class="chan-foot"><span class="sheet-hint">برای جزئیات روی کارت بزن</span>'
    + '<button class="pick-btn' + (picked ? ' picked' : '') + '" type="button" data-pick="' + n.cid + '">' + (picked ? 'در انتخاب‌های من' : 'انتخاب برتر') + '</button>'
    + '<button class="chan-open" type="button" data-opench="' + n.cid + '">باز کردن کانال</button></div>'
    + '</div></article>';
}
  function entryPenaltyFa(p){
  if(p.indexOf("tim-swap") === 0) return "تست تعویض تیم: شباهت بالا با رقیب (منفی ۱۰)";
  return p;
}

function moneyCalc(){
  var goalRaw = document.getElementById("moneyGoal").value;
  var freqRaw = document.getElementById("moneyFreq").value;
  var goal = parseFloat(goalRaw);
  var rpm = parseFloat(document.getElementById("moneyRpm").value) || 0;
  var freq = parseFloat(freqRaw);
  var out = document.getElementById("moneyOut");
  if(!out) return;
  if(goalRaw.trim() === ""){ out.textContent = "هدف درآمد خالی است — یک عدد وارد کن تا بازدید لازم حساب شود."; return; }
  if(isNaN(goal)){ out.textContent = "هدف درآمد باید عدد باشد — چیزی که وارد کردی عدد نیست."; return; }
  if(goal < 0){ out.textContent = "هدف درآمد نمی‌تواند منفی باشد — عدد منفی بازدید لازم نمی‌سازد."; return; }
  if(freqRaw === "" || isNaN(freq) || freq <= 0){ out.textContent = "تعداد آپلود در ماه باید بزرگ‌تر از صفر باشد."; return; }
  if(rpm <= 0){ out.textContent = "RPM باید بزرگ‌تر از صفر باشد."; return; }
  var monthly = goal / rpm * 1000;
  function moneyFmt(x){
    if(!(x > 0)) return "۰";
    if(x < 1) return "کمتر از ۱"; /* R5 P2.1 never ۰ beside a nonzero monthly */
    if(x < 1000) return faNum(String(Math.round(x * 10) / 10).replace(".", "٫"));
    return faNum(fmt(Math.round(x)));
  }
  out.innerHTML = "بازدید لازم ماهانه: <b>" + moneyFmt(monthly) + "</b> • به ازای هر ویدیو: <b>" + moneyFmt(monthly / freq) + "</b> بازدید • بازه‌ی واقع‌بینانه‌ی بازدید تو: چارک اول تا میانه‌ی میانه‌ی کانال‌های هم‌فرمت (نه ۶۰٪ بهترین رقیب)";
}
["moneyGoal","moneyRpm","moneyFreq"].forEach(function(id){ var el = document.getElementById(id); if(el) el.addEventListener("input", moneyCalc); });
document.querySelectorAll("[data-rpm]").forEach(function(b){ b.addEventListener("click", function(){ document.getElementById("moneyRpm").value = b.getAttribute("data-rpm"); moneyCalc(); }); });
moneyCalc();

function renderEntrySection(){
  var el = document.getElementById("entrySection");
  if(!el || typeof ENTRY_SCORES === "undefined") return;
  var list = (ENTRY_SCORES.niches || []).slice().sort(function(a,b){ return b.entry_score - a.entry_score; });
  if(!list.length){ el.style.display = "none"; return; }
  /* Wave-1: golden5 = evidence rule n>=3 successful channels, >=2 under
     9 months; Tim <7.0 is advisory only and never excludes. */
  var byCid = {}; list.forEach(function(n){ byCid[n.channel_id] = n; });
  var golden = (ENTRY_SCORES.golden5 || []).map(function(g){
    var n = byCid[g.channel_id] || {}; var m = {};
    Object.keys(n).forEach(function(k){ m[k] = n[k]; });
    m._golden = g; return m;
  }).filter(function(n){ return n.niche; });
  var topList = golden.length ? golden : list.slice(0, 5);
  var top5 = topList.slice(0, 5).map(function(n, i){
    var _hr = (typeof BASE_RATE !== "undefined" && BASE_RATE.niches) ? BASE_RATE.niches.filter(function(x){ return x.niche_key === (n.style_fa + "×" + n.topic_fa); })[0] : null;
    var _flags = [];
    if(n.low_sample) _flags.push("داده کم، با احتیاط");
    if(n.below_tim_threshold) _flags.push("زیر آستانه‌ی تیم — فقط هشدار");
    (n.penalties || []).forEach(function(p){ _flags.push(entryPenaltyFa(p)); });
    return '<button class="entry-row" type="button" data-entry-jump="' + esc(n.niche) + '">'
      + '<span class="e-head"><span class="e-rank">#' + faNum(i + 1) + '</span>'
      + '<span class="e-name">' + esc(n.style_fa) + ' × ' + esc(n.topic_fa) + aiChip(n) + '</span>'
      + '<span class="e-tier">۵ طلایی</span></span>'
      + '<span class="e-score-line"><span class="e-score">' + faNum(n.entry_score) + '<small>شاخص ورود</small></span>'
      + '<span class="e-bar"><i style="width:' + Math.max(0, Math.min(100, n.entry_score)) + '%"></i></span></span>'
      + '<span class="e-metrics">'
      + '<span class="e-metric"><b>' + (_hr && _hr.hit_rate != null ? faNum(Math.round(_hr.hit_rate * 100)) + '٪' : '—') + '</b><span>نرخ اصابت' + (_hr ? ' (' + faNum(_hr.hits) + '/' + faNum(_hr.sampled_n) + ')' : '') + '</span></span>'
      + '<span class="e-metric"><b>' + faNum(n._golden ? n._golden.success_n : (n.group_success_n != null ? n.group_success_n : '—')) + '</b><span>کانال مستقل موفق</span></span>'
      + '<span class="e-metric"><b>' + (n.tam_per_competitor != null ? faNum(fmt(n.tam_per_competitor)) : '—') + '</b><span>بازار هر رقیب (۹۰ روز)</span></span>'
      + '</span>'
      + (_flags.length ? '<span class="e-flags">' + _flags.map(function(f){ return '<span class="e-flag">' + esc(f) + '</span>'; }).join("") + '</span>' : '')
      + '</button>';
  }).join("");
  function quad(title, desc, cls, items){
    var names = items.map(function(n, i){
      return '<button class="q-name' + (i >= 4 ? ' q-extra' : '') + '" type="button" data-entry-jump="' + esc(n.niche) + '"><span class="qn">' + esc(n.niche) + '</span><span class="qs">' + faNum(n.entry_score) + '</span></button>';
    }).join("");
    var more = items.length > 4 ? '<button class="q-more" type="button">+' + faNum(items.length - 4) + ' نیچ دیگر ▾</button>' : '';
    return '<div class="quad ' + cls + '"><h4>' + title + ' <span class="q-count">(' + faNum(items.length) + ' نیچ)</span></h4>'
      + '<p class="q-desc">' + desc + '</p><div class="q-names">' + names + '</div>' + more + '</div>';
  }
  var go = list.filter(function(n){ return n.entry_score >= 60 && n.difficulty <= 2; });
  var effort = list.filter(function(n){ return n.entry_score >= 60 && n.difficulty >= 3; });
  var quick = list.filter(function(n){ return n.entry_score < 60 && n.difficulty <= 2; });
  var skip = list.filter(function(n){ return n.entry_score < 60 && n.difficulty >= 3; });
  el.innerHTML = '<h3>شروع کانال صفرساب — ۵ نیچ طلایی</h3>'
    + '<p class="entry-sub">شاخص ورود (۰ تا ۱۰۰) برای هر ' + faNum(list.length) + ' نیچ: نرخ برد کانال‌های کوچک (۴۰٪) + آسانی تولید (۲۵٪) + ماندگاری (۲۰٪) + رقابت/ریتم (۱۵٪: نصف ریتم رقبا، نصف بازار ۹۰روزه‌ی هر رقیب به‌صورت لگاریتمی)؛ جریمه‌های خطی اشباع حذف شدند تا دوبار شمرده نشوند و زیر آستانه‌ی تیم (۷٫۰) فقط هشدار است، نه حذف. «۵ طلایی» فقط نیچ‌فرمت‌هایی‌اند که حداقل ۳ کانال موفق مستقل دارند و حداقل ۲ تایشان زیر ۹ ماه‌اند. داده: <b>' + esc(ENTRY_SCORES.generated_fa || "") + '</b> — روی هر نیچ بزن تا کارتش پایین بیاید.</p>'
    + '<div class="entry-top">' + top5 + '</div>'
    + (function(){ var early = ENTRY_SCORES.early_signals || []; if(!early.length) return "";
        return '<h4 class="matrix-title"> سیگنال‌های اولیه (نیازمند تأیید)</h4>'
          + '<p class="entry-sub">این فرمت‌ها هنوز شواهد کافی برای طلایی ندارند (کمتر از ۳ کانال موفق مستقل یا کانال جوان کافی نیست)؛ زیر نظرشان بگیر، روش شرط اصلی نبند.</p>'
          + '<div class="entry-top">' + early.slice(0, 10).map(function(g){
              var _hr2 = (typeof BASE_RATE !== "undefined" && BASE_RATE.niches) ? BASE_RATE.niches.filter(function(x){ return x.niche_key === (g.style_fa + "×" + g.topic_fa); })[0] : null;
              return '<button class="entry-row" type="button" data-entry-jump="' + esc(g.representative) + '">'
                + '<span class="e-head"><span class="e-rank"></span>'
                + '<span class="e-name">' + esc(g.style_fa) + ' × ' + esc(g.topic_fa) + '</span>'
                + '<span class="e-tier early">سیگنال اولیه</span></span>'
                + '<span class="e-score-line"><span class="e-score">' + faNum(g.entry_score) + '<small>شاخص ورود نمونه</small></span>'
                + '<span class="e-bar"><i style="width:' + Math.max(0, Math.min(100, g.entry_score)) + '%"></i></span></span>'
                + '<span class="e-metrics">'
                + '<span class="e-metric"><b>' + (_hr2 && _hr2.hit_rate != null ? faNum(Math.round(_hr2.hit_rate * 100)) + '٪' : '—') + '</b><span>نرخ اصابت' + (_hr2 ? ' (' + faNum(_hr2.hits) + '/' + faNum(_hr2.sampled_n) + ')' : '') + '</span></span>'
                + '<span class="e-metric"><b>' + faNum(g.success_n) + '</b><span>کانال مستقل موفق</span></span>'
                + '<span class="e-metric"><b>' + faNum(g.young_success_n) + '</b><span>زیر ۹ ماه</span></span>'
                + '</span></button>';
            }).join("") + '</div>'; })()
    + '<h4 class="matrix-title"> ماتریس ۲×۲ ورود</h4>'
    + '<p class="matrix-axis">محور افقی: سختی تولید (آسان = ۱ تا ۲، سخت = ۳) • محور عمودی: شاخص ورود (بالا = ۶۰ به بالا)</p>'
    + '<div class="matrix">'
    + quad(" شروع فوری", "ورود بالا + تولید آسان — بهترین نقطه برای کانال صفرساب.", "q-go", go)
    + quad(" ارزش تلاش", "ورود بالا ولی تولید سخت — اگر توان ساختش را داری، بازدهش بالاست.", "q-effort", effort)
    + quad(" سریع ولی کم‌بازده", "تولید آسان ولی ورود پایین — برای تست سریع خوب است، نه شرط اصلی.", "q-quick", quick)
    + quad(" فعلاً نه", "ورود پایین + تولید سخت — انرژی‌ات را اینجا نسوزان.", "q-skip", skip)
    + '</div>' + '<div class="entry-sub"><b>رجیستری نیچ‌های تیم:</b> ' + (TIM_SCORES.registry || []).map(function(r){ return esc(r.name) + (r.course_score != null ? ' (نمره‌ی دوره‌ی تیم: ' + timFa(r.course_score) + '/۱۰)' : ''); }).join('، ') + ' — منبع: تیم؛ در انتظار راستی‌آزمایی فیس‌لس پنل. ادعای تیم درباره‌ی دو برابر شدن آستانه‌ی مانیتایز در ۲۰۲۷: راستی‌آزمایی نشده و به‌عنوان قانون اعمال نمی‌شود.</div>';
  el.querySelectorAll(".q-more").forEach(function(b){ b.addEventListener("click", function(){ var q = b.closest(".quad"); var ex2 = q.classList.toggle("expanded"); b.textContent = ex2 ? "بستن ▴" : ("+" + faNum(q.querySelectorAll(".q-extra").length) + " نیچ دیگر ▾"); }); });
}
function renderWavesSection(){
  var el = document.getElementById("wavesSection");
  if(!el || typeof WAVES_14D === "undefined") return;
  var list = WAVES_14D.waves || [];
  if(!list.length){ el.style.display = "none"; return; }
  var cards = list.map(function(w, i){
    var ex = (w.examples || [])[0];
    return '<div class="wave-card' + (i >= 8 ? ' extra' : '') + '">'
      + '<p class="wave-label">' + bdi(w.label) + (w.gta ? ' <span class="fbadge face">موج GTA — فقط کانال‌های زیر ۶۰ روز واجد شرایط‌اند</span>' : '') + '</p>'
      + '<p class="wave-mult">میانگین ضریب <b>' + multFmt(w.avg_multiple) + '</b></p>'
      + '<p class="wave-stats">' + faNum(w.unique_channels) + ' کانال مستقل • ' + faNum(w.videos) + ' ویدیو<br>مجموع ' + faNum(fmt(w.total_views)) + ' بازدید در ۱۴ روز</p>'
      + (ex ? '<button class="wave-ex" type="button" data-wave-video="' + esc(ex.video_id) + '"><span class="wx-t">' + esc(ex.title) + '</span><span class="wx-m">' + (w.nascent ? 'موج نوپا — نمونه‌ی برترش هنوز کم‌بازدید است • ' : 'نمونه‌ی برتر موج • ') + aiChip(ex) + ' <span class="ltr">' + esc(ex.channel) + '</span> • ' + faNum(fmt(ex.views)) + ' بازدید ←</span></button>' : '')
      + '</div>';
  }).join("");
  el.innerHTML = '<h3> موج‌های در حال شکل‌گیری — ۱۴ روز اخیر</h3>'
    + '<p class="entry-sub">' + faNum(list.length) + ' موج تازه: موضوع‌هایی که در ۱۴ روز اخیر دست‌کم ۳ کانال مستقل رویشان ویدیو داده‌اند و میانگین ضریبشان نسبت به میانه‌ی خودشان بالای ۳ برابر است. داده: <b>' + esc(WAVES_14D.generated_fa) + '</b></p>'
    + '<div class="waves-grid">' + cards + '</div>'
    + (list.length > 8 ? '<button class="live-more" type="button" id="wavesMore">نمایش هر ' + faNum(list.length) + ' موج ▾</button>' : '');
  var btn = document.getElementById("wavesMore");
  if(btn) btn.addEventListener("click", function(){
    var expanded = el.classList.toggle("expanded");
    btn.textContent = expanded ? "بستن موج‌های اضافه ▴" : "نمایش هر " + faNum(list.length) + " موج ▾";
  });
}
document.addEventListener("click", function(e){
  var t = e.target.closest ? e.target : null;
  if(!t) return;
  var wv = t.closest("[data-wave-video]");
  if(wv){ openVideo(wv.getAttribute("data-wave-video")); return; }
  var ej = t.closest("[data-entry-jump]");
  if(ej){
    nicheState.q = ej.getAttribute("data-entry-jump");
    nicheState.topic = "all";
    var si = document.getElementById("nicheSearch");
    if(si) si.value = nicheState.q;
    renderNiches();
    requestAnimationFrame(function(){ setTimeout(function(){
      var card = document.querySelector("#nicheGrid .niche-card");
      var grid = document.getElementById("nicheGrid");
      (card || grid) && (card || grid).scrollIntoView({ behavior:"smooth", block:"start" });
      if(card){ card.classList.add("flash"); setTimeout(function(){ card.classList.remove("flash"); }, 2200); }
    }, 60); });
  }
});
function renderNiches(){
  if(typeof NICHES === "undefined") return;
  var stats = document.getElementById("nicheStats");
  if(stats){
    var st = (typeof NICHE_META !== "undefined" && NICHE_META.stats) ? NICHE_META.stats : null;
    var topicSet = {};
    NICHES.forEach(function(n){ topicSet[n.topic_fa] = 1; });
    var nCount = st ? st.niches_count : NICHES.length;
    var med = st ? st.median_top_views : medianOf(NICHES.map(function(n){ return n.top_views || 0; }));
    var tCount = st ? st.topics_count : Object.keys(topicSet).length;
    var upd = (function(){ try{ return new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",day:"numeric",month:"long"}).format(new Date((LIVE&&LIVE.generated_at)||Date.now())); }catch(e){ return "امروز"; } })();
    stats.innerHTML = '<div class="nstat"><b>' + faNum(nCount) + '</b><span>تعداد نیچ</span></div>'
      + '<div class="nstat"><b>' + upd + '</b><span>آخرین به‌روزرسانی</span></div>'
      + '<div class="nstat"><b>' + faNum(fmt(med)) + ' بازدید</b><span>میانه‌ی بازدید برتر</span></div>'
      + '<div class="nstat"><b>' + faNum(tCount) + '</b><span>تعداد موضوع</span></div>'
      + '<div class="nstat"><b>' + faNum(st ? (st.pending_count || 0) : 0) + '</b><span>در انتظار بررسی</span></div>'
      + '<div class="nstat"><b>' + faNum(st ? (st.rejected_count || 0) : 0) + '</b><span>کانال ردشده</span></div>';
  }
  var meth = document.getElementById("nicheMethod");
  if(meth && typeof NICHE_META !== "undefined" && NICHE_META.methodology_fa){
    meth.innerHTML = '<b>روش‌شناسی:</b> ' + esc(NICHE_META.methodology_fa);
  }
  var pills = document.getElementById("nichePills");
  if(pills){
    /* R5 P1.1: counts describe the CURRENT visible set in every
       topic+search combo — همه = visible, topic counts sum to visible */
    var q0 = nicheState.q.trim().toLowerCase();
    var visibleSet = NICHES.filter(function(n){
      if(nicheState.topic !== "all" && n.topic_fa !== nicheState.topic) return false;
      if(!q0) return true;
      var hay = (n.name + " " + n.topic_fa + " " + n.style_fa + " " + (n.description_fa || "")).toLowerCase();
      return hay.indexOf(q0) !== -1;
    });
    var counts = { all: visibleSet.length };
    NICHES.forEach(function(n){ if(!(n.topic_fa in counts)) counts[n.topic_fa] = 0; });
    visibleSet.forEach(function(n){ counts[n.topic_fa] = (counts[n.topic_fa] || 0) + 1; });
    var ph = '<button class="chip" type="button" data-ntopic="all" aria-pressed="' + (nicheState.topic === "all") + '">همه <span class="chip-count">(' + faNum(counts.all) + ')</span></button>';
    Object.keys(counts).forEach(function(t){
      if(t === "all") return;
      ph += '<button class="chip" type="button" data-ntopic="' + esc(t) + '" aria-pressed="' + (nicheState.topic === t) + '">' + esc(t) + ' <span class="chip-count">(' + faNum(counts[t]) + ')</span></button>';
    });
    pills.innerHTML = ph;
  }
  var strip = document.getElementById("picksStrip");
  if(strip){
    if(nichePicks.length){
      strip.hidden = false;
      strip.innerHTML = '<span class="picks-title"> انتخاب‌های من (' + faNum(nichePicks.length) + ' از ۳)</span>'
        + nichePicks.map(function(cid){
            var n = NICHES.filter(function(x){ return x.cid === cid; })[0];
            if(!n) return "";
            return '<span class="pick-chip"><span class="ltr">' + esc(n.name) + '</span><button type="button" data-unpick="' + cid + '" aria-label="حذف ' + esc(n.name) + ' از انتخاب‌ها"></button></span>';
          }).join("");
    }else{ strip.hidden = false; strip.innerHTML = '<span class="picks-title muted">انتخاب برتر: تا ۳ نیچ را از کارت‌ها انتخاب کن تا این‌جا بمانند.</span>'; }
  }
  var rankOf = {};
  NICHES.slice().sort(function(a,b){ return (b.score || 0) - (a.score || 0); }).forEach(function(n, i){ rankOf[n.cid] = i + 1; });
  var q = nicheState.q.trim().toLowerCase();
  var list = NICHES.filter(function(n){
    if(nicheState.topic !== "all" && n.topic_fa !== nicheState.topic) return false;
    if(q){
      var hay = (n.name + " " + n.topic_fa + " " + n.style_fa + " " + (n.description_fa || "")).toLowerCase();
      if(hay.indexOf(q) === -1) return false;
    }
    return true;
  });
  list = list.slice().sort(function(a,b){
    if(nicheState.sort === "entry"){
      var ed = entryOf(b.cid) - entryOf(a.cid);
      if(ed) return ed;
    }
    if(nicheState.sort === "new"){
      var d = (b.added_ts || "").localeCompare(a.added_ts || "");
      if(d) return d;
    }
    return (b.score || 0) - (a.score || 0);
  });
  document.getElementById("nicheGrid").innerHTML = list.map(function(n){ return nicheCardHTML(n, rankOf[n.cid]); }).join("");
  document.getElementById("nicheEmpty").style.display = list.length ? "none" : "block";
  var cnt = document.getElementById("nicheCount");
  if(cnt) cnt.textContent = faNum(list.length) + " نیچ از " + faNum(NICHES.length) + " نیچ";
  syncSaveButtons();
}
(function initNiches(){
  var si = document.getElementById("nicheSearch");
  if(si) si.addEventListener("input", function(e){ nicheState.q = e.target.value; renderNiches(); });
  var sb = document.getElementById("nicheSearchBtn");
  if(sb) sb.addEventListener("click", function(){ nicheState.q = si ? si.value : ""; renderNiches(); });
  var pills = document.getElementById("nichePills");
  if(pills) pills.addEventListener("click", function(e){
    var p = e.target.closest ? e.target.closest("[data-ntopic]") : null;
    if(!p) return;
    nicheState.topic = p.getAttribute("data-ntopic");
    renderNiches();
  });
  var sortBtns = document.querySelectorAll("[data-nsort]");
  for(var i = 0; i < sortBtns.length; i++){
    sortBtns[i].addEventListener("click", function(){
      nicheState.sort = this.getAttribute("data-nsort");
      var bs = document.querySelectorAll("[data-nsort]");
      for(var j = 0; j < bs.length; j++) bs[j].setAttribute("aria-pressed", bs[j].getAttribute("data-nsort") === nicheState.sort ? "true" : "false");
      renderNiches();
    });
  }
  document.addEventListener("click", function(e){
    var t = e.target.closest ? e.target : null;
    if(!t) return;
    var pk = t.closest("[data-pick]");
    if(pk){
      var cid = pk.getAttribute("data-pick");
      var ix = nichePicks.indexOf(cid);
      if(ix !== -1){ nichePicks.splice(ix, 1); toast("از انتخاب‌های برتر حذف شد"); }
      else if(nichePicks.length >= 3){ toast("حداکثر ۳ انتخاب برتر — اول یکی را حذف کن"); return; }
      else{ nichePicks.push(cid); toast("به انتخاب‌های برتر اضافه شد "); haptic(); }
      savePicks(); renderNiches();
      return;
    }
    var up = t.closest("[data-unpick]");
    if(up){
      nichePicks = nichePicks.filter(function(x){ return x !== up.getAttribute("data-unpick"); });
      savePicks(); renderNiches();
    }
  });
})();

function pendingCardHTML(n, rank){
  var vm = { name:n.name, cid:n.cid, avatar:n.avatar_url, handle:n.handle, subs:subsOf(n), vcount:n.video_count,
    videos:(n.top3_videos || []).filter(function(v){ return v.age_days != null && v.age_days <= 90; }).map(function(v){ return { id:v.id, title:v.title, views:v.views, ageDays:v.age_days, dur:v.duration_sec }; }) };
  return '<article class="chan-card niche-card" data-cid="' + n.cid + '">'
    + shotHeaderHTML(vm, rank)
    + '<div class="chan-main">'
    + '<p class="chan-sub">' + esc(n.topic_fa) + ' • ' + esc(n.style_fa) + '</p>'
    + '<div class="tagchips-row"><span class="prov-chip">امتیاز موقت ' + faNum(n.score) + '</span>' + aiChip(n) + '</div>'
    + (n.description_fa ? '<p class="chan-desc">' + esc(n.description_fa) + '</p>' : '')
    + '<details class="why"><summary>جزئیات بررسی</summary>'
    + (n.pending_reason_fa ? '<p class="pend-note">' + faText(n.pending_reason_fa) + '</p>' : '')
    + (n.faceless_note_fa ? '<p class="verdict-note">' + esc(n.faceless_note_fa) + '</p>' : '')
    + (n.ai_labeled && n.ai_note_fa ? '<p class="ai-note">' + esc(n.ai_note_fa) + '</p>' : '')
    + (n.added_date ? '<p class="chan-added">افزوده‌شده: ' + faNum(esc(n.added_date)) + '</p>' /* R5 P2.10 */ : '')
    + '</details>'
    + '<div class="chan-foot"><button class="chan-open" type="button" data-opench="' + n.cid + '">باز کردن کانال</button></div>'
    + '</div></article>';
}
function renderNicheRejected(){
  var el = document.getElementById("nicheRejectedList");
  if(!el || typeof NICHES_REJECTED === "undefined") return;
  el.innerHTML = NICHES_REJECTED.map(function(r){
    return '<div class="rej-row"><span class="rn">' + esc(r.name) + '</span><span class="rr">' + esc(r.reason) + (r.also_niche_note ? ' — ' + esc(r.also_niche_note) : '') + '</span></div>';
  }).join("");
}
function renderPending(){
  var grid = document.getElementById("pendingGrid");
  if(!grid || typeof NICHES_PENDING === "undefined") return;
  var list = NICHES_PENDING.slice().sort(function(a,b){ return (b.score || 0) - (a.score || 0); });
  grid.innerHTML = list.map(function(n, i){ return pendingCardHTML(n, i + 1); }).join("");
}

/* ---------- init ---------- */
renderBpStrip();
renderEntrySection();
renderWavesSection();
renderChannels();
renderNiches();
renderPending();
renderNicheRejected();
syncChControls();
renderKeywords();
renderMyCompetitors();
renderCompetitors();
renderComments();
renderSaved();
seoEvaluate();
renderMock();
syncSaveButtons();
})();


;
(function(){try{var dv=document.getElementById("dataVersionLine");if(dv&&typeof LIVE!=="undefined"&&LIVE.generated_at){dv.textContent="نسخه‌ی داده‌ی این صفحه: اسنپ‌شات واحد "+LIVE.generated_at.slice(0,16).replace("T"," ")+" UTC — همه‌ی تب‌ها از همین نسخه می‌خوانند.";}}catch(e){}})();
(function(){try{var ageH=(Date.now()-SCAN_DATE.getTime())/3600000;if(ageH>24){var b=document.createElement("div");b.setAttribute("dir","rtl");b.style.cssText="background:#1A2130;color:#F3F4F6;padding:10px 14px;font-size:12.5px;text-align:center";b.textContent=" داده‌ی اسکن بیش از ۲۴ ساعت قدیمی است؛ سن ویدیوها با تاریخ امروز حساب می‌شود ولی رتبه‌بندی ممکن است کهنه باشد.";document.body.insertBefore(b,document.body.firstChild);}}catch(e){}})();
;

/* ===== SPEC UI layer + Loop R1: KPI line, honest filters, channel search, sheet ===== */
(function(){
  "use strict";
  var D = window.__DATA__ || {};
  var tg = (window.Telegram && window.Telegram.WebApp) || null;
  try{ if(tg){ tg.ready(); tg.expand(); tg.setHeaderColor("#0B0E14"); tg.setBackgroundColor("#0B0E14"); } }catch(e){}
  /* R4 P1.4: disableVerticalSwipes on the feed only, version-gated (Bot API
     7.7+) + try/catch; re-enabled in other views where swipe-close is expected */
  function swipeGate(feed){
    try{
      if(!tg || !tg.disableVerticalSwipes || !tg.enableVerticalSwipes) return;
      if(tg.isVersionAtLeast && !tg.isVersionAtLeast("7.7")) return;
      if(feed) tg.disableVerticalSwipes(); else tg.enableVerticalSwipes();
    }catch(e){}
  }
  swipeGate(true);
  function haptic(){ try{ if(tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light"); }catch(e){} }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function fa(n){ try{ return Number(n).toLocaleString("fa-IR"); }catch(e){ return String(n); } }
  function relFa(iso){ if(!iso) return ""; var m=Math.max(0,Math.round((Date.now()-Date.parse(iso))/60000));
    if(m<1) return "همین حالا"; if(m<60) return fa(m)+" دقیقه پیش";
    var h=Math.round(m/60); if(h<24) return fa(h)+" ساعت پیش"; return fa(Math.round(h/24))+" روز پیش"; }
  function faDate(iso){ try{ return new Intl.DateTimeFormat("fa-IR",{timeZone:"Asia/Tehran",day:"numeric",month:"long",year:"numeric"}).format(new Date(iso)); }catch(e){ return "امروز"; } }

  var live = D.LIVE || {}, stats = live.stats || {};
  var idx = {}; (D.CHANNEL_INDEX||[]).forEach(function(r){ idx[r.channel_id]=r; });
  var byVideo = {};
  (live.discoveries||[]).concat(live.strong_new_finds||[]).forEach(function(v){ byVideo[v.video_id]=v; });
  ((D.RADAR||{}).velocity_leaders||[]).forEach(function(v){ if(!byVideo[v.video_id]) byVideo[v.video_id]=v; });

  /* avatar/handle/subs lookup from panel sections */
  var chanInfo = {};
  function regChan(cid, info){ if(!cid) return; var cur = chanInfo[cid] || {}; Object.keys(info).forEach(function(k){ if(info[k]!=null && cur[k]==null) cur[k]=info[k]; }); chanInfo[cid]=cur; }
  ((D.CHANNELS||{}).truly||[]).concat((D.CHANNELS||{}).sustained||[]).forEach(function(c){ regChan(c.cid,{name:c.name,handle:c.handle,avatar:c.avatar,subs:c.subs,top:c.top,last10:c.last10}); });
  (D.NICHES||[]).concat(D.NICHES_PENDING||[]).forEach(function(n){ regChan(n.cid,{name:n.name,handle:n.handle,avatar:n.avatar_url,subs:n.subs,top3:n.top3_videos}); });
  ((D.MY_COMPETITORS||{}).competitors||[]).forEach(function(c){ regChan(c.channel_id,{name:c.title,handle:c.handle,avatar:c.avatar||c.avatar_url,subs:c.subs}); });
  ((D.PACK||{}).competitors||[]).forEach(function(c){ regChan(c.channel_id,{name:c.channel_title,handle:c.handle,avatar:c.avatar_url,subs:c.subs}); });

  document.body.classList.add("first-render");
  setTimeout(function(){ document.body.classList.remove("first-render"); }, 450);

  /* live dates everywhere */
  var genIso = live.generated_at || new Date().toISOString();
  document.querySelectorAll(".live-date-fa").forEach(function(el){ el.textContent = faDate(genIso); });
  var cutoffIso = new Date(Date.now()-90*86400000).toISOString();
  document.querySelectorAll(".fresh-cutoff-fa").forEach(function(el){ el.textContent = faDate(cutoffIso); });

  /* info-box: full text behind details, never amputated */
  document.querySelectorAll(".info-box").forEach(function(box){
    if(box.querySelector("details")) return;
    var html = box.innerHTML.trim();
    if(html.length < 220) return;
    box.innerHTML = "<details><summary>ترکیده یعنی چه؟</summary><div>" + html + "</div></details>";
  });

  /* --- header: live dot + relative sync + menu button (single 56px row) --- */
  var brand = document.querySelector(".brand h1");
  if(brand && live.generated_at){
    var s=document.createElement("span"); s.className="sync-rel";
    s.innerHTML='<span class="live-dot"></span>'+esc(relFa(live.generated_at));
    brand.appendChild(s);
  }
  var topIn = document.querySelector(".topbar-in");
  var menuBtn = document.createElement("button");
  menuBtn.className="menu-btn"; menuBtn.type="button"; menuBtn.setAttribute("aria-label","بخش‌های بیشتر");
  menuBtn.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  if(topIn) topIn.appendChild(menuBtn);

  /* R2 P1.6: KPI merged into the one muted status line (renderLive) */

  /* --- filter pills: counts = visible cards --- */
  var FILTERS = [
    ["all","همه"],["all_hits","کل‌کانال‌ترکیده"],["zero","۰ به ۱"],
    ["young","فوق‌جوان"],["nonai","غیر-AI"],["long","لانگ"]];
  var pills = document.createElement("div"); pills.className="fpills"; pills.id="specFilters";
  var liveGrid = document.getElementById("liveGrid");
  /* R3 P1.4 order: title -> status -> fpills -> grid */
  var liveHead = document.querySelector("#liveSection .live-head");
  var liveStatusEl = document.getElementById("liveStatus");
  if(liveStatusEl && liveStatusEl.parentNode) liveStatusEl.parentNode.insertBefore(pills, liveStatusEl.nextSibling);
  else if(liveHead && liveHead.parentNode) liveHead.parentNode.insertBefore(pills, liveHead.nextSibling);
  else if(liveGrid && liveGrid.parentNode) liveGrid.parentNode.insertBefore(pills, liveGrid);
  var allHitsGrid = document.createElement("div");
  allHitsGrid.className="allhits-grid"; allHitsGrid.id="allHitsGrid"; allHitsGrid.hidden=true;
  if(liveGrid && liveGrid.parentNode) liveGrid.parentNode.insertBefore(allHitsGrid, liveGrid.nextSibling);
  var note=document.createElement("p"); note.id="specFilterNote"; note.className="live-sub"; note.hidden=true;
  if(liveGrid && liveGrid.parentNode) liveGrid.parentNode.insertBefore(note, pills.nextSibling);

  function cardMeta(card){
    var vid = card.getAttribute("data-open"), ch = card.getAttribute("data-opench");
    var m = {};
    var base = (vid && byVideo[vid]) || null;
    var ci = idx[(base && base.channel_id) || ch] || null;
    if(ci) Object.keys(ci).forEach(function(k){ m[k]=ci[k]; });
    if(base) Object.keys(base).forEach(function(k){ if(base[k]!=null) m[k]=base[k]; });
    if(m.duration_sec==null && vid && D.DURATIONS && D.DURATIONS[vid]!=null) m.duration_sec=D.DURATIONS[vid];
    /* ai tri-state: index decides; payload false without index = unknown */
    if(ci) m.ai=(base&&base.ai===true)?true:ci.ai;
    else if(base&&base.channel_id&&base.ai!==true) m.ai=null;
    return (base||ci) ? m : null;
  }
  function isVideoCard(card){ return !!card.getAttribute("data-open"); }
  function pass(m,f,card){
    if(f==="all") return true; if(!m) return false;
    if(f==="all_hits") return !!m.all_hits;
    if(f==="zero") return !!m.zero_to_one;
    if(f==="young") return !!m.super_young;
    if(f==="nonai") return m.ai===false;
    if(f==="long") return isVideoCard(card) && m.duration_sec!=null && m.duration_sec>180;
    if(f==="short") return isVideoCard(card) && m.duration_sec!=null && m.duration_sec<=180;
    return true;
  }
  function allCards(){
    return Array.prototype.slice.call(document.querySelectorAll("#liveGrid .live-card:not(.is-short), #radarGrid .live-card:not(.is-short), #radarAlerts .live-card:not(.is-short)"));
  }
  var currentFilter = "all";
  function visibleCount(f){
    if(f==="all_hits") return (D.CHANNEL_INDEX||[]).filter(function(r){return r.all_hits;}).length;
    if(f==="all"){
      /* P0.2 count=visible in every state, incl. after expand */
      var sec=document.getElementById("liveSection");
      var expanded=sec&&sec.classList.contains("expanded");
      return document.querySelectorAll(expanded?"#liveGrid .live-card":"#liveGrid .live-card:not(.extra)").length
        + document.querySelectorAll("#radarGrid .live-card, #radarAlerts .live-card").length;
    }
    return allCards().filter(function(c){ return pass(cardMeta(c),f,c); }).length;
  }
  function renderPills(active){
    currentFilter = active;
    pills.innerHTML = FILTERS.map(function(f){
      return '<button type="button" class="fpill'+(f[0]===active?" on":"")+'" data-f="'+f[0]+'" aria-pressed="'+(f[0]===active)+'">'+f[1]+' ('+fa(visibleCount(f[0]))+')</button>';
    }).join("");
  }
  function allHitsCard(r){
    var info = chanInfo[r.channel_id] || {};
    var name = String(r.channel || info.name || "").trim();
    var subs = r.subs != null ? r.subs : info.subs;
    var med = Math.max(r.median_long || 0, r.median_short || 0, r.median_views || 0) || null;
    var ava = info.avatar ? '<img src="' + esc(info.avatar) + '" alt="آواتار کانال ' + esc(name) + '" loading="lazy" onerror="this.style.display=\'none\'" />'
      : '<span class="yt-ava-fb">' + esc(name.charAt(0).toUpperCase()) + '</span>';
    var ai = r.ai === true ? '<span class="ai-chip" dir="ltr">AI</span>'
      : (r.ai === false ? '' : '<span class="ai-chip ai-unk">❔ نامشخص</span>');
    /* R4 P0.6: why from row fields only; unknown AI stated in full words */
    var bits = [];
    var rep = cleanLabel(r.rep_label_fa || "");
    if(rep) bits.push(rep);
    if(med) bits.push('میانه‌ی بازدید ' + fa(Math.round(med)));
    if(r.effective_age_days != null) bits.push('سن مؤثر ' + fa(Math.round(r.effective_age_days)) + ' روز');
    if(r.video_count != null) bits.push(fa(r.video_count) + ' ویدیو');
    if(r.first_hit_video_num != null) bits.push('اولین هیت در ویدیوی شماره‌ی ' + fa(r.first_hit_video_num));
    if(r.faceless === true) bits.push('بدون چهره');
    if(r.ai === true) bits.push('محتوای AI با برچسب AI');
    else if(r.ai !== false) bits.push('❔ نامشخص — وضعیت AI هنوز بررسی نشده');
    var why = (typeof whyDetails === "function" && bits.length)
      ? whyDetails('<p>' + esc(bits.join(' • ')) + '</p>') : '';
    return '<article class="search-chan allhits-card" data-cid="' + esc(r.channel_id) + '">' + ava
      + '<div class="sc-main"><p class="sc-name ltr">' + esc(name) + '</p>'
      + '<p class="sc-meta">' + (info.handle ? esc(info.handle) + ' • ' : '') + fa(subs || 0) + ' مشترک'
      + (r.effective_age_days != null ? ' • سن مؤثر ' + fa(Math.round(r.effective_age_days)) + ' روز' : '')
      + (med ? ' • میانه ' + fa(Math.round(med)) + ' بازدید' : '') + '</p>'
      + '<p class="sc-meta">' + esc(rep) + ai + '</p>' + why + '</div>'
      + '<div class="allhits-actions">'
      + '<button class="chan-save" type="button" data-savech="' + esc(r.channel_id)
      + '" aria-pressed="false" aria-label="ذخیره‌ی کانال">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>'
      + '<button class="chan-open" type="button" data-opench="' + esc(r.channel_id) + '">باز کردن</button>'
      + '</div></article>';
  }
  /* P1.5 grid holes: dense flow backfills most; an unpaired Short
     before a final Long still leaves one hole — swap that Long ahead
     of the unpaired Short (minimal reorder, counts untouched). */
  function fixGridHoles(){
    ["liveGrid","radarGrid"].forEach(function(id){
      var grid=document.getElementById(id); if(!grid) return;
      for(var guard=0; guard<4; guard++){
        var sec=document.getElementById("liveSection");
        var expanded=sec&&sec.classList.contains("expanded");
        var items=Array.prototype.slice.call(grid.children).filter(function(el){
          return el.classList.contains("live-card") && el.style.display!=="none"
            && (expanded || !el.classList.contains("extra"));
        });
        var rows=[];
        items.forEach(function(el){
          var isShort=el.classList.contains("is-short"), placed=false;
          for(var r=0;r<rows.length&&!placed;r++){
            if(isShort){
              for(var c=0;c<2;c++) if(!rows[r][c]){ rows[r][c]=el; placed=true; break; }
            }else if(!rows[r][0]&&!rows[r][1]){ rows[r][0]=rows[r][1]=el; placed=true; }
          }
          if(!placed) rows.push(isShort?[el,null]:[el,el]);
        });
        var holeRow=-1;
        for(var r2=0;r2<rows.length-1;r2++) if(!rows[r2][0]||!rows[r2][1]){ holeRow=r2; break; }
        if(holeRow===-1) break;
        var unpaired=rows[holeRow][0]||rows[holeRow][1];
        var idx=items.indexOf(unpaired), longAfter=null;
        for(var i=idx+1;i<items.length;i++) if(!items[i].classList.contains("is-short")){ longAfter=items[i]; break; }
        if(!longAfter) break;
        grid.insertBefore(longAfter, unpaired);
      }
    });
  }
  function applyFilter(f){
    var liveSec=document.getElementById("liveSection");
    var radarSec=document.getElementById("radarSection");
    /* P0.1 filter scope: a non-«همه» pill hides every below-strip
       section, so the pill count describes the whole screen */
    document.body.classList.toggle("spec-filtered", f!=="all");
    if(f==="all_hits"){
      var rows=(D.CHANNEL_INDEX||[]).filter(function(r){return r.all_hits;});
      allHitsGrid.innerHTML=rows.map(allHitsCard).join("");
      allHitsGrid.hidden=false;
      if(liveGrid) liveGrid.style.display="none";
      if(radarSec) radarSec.style.display="none";
      var more=document.getElementById("liveMoreBtn"); if(more) more.style.display="none";
      note.hidden=false;
      note.innerHTML=fa(rows.length)+" کانال کل‌کانال‌ترکیده از فهرست کانال‌ها"
        +'<button type="button" class="spec-reset" data-spec-reset>نمایش همه‌ی بخش‌ها</button>';
      return;
    }
    allHitsGrid.hidden=true; allHitsGrid.innerHTML="";
    if(liveGrid) liveGrid.style.display="";
    if(radarSec) radarSec.style.display="";
    if(f==="all"){
      if(liveSec) liveSec.classList.remove("expanded");
      allCards().forEach(function(c){ c.style.display=""; });
      var btn=document.getElementById("liveMoreBtn");
      if(btn && document.querySelectorAll("#liveGrid .live-card").length>6){
        btn.style.display="";
        btn.setAttribute("aria-expanded","false");
        btn.textContent="مشاهده همه‌ی تازه‌ها ("+fa(document.querySelectorAll("#liveGrid .live-card").length)+")";
      }
      note.hidden=true; note.textContent="";
      fixGridHoles();
      return;
    }
    if(liveSec) liveSec.classList.add("expanded");
    var moreBtn=document.getElementById("liveMoreBtn");
    if(moreBtn) moreBtn.style.display="none"; /* P0.1: expand inside filter scope */
    var shown=0;
    allCards().forEach(function(card){
      var ok=pass(cardMeta(card),f,card);
      card.style.display=ok?"":"none"; if(ok) shown++;
    });
    note.hidden=false;
    note.innerHTML=(shown?fa(shown)+" کارت با این فیلتر":"کارتی با این فیلتر نیست.")
      +'<button type="button" class="spec-reset" data-spec-reset>نمایش همه‌ی بخش‌ها</button>';
    fixGridHoles();
  }
  note.addEventListener("click", function(e){
    if(e.target.closest && e.target.closest("[data-spec-reset]")){
      applyFilter("all"); renderPills("all"); haptic();
    }
  });
  var liveMoreBtn=document.getElementById("liveMoreBtn");
  if(liveMoreBtn) liveMoreBtn.addEventListener("click", function(){
    fixGridHoles(); renderPills(currentFilter);
  });
  fixGridHoles();
  renderPills("all");
  pills.addEventListener("click", function(e){
    var b=e.target.closest?e.target.closest(".fpill"):null; if(!b) return;
    haptic();
    var f=b.getAttribute("data-f");
    applyFilter(f);
    renderPills(f);
  });

  /* --- channel search (placeholder promise) --- */
  var searchExpanded=false;
  function searchChannels(q){
    q=q.trim().toLowerCase().replace(/^@+/,""); if(q.length<2) return [];
    var seen={}, out=[];
    function consider(cid,name,handle,avatar,subs,ai,extra){
      if(!name) return;
      var hay=(name+" "+(handle||"")).toLowerCase();
      if(hay.indexOf(q)===-1) return;
      var key=cid||name.toLowerCase();
      if(seen[key]) return; seen[key]=1;
      out.push({cid:cid,name:String(name).trim(),handle:handle,avatar:avatar,subs:subs,ai:ai,extra:extra});
    }
    (D.CHANNEL_INDEX||[]).forEach(function(r){
      var info=chanInfo[r.channel_id]||{};
      consider(r.channel_id,r.channel,info.handle,info.avatar,r.subs!=null?r.subs:info.subs,r.ai,
        [(r.all_hits?"کل‌کانال‌ترکیده":(r.zero_to_one?"۰ به ۱":"")),
         (r.effective_age_days!=null?"سن مؤثر "+fa(Math.round(r.effective_age_days))+" روز":"")]
          .filter(Boolean).join(" • ")); /* R5 P1.5 no dangling separator */
    });
    ((D.CHANNELS||{}).truly||[]).concat((D.CHANNELS||{}).sustained||[]).forEach(function(c){ consider(c.cid,c.name,c.handle,c.avatar,c.subs,c.ai,"کانال ترکیده"); });
    (D.NICHES||[]).forEach(function(n){ var ci2=idx[n.cid]||{}; consider(n.cid,n.name,n.handle,n.avatar_url,ci2.subs!=null?ci2.subs:n.subs,ci2.ai,"نیچ "+(n.topic_fa||"")); });
    ((D.MY_COMPETITORS||{}).competitors||[]).forEach(function(c){ consider(c.channel_id,c.title,c.handle,c.avatar,c.subs,c.ai,"رقیب من"); });
    (live.discoveries||[]).forEach(function(v){ var info=chanInfo[v.channel_id]||{}; var ci3=idx[v.channel_id]||{}; consider(v.channel_id,v.channel,info.handle,info.avatar,ci3.subs!=null?ci3.subs:(v.subs!=null?v.subs:info.subs),v.ai===true?true:ci3.ai,"در تازه‌ها"); });
    return out; /* R3 P2.1: cap is shown honestly in render, never as total */
  }
  function renderChannelSearch(){
    var input=document.getElementById("searchInput");
    var box=document.getElementById("channelSearchResults");
    if(!input||!box) return;
    var q=input.value.trim();
    if(q.length===1){ /* R5 P1.5: never a blank area */
      box.hidden=false;
      box.innerHTML='<h3 class="radar-subhead">کانال‌ها ('+fa(0)+')</h3>'
        +'<p class="empty-note">برای جستجوی کانال حداقل ۲ حرف بنویس.</p>';
      return;
    }
    if(q.length<2){ box.hidden=true; box.innerHTML=""; return; }
    var allRows=searchChannels(q);
    var rows=searchExpanded?allRows:allRows.slice(0,12);
    box.hidden=false;
    box.innerHTML='<h3 class="radar-subhead">کانال‌ها ('+fa(rows.length)+(allRows.length>rows.length?'+':'')+')</h3>'
      +(rows.length?rows.map(function(r){
        var ava=r.avatar?'<img src="'+esc(r.avatar)+'" alt="آواتار کانال '+esc(r.name)+'" loading="lazy" onerror="this.style.display=\'none\'" />'
          :'<span class="yt-ava-fb">'+esc(r.name.charAt(0).toUpperCase())+'</span>';
        var ai=r.ai===true?'<span class="ai-chip" dir="ltr">AI</span>':(r.ai===false?'':'<span class="ai-chip ai-unk">❔ نامشخص</span>');
        return '<article class="search-chan'+(r.cid?' has-actions':'')+'" data-cid="'+esc(r.cid||"")+'">'+ava
          +'<div class="sc-main"><p class="sc-name ltr">'+esc(r.name)+'</p>'
          +'<p class="sc-meta">'+[r.handle?esc(r.handle):'',r.subs!=null?fa(r.subs)+' مشترک':'',r.extra?esc(r.extra):''].filter(Boolean).join(' • ')+ai+'</p></div>'
          +(r.cid?'<div class="search-actions">'
            +'<button class="chan-save" type="button" data-savech="'+esc(r.cid)+'" aria-pressed="false" aria-label="ذخیره‌ی کانال">'
            +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></button>'
            +'<button class="chan-open" type="button" data-opench="'+esc(r.cid)+'">باز کردن</button></div>':'')
          +'</article>';
      }).join("")+(allRows.length>rows.length?'<button type="button" class="spec-reset" data-search-more>نمایش بیشتر ('+fa(allRows.length-rows.length)+' کانال دیگر)</button>':"")
      :'<p class="empty-note">کانالی با این اسم یا هندل در پنل نیست.</p>');
    var es=document.getElementById("emptyState");
    if(es && rows.length && es.style.display!=="none"){
      es.innerHTML="ویدیویی با این جستجو در ایده‌ها نیست، ولی "+fa(rows.length)+" کانال بالا پیدا شد.";
    }
  }
  var searchInput=document.getElementById("searchInput");
  if(searchInput) searchInput.addEventListener("input",function(){ searchExpanded=false; setTimeout(renderChannelSearch,0); });
  document.addEventListener("click",function(e){
    if(e.target.closest && e.target.closest("[data-search-more]")){ searchExpanded=true; renderChannelSearch(); }
  });

  /* --- bottom sheet with exit animation --- */
  var wrap=document.createElement("div"); wrap.className="sheet-wrap"; wrap.id="specSheet";
  wrap.innerHTML='<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div>'
    +'<button type="button" class="sheet-close" aria-label="بستن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
    +'<div id="sheetBody"></div></div>';
  document.body.appendChild(wrap);
  var closeTimer=null;
  function closeSheet(){
    if(!wrap.classList.contains("open")) return;
    wrap.classList.add("closing");
    clearTimeout(closeTimer);
    closeTimer=setTimeout(function(){ wrap.classList.remove("open"); wrap.classList.remove("closing"); },230);
  }
  wrap.querySelector(".sheet-bg").addEventListener("click",closeSheet);
  wrap.querySelector(".sheet-close").addEventListener("click",closeSheet);
  document.addEventListener("keydown",function(e){ if(e.key==="Escape") closeSheet(); }); /* R3 P2.5 */
  function openSheet(html){
    clearTimeout(closeTimer); wrap.classList.remove("closing");
    document.getElementById("sheetBody").innerHTML=html;
    requestAnimationFrame(function(){ wrap.classList.add("open"); });
    haptic();
  }
  function badges(r){
    var h="";
    if(r.all_hits) h+=' <span class="badge-em">کل‌کانال‌ترکیده</span>';
    if(r.zero_to_one) h+=' <span class="badge-am">انفجار ۰ به ۱</span>';
    if(r.super_young) h+=' <span class="badge-am">فوق‌جوان</span>';
    if(r.ai===true) h+=' <span class="badge-ai">AI</span>';
    else if(r.ai!==false) h+=' <span class="badge-ai ai-unk-badge">❔ نامشخص</span>';
    return h;
  }
  function channelSheet(r){
    var info=chanInfo[r.channel_id]||{};
    var subs=r.subs!=null?r.subs:info.subs;
    var med = Math.max(r.median_long||0, r.median_short||0, r.median_views||0) || null;
    var seen={}, vids=[];
    function addVid(id,title,views,mult,score){
      if(!id||seen[id]) return; seen[id]=1;
      vids.push({id:id,title:title,views:views||0,mult:mult,score:score});
    }
    (live.discoveries||[]).concat(live.strong_new_finds||[]).forEach(function(v){
      if(v.channel_id===r.channel_id) addVid(v.video_id,v.title,v.views_now,v.multiple,v.score);
    });
    if(info.top) addVid(info.top.id,info.top.t,info.top.v,info.top.m,null);
    (info.last10||[]).forEach(function(v){ addVid(v.id,v.t,v.v,v.m,null); });
    (info.top3||[]).forEach(function(v){ addVid(v.id,v.title,v.views,null,null); });
    vids.sort(function(a,b){return b.views-a.views;});
    vids=vids.slice(0,3);
    var vh=vids.map(function(v){
      var pill=(typeof multPill==="function")?multPill(v.mult):"";
      return '<div class="lrow" data-open="'+esc(v.id)+'" role="button" tabindex="0" aria-label="تماشا در یوتیوب: '+esc(v.title)+'">'
      +'<img src="https://i.ytimg.com/vi/'+esc(v.id)+'/mqdefault.jpg" alt="تامبنیل: '+esc(v.title)+'" loading="lazy" onerror="this.style.visibility=\'hidden\'" />'
      +'<span class="lt ltr">'+esc(v.title)
      +'<span class="lv">'+fa(v.views)+' بازدید'+(v.score!=null?' • امتیاز ویدیو '+fa(Math.round(v.score*10)/10)+' از ۱۰۰':'')+'</span></span>'
      +pill+'</div>'; }).join("");
    openSheet(
      "<h3>"+esc(String(r.channel||info.name||"").trim())+"</h3>"+
      '<p style="margin:4px 0">'+badges(r)+'</p>'+
      '<p class="sub">'+fa(subs||0)+' مشترک • '+fa(r.video_count||"—")+' ویدیو'+(info.handle?' • <span dir="ltr">'+esc(info.handle)+'</span>':'')+'</p>'+
      '<div class="sheet-grid">'+
      '<div class="cell"><b>'+(r.effective_age_days!=null?fa(Math.round(r.effective_age_days)):"—")+'</b><span>سن مؤثر (روز)</span></div>'+
      '<div class="cell"><b>'+(med?fa(Math.round(med)):"—")+'</b><span>میانه‌ی بازدید</span></div>'+
      '<div class="cell"><b>'+(r.sub_conv_per_1k!=null?fa(r.sub_conv_per_1k):"—")+'</b><span>جذب ساب /هزار</span></div>'+
      '<div class="cell"><b>'+(r.creation_age_days!=null?fa(Math.round(r.creation_age_days)):"—")+'</b><span>سن ساخت (روز)</span></div>'+
      '<div class="cell"><b>'+(r.first_hit_video_num!=null?fa(r.first_hit_video_num):"—")+'</b><span>ویدیوی اولین هیت</span></div>'+
      '<div class="cell"><b>'+esc(String(r.rep_label_fa||"—").replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,"").trim())+'</b><span>اعتبار</span></div></div>'+
      (vh?'<p style="font-weight:700;margin:14px 0 2px">ویدیوهای برتر</p>'+vh:"")+
      '<a class="yt-btn" href="https://www.youtube.com/channel/'+esc(r.channel_id)+'" target="_blank" rel="noopener">باز کردن در یوتیوب</a>');
  }
  document.addEventListener("click", function(e){
    /* R3: radar alert opens the channel sheet (why/stats in-app) */
    var alertCard=e.target.closest?e.target.closest(".chan-alert"):null;
    if(alertCard && !(e.target.closest("[data-save],[data-savech],details.why"))){
      var ar=idx[alertCard.getAttribute("data-opench")];
      if(ar){ channelSheet(ar); return; }
    }
    var card=e.target.closest?e.target.closest(".chan-card,.comp-card,.search-chan"):null;
    if(!card) return;
    if(e.target.closest("button,a,input,select,summary,details")) return;
    var cid=card.getAttribute("data-cid");
    var r=cid?idx[cid]:null;
    if(r) channelSheet(r);
  });

  /* --- menu sheet: remaining views + quota/scan (moved out of header) --- */
  var MENU_ICONS={
    ideas:'<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3Z"/></svg>',
    keywords:'<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3M17 6l3 3M14 9l2.5 2.5"/></svg>',
    tools:'<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18v3h3l5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7Z"/></svg>',
    mine:'<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.5L6 21Z"/></svg>'};
  var MENU=[["ideas","ایده‌ها"],["keywords","کلمات کلیدی"],
            ["tools","ابزارها و ماشین‌حساب درآمد"],["mine","ذخیره‌شده‌های من"]];
  function syncTabs(name){
    var map={niches:"niches",competitors:"waves"};
    document.querySelectorAll(".bnav-in [data-tab]").forEach(function(x){
      var t=x.getAttribute("data-tab"), on=false;
      if(map[name]) on=(t===map[name]);
      else if(name==="channels") on=(t==="live"||t==="channels")
        ? x.getAttribute("aria-pressed")==="true" : false;
      x.setAttribute("aria-pressed", on?"true":"false");
    });
    if(name==="channels" && !document.querySelector('.bnav-in [data-tab][aria-pressed="true"]')){
      var c=document.querySelector('.bnav-in [data-tab="channels"]');
      if(c) c.setAttribute("aria-pressed","true");
    }
  }
  function goView(name){
    if(typeof disarmDeletes==="function" && typeof _delArm!=="undefined" && _delArm) disarmDeletes(); /* R5 P0.1 */
    swipeGate(name==="channels");
    document.querySelectorAll(".view").forEach(function(v){ v.classList.toggle("active", v.id==="view-"+name); });
    syncTabs(name);
    try{ history.pushState(null,"","#"+name); }catch(e){}
    window.scrollTo(0,0);
  }
  menuBtn.addEventListener("click", function(){
    var q=D.QUOTA||{};
    var quotaLine=(q.searches_used!=null)
      ? '<p class="sub">سهمیه یوتیوب امروز: جستجو '+fa(q.searches_used)+' از '+fa(q.searches_limit||0)
        +' • واحد حدود '+fa(q.units_display!=null?q.units_display:(q.units_used_approx||0))+' از '+fa(q.units_limit||0)
        +'<br>آخرین اسکن: '+esc(faDate(genIso))+' • فقط ویدیوهای زیر ۳ ماه</p>' : "";
    openSheet("<h3 dir=\"rtl\" style=\"text-align:right\">بخش‌های بیشتر</h3>"+quotaLine+MENU.map(function(m){
      return '<button type="button" class="menu-item" data-go="'+m[0]+'">'+MENU_ICONS[m[0]]+m[1]+"</button>"; }).join(""));
    wrap.querySelectorAll("[data-go]").forEach(function(b){
      b.addEventListener("click",function(){ closeSheet(); goView(b.getAttribute("data-go")); });
    });
  });

  /* --- R2: radar alert photos from panel lookup (initial fallback) --- */
  document.querySelectorAll("#radarAlerts .chan-alert").forEach(function(card){
    var info=chanInfo[card.getAttribute("data-opench")]||{};
    var slot=card.querySelector(".alert-ava");
    if(info.avatar && slot){
      var img=document.createElement("img");
      img.className="alert-ava"; img.src=info.avatar; img.alt="آواتار کانال "+(info.name||""); img.setAttribute("loading","lazy");
      img.onerror=function(){ img.remove(); };
      slot.replaceWith(img);
    }
  });

  /* --- R2 P2.1: hunt panel into details; long paras never mid-cut --- */
  var hunt=document.querySelector("#view-ideas .discovery");
  if(hunt){
    var hw=document.createElement("details"); hw.className="hunt-wrap"; hw.id="huntWrap";
    hw.innerHTML="<summary>فیلتر شکار جوان و پربازدید</summary>";
    hunt.parentNode.insertBefore(hw,hunt); hw.appendChild(hunt);
  }
  /* R3 P1.5 text walls -> details; nothing deleted, never mid-sentence */
  document.querySelectorAll(".view-head").forEach(function(head){
    var ps=Array.prototype.slice.call(head.querySelectorAll("p"));
    var long=ps.filter(function(p){ return (p.textContent||"").trim().length>=90; });
    if(!long.length) return;
    var d=document.createElement("details"); d.className="long-note";
    d.innerHTML="<summary>توضیح بیشتر</summary>";
    head.appendChild(d);
    ps.forEach(function(p){
      var txt=(p.textContent||"").trim();
      if(p.classList.contains("date-note")){ d.appendChild(p); return; }
      if(txt.length<90) return;
      var clone=p.cloneNode(true); d.appendChild(clone);
      /* surface = one short sentence (~60 chars); full text in details */
      var SHORT={"کانال‌های ترکیده":"کانال‌های جوان با انفجار تکرارشونده، نه یک ویدیوی شانسی.",
        "فرصت کلمات کلیدی":"کلمات کلیدی مرتب‌شده بر اساس نمره‌ی فرصت.",
        "رقیب‌های من":"رقیب‌هایی که خودت انتخاب کردی، با تحلیل روزانه.",
        "واچ‌لیست":"شش کانال بدون چهره‌ی کشف‌شده زیر نظرند.",
        "مردم زیر ویدیو":"معدن‌کاوی کامنت‌ها برای زبان واقعی مخاطب.",
        "ابزارها":"دو ابزار آفلاین در گوشی‌ات؛ داده‌ای جایی نمی‌رود."};
      var h2=head.querySelector("h2"), surface=null;
      if(h2) for(var k in SHORT) if(h2.textContent.indexOf(k)!==-1) surface=SHORT[k];
      var m=txt.match(/^[^.؟!]+[.؟!]/);
      p.textContent=surface||(m?m[0].trim():txt);
    });
  });
  document.querySelectorAll(".sust-sub").forEach(function(p){
    if((p.textContent||"").trim().length<170 || p.closest("details")) return;
    var d=document.createElement("details"); d.className="sust-wrap";
    d.innerHTML="<summary>درباره‌ی این بخش</summary>";
    p.parentNode.insertBefore(d,p); d.appendChild(p);
  });
  document.querySelectorAll(".bp-formula, .entry-sub").forEach(function(p){
    if(p.id==="moneyOut" || p.closest("#view-tools") || p.closest("details")) return;
    if((p.textContent||"").trim().length<170) return;
    var d=document.createElement("details"); d.className="long-note";
    d.innerHTML="<summary>توضیح بیشتر</summary>";
    p.parentNode.insertBefore(d,p); d.appendChild(p);
  });
  var ideasFooter=document.querySelector("#view-ideas footer");
  if(ideasFooter && !ideasFooter.querySelector("details.ideas-tail")){
    var tail=document.createElement("details"); tail.className="ideas-tail";
    tail.innerHTML="<summary>چطور بخوانیم و روش</summary>";
    Array.prototype.slice.call(ideasFooter.children).forEach(function(n){ tail.appendChild(n); });
    ideasFooter.appendChild(tail);
  }
  var ce=document.getElementById("chanEmpty");
  if(ce && typeof emptyState==="function") ce.innerHTML=emptyState('filter','با این فیلترها کانالی نیست',
    'فیلتر «فقط بدون چهره» را خاموش کن یا عددها را کمتر کن.','حذف فیلترها','clear-chan');
  var ne=document.getElementById("nicheEmpty");
  if(ne && typeof emptyState==="function") ne.innerHTML=emptyState('search','نیچی پیدا نشد',
    'با این جستجو و فیلتر نیچی نیست؛ فیلتر موضوع را عوض کن یا جستجو را خالی کن.','حذف فیلترها','clear-niche');

  /* R3 P2.6: every below-fold thumb lazy (attribute, not just property) */
  document.querySelectorAll("img:not([loading])").forEach(function(im){ im.setAttribute("loading","lazy"); });

  /* --- waves move into competitors view --- */
  var waves=document.getElementById("wavesSection"), comp=document.getElementById("view-competitors");
  if(waves&&comp) comp.appendChild(waves);

  /* --- 4-tab bar, line SVG icons --- */
  var ICONS={
    live:'<svg viewBox="0 0 24 24"><path d="M3 12h4l2.5-6 4 12L16 12h5"/></svg>',
    channels:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9.5 5 2.5-5 2.5z"/></svg>',
    niches:'<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
    waves:'<svg viewBox="0 0 24 24"><path d="M2 12c2.5-4 5-4 7.5 0s5 4 7.5 0 3.5-3 5-1.5"/><path d="M2 17c2.5-4 5-4 7.5 0s5 4 7.5 0 3.5-3 5-1.5"/></svg>'};
  var TABS=[["live","زنده","channels","liveSection"],["channels","کانال‌ها","channels","chanList"],
            ["niches","نیچ‌ها","niches",null],["waves","موج‌ها و رقبا","competitors",null]];
  var bnavIn=document.querySelector(".bnav-in");
  if(bnavIn){
    bnavIn.innerHTML=TABS.map(function(t,i){
      return '<button type="button" data-tab="'+t[0]+'" aria-pressed="'+(i===0)+'">'+ICONS[t[0]]+"<span>"+t[1]+"</span></button>"; }).join("");
    bnavIn.addEventListener("click",function(e){
      var b=e.target.closest?e.target.closest("[data-tab]"):null; if(!b) return;
      haptic();
      bnavIn.querySelectorAll("[data-tab]").forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false");});
      var t=TABS.filter(function(x){return x[0]===b.getAttribute("data-tab");})[0];
      if(t[0]==="channels" && currentFilter!=="all"){ applyFilter("all"); renderPills("all"); }
      goView(t[2]);
      if(t[3]){ var el=document.getElementById(t[3])||document.querySelector(".chan-list");
        if(el) setTimeout(function(){ el.scrollIntoView({behavior:"smooth",block:"start"}); },60); }
    });
  }
})();


;

/* R2 P1.1 expandable header search; search behavior = existing
   searchInput listeners, untouched. P2.3 empty-state CTA delegate. */
(function(){
  var t=document.getElementById("searchToggle"),row=document.getElementById("searchRow"),
      inp=document.getElementById("searchInput"),clr=document.getElementById("searchClear"),
      dot=document.getElementById("searchDot");
  if(t&&row&&inp){
    function sync(){ if(clr) clr.hidden=!inp.value; if(dot) dot.hidden=!inp.value||!row.hidden; }
    function open(){ row.hidden=false; document.body.classList.add("search-open"); t.setAttribute("aria-expanded","true"); sync(); inp.focus(); }
    function close(clear){
      if(clear&&inp.value){ inp.value=""; inp.dispatchEvent(new Event("input",{bubbles:true})); }
      row.hidden=true; document.body.classList.remove("search-open"); t.setAttribute("aria-expanded","false"); sync();
    }
    t.addEventListener("click",function(){ row.hidden?open():close(false); });
    if(clr) clr.addEventListener("click",function(){ close(true); t.focus(); });
    inp.addEventListener("input",sync);
    inp.addEventListener("keydown",function(e){ if(e.key==="Escape") close(true); });
    sync();
  }
  document.addEventListener("click",function(e){
    var b=e.target.closest?e.target.closest("[data-es-action]"):null; if(!b) return;
    var a=b.getAttribute("data-es-action");
    if(a==="clear-filters"){
      var p=document.querySelector('.fpill[data-f="all"]'); if(p) p.click();
      var cf=document.getElementById("clearFiltersBtn"); if(cf) cf.click();
    }
    if(a==="goto-ideas"){ location.hash="ideas"; }
    if(a==="clear-search"&&inp){ inp.value=""; inp.dispatchEvent(new Event("input",{bubbles:true})); }
    if(a==="clear-chan"){ var cc=document.getElementById("chClearBtn"); if(cc) cc.click(); }
    if(a==="clear-niche"){
      var np=document.querySelector('[data-ntopic="all"]'); if(np) np.click();
      var ns=document.getElementById("nicheSearch");
      if(ns){ ns.value=""; ns.dispatchEvent(new Event("input",{bubbles:true})); }
    }
  });
})();

;

/* 3-tier long-form hunting UI (Yousef 2026-12-13) */
(function(){
  var D = window.__DATA__ || {};
  var TV = D.TIERED_VIDEOS || {};
  var grid = document.getElementById("tierGrid");
  var sw = document.getElementById("tierSwitch");
  var note = document.getElementById("tierNote");
  var nonAiBtn = document.getElementById("tierNonAi");
  if(!grid || !sw) return;
  function esc(s){ return String(s==null?"":s).replace(/[&<>\"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function fa(n){ try{ return Number(n).toLocaleString("fa-IR"); }catch(e){ return String(n); } }
  function compact(n){ if(n==null) return "—"; if(n>=1e6) return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M"; if(n>=1e3) return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K"; return String(Math.round(n)); }
  function dur(s){ s=Math.round(s||0); var m=Math.floor(s/60), r=s%60; return m+":"+(r<10?"0":"")+r; }
  function haptic(){ try{ var tg=window.Telegram&&window.Telegram.WebApp; if(tg&&tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light"); }catch(e){} }
  var TIERS=[["tier1","🔥 درجه ۱"],["tier2","⚡ درجه ۲"],["tier3","💎 درجه ۳"]];
  var cur="tier1", nonAi=false;
  function items(t){ return (TV[t]||[]).filter(function(v){ return !nonAi || v.ai!==true; }); }
  function renderSwitch(){
    sw.innerHTML=TIERS.map(function(t){
      var n=(TV.counts&&TV.counts[t[0]]!=null)?TV.counts[t[0]]:(TV[t[0]]||[]).length;
      return '<button type="button" role="tab" class="tier-seg'+(t[0]===cur?" on":"")+'" data-tier="'+t[0]+'" aria-pressed="'+(t[0]===cur)+'">'+t[1]+" ("+fa(n)+")</button>";
    }).join("");
  }
  function card(v){
    var ai = v.ai===true ? '<span class="ai-chip" dir="ltr">AI</span>'
      : (v.ai===false ? "" : '<span class="ai-chip ai-unk">❔ نامشخص</span>');
    var badges='<span class="tier-badge vph">'+compact(v.vph)+' VPH</span>'
      +'<span class="tier-badge vs">V/S '+(v.views_subs!=null?fa(v.views_subs)+"×":"—")+'</span>'
      +(v.multiple!=null?'<span class="tier-badge mult">'+fa(v.multiple)+'×</span>':"")
      +ai;
    var meta=esc(v.channel||"")+" • سن مؤثر کانال "+fa(Math.round(v.effective_age_days||0))+" روز"
      +" • "+compact(v.views)+" بازدید • سن ویدیو "+fa(v.video_age_days)+" روز";
    return '<a class="tier-card" href="'+esc(v.url)+'" target="_blank" rel="noopener">'
      +'<div class="tier-thumb"><img src="'+esc(v.thumbnail)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'" />'
      +'<span class="tier-dur">'+dur(v.duration_sec)+'</span></div>'
      +'<div class="tier-body"><div class="tier-badges">'+badges+'</div>'
      +'<p class="tier-title">'+esc(v.title)+'</p>'
      +'<p class="tier-meta">'+meta+'</p></div></a>';
  }
  function render(){
    renderSwitch();
    var list=items(cur);
    grid.innerHTML=list.length?list.map(card).join("")
      :'<p class="tier-empty">در این درجه فعلاً ویدیویی نیست.</p>';
    if(note) note.textContent=fa(list.length)+" ویدیو"+(nonAi?" (AI مخفی شده)":"");
    if(nonAiBtn){ nonAiBtn.classList.toggle("on",nonAi); nonAiBtn.setAttribute("aria-pressed",String(nonAi)); }
  }
  sw.addEventListener("click",function(e){
    var b=e.target.closest?e.target.closest("[data-tier]"):null; if(!b) return;
    cur=b.getAttribute("data-tier"); render(); haptic();
  });
  if(nonAiBtn) nonAiBtn.addEventListener("click",function(){ nonAi=!nonAi; render(); haptic(); });
  render();
})();
