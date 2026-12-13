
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
      if(tg.setHeaderColor){ try{ tg.setHeaderColor('#0f0f0f'); }catch(e){} }
    }
  }catch(e){}
})();

/* ---------- Seed data: real rows from the Dec 10, 2026 YouTube Data API scans ----------
   views / subs / multiple / viewsPerSub copied from the scan files in
   ~/workspace/youtube-panel/scans (cat-*.json, en-*.json, live-test-badges.json).
   Views/day is computed below from views + published date vs the scan date.
   Video titles and channel names stay in the original English, exactly as on YouTube;
   all analysis text (why / remake) is in Persian. */
var SCAN_DATE = new Date(Date.UTC(2026,11,13));
/* ===== LIVE datacenter — sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var LIVE = window.__DATA__.LIVE;
var BOT_SAVED = window.__DATA__.BOT_SAVED;
/* ===== رادار کانال‌ها — sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var RADAR = window.__DATA__.RADAR;
/* ===== رقیب‌های من — competitors_refresh.py هر روز و sync هر ۳۰ دقیقه این آبجکت را بازنویسی می‌کند ===== */
var MY_COMPETITORS = window.__DATA__.MY_COMPETITORS;
/* سهمیه‌ی YouTube Data API — اسکن روزانه این مقادیر را تازه می‌کند */
var QUOTA = window.__DATA__.QUOTA;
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
/* ===== قانون سخت کاربر: فقط ویدیوهای زیر ۳ ماه (انتشار از ۱۴ سپتامبر ۲۰۲۶ به بعد، نسبت به اسکن ۲۲ آذر ۱۴۰۵) =====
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
  var t = esc(s);
  t = t.replace(/\d+\s?(?:BC|AD|BCE|CE)(?:\s?[\u2013\u2014-]\s?\d+\s?(?:BC|AD|BCE|CE))?/g, function(m){ return '<bdi dir="ltr">' + m + '</bdi>'; });
  t = t.replace(/\bnon-AI\b/g, '<bdi dir="ltr">non-AI</bdi>');
  return t;
}
function fmt(n){
  if(n >= 999500000) return (n/1e9).toFixed(2).replace(/\.?0+$/,"") + " میلیارد";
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
function aiChip(x){
  if(!x) return "";
  /* چیپ AI فقط از فلگ داده‌ی خودِ آیتم می‌آید، نه از لیست نام کانال‌ها */
  function flag(v){ return v === true || v === 1 || v === "true"; }
  var is = x === true || flag(x.ai) || flag(x.ai_labeled) || flag(x.is_ai);
  if(is) return '<span class="ai-chip" dir="ltr" title="محتوای AI باکیفیت — با برچسب AI">AI</span>';
  /* صداقت حکم: ai===null صریح یعنی نامشخص، هرگز تمیز نشان داده نمی‌شود */
  if(x && x.ai === null) return '<span class="ai-chip unknown" title="وضعیت AI هنوز تأیید نشده">❔ نامشخص</span>';
  return "";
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
              youngActive:false, maxAgeDays:85, minViews:4000000 };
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
    var age = ageText(v);
    var dur = durFmt(v.dur);
    html += '<button class="hero-card" type="button" data-open="' + v.id + '" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
      + '<span class="thumbwrap' + (v.fmt === "short" ? ' is-short' : '') + '" style="border-radius:0">'
      + '<img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
      + '<span class="thumb-fallback">' + multFmt(v.mult) + '<small>' + esc(v.channel) + '</small></span>'
      + '<span class="rank">رتبه‌ی ' + faNum(i+1) + ' در اسکن</span>'
      + (dur ? '<span class="dur-badge">' + dur + '</span>' : '')
      + '<span class="mult">' + multFmt(v.mult) + '</span>'
      + '</span>'
      + '<span class="hbody"><span class="htitle ltr">' + esc(v.title) + '</span>'
      + '<span class="hmeta"><span class="ch ltr">' + esc(v.channel) + '</span> ' + aiChip(v) + ' • ' + fmt(v.views) + ' بازدید' + (age ? ' • ' + age : ' • تاریخ نامشخص') + (v.subs ? ' • ' + fmt(v.subs) + ' مشترک' : '') + '</span></span>'
      + '</button>';
  });
  document.getElementById("heroGrid").innerHTML = html;
  document.querySelector(".hero").style.display = top.length ? "" : "none";
  document.getElementById("heroTitle").innerHTML = state.fmt === "short"
    ? 'بزرگ‌ترین <span class="hot">انفجارهای شورت</span> در اسکن ۲۲ آذر 🔥'
    : 'بزرگ‌ترین <span class="hot">انفجارهای بلند</span> در اسکن ۲۲ آذر 🔥';
  document.getElementById("heroSub").textContent = 'سه ضریب پدیده‌ی برتر از میان نتایج فیلتر فعلی — این سه کارت در شبکه‌ی پایین تکرار نمی‌شوند.';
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
    html += '<button class="chip' + (n === 0 ? " dim" : "") + '" type="button" data-cat="' + c.key + '" aria-pressed="' + (savedCat === c.key) + '">' + c.label + ' <span class="chip-count">(' + faNum(n) + ')</span></button>';
  });
  state.cat = savedCat;
  document.getElementById("chips").innerHTML = html;
}

/* ---------- cards ---------- */
function cardHTML(v){
  var vd = verdict(v.mult);
  var age = ageText(v);
  var vpd = viewsPerDay(v);
  var dur = durFmt(v.dur);
  var metaBits = [];
  if(age) metaBits.push(age);
  return '<article class="card">'
    + '<div class="thumbwrap' + (v.fmt === "short" ? ' is-short' : '') + '" data-open="' + v.id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
    + '<img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
    + '<span class="thumb-fallback">' + multFmt(v.mult) + '<small>' + esc(v.channel) + '</small></span>'
    + '<span class="verdict ' + vd[1] + '">' + vd[0] + '</span>'
    + (dur ? '<span class="dur-badge">' + dur + '</span>' : '')
    + '<span class="mult-badge">' + multFmt(v.mult) + '</span>'
    + '</div>'
    + '<div class="card-body">'
    + '<h3 class="card-title ltr" data-open="' + v.id + '">' + esc(v.title) + '</h3>'
    + '<p class="views-big">👁 <b>' + faNum(fmtFull(v.views)).replace(/,/g,"٬") + '</b> بازدید</p>'
    + '<p class="channel"><span class="ch ltr">' + esc(v.channel) + '</span>' + aiChip(v) + (typeof timGainChip === "function" ? timGainChip(v) : "")
    + (v.fmt === "short" ? '<span class="fmt-badge short">شورت</span>' : '<span class="fmt-badge long">ویدیوی بلند</span>')
    + (v.faceless ? '<span class="faceless">بدون چهره ✓</span>' : '') + '</p>'
    + '<p class="meta">' + metaBits.join(" • ") + '</p>'
    + '<div class="stats">'
    + (vpd ? '<span class="stat hot">⚡ <b class="num">' + fmtFull(vpd) + '</b> بازدید در روز</span>' : '')
    + (v.subs ? '<span class="stat"><b class="num">' + fmtFull(Math.round(v.vps)) + '×</b> بازدید به ازای هر مشترک</span>' + '<span class="stat"><b>' + fmt(v.subs) + '</b> مشترک</span>' : '<span class="stat">مشترک کانال <b>نامشخص</b></span>')
    + (v.mult ? '<span class="stat">میانه‌ی کانال <b>' + fmt(Math.round(v.views / v.mult)) + '</b></span>' : '<span class="stat">میانه‌ی کانال هنوز ثبت نشده</span>')
    + '</div>'
    + '<button class="save-btn" type="button" data-save="' + v.id + '">☆ ذخیره در ایده‌های من</button>'
    + '<details class="why"><summary>چرا ترکید؟</summary>'
    + '<p>' + esc(v.why) + '</p>'
    + '<p class="remake"><b>زاویه‌ی بازسازی:</b> ' + esc(v.remake) + '</p>'
    + '</details>'
    + '</div></article>';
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
function passesYoung(v){
  if(v.views < state.minViews) return false;
  var d = daysSince(v.pub);
  if(d === null) return false;
  return d <= state.maxAgeDays;
}
function filtered(){
  var q = state.q.trim().toLowerCase();
  lastExcludedNoDate = 0;
  var list = VIDEOS.filter(function(v){
    if(!passesBase(v, q)) return false;
    if(state.youngActive){
      if(v.pub === null && v.views >= state.minViews) lastExcludedNoDate++;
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
  return VIDEOS.filter(function(v){ return passesBase(v, q) && passesYoung(v); }).length;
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
        msg = "«" + esc(q) + "» در پنل هست، ولی فیلتر «جوان و پربازدید» پنهانش کرده است.";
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
      msg = "به‌خاطر فیلتر «جوان و پربازدید» چیزی پیدا نشد — در این بخش ویدیویی با حداکثر " + faNum(state.maxAgeDays) + " روز عمر و حداقل " + faNum(fmtFull(state.minViews)) + " بازدید نیست.";
      btns = '<br><button class="clear-btn" type="button" data-fix="noYoung" style="margin-top:12px">حذف فیلتر جوان و پربازدید</button>';
    }else{
      msg = "با این فیلترها چیزی پیدا نشد.";
      btns = '<br><button class="clear-btn" type="button" data-fix="clearAll" style="margin-top:12px">حذف همه‌ی فیلترها</button>';
    }
    es.innerHTML = msg + btns;
  }
  var catLabel = state.cat === "all" ? "همه‌ی دسته‌ها" : (CATEGORIES.filter(function(c){return c.key===state.cat;})[0] || {}).label;
  var fmtLabel = state.fmt === "short" ? "شورت‌ها" : "ویدیوهای بلند";
  var baseCount = VIDEOS.filter(function(v){ var keepY = state.youngActive; state.youngActive = false; var okB = passesBase(v, state.q.trim().toLowerCase()); state.youngActive = keepY; return okB; }).length;
  document.getElementById("countNote").textContent = faNum(list.length) + " از " + faNum(baseCount) + " ویدیوی واجد شرایط • " + fmtLabel + " • " + catLabel;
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
    bar.innerHTML = "<span>فیلتر فعال: حداکثر " + faNum(state.maxAgeDays) + " روز • حداقل " + faNum(fmtFull(state.minViews)) + " بازدید — " + faNum(list.length) + " از " + faNum(totalFmt) + " ویدیو</span>"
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
    ys.textContent = "فیلتر فعاله: حداکثر " + faNum(state.maxAgeDays) + " روز عمر • حداقل " + faNum(fmtFull(state.minViews)) + " بازدید";
    ys.classList.add("on");
  }else{
    yc.textContent = faNum(youngPotentialCount()) + " ویدیو با عددهای فعلی جور درمیاد";
    ys.textContent = "فیلتر غیرفعاله — برای شکار، دکمه‌ی «💎 جوان و پربازدید» رو بزن یا عددی رو تغییر بده";
    ys.classList.remove("on");
  }
  var pb = document.getElementById("youngPresetBtn");
  var presetOn = state.youngActive && state.maxAgeDays === 85 && state.minViews === 4000000;
  pb.classList.toggle("on", presetOn);
  pb.setAttribute("aria-pressed", presetOn ? "true" : "false");
  pb.textContent = presetOn ? "💎 جوان و پربازدید ✓" : "💎 جوان و پربازدید";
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
  document.getElementById("ageRange").value = state.maxAgeDays;
  document.getElementById("ageInput").value = state.maxAgeDays;
  document.getElementById("viewsInput").value = state.minViews;
  document.getElementById("ageValLabel").textContent = faNum(state.maxAgeDays) + " روز";
  document.getElementById("viewsValLabel").textContent = faNum(fmtFull(state.minViews)) + " بازدید";
  var chips = document.querySelectorAll("[data-views]");
  for(var i=0;i<chips.length;i++) chips[i].setAttribute("aria-pressed", parseInt(chips[i].getAttribute("data-views"),10) === state.minViews ? "true" : "false");
}
function activateYoung(){ state.youngActive = true; syncYoungControls(); render(); }
document.getElementById("ageRange").addEventListener("input", function(e){
  state.maxAgeDays = clampAge(e.target.value); activateYoung();
});
document.getElementById("ageInput").addEventListener("input", function(e){
  if(e.target.value === "") return;
  state.maxAgeDays = clampAge(e.target.value); activateYoung();
});
document.getElementById("ageInput").addEventListener("change", function(){ syncYoungControls(); });
document.getElementById("viewsInput").addEventListener("input", function(e){
  var n = parseInt(e.target.value,10);
  state.minViews = isNaN(n) ? 0 : Math.min(1000000000, Math.max(0, n));
  if(String(state.minViews) !== e.target.value) e.target.value = state.minViews;
  state.youngActive = true;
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
  activateYoung();
});
document.getElementById("youngPresetBtn").addEventListener("click", function(){
  var presetOn = state.youngActive && state.maxAgeDays === 85 && state.minViews === 4000000;
  if(presetOn){
    state.youngActive = false;
    syncYoungControls();
    render();
    return;
  }
  state.maxAgeDays = 85;
  state.minViews = 4000000;
  activateYoung();
  document.getElementById("grid").scrollIntoView({behavior:"smooth", block:"start"});
});
document.addEventListener("click", function(e){
  var fx = e.target.closest ? e.target.closest("[data-fix]") : null;
  if(!fx) return;
  if(fx.getAttribute("data-fix") === "noYoung"){
    state.youngActive = false;
    syncYoungControls();
    render();
  }else if(fx.getAttribute("data-fix") === "clearAll"){
    document.getElementById("clearFiltersBtn").click();
  }
});
document.getElementById("clearFiltersBtn").addEventListener("click", function(){
  state.youngActive = false;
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
    + "<div>به‌روز شده در آخرین اسکن: <b>۲۲ آذر ۱۴۰۵</b></div>"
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
var LIVE_KIND = {fresh_explosion:"انفجار تازه", velocity_spike:"جهش سرعت", outlier:"ویدیوی ترکیده", patrol_find:"انفجار تازه", repeat_breakout:"انفجار تکراری", accelerating:"شتاب‌گرفته"};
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
  var cycFa = "۰۰:۰۷";
  if(st.last_run){ var lr = new Date(st.last_run); if(!isNaN(lr.getTime())){ var tm = (lr.getUTCHours() * 60 + lr.getUTCMinutes() + 210) % 1440; var hh = String(Math.floor(tm / 60)), mm = String(tm % 60); if(hh.length < 2) hh = "0" + hh; if(mm.length < 2) mm = "0" + mm; cycFa = faNum(hh + ":" + mm); } }
  var accFa = "";
  if(typeof CHANNELS !== "undefined" && st.channels_under_radar){
    var nExpl = (CHANNELS.truly || []).length + (CHANNELS.sustained || []).length;
    var nRej = (CHANNELS.rejected || []).length;
    var nUnder = Math.max(0, st.channels_under_radar - nExpl - nRej);
    accFa = ' — ' + faNum(st.channels_under_radar) + ' کانال زیر رادار: ' + faNum(nExpl) + ' ترکیده + ' + faNum(nRej) + ' ردشده + ' + faNum(nUnder) + ' در حال بررسی';
  } else if(st.accounting_fa){
    accFa = ' — ' + st.accounting_fa;
  }
  status.innerHTML = '<span class="dot-live" aria-hidden="true"></span><span>' + esc(LIVE.stats_line_fa || ('دیتاسنتر: ' + faNum(fmtFull(st.videos_tracked || 0)) + ' ویدیو زیر نظر، ' + faNum(fmtFull(st.snapshots || 0)).replace(/,/g,"٬") + ' اسنپ‌شات، آخرین چرخه ' + cycFa)) + esc(accFa) + '</span>';
  /* قانون سخت زیر ۳ ماه: age_hours خود ویدیو باید صریحاً ثبت شده و کمتر از ۲۱۶۰ ساعت (۹۰ روز) باشد؛ بدون سن یا سن نامشخص = حذف، بدون هیچ استنباطی */
  var liveExcludedOld = 0;
  var freshDiscoveries = (LIVE.discoveries || []).filter(function(d){
    if(d.age_hours != null && !(d.age_hours < 2160)){ liveExcludedOld++; return false; }
    if(d.age_days != null && d.age_days > 90){ liveExcludedOld++; return false; }
    return true;
  });
  var fnote = document.getElementById("liveFreshNote");
  if(fnote) fnote.textContent = liveExcludedOld ? ("فقط ویدیوهای زیر ۳ ماه نمایش داده می‌شوند — " + faNum(liveExcludedOld) + " یافته‌ی قدیمی‌تر از ۹۰ روز این‌جا پنهان شد.") : "فقط ویدیوهای زیر ۳ ماه نمایش داده می‌شوند.";
  /* dedupe by video_id — keep highest score (tie: latest found_at) */
  var byId = {};
  freshDiscoveries.forEach(function(d){
    var cur = byId[d.video_id];
    if(!cur || d.score > cur.score || (d.score === cur.score && d.found_at > cur.found_at)) byId[d.video_id] = d;
  });
  /* ترتیب payload دیتاسنتر حفظ می‌شود (تازه‌ترین‌ها اول، دقیقاً همان ترتیب ارسالی) */
  var seenOrder = {};
  freshDiscoveries.forEach(function(d){ if(!(d.video_id in seenOrder)) seenOrder[d.video_id] = Object.keys(seenOrder).length; });
  var list = Object.keys(byId).map(function(k){ return byId[k]; });
  list.sort(function(a,b){ return seenOrder[a.video_id] - seenOrder[b.video_id]; });
  list = list.slice(0,12);
  var html = "";
  list.forEach(function(d, idx){
    var kindLabel = d.kind_fa || LIVE_KIND[d.kind] || d.kind;
    var thumb = d.thumbnail || ("https://i.ytimg.com/vi/" + d.video_id + "/mqdefault.jpg");
    var vel = d.velocity_vph > 0 ? '<span class="stat vel">⚡ +' + fmtFull(d.velocity_vph) + ' بازدید/ساعت</span>' : '';
    var mult = d.multiple_fa ? '<span class="stat"><b>' + d.multiple_fa + '</b> میانه‌ی کانال</span>' : ((d.multiple && d.multiple > 0) ? '<span class="stat"><b class="num">' + multFmt(d.multiple) + '</b> میانه‌ی کانال</span>' : '');
    var scoreTxt = (d.score % 1 === 0) ? String(Math.round(d.score)) : String(Math.round(d.score * 10) / 10);
    var note = d.note_fa ? '<span class="lnote">' + esc(d.note_fa) + '</span>' : '';
    var repeat = d.repeatable ? '<span class="repeat-badge">✅ تکرارشونده' + (d.rep_hits_last10 != null ? ' ' + faNum(d.rep_hits_last10) + ' از ' + faNum(d.rep_of != null ? d.rep_of : 10) : '') + '</span>'
      : (d.repeatable === false ? '<span class="repeat-badge single">⚠️ تک‌ضربه</span>'
      : (d.repeat_count_30d ? '<span class="repeat-badge">' + faNum(d.repeat_count_30d) + ' انفجار در ۳۰ روز</span>' : ''));
    html += '<button class="live-card' + (idx >= 6 ? ' extra' : '') + '" type="button" data-open="' + d.video_id + '" aria-label="تماشا در یوتیوب: ' + esc(d.title) + '">'
      + '<span class="lthumb"><img src="' + esc(thumb) + '" alt="تامبنیل: ' + esc(d.title) + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" /></span>'
      + '<span class="lscore" title="امتیاز ویدیو (لگاریتمی، بر اساس ضریب نسبت به میانه)">' + faNum(scoreTxt) + ' از ۱۰۰</span>'
      + '<span class="lbody">'
      + '<span class="ltitle">' + esc(d.title) + '</span>'
          + '<span class="lchan">' + bdi(d.channel) + '</span>' 
      + '<span class="live-badges"><span class="kind-badge ' + d.kind + '">' + kindLabel + '</span>' + aiChip(d)
      + (function(){ var rr = d.rejected_reason_fa; if(!rr && typeof CHANNELS !== "undefined"){ var hit = (CHANNELS.rejected || []).filter(function(x){ return x.name === d.channel; })[0]; if(hit) rr = hit.reason; } return rr ? '<span class="repeat-badge single" title="' + esc(rr) + '">در فهرست ردشده‌ها: ' + esc(rr) + '</span>' : ''; })()
      + '<span class="found-badge">' + (d.relative_fa || d.found_at_fa_relative || d.found_rel_fa || ((d.found_at && !isNaN(new Date(d.found_at).getTime())) ? liveRelative(d.found_at) : '')) + '</span>' + repeat + '</span>'
      + '<span class="live-stats"><span class="stat"><b>' + (d.views_now_fa || faNum(fmtFull(d.views_now)).replace(/,/g,"٬")) + '</b> بازدید</span>' + mult + vel + '</span>'
      + note
      + '</span></button>';
  });
  grid.innerHTML = html || '<p style="color:var(--muted);font-size:13.5px;margin:0">هنوز یافته‌ی تازه‌ای نیست — چرخه‌ی بعدی تا ' + faNum(LIVE.cycle_minutes || 20) + ' دقیقه‌ی دیگر.</p>';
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
      var expanded = sec.classList.toggle("expanded");
      btn.setAttribute("aria-expanded", expanded ? "true" : "false");
      btn.textContent = expanded ? "بستن — فقط تازه‌ترین‌ها" : "مشاهده همه‌ی تازه‌ها";
    });
  }
})();
renderLive();

/* ---------- RADAR channel radar rendering ---------- */
function renderRadar(){
  var grid = document.getElementById("radarGrid");
  if(!grid || typeof RADAR === "undefined") return;
  var noteEl = document.getElementById("radarNote");
  if(noteEl && RADAR.note_fa) noteEl.textContent = RADAR.note_fa;
  var html = "";
  (RADAR.velocity_leaders || []).forEach(function(d){
    var thumb = d.thumbnail || ("https://i.ytimg.com/vi/" + d.video_id + "/mqdefault.jpg");
    html += '<button class="live-card" type="button" data-open="' + d.video_id + '" aria-label="تماشا در یوتیوب: ' + esc(d.title) + '">'
      + '<span class="lthumb"><img src="' + esc(thumb) + '" alt="تامبنیل: ' + esc(d.title) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'" /></span>'
      + '<span class="lbody">'
      + '<span class="ltitle">' + esc(d.title) + '</span>'
      + '<span class="lchan">' + esc(d.channel) + ' ' + aiChip(d) + '</span>'
      + '<span class="live-stats"><span class="stat"><b>' + faNum(fmtFull(d.views_now)).replace(/,/g,"٬") + '</b> بازدید</span>'
      + '<span class="stat vel">⚡ +' + faNum(fmtFull(d.velocity_vph)) + ' بازدید/ساعت</span></span>'
      + '</span></button>';
  });
  grid.innerHTML = html;
  var alertsEl = document.getElementById("radarAlerts");
  if(alertsEl){
    alertsEl.innerHTML = (RADAR.channel_alerts || []).map(function(a){
      return '<button class="live-card" type="button" data-opench="' + esc(a.channel_id) + '" aria-label="باز کردن کانال: ' + esc(a.channel) + '">'
        + '<span class="lbody">'
        + '<span class="ltitle">' + bdi(a.channel) + ' ' + aiChip(a) + '</span>'
        + '<span class="live-stats"><span class="stat"><b>' + faNum(fmtFull(a.subs)) + '</b> مشترک</span>'
        + '<span class="stat vel">📈 +' + faNum(fmtFull(Math.round(a.subs_per_day))) + ' ساب/روز</span>'
        + '<span class="stat">رشد روزانه: <b>' + faNum(String(a.growth_pct_day).replace(".", "٫")) + '٪</b></span>'
        + '<span class="stat">سن کانال: <b>' + faNum(a.channel_age_days) + ' روز</b></span></span>'
        + '</span></button>';
    }).join("");
  }
}
renderRadar();

/* ---------- WEEK BEST: قوی‌ترین انفجارهای هفته (2026-12-13) ---------- */
function renderWeekBest(){
  var grid = document.getElementById("weekBestGrid");
  if(!grid) return;
  var wb = (window.__DATA__ && window.__DATA__.WEEK_BEST) || null;
  var note = document.getElementById("weekBestNote");
  if(note && wb && wb.formula_fa) note.textContent = wb.formula_fa;
  var items = (wb && wb.items) || [];
  if(!items.length){
    grid.innerHTML = '<p style="color:var(--muted);font-size:13.5px;margin:0">این هفته هنوز انفجار لانگ‌فرمِ تأییدشده‌ای نیست.</p>';
    return;
  }
  grid.innerHTML = items.map(function(d){
    var thumb = d.thumbnail || ("https://i.ytimg.com/vi/" + d.video_id + "/hqdefault.jpg");
    var ai = d.ai === true ? aiChip(d)
      : (d.ai == null ? '<span class="repeat-badge single" title="وضعیت AI هنوز تأیید نشده">❔ AI نامشخص</span>' : '');
    var mult = (d.multiple != null && d.multiple > 0)
      ? '<span class="stat"><b class="num">' + multFmt(d.multiple) + '</b> میانه‌ی کانال</span>'
      : '<span class="stat">ضریب: —</span>';
    var age = (d.video_age_days != null)
      ? '<span class="found-badge">' + faNum(String(Math.round(d.video_age_days * 10) / 10).replace(".", "٫")) + ' روز پیش</span>' : '';
    return '<button class="live-card" type="button" data-open="' + d.video_id + '" aria-label="تماشا در یوتیوب: ' + esc(d.title) + '">'
      + '<span class="lthumb"><img src="' + esc(thumb) + '" alt="تامبنیل: ' + esc(d.title) + '" loading="lazy" onerror="thumbErr(this)" /></span>'
      + '<span class="lscore" title="رتبه‌ی هفته">#' + faNum(d.rank) + '</span>'
      + '<span class="lbody">'
      + '<span class="ltitle">' + esc(d.title) + '</span>'
      + '<span class="lchan">' + bdi(d.channel) + ' ' + ai + '</span>'
      + '<span class="live-badges">' + age + '</span>'
      + '<span class="live-stats"><span class="stat"><b>' + faNum(fmtFull(d.views)).replace(/,/g,"٬") + '</b> بازدید</span>'
      + '<span class="stat vel">⚡ +' + faNum(fmtFull(Math.round(d.vph))).replace(/,/g,"٬") + ' بازدید/ساعت</span>' + mult + '</span>'
      + '</span></button>';
  }).join("");
}
renderWeekBest();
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
    + '<p class="kv-meta"><span class="ltr">' + esc(v.channel_title) + '</span> ' + aiChip(v) + ' • ' + fmt(v.views) + ' بازدید • ' + (durFmt(v.duration_sec) ? 'مدت: <span class="num" dir="ltr">' + durFmt(v.duration_sec) + '</span> • ' : '') + 'نسبت بازدید به مشترک: <span class="num" dir="ltr">' + v.views_to_subs + '×</span></p>'
    + '<button class="save-btn" type="button" data-savekw="' + v.video_id + '" data-kwtitle="' + esc(v.title) + '" data-kwchannel="' + esc(v.channel_title) + '" data-kwviews="' + v.views + '" data-kwsubs="' + v.subs + '" data-kwvps="' + v.views_to_subs + '">☆ ذخیره</button>'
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
    var rel = k.related_keywords.filter(function(r){ return !JUNK_PHRASES[r.phrase]; }).map(function(r){ return '<span class="relchip">' + esc(r.phrase) + ' <b>×' + r.count + '</b></span>'; }).join("");
    var tags = k.face_led_excluded
      ? k.top_tags.map(function(t){ return '<span class="relchip" title="تگ موضوعی — تگ‌های اسم اشخاص از نمایش چهره‌محور حذف شدند">' + esc(t.tag) + ' <b>×' + t.count + '</b></span>'; }).join("")
      : k.top_tags.map(function(t){ return '<button class="tagchip" type="button" data-tag="' + esc(t.tag) + '">' + esc(t.tag) + ' <b>×' + t.count + '</b></button>'; }).join("");
    var freshKw = k.top3.filter(function(v){ return v.published_at && v.published_at.slice(0,10) >= CH_CUTOFF; });
    var hiddenKw = k.top3.length - freshKw.length;
    var vids = freshKw.length
      ? freshKw.map(kwVideoHTML).join("")
      : '<p class="spark-note">در ویدیوهای برتر این کلمه، ویدیوی زیر ۳ ماه نیست — ' + faNum(hiddenKw) + ' ویدیوی قدیمی‌تر از ۹۰ روز پنهان شد.</p>';
    html += '<article class="kw-card">'
      + '<div class="kw-top"><h3 class="kw-name">' + esc(k.keyword) + '</h3>'
      + '<span class="score-badge ' + scoreClass(k.opportunity_score) + '">' + faNum(k.opportunity_score) + '<small>نمره‌ی فرصت از ۱۰۰</small></span></div>'
      + '<div class="kw-stats">'
      + '<span class="stat">میانه‌ی بازدید <b>' + fmt(k.median_views) + '</b></span>'
      + '<span class="stat">میانه‌ی مشترک رقبا <b>' + fmt(k.median_subs) + '</b></span>'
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
    + '<polyline points="' + pts + '" fill="none" stroke="#ffb800" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
}
function ageLabel(days){
  if(days >= 365) return faNum((days/365).toFixed(1).replace(/\.0$/,"")) + " سال";
  return faNum(days) + " روز";
}
function renderCompetitors(){
  var html = "";
  PACK.competitors.forEach(function(c){
    var ranked = (c.ranked && c.ranked.length) ? c.ranked : c.last10.filter(function(v){ return v.views > 0; }).slice().sort(function(a,b){ return b.views - a.views; });
    var fresh10 = ranked;
    var rows = ranked.map(function(v, ri){
      var top = ri === 0;
      var dstr = v.published_at ? v.published_at.slice(0,10) : "";
      var mult = v.multiple_vs_median != null ? Math.round(v.multiple_vs_median*100)/100 : null;
      var fire = (v.velocity_vph != null && v.velocity_vph >= 1000 && mult != null && mult >= 1) ? ' • 🔥 ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : (v.velocity_vph > 0 ? ' • ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : '');
      return '<div class="lrow' + (top ? " top" : "") + '" data-open="' + v.video_id + '" role="button" tabindex="0" title="' + esc(v.title) + '" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
        + '<span class="rank-badge">رتبه‌ی ' + faNum(ri + 1) + ' از ' + faNum(ranked.length) + ' ویدیوی ردیابی‌شده</span>'
        + '<img src="https://i.ytimg.com/vi/' + v.video_id + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'" style="width:64px;aspect-ratio:16/9;object-fit:cover;border-radius:6px;flex:0 0 auto" />'
        + '<span class="lt">' + esc(v.title) + '</span>'
        + '<span class="lv"><b>' + faNum(fmtFull(v.views)) + '</b> بازدید' + fire + (v.duration_sec ? ' • <span dir="ltr">' + durFmt(v.duration_sec) + '</span>' : '') + (dstr ? ' • ' + faNum(dstr) : '') + '</span>'
        + (mult != null ? '<span class="lm">' + faNum(mult) + '×</span>' : '')
        + '</div>';
    }).join("");
    var vt = c.views_over_time;
    var trendHTML;
    if(!vt.series || vt.series.length < 3){
      var f0 = vt.series && vt.series.length ? vt.series[0].views : 0;
      var f1 = vt.series && vt.series.length ? vt.series[vt.series.length-1].views : 0;
      trendHTML = '<div class="spark-wrap"><p class="sp-title">روند بازدیدِ بهترین ویدیو: <b class="ltr">' + esc(vt.title) + '</b></p>'
        + '<p class="spark-note">روند در حال انباشته‌شدن است — فعلاً ' + faNum(vt.series ? vt.series.length : 0) + ' نقطه‌ی واقعی ثبت شده و آخرین عدد ثبت‌شده ' + fmtFull(f1) + ' بازدید است؛ تا وقتی حداقل ۳ نقطه جمع نشود نموداری کشیده نمی‌شود.</p></div>';
    }else{
      trendHTML = '<div class="spark-wrap"><p class="sp-title">روند بازدیدِ بهترین ویدیو: <b class="ltr">' + esc(vt.title) + '</b> — آخرین عدد ثبت‌شده: ' + faNum(fmtFull(vt.series[vt.series.length-1].views)) + ' بازدید</p>' + sparklineSVG(vt.series) + '</div>';
    }
    var chanNote = "";
    html += '<article class="comp-card">'
      + '<div class="comp-head"><h3 class="comp-name">' + bdi(c.channel_title) + '</h3>'
      + '<span class="faceless">بدون چهره ✓</span>' + aiChip(c) + '</div>'
      + '<div class="comp-stats">'
      + '<span class="stat"><b>' + fmt(c.subs) + '</b> مشترک</span>'
      + '<span class="stat">میانگین رشد از تولد کانال: <b>' + faNum(Math.round(c.subs_per_day)) + '</b> مشترک در روز</span>'
      + '<span class="stat">عمر کانال: <b>' + ageLabel(c.age_days) + '</b></span>'
      + '<span class="stat">میانه‌ی بازدید ۲۰ ویدیوی اخیر: <b>' + fmt(c.median_views_last20) + '</b></span>'
      + (c.explosion_score != null ? '<span class="stat">نمره‌ی انفجار: <b>' + faNum(c.explosion_score) + '</b></span>' : '')
      + '<span class="stat hot">بهترین ویدیوی کانال (رتبه‌ی ۱ فهرست): <b class="num">' + faNum(Math.round(((ranked[0] && ranked[0].multiple_vs_median) || c.best_fresh_mult || 0) * 100) / 100) + '×</b> میانه</span>'
      + (c.best_excluded_old ? '<span class="stat">بهترین ویدیوی کلی‌اش قدیمی‌تر از ۳ ماه است و نمایش داده نمی‌شود</span>' : '')
      + (c.zero_view_count ? '<span class="stat">' + faNum(c.zero_view_count) + ' ویدیوی بدون بازدید/لایو از فهرست کنار گذاشته شد</span>' : '')
      + '</div>'
      + trendHTML
      + chanNote
      + '<p class="spark-note" style="margin-top:10px">' + faNum(ranked.length) + ' ویدیوی برتر از میان همه‌ی ویدیوهای ردیابی‌شده‌ی کانال، به ترتیب بازدید — بهترین ویدیو همیشه رتبه‌ی ۱ است؛ سن هر ویدیو کنارش نوشته شده.</p>'
      + '<div class="last10">' + (rows || '<p class="spark-note">ویدیوی ردیابی‌شده‌ای برای این کانال نیست.</p>') + '</div>'
      + '</article>';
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
  var mult = v.multiple != null ? Math.round(v.multiple * 100) / 100 : null;
  return '<div class="lrow mycomp-vid" data-open="' + v.video_id + '" role="button" tabindex="0" title="' + esc(v.title) + '" aria-label="تماشا در یوتیوب: ' + esc(v.title) + '">'
    + '<img src="https://i.ytimg.com/vi/' + v.video_id + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'" style="width:84px;aspect-ratio:16/9;object-fit:cover;border-radius:7px;flex:0 0 auto" />'
    + '<span class="lt">' + esc(v.title)
    + '<span class="lv"><b>' + faNum(fmtFull(v.views)) + '</b> بازدید'
    + (v.views_per_day ? ' • ' + faNum(fmt(v.views_per_day)) + ' در روز' : '')
    + (v.velocity_vph >= 1000 && mult != null && mult >= 1 ? ' • 🔥 ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : (v.velocity_vph > 0 ? ' • ' + faNum(fmt(v.velocity_vph)) + ' بازدید/ساعت' : ''))
    + ' • ' + myCompAgeLabel(v.age_days)
    + (v.duration_sec ? ' • <span dir="ltr">' + durFmt(v.duration_sec) + '</span>' : '')
    + ' • ' + (v.is_short ? 'شورت' : 'ویدیوی بلند') + '</span></span>'
    + (mult != null ? '<span class="lm' + (mult >= 1 ? ' up' : '') + '" title="ضریب نسبت به میانه‌ی کانال">' + faNum(mult) + '×</span>' : '')
    + '</div>';
}
function renderDailyReport(list){
  var box = document.getElementById("dailyReport");
  if(!box) return;
  if(!list.length){ box.innerHTML = '<h3>🗞 گزارش امروز رقبا</h3><p class="report-row">هنوز رقیبی ثبت نشده — از فرم پایین اولین رقیبت را اضافه کن.</p>'; return; }
  var rows = [];
  /* تازه‌ترین آپلودها */
  var byUpload = list.slice().sort(function(a, b){ return (a.last_upload_age_days || 999) - (b.last_upload_age_days || 999); });
  var freshUploads = byUpload.filter(function(c){ return c.last_upload_age_days != null && c.last_upload_age_days <= 2; });
  if(freshUploads.length){
    rows.push('<p class="report-row"><span class="ric">🆕</span><span>آپلود تازه: ' + freshUploads.map(function(c){
      var v = (c.recent_videos || [])[0];
      return '<span class="ltr">' + esc(c.title) + '</span> ' + myCompAgeLabel(c.last_upload_age_days) + ' ویدیو گذاشته'
        + (v ? ' — «<span class="ltr">' + esc(v.title) + '</span>» تا حالا <b>' + faNum(fmt(v.views)) + '</b> بازدید گرفته' : '');
    }).join('؛ ') + '.</span></p>');
  } else if(byUpload[0]){
    rows.push('<p class="report-row"><span class="ric">🆕</span><span>در دو روز گذشته هیچ‌کدام آپلود تازه‌ای نداشته‌اند؛ تازه‌ترین آپلود مال <span class="ltr">' + esc(byUpload[0].title) + '</span> است (' + myCompAgeLabel(byUpload[0].last_upload_age_days) + ').</span></p>');
  }
  /* داغ‌ترین ویدیوی در حال رشد */
  var hot = null;
  list.forEach(function(c){ myCompFreshVideos(c).forEach(function(v){
    if(v.velocity_vph && (!hot || v.velocity_vph > hot.v.velocity_vph)) hot = { c: c, v: v };
  }); });
  if(hot){
    rows.push('<p class="report-row"><span class="ric">🔥</span><span>داغ‌ترین ویدیوی در حال رشد: «<span class="ltr">' + esc(hot.v.title) + '</span>» از <span class="ltr">' + esc(hot.c.title) + '</span> با سرعت <span class="hot-num">' + faNum(fmtFull(hot.v.velocity_vph)) + ' بازدید در ساعت</span> می‌چرخد و تا حالا <b>' + faNum(fmt(hot.v.views)) + '</b> بازدید گرفته است.</span></p>');
  }
  /* بهترین ضریب نسبت به میانه */
  var bestMult = null;
  list.forEach(function(c){ myCompFreshVideos(c).forEach(function(v){
    if(v.multiple != null && (!bestMult || v.multiple > bestMult.v.multiple)) bestMult = { c: c, v: v };
  }); });
  if(bestMult){
    rows.push('<p class="report-row"><span class="ric">💥</span><span>بزرگ‌ترین انفجار اخیر: «<span class="ltr">' + esc(bestMult.v.title) + '</span>» از <span class="ltr">' + esc(bestMult.c.title) + '</span> — <span class="hot-num">' + faNum(Math.round(bestMult.v.multiple * 10) / 10) + ' برابر</span> میانه‌ی همان کانال (' + faNum(fmt(bestMult.v.views)) + ' بازدید، ' + myCompAgeLabel(bestMult.v.age_days) + ').</span></p>');
  }
  /* ریتم انتشار + رشد */
  var byCadence = list.slice().sort(function(a, b){ return (b.uploads_per_week || 0) - (a.uploads_per_week || 0); });
  if(byCadence[0] && byCadence[0].uploads_per_week){
    rows.push('<p class="report-row"><span class="ric">🗓</span><span>پرکارترین رقیب <span class="ltr">' + esc(byCadence[0].title) + '</span> است با حدود <b>' + faNum(byCadence[0].uploads_per_week) + ' آپلود در هفته</b>'
      + (byCadence[byCadence.length - 1] && byCadence.length > 1 ? '؛ کم‌کارترینشان <span class="ltr">' + esc(byCadence[byCadence.length - 1].title) + '</span> با ' + faNum(byCadence[byCadence.length - 1].uploads_per_week) + ' آپلود در هفته' : '') + '.</span></p>');
  }
  var growthKnown = list.filter(function(c){ return c.growth && c.growth.span_hours >= 24; });
  if(growthKnown.length){
    rows.push('<p class="report-row"><span class="ric">📈</span><span>رشد ثبت‌شده: ' + growthKnown.map(function(c){
      return '<span class="ltr">' + esc(c.title) + '</span> <b class="hot-num">' + (c.growth.subs_delta >= 0 ? '+' : '') + faNum(fmtFull(c.growth.subs_delta)) + ' ساب</b> در ' + faNum(Math.round(c.growth.span_hours)) + ' ساعت گذشته';
    }).join('؛ ') + '.</span></p>');
  } else {
    rows.push('<p class="report-row"><span class="ric">📈</span><span>ردیابی رشد در حال جمع‌آوری است؛ گزارش رشد روزانه‌ی هر رقیب وقتی اسنپ‌شات‌ها به ۲۴ ساعت برسند با عدد واقعی همین‌جا می‌آید.</span></p>');
  }
  box.innerHTML = '<h3>🗞 گزارش امروز رقبا</h3>' + rows.join("");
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
      ? '<span class="face-badge">چهره‌محور — فقط بنچمارک فرمت</span>'
      : (c.faceless === true ? '<span class="faceless">بدون چهره ✓</span>' : '');
    var g = c.growth || {};
    var growthHTML = (g.span_hours >= 24)
      ? '<p class="growth-note">📈 رشد ثبت‌شده در ' + faNum(Math.round(g.span_hours)) + ' ساعت گذشته: <b>' + (g.subs_delta >= 0 ? '+' : '') + faNum(fmtFull(g.subs_delta || 0)) + ' سابسکرایبر</b> و <b>' + (g.total_views_delta >= 0 ? '+' : '') + faNum(fmt(g.total_views_delta || 0)) + ' بازدید کل</b> (' + faNum(g.snapshots || 0) + ' اسنپ‌شات).</p>'
      : '<p class="growth-note">📈 ردیابی رشد در حال جمع‌آوری (' + faNum(g.snapshots || 0) + ' اسنپ‌شات در ' + faNum(String(Math.round((g.span_hours || 0) * 10) / 10).replace(".", "٫")) + ' ساعت گذشته)؛ گزارش رشد روزانه وقتی بازه به ۲۴ ساعت برسد با عدد واقعی روی همین کارت می‌آید.</p>';
    var best = c.best_recent;
    var bestHTML = (best && best.age_days != null && best.age_days <= 90)
      ? '<div class="best-box"><p class="bb-head">🏆 بهترین ویدیوی ۳ ماه اخیرش</p>'
        + '<div class="bb-row" data-open="' + best.video_id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(best.title) + '">'
        + '<img src="https://i.ytimg.com/vi/' + best.video_id + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'" />'
        + '<div><p class="bb-t">' + esc(best.title) + '</p>'
        + '<p class="bb-m"><b>' + faNum(fmt(best.views)) + ' بازدید</b>'
        + (best.multiple != null ? ' • ' + faNum(Math.round(best.multiple * 10) / 10) + ' برابر میانه‌ی کانال' : '')
        + (best.views_per_day ? ' • ' + faNum(fmt(best.views_per_day)) + ' بازدید در روز' : '')
        + ' • ' + myCompAgeLabel(best.age_days) + '</p></div></div></div>'
      : '';
    var patterns = (c.title_patterns || []).length
      ? '<p class="mycomp-sec">🧩 قالب‌های عنوانی که تکرار می‌کند</p><div class="pattern-row">'
        + c.title_patterns.map(function(p){ return '<span class="pattern-chip">' + esc(p.pattern_fa) + ' <b>×' + faNum(p.count) + '</b></span>'; }).join("")
        + '</div>'
      : '';
    var ideas = (c.ideas_fa || []).length
      ? '<p class="mycomp-sec">💡 ایده‌های قابل برداشت برای کانال تو</p><ul class="idea-list">'
        + c.ideas_fa.map(function(i){ return '<li>' + esc(i) + '</li>'; }).join("") + '</ul>'
      : '';
    return '<article class="comp-card">'
      + '<div class="mycomp-head">'
      + (c.avatar ? '<img class="mycomp-ava" src="' + esc(c.avatar) + '" alt="آواتار کانال ' + esc(c.title) + '" loading="lazy" onerror="this.style.display=\'none\'" />' : '')
      + '<div><h3 class="comp-name">' + bdi(c.title) + '</h3>'
      + '<p class="mycomp-handle">' + esc(c.handle || "") + '</p></div>'
      + faceBadge
      + '<button class="mycomp-open" type="button" data-opench="' + c.channel_id + '">باز کردن کانال ←</button>'
      + '<button class="mycomp-open comp-remove" type="button" data-remove-seeded="' + c.channel_id + '" title="حذف از رقیب‌های من (فقط روی این دستگاه)">✕ حذف</button>'
      + '</div>'
      + (c.faceless === false && c.faceless_note_fa ? '<p class="spark-note" style="margin-top:9px">' + esc(c.faceless_note_fa) + '</p>' : '')
      + '<div class="comp-stats">'
      + '<span class="stat"><b>' + fmt(c.subs) + '</b> مشترک</span>'
      + '<span class="stat">بازدید کل: <b>' + fmt(c.total_views) + '</b></span>'
      + '<span class="stat"><b>' + faNum(fmtFull(c.video_count)) + '</b> ویدیو</span>'
      + '<span class="stat">میانه‌ی بازدید اخیر: <b>' + fmt(c.median_recent_views) + '</b></span>'
      + (c.views_per_sub_median != null ? '<span class="stat">میانه‌ی بازدید به ازای هر ساب: <b>' + faNum(c.views_per_sub_median) + '×</b></span>' : '')
      + (c.uploads_per_week ? '<span class="stat">ریتم انتشار: <b>' + faNum(c.uploads_per_week) + ' آپلود در هفته</b></span>' : '')
      + (c.shorts_share_recent != null ? '<span class="stat">سهم شورت‌ها: <b>' + faNum(Math.round(c.shorts_share_recent * 100)) + '٪</b></span>' : '')
      + '<span class="stat hot">آخرین آپلود: <b>' + myCompAgeLabel(c.last_upload_age_days) + '</b></span>'
      + '</div>'
      + growthHTML
      + (c.analysis_fa ? '<p class="mycomp-analysis">' + esc(c.analysis_fa) + '</p>' : '')
      + (function(){ var lu = (c.recent_videos || [])[0]; if(!lu) return '';
          return '<div class="best-box"><p class="bb-head">🆕 آخرین آپلودش</p>'
            + '<div class="bb-row" data-open="' + lu.video_id + '" role="button" tabindex="0" aria-label="تماشا در یوتیوب: ' + esc(lu.title) + '">'
            + '<img src="https://i.ytimg.com/vi/' + lu.video_id + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'" />'
            + '<div><p class="bb-t">' + esc(lu.title) + '</p>'
            + '<p class="bb-m"><b>' + faNum(fmtFull(lu.views)) + ' بازدید</b> • ' + myCompAgeLabel(lu.age_days) + '</p></div></div></div>'; })()
      + bestHTML
      + patterns
      + ideas
      + '<p class="mycomp-sec">🎬 ویدیوهای اخیرش — کی گذاشته، چقدر گرفته</p>'
      + '<p class="spark-note">' + faNum(fresh.length) + ' ویدیوی زیر ۳ ماه از ' + faNum((c.recent_videos || []).length) + ' ویدیوی اخیر'
      + (hidden > 0 ? ' (' + faNum(hidden) + ' ویدیوی قدیمی‌تر از ۳ ماه پنهان شد)' : '')
      + ' — ضریب سمت چپ هر ویدیو نسبت به میانه‌ی همین کانال است.</p>'
      + '<div class="last10">' + (fresh.slice(0, 10).map(myCompVideoRow).join("") || '<p class="spark-note">ویدیوی زیر ۳ ماه در فهرست اخیرش نیست.</p>') + '</div>'
      + '</article>';
  }).join("");
  document.getElementById("myCompList").innerHTML = html;
}
/* ---------- افزودن رقیب: لینک/هندل → دستور بات → تحلیل روزانه ---------- */
var pendingCompetitors = [];
function parseCompetitorInput(raw){
  var s = (raw || "").trim();
  if(!s) return null;
  var m = s.match(/@([A-Za-z0-9._-]{3,30})/);
  if(m) return "@" + m[1];
  m = s.match(/(UC[A-Za-z0-9_-]{20,})/);
  if(m) return m[1];
  m = s.match(/youtube\.com\/(?:c|user)\/([A-Za-z0-9._-]+)/i);
  if(m) return "@" + m[1];
  if(/^[A-Za-z0-9._-]{3,30}$/.test(s)) return "@" + s;
  return null;
}
function renderPendingCompetitors(){
  var box = document.getElementById("myCompPending");
  if(!box) return;
  box.innerHTML = pendingCompetitors.map(function(h, i){
    return '<div class="pending-card"><span class="ltr">' + esc(h) + '</span>'
      + '<p class="pend-note">⏳ در صف تحلیل روزانه — بعد از فرستادن دستور به بات، کارت کاملش در به‌روزرسانی بعدی پنل همین‌جا می‌آید.</p>'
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
    var handle = parseCompetitorInput(input.value);
    if(!handle){
      result.hidden = false;
      result.classList.add("comp-err");
      result.innerHTML = "⚠️ این لینک یا هندل خوانا نیست — لینک کانال را از یوتیوب کپی کن (مثل <span dir=\"ltr\">youtube.com/@channel</span>) یا فقط هندلش را بنویس (مثل <span dir=\"ltr\">@channel</span>).";
      return;
    }
    var existing = ((typeof MY_COMPETITORS !== "undefined" && MY_COMPETITORS.competitors) || [])
      .some(function(c){ return (c.handle || "").toLowerCase() === handle.toLowerCase() || c.channel_id === handle; });
    if(existing){
      result.hidden = false;
      result.classList.remove("comp-err");
      result.innerHTML = "✅ <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> همین حالا توی «رقیب‌های من» هست و هر روز تحلیل می‌شود — کارت کاملش پایین همین بخش است.";
      return;
    }
    if(pendingCompetitors.indexOf(handle) === -1) pendingCompetitors.push(handle);
    renderPendingCompetitors();
    var cmd = "/add " + handle;
    result.hidden = false;
    result.innerHTML = "🎯 <span dir=\"ltr\"><b>" + esc(handle) + "</b></span> به صف رقیب‌ها اضافه شد. برای اینکه هر روز خودکار تحلیل شود، این دستور را به بات تلگرام بفرست:"
      + '<div class="add-cmd">' + esc(cmd) + '</div>'
      + '<div class="add-actions">'
      + '<button class="small-btn gold" type="button" id="addCompCopyBtn">📋 کپی دستور</button>'
      + '<button class="small-btn" type="button" id="addCompBotBtn">✈️ باز کردن بات تلگرام</button>'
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
      return '<span class="relchip">' + esc(b.phrase) + ' <b>×' + b.count + '</b></span>';
    }).join("");
    var tops = ct.top5_by_likes.map(function(cm){ cm.text = String(cm.text || "").replace(/&(#39|quot|amp|lt|gt);/g, function(m0, g){ return {"#39":"'", "quot":'"', "amp":"&", "lt":"<", "gt":">"}[g]; }).replace(/<br\s*\/?>/gi, " ");
      var ctext = cm.text.length > 240 ? cm.text.slice(0, 240).replace(/\s+\S*$/, "") + "…" : cm.text;
      return '<div class="comment"><span class="ca">' + esc(cm.author) + '</span>'
        + '<p class="ct">' + esc(ctext) + '</p>'
        + '<span class="cl">❤ ' + fmtFull(cm.likes) + ' پسند</span></div>';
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
  for(var i=0;i<swipe.items.length;i++) if(swipe.items[i].id === id) return swipe.items[i];
  return null;
}
function defaultFolderId(){ return swipe.folders[0].id; }
function syncSaveButtons(){
  var btns = document.querySelectorAll("[data-save],[data-savekw]");
  for(var i=0;i<btns.length;i++){
    var b = btns[i];
    var vid = b.hasAttribute("data-save") ? b.getAttribute("data-save") : b.getAttribute("data-savekw");
    var saved = !!findByVideoId(vid) || (typeof BOT_SAVED !== "undefined" && (BOT_SAVED || []).some(function(x){ return x.video_id === vid; }));
    if(b.textContent === (saved ? "⭐ ذخیره شد" : "☆ ذخیره") || b.textContent === (saved ? "⭐ در ایده‌های من ذخیره شد" : "☆ ذخیره در ایده‌های من")) continue;
    b.classList.toggle("saved", saved);
    if(b.hasAttribute("data-save")) b.textContent = saved ? "⭐ در ایده‌های من ذخیره شد" : "☆ ذخیره در ایده‌های من";
    else b.textContent = saved ? "⭐ ذخیره شد" : "☆ ذخیره";
  }
  var cbtns = document.querySelectorAll("[data-savech]");
  for(var j=0;j<cbtns.length;j++){
    var cb = cbtns[j];
    var csaved = !!findItem("ch:" + cb.getAttribute("data-savech"));
    cb.classList.toggle("saved", csaved);
    cb.textContent = csaved ? "⭐ در ایده‌های من ذخیره شد" : "☆ ذخیره‌ی کانال در ایده‌های من";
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
    if(!v) return;
    swipe.items.push({ key:key, id:id, title:v.title, channel:v.channel, views:v.views, subs:v.subs,
      mult:multFmt(v.mult).replace("×",""), vps:v.vps, why:v.why, remake:v.remake, folder:defaultFolderId() });
    persistSwipe(); toast("به ایده‌های من اضافه شد ⭐"); haptic();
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
    persistSwipe(); toast("به ایده‌های من اضافه شد ⭐"); haptic();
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
  var bot = (typeof BOT_SAVED !== "undefined" && BOT_SAVED) ? BOT_SAVED : [];
  var items = bot.filter(function(x){ return !findByVideoId(x.video_id); });
  if(!items.length){ box.innerHTML = ""; return; }
  box.innerHTML = '<h3 style="margin:18px 0 10px">💾 ذخیره‌شده از تلگرام</h3>'
    + '<p class="spark-note" style="margin:0 0 10px">ایده‌هایی که با دکمه‌ی ذخیره‌ی بات تلگرام نگه داشته‌ای؛ برای حذف هر کدام در بات دستور <span dir="ltr">/saved</span> را بزن.</p>'
    + '<div class="saved-list">' + items.map(function(it){
      return '<article class="saved-item">'
        + '<img src="' + esc(it.thumbnail || ("https://i.ytimg.com/vi/" + it.video_id + "/mqdefault.jpg")) + '" alt="تامبنیل: ' + esc(it.title) + '" loading="lazy" data-open="' + it.video_id + '" onerror="thumbErr(this)" />'
        + '<div class="s-body"><p class="s-title" data-open="' + it.video_id + '">' + esc(it.title) + '</p>'
        + '<p class="s-meta">' + bdi(it.channel) + (it.views != null ? ' • ' + faNum(fmtFull(it.views)) + ' بازدید' : '') + (it.saved_rel_fa ? ' • ذخیره‌شده ' + esc(it.saved_rel_fa) : '') + '</p>'
        + '<div class="s-actions"><button class="mini-btn" type="button" data-bot-unsave="' + it.video_id + '">⭐ ذخیره‌شده از تلگرام</button></div>'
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
  var html = '<button class="fchip" type="button" data-folder="all" aria-pressed="' + (activeFolder === "all") + '">همه (' + faNum(swipe.items.length) + ')</button>';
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
    document.getElementById("deleteFolderBtn").style.display = swipe.folders.length > 1 ? "" : "none";
  } else manage.style.display = "none";
  /* items */
  var items = swipe.items.filter(function(x){ return activeFolder === "all" || x.folder === activeFolder; });
  var list = document.getElementById("savedList");
  var se = document.getElementById("savedEmpty");
  if(!swipe.items.length && (typeof BOT_SAVED !== "undefined" && (BOT_SAVED || []).length)){
    se.style.display = "none";
  }else if(!swipe.items.length){
    se.style.display = "block";
    se.textContent = "هنوز چیزی ذخیره نکرده‌ای — از بخش «کانال‌های ترکیده»، «ایده‌ها» یا «کلمات کلیدی» روی دکمه‌ی «☆ ذخیره» بزن.";
  }else if(!items.length){
    se.style.display = "block";
    se.textContent = "این پوشه خالی است — از کارت‌ها دکمه‌ی «☆ ذخیره» را بزن یا ایده‌ای را به این پوشه منتقل کن.";
  }else se.style.display = "none";
  list.innerHTML = items.map(function(it){
    var opts = swipe.folders.map(function(f){
      return '<option value="' + f.id + '"' + (it.folder === f.id ? " selected" : "") + '>' + esc(f.name) + '</option>';
    }).join("");
    var meta = [];
    if(it.channel) meta.push(esc(it.channel));
    if(it.views != null) meta.push(fmt(it.views) + " بازدید");
    if(it.mult != null) meta.push(it.mult + "× ضریب انفجار");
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
  activeFolder = b.getAttribute("data-folder");
  renderSaved(); haptic();
});
function folderNameTaken(name, exceptId){ return swipe.folders.some(function(f){ return f.id !== exceptId && f.name.trim().toLowerCase() === name.trim().toLowerCase(); }); }
document.getElementById("addFolderBtn").addEventListener("click", function(){
  var inp = document.getElementById("newFolderInput");
  var name = inp.value.trim();
  if(!name){ toast("اول اسم پوشه رو بنویس"); return; }
  var id = "f_" + Date.now();
  if(folderNameTaken(name)){ toast("پوشه‌ای با این اسم هست — اسم دیگری انتخاب کن"); return; }
  swipe.folders.push({ id:id, name:name });
  inp.value = ""; activeFolder = id;
  persistSwipe(); renderSaved(); toast("پوشه ساخته شد ✓"); haptic();
});
document.getElementById("renameFolderBtn").addEventListener("click", function(){
  var name = document.getElementById("renameFolderInput").value.trim();
  if(!name){ toast("اسم تازه خالیه"); return; }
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
}
document.getElementById("deleteFolderBtn").addEventListener("click", function(){
  if(swipe.folders.length <= 1) return;
  var target = defaultFolderId() === activeFolder ? swipe.folders[1].id : defaultFolderId();
      if(!armDelete(this, "folder")) return;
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
  toast("فایل ایده‌ها دانلود شد ⬇");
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
        return { id: "f_imp_" + i + "_" + Date.now(), name: f.name };
      });
      if(!data.folders.length) throw new Error("bad");
      data.items.forEach(function(it){ it.key = typeof it.key === "string" ? it.key : "v:" + it.id; it.folder = data.folders[0].id; });
      if(!window.confirm) {}
      swipe = data; activeFolder = "all";
      persistSwipe(); renderSaved(); syncSaveButtons();
      toast("ایده‌ها وارد شدن ✓");
    }catch(err){ toast("این فایل درست نیست ✗"); }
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
  num.style.color = score >= 70 ? "#2ba640" : (score >= 40 ? "#ffb800" : "#ff4e45");
  var bar = document.getElementById("seoBar");
  bar.style.width = score + "%";
  bar.style.background = score >= 70 ? "#2ba640" : (score >= 40 ? "#ffb800" : "#ff0033");
  document.getElementById("seoChecks").innerHTML = checks.map(function(c){
    return '<li class="' + (c.ok ? "pass" : "fail") + '"><span class="ck">' + (c.ok ? "✓" : "✗") + '</span>'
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
   ویدیو فقط وقتی تازه حساب می‌شود که تاریخ انتشار خودش به‌طور صریح معلوم و از ۱۴ سپتامبر ۲۰۲۶ به بعد باشد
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
  if(t.length <= 130) return t;
  var cut = t.slice(0, 130);
  var sp = Math.max(cut.lastIndexOf("؛"), cut.lastIndexOf(" "));
  return cut.slice(0, sp > 40 ? sp : 130) + "…";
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
  if(vm.subs != null) metaBits.push(enCompact(vm.subs) + " subscribers");
  if(vm.vcount != null) metaBits.push(enCompact(vm.vcount) + " videos");
  var vidsHTML = "";
  for(var i = 0; i < 3; i++){
    var v = (vm.videos || [])[i];
    if(v){
      vidsHTML += '<div class="yt-vid' + (v.dur && v.dur <= 60 ? ' short' : '') + '" data-open="' + v.id + '" role="button" tabindex="0" title="' + esc(v.title || "") + '">'
        + '<div class="th"><img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="تامبنیل: ' + esc(v.title || "") + '" loading="lazy" onload="thumbFix(this)" onerror="thumbErr(this)" />'
        + (v.dur ? '<span class="dur">' + durFmt(v.dur) + '</span>' : '') + '</div>'
        + '<p class="vt">' + esc(v.title || "") + '</p>'
        + '<p class="vm">' + enCompact(v.views || 0) + ' views' + (v.ageDays != null ? ' • ' + agoEn(v.ageDays) : '') + '</p></div>';
    }
  }
  return '<div class="yt-shot">'
    + '<span class="yt-rank" dir="ltr">#' + faNum(rank || 0) + '</span>'
    + '<div class="yt-head">' + ava + '<div class="yt-hinfo"><p class="yt-name">' + esc(vm.name) + '</p>'
    + (metaBits.length ? '<p class="yt-meta">' + metaBits.join(" • ") + '</p>' : '')
    + (vm.desc ? '<p class="yt-desc">' + esc(vm.desc) + '</p>' : '')
    + '</div></div>'
    + (vm.cid ? '<button class="yt-sub" type="button" data-opench="' + vm.cid + '">Subscribe ↗</button>' : '<span class="yt-sub yt-sub-off" aria-hidden="true">Subscribe</span>')
    + '<div class="yt-tabs" aria-hidden="true"><span>Home</span><span class="on">Videos</span><span>Shorts</span><span>Playlists</span><span>Posts</span></div>'
    + '<div class="yt-vids" style="grid-template-columns:repeat(' + Math.max(1, Math.min(3, (vm.videos || []).length)) + ',1fr)">' + vidsHTML + '</div></div>';
}
function bpBoxHTML(c){
  if(c.bp_score == null) return "";
  var ev = faNum(c.bp_hits) + " از " + faNum(c.repOf != null ? c.repOf : 10) + " آپلود اخیر بالای ۵ برابر میانه";
  if(c.bp_last_hit_days != null) ev += " • آخرین انفجار " + faNum(c.bp_last_hit_days) + " روز پیش";
  ev += " • رشد " + faNum(Math.round(c.spd)) + " ساب در روز";
  return '<div class="bp-box"><div class="bp-head"><span>احتمال انفجار بعدی:</span>'
    + '<span class="bp-val">' + faNum(c.bp_score) + '٪ • ' + esc(c.bp_label_fa || "") + '</span>'
    + (c.rep_label_fa ? '<span class="rep-chip">' + esc(c.rep_label_fa) + '</span>' : '')
    + '</div><div class="bp-bar" role="img" aria-label="احتمال انفجار بعدی ' + faNum(c.bp_score) + ' درصد"><i style="width:' + Math.max(0, Math.min(100, c.bp_score)) + '%"></i></div>'
    + '<p class="bp-evidence">' + ev + '</p></div>';
}
function chanCardHTML(c, sustained, rank){
  var initial = esc((c.name || "?").charAt(0).toUpperCase());
  var freshRows = freshChannelVideos(c);
  var ft = freshTopFor(c, freshRows);
  var top = ft.top;
  var hasFresh = !!top || freshRows.length > 0;
  /* هدر اسکرین‌شات یوتیوب: سه ویدیوی برترِ تازه (مرتب بر اساس بازدید) */
  var shotSeen = {}, shotCand = [];
  if(top) shotCand.push({ id:top.id, t:top.t, v:top.v, pub:top.pub, dur:top.dur });
  freshRows.forEach(function(v){ shotCand.push(v); });
  var shotVids = [];
  shotCand.forEach(function(v){ if(v.id && !shotSeen[v.id]){ shotSeen[v.id] = 1; shotVids.push(v); } });
  shotVids.sort(function(a,b){ return (b.v || 0) - (a.v || 0); });
  shotVids = shotVids.slice(0, 3).map(function(v){
    return { id:v.id, title:v.t, views:v.v,
      ageDays: v.pub ? Math.max(0, Math.round((SCAN_DATE - new Date(v.pub + "T00:00:00Z")) / 86400000)) : null,
      dur: v.dur || (typeof DURATIONS !== "undefined" ? DURATIONS[v.id] : null) };
  });
  var shotVM = { name:c.name, cid:c.cid, avatar:c.avatar, handle:c.handle || null, subs:c.subs, vcount:(c.vcount != null ? c.vcount : null), videos:shotVids };
  var viewsFig = top ? (top.v || 0) : 0;
  var meta = chanMeta(c);
  var grade = gradeOf(c.score || 0);
  var desc = shortDesc(c);
  var rows = freshRows.map(function(v){
    return '<div class="lrow" data-open="' + v.id + '" role="button" tabindex="0" title="' + esc(v.t) + '">'
      + '<span class="lt">' + esc(v.t) + '</span>'
      + '<span class="lv"><b>' + faNum(fmtFull(v.v)) + '</b> بازدید</span>'
      + '<span class="lm">' + faNum(Math.round(v.m*100)/100) + '×</span></div>';
  }).join("");
  var topHTML;
  if(top){
    topHTML = '<div class="topvid">'
      + '<img src="https://i.ytimg.com/vi/' + top.id + '/mqdefault.jpg" alt="تامبنیل بهترین ویدیو" loading="lazy" data-open="' + top.id + '" onerror="this.style.visibility=\'hidden\'" />'
      + '<div><p class="tv-t" data-open="' + top.id + '">' + esc(top.t || "") + '</p>'
      + '<p class="tv-m">' + ('بهترین ویدیوی ۳ ماه اخیر' + (c.top_in_window === false ? ' — خارج از ۱۰ آپلود اخیر' : '')) + ' • ' + fmt(top.v || 0) + ' بازدید • ' + multFmt(top.m || 0) + ' میانه‌ی کانال (میانه‌ی ۲۰ ویدیوی اخیر)</p></div></div>';
  }else{
    topHTML = '<p class="tv-m" style="margin-top:6px">ویدیوی زیر ۳ ماهِ قابل‌اثباتی در داده‌ی این اسکن برای این کانال نیست؛ ویدیوهای قدیمی یا بدون تاریخِ قابل‌اثبات نمایش داده نمی‌شوند.</p>';
  }
  return '<article class="chan-card" id="chan-' + c.cid + '" data-cid="' + c.cid + '">'
    + shotHeaderHTML(shotVM, rank)
    + '<div class="chan-main">'
    + '<div class="chan-namerow"><h3 class="chan-name">' + esc(c.name) + '</h3>' + aiChip(c)
    + (viewsFig ? '<span class="chan-views">' + faNum(fmt(viewsFig)) + ' بازدید</span>' : '')
    + '</div>'
        + '<p class="chan-sub">' + faNum(c.subs ? fmt(c.subs) : "۰") + ' مشترک • ' + faNum(c.age) + ' روز سن کانال • ' + faNum(Math.round(c.spd)) + ' ساب در روز' + (c.spd_basis === "lifetime" ? ' (میانگین عمر کانال)' : ' (رشد اخیر از اسنپ‌شات‌ها)') + '</p>' 
    + '<div class="tagchips-row"><span class="nchip">' + esc(meta[0]) + '</span><span class="nchip">' + esc(meta[1]) + '</span>'
        + '<span class="gchip ' + grade[1] + '" title="امتیاز کانال: ترکیب بهترین ضریب، رشد روزانه و تکرار انفجار">' + grade[0] + ' • امتیاز کانال ' + faNum(c.score) + (c.repOf != null && c.repOf < 10 ? ' (' + esc(c.score_basis_fa || "") + ')' : '') + '</span>' 
    + facelessBadge(c)
    + (sustained ? '<span class="fbadge hi">ترکیده و تثبیت‌شده</span>' : '') + timChanHTML(c.cid)
    + (c.verdict_note_fa ? '<p class="verdict-note">' + esc(c.verdict_note_fa) + '</p>' : '')
    + (c.faceless_note_fa ? '<p class="verdict-note">' + esc(c.faceless_note_fa) + '</p>' : '')
    + (!hasFresh ? '<span class="fbadge face">بدون ویدیوی تازه</span>' : '')
    + '</div>'
    + (desc ? (desc.endsWith("…") && (c.why || "").length > desc.length ? '<details class="desc-more"><summary class="chan-desc">' + faText(desc) + ' <b>بیشتر</b></summary><p class="chan-desc">' + faText(c.why) + '</p></details>' : '<p class="chan-desc">' + faText(desc) + '</p>') : '')
    + (c.ai_labeled && c.ai_note_fa ? '<p class="ai-note">' + aiChip(c) + ' ' + esc(c.ai_note_fa) + '</p>' : '')
    + bpBoxHTML(c)
    + '<div class="evid">'
    + '<span class="stat">سن کانال: <b>' + faNum(c.age) + ' روز</b></span>'
        + '<span class="stat">ساب در روز' + (c.spd_basis === "lifetime" ? ' (میانگین عمر)' : ' (اخیر)') + ': <b>' + faNum(Math.round(c.spd)) + '</b></span>' 
        + '<span class="stat">بهترین ویدیوی ۳ ماه اخیر: <b>' + (top ? faNum(multFmt(top.m || 0)) : '—') + '</b> میانه' + (top && c.top_in_window === false ? ' (خارج از پنجره‌ی ' + faNum(c.window_n != null ? c.window_n : c.repOf) + ' آپلود اخیر)' : '') + '</span>'
    + '<span class="stat">تکرار انفجار در ' + faNum(c.window_n != null ? c.window_n : c.repOf) + ' آپلود اخیر: <b>' + faNum(c.rep) + ' از ' + faNum(c.repOf) + '</b>' + (c.best_in_window != null ? ' (بهترین داخل پنجره: ' + faNum(multFmt(c.best_in_window)) + ' میانه)' : '') + '</span>'
    + '<span class="stat">میانه‌ی بازدید (۲۰ ویدیوی اخیر): <b>' + fmt(c.median || 0) + '</b></span>' 
    + '<span class="stat">ویدیوی تازه: <b>' + faNum(freshRows.length) + ' از ' + faNum((c.last10 || []).length) + '</b></span>'
    + '</div>'
    + '<button class="save-btn" type="button" data-savech="' + c.cid + '">☆ ذخیره‌ی کانال در ایده‌های من</button>'
    + '<details class="why"><summary>مدرک انفجار، بهترین ویدیو و ویدیوهای ۳ ماه اخیر</summary>'
    + topHTML
    + (freshRows.length ? '<p class="tv-m" style="margin:8px 0 0">' + faNum(freshRows.length) + ' ویدیوی ۳ ماه اخیر از ' + faNum((c.last10 || []).length) + ' ویدیوی اخیر کانال:</p><div class="mini10">' + rows + '</div>' : '')
    + (c.why ? '<p><b>چرا ترکیده؟</b> ' + esc(c.why) + '</p>' : '')
    + (c.remake ? '<p class="remake"><b>زاویه‌ی بازسازی:</b> ' + esc(c.remake) + '</p>' : '')
    + '</details>'
    + '<div class="chan-foot"><span class="chan-added">افزوده‌شده: ۲۰ آذر ۱۴۰۵</span>'
    + '<button class="chan-open" type="button" data-opench="' + c.cid + '">باز کردن کانال ←</button></div>'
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
  document.getElementById("chCount").textContent = faNum(list.length + sustFiltered.length) + " کانال از " + faNum(CHANNELS.truly.length + CHANNELS.sustained.length) + " کانال ترکیده (" + faNum(list.length) + " واقعاً ترکیده + " + faNum(sustFiltered.length) + " پایدار) — رتبه بر اساس: " + ({bp:"احتمال انفجار بعدی", score:"امتیاز کانال", spd:"ساب در روز", mult:"بهترین ضریب", young:"جوان‌ترین"}[chState.sort] || chState.sort);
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
    if(!c) return;
    var ftSave = freshTopFor(c, freshChannelVideos(c));
    var saveTop = ftSave.top || {};
    swipe.items.push({ key:key, kind:"channel", id:saveTop.id, title:"⭐ کانال ذخیره‌شده: " + c.name + " (امتیاز کانال " + c.score + ")", channel:c.cat || "کانال ترکیده",
      views:saveTop.v, subs:c.subs, mult:Math.round((saveTop.m || 0)*100)/100, vps:null, why:c.why, remake:c.remake, folder:defaultFolderId() });
    persistSwipe(); toast("کانال به ایده‌های من اضافه شد ⭐"); haptic();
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
  t.querySelector(".dot").style.background = chState.facelessOnly ? "var(--red)" : "#555";
}
document.getElementById("chFacelessToggle").addEventListener("click", function(){
  chState.facelessOnly = !chState.facelessOnly; syncChControls(); renderChannels();
});
document.getElementById("chAgeRange").addEventListener("input", function(e){
  chState.maxAge = parseInt(e.target.value, 10) || 365; syncChControls(); renderChannels();
});
document.getElementById("chAgeInput").addEventListener("input", function(e){
  if(e.target.value === "") return;
  chState.maxAge = Math.max(1, parseInt(e.target.value, 10) || 365); syncChControls(); renderChannels();
});
document.getElementById("chSpdInput").addEventListener("input", function(e){
  chState.minSpd = Math.max(0, parseInt(e.target.value, 10) || 0); renderChannels();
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
});

document.addEventListener("click", function(e){
  var oc = e.target.closest ? e.target.closest("[data-opench]") : null;
  if(!oc) return;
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
  var s = '<span class="entry-chip" title="نمره‌ی ۹ تیم: سن فرمت ' + parts.age + ' + انفجار ' + parts.breakouts + ' + تعداد ویدیو ' + parts.videos + '">🎯 تیم ' + timFa(t.tim9) + '/۹</span>'
    + '<span class="entry-chip" title="نمره‌ی ۱۰ معیاره‌ی تیم (بازسازی‌شده از منطق دوره): ' + esc(crit) + '">📐 تیم ' + timFa(t.tim10) + '/۱۰</span>';
  if(t.below_tim_threshold) s += '<span class="fbadge face">زیر آستانه‌ی تیم (۷٫۰)</span>';
  if(t.format_age_days != null) s += '<span class="nchip" title="سن فرمت از اولین انفجار ثبت‌شده؛ عمر فرمت از نظر تیم ۲ تا ۳ ماه است">🕐 سن فرمت: ' + timFa(t.format_age_days) + ' روز • ' + esc(t.freshness_fa) + '</span>';
  s += '<span class="nchip">💥 کانال منفجرشده: ' + timFa(t.breakout_channels) + '</span>'
    + '<span class="nchip">👥 رقیب فعال: ' + timFa(t.competitors) + '</span>';
  if(t.video_cap_flag) s += '<span class="fbadge face">اشباع ویدیو/رقیب (سقف تیم)</span>';
  if(t.course_score != null) s += '<span class="entry-chip" title="نمره‌ای که تیم در دوره‌ی ۵ ساعته به این نیچ داده">🎓 نمره‌ی دوره‌ی تیم: ' + timFa(t.course_score) + '/۱۰</span>';
  if(t.source_tim) s += '<span class="nchip">منبع: تیم</span>';
  return s;
}
function timChanHTML(cid){
  var c = (TIM_SCORES.channels || {})[cid]; if(!c) return "";
  var s = "";
  if(c.swap_flag) s += '<span class="fbadge face" title="شباهت عنوان‌های اخیر با کانال لیدر نیچ: ' + c.swap_sim + ' — محرک محتوای غیراصیل از نظر تیم">⚠️ شباهت بالا با رقیب (تست تعویض تیم)</span>';
  if(c.repeat_flag) s += '<span class="fbadge face">تکرار فرمت (' + timFa(c.max_template_repeat) + ' بار)</span>';
  else if(c.diversity_ok) s += '<span class="fbadge ok" title="دست‌کم ۵ فرمت چرخشی در آپلودهای اخیر — راه‌حل تیم برای تکرار فرمت">تنوع فرمت ✓ (' + timFa(c.distinct_formats) + ')</span>';
  var t = timOf(cid);
  if(t) s += '<span class="nchip">👥 رقیب فعال نیچ: ' + timFa(t.competitors) + '</span>';
  return s ? '<div class="tagchips-row">' + s + '</div>' : "";
}
function timGainChip(v){
  var g = (TIM_SCORES.videos_low_gain || {})[v.id];
  return g ? '<span class="fbadge face" title="هم‌پوشانی موضوعی ' + g.overlap + ' با ویدیوهای موجود نیچ — از نظر تیم سود اطلاعاتی خالصش کم است؛ در رتبه‌بندی پایین‌تر رفت">سود اطلاعاتی کم</span>' : "";
}
/* ===== شاخص ورود صفرساب + موج‌های ۱۴ روزه — خروجی datacenter/entry_score.py و title_clusters.py (بدون جستجوی API) ===== */
var ENTRY_SCORES = window.__DATA__.ENTRY_SCORES;
var WAVES_14D = window.__DATA__.WAVES_14D;
var ENTRY_BY_CID = {"UCKBpy4zGKh4nvi5LgtiOrPQ": {"entry_score": 73.1}, "UCQ3NZqK3nxU5EbjAygRc8LA": {"entry_score": 70.0}, "UCS8QYONxVsvrRiFamTeZYqA": {"entry_score": 65.3}, "UCJvUEELQilCGdh-2riqqukQ": {"entry_score": 61.7}, "UCBDguRsbobP2_yBwAgqrU9A": {"entry_score": 61.4}, "UC_E3SfN9uMxV9UFfnf2B9yg": {"entry_score": 60.3}, "UCacdujoq1h8aoxhTvIu35Gw": {"entry_score": 56.5}, "UCDtw3GuUK-vnQMWHdSAi3sg": {"entry_score": 55.6}, "UCXDHt3iKx917D-69hVwQrAw": {"entry_score": 55.3}, "UCBws7EnQtTD5wn_SZvO7ftA": {"entry_score": 55.3}, "UCWv8XjtSpZgvNPBsrjHvMhg": {"entry_score": 55.3}, "UCyD2hsqSZvBAsrzLGeyupGg": {"entry_score": 55.0}, "UCgW8GfVtxaOLBLP6WBYCRNg": {"entry_score": 55.0}, "UCVKFlaYZbprcdxGNobojZnA": {"entry_score": 54.5}, "UCCZXpvVWvHx5AWBbOdoDXcw": {"entry_score": 53.1}, "UC0x6S18IiuQnyRPDdYSfRjg": {"entry_score": 53.1}, "UCIeB5unxYRSRvQWJ25asTiQ": {"entry_score": 53.1}, "UC5Sc0sX1NjHHv4-F34GNZYw": {"entry_score": 53.1}, "UCpTfkkDFcyqjUQVQDqAH7ZQ": {"entry_score": 53.1}, "UCuyKlvQhPbPKdENL8y1lDrA": {"entry_score": 53.0}, "UCShl9FNWC772CHSp3SgolcA": {"entry_score": 52.6}, "UCpNZuivAo01XDO7y6Lu1MZA": {"entry_score": 52.4}, "UCYB7HLqXglZ84RCDAlPVMhQ": {"entry_score": 52.0}, "UCbtcMFuRIpCfgLI9rHwRCXw": {"entry_score": 52.0}, "UCoJzAY97F-c74lVRoOlZZcQ": {"entry_score": 49.8}, "UCTIySjLA2XBB47jSZP4rdpQ": {"entry_score": 49.8}, "UCxbkssR8aPcfOEDyTu7bAQA": {"entry_score": 48.8}, "UCPwyilZp90Z03DGc5JfmXRQ": {"entry_score": 48.1}, "UCqz0JXd0GSAUnATofwjpZqA": {"entry_score": 47.7}, "UCbK3I-X6f7WQrQ0fOfX0qFw": {"entry_score": 47.0}, "UC12V3VVq05Dbf1YxVUEKL-A": {"entry_score": 47.0}, "UCGS69dRPjl0rFZvjhBVtyGg": {"entry_score": 47.0}, "UChEHYxDtW6PmMv81tgCMbiQ": {"entry_score": 47.0}, "UCMKfD-TM9abBRMDk_e1J4-A": {"entry_score": 46.8}, "UCkF597cv6R5Sa570_CxPoTw": {"entry_score": 45.0}, "UCITrr8LlQyk-laF82MpNfMg": {"entry_score": 44.8}, "UCZxclQWik0mhrRUYFPJ3HEA": {"entry_score": 44.8}, "UC1ToRh47YtHWFQuqDhEix-g": {"entry_score": 44.8}, "UCTVYaQJd4YZUuP3FonfvNcQ": {"entry_score": 44.8}, "UCKqEnBgqyHACPgp_7XA3eIA": {"entry_score": 44.8}, "UCY0VMCLKF6FiYFYGSQmUuNw": {"entry_score": 44.8}, "UCfM0RwKxj7egEj3_vV1e7ng": {"entry_score": 44.8}, "UC_j9s4_d1-RMnXS-sOTeu8Q": {"entry_score": 44.8}, "UCYL2e6zsBAfULa0A1pKWYYA": {"entry_score": 44.8}, "UCo9Ec_kZRDETu7t3eSAYwxw": {"entry_score": 44.8}, "UC6aW-wtJ9tXvRv1YyyJt1ZQ": {"entry_score": 44.5}, "UCpQatmSSC7IL-UAD9wjxgTg": {"entry_score": 44.5}, "UCR-al7A37vdSbl4pzJyJCOw": {"entry_score": 44.1}, "UCOepAe5TL9Ka6KxdKMTranA": {"entry_score": 44.0}, "UC9z2s7FDfAMwSqhJIx816BQ": {"entry_score": 44.0}, "UCpIWVf6GQzlrQHYVHPryGaA": {"entry_score": 44.0}, "UCTPaH5uxhK1dq5fFaG5ob7Q": {"entry_score": 43.2}, "UCQgsGeOh0rTJpkpioweEFSQ": {"entry_score": 43.0}, "UCbwcZK_BPsOG_RlLj_4fjkw": {"entry_score": 42.0}, "UCvbLrOzsAz51WQ38Nffq6zQ": {"entry_score": 42.0}, "UCKkvTzcxADWP9flCTnOAkAA": {"entry_score": 42.0}, "UCqvQxDXOqy-QO8guedANNFA": {"entry_score": 42.0}, "UCM9sb2EHsPe0-zLLfVC3vgw": {"entry_score": 42.0}, "UC_tizAcMS7RSnD4Dpp12qaw": {"entry_score": 42.0}, "UCXEpq4_CMnCWJJN5f7O4pYw": {"entry_score": 42.0}, "UCUq1B_mpEgWiNujdZkY0x5w": {"entry_score": 40.9}, "UChEgPkHtK-fumEdGkIkZsqQ": {"entry_score": 40.0}, "UC9wPKJgYkqFJL0-pwdhK60Q": {"entry_score": 39.7}, "UCIkUa31d0m8JqOtNEEek-DA": {"entry_score": 39.7}, "UCJuiHPZ7JqStcEtBbHFwOWw": {"entry_score": 39.6}, "UCHc2Zhw4_RYMuWAHScNFvGA": {"entry_score": 39.2}, "UCuLk-hSYgmFrLwwlba_yTOw": {"entry_score": 38.9}, "UC35fL9KdO0OSC9CoQk5MLfg": {"entry_score": 38.7}, "UC6BqYkmp-7DaJIVYJNnolRQ": {"entry_score": 38.6}, "UCheP9dlTQQV664Q96u_m_hg": {"entry_score": 37.7}, "UC829k-GFRbRPrhePnRSq30A": {"entry_score": 37.0}, "UC68cmWoRP7SRlghZSUZABZg": {"entry_score": 36.7}, "UCjqdZVyn1MuQHuB1k-ymT-g": {"entry_score": 33.7}, "UC45zIMjzgZkH62EceydDzFw": {"entry_score": 33.7}, "UCNC_QK4LqyzCnxUBn292HMg": {"entry_score": 32.0}, "UCmcDGBz7nrqkGAfYfVWX4UQ": {"entry_score": 31.4}, "UCG8bgHNtZm22QdV80_sbO5Q": {"entry_score": 30.8}, "UC4KpvtxDmXg2aU7M-MLqgpw": {"entry_score": 30.7}};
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
  var vm = { name:n.name, cid:n.cid, avatar:n.avatar_url, handle:n.handle, subs:n.subs, vcount:n.video_count, desc:n.desc_short,
    videos:(n.top3_videos || []).filter(function(v){ var ad = v.age_days != null ? v.age_days : (PUBMAP[v.id] ? daysSince(PUBMAP[v.id]) : null); return ad != null && ad <= 90; }).map(function(v){ return { id:v.id, title:v.title, views:v.views, ageDays:(v.age_days != null ? v.age_days : daysSince(PUBMAP[v.id])), dur:(v.duration_sec || (typeof DURATIONS !== "undefined" ? DURATIONS[v.id] : null)) }; }) };
  var picked = nichePicks.indexOf(n.cid) !== -1;
  var grade = gradeOf(n.score || 0);
  return '<article class="chan-card niche-card">'
    + shotHeaderHTML(vm, rank)
    + '<div class="chan-main">'
    + '<div class="chan-namerow"><h3 class="chan-name">' + esc(n.name) + '</h3>' + aiChip(n) + (n.channels_rejected_reason ? '<p class="verdict-note">در رتبه‌بندی انفجار کانال‌ها رد شده: ' + esc(n.channels_rejected_reason) + ' — نیچش تأییدشده است، معیار دو نما فرق دارد.</p>' : '')
    + '</div>'
    + (n.top_views ? '<p class="niche-top">بهترین ویدیوی ۳ ماه اخیر: <b>' + faNum(fmt(n.top_views)) + ' بازدید</b></p>' : '')
    + '<div class="tagchips-row"><span class="nchip">' + esc(n.topic_fa) + '</span><span class="nchip">' + esc(n.style_fa) + '</span>'
    + '<span class="gchip ' + grade[1] + '" title="امتیاز نیچ: کیفیت و قدرت نمونه‌ی این نیچ (با امتیاز کانال فرق دارد)">' + esc(n.quality_fa) + ' • امتیاز نیچ ' + faNum(n.score) + '</span>'
    + (n.single_hit ? '<span class="fbadge face">تک‌ضربه — تکرارش ثابت نشده</span>' : (n.rep_label_fa ? '<span class="fbadge ok">' + esc(n.rep_label_fa) + '</span>' : ''))
    + (n.gta_gate_fa ? '<span class="fbadge ' + (n.gta_gate_fa.indexOf("خارج") === 0 ? "face" : "ok") + '">' + esc(n.gta_gate_fa) + '</span>' : '')
    + (n.repurposed_note_fa ? '<p class="verdict-note">' + esc(n.repurposed_note_fa) + '</p>' : '')
    + timChipsHTML(n.cid) + (entryOf(n.cid) >= 0 ? '<span class="entry-chip" title="شاخص ورود کانال صفرساب (۰ تا ۱۰۰)">🚀 شاخص ورود ' + faNum(String(entryOf(n.cid)).replace(".", "٫")) + '</span>' : '')
    + (n.bp_score != null ? '<span class="entry-chip" title="احتمال انفجار بعدی — همان عدد تب کانال‌های ترکیده (منبع واحد)">🎯 احتمال انفجار بعدی ' + faNum(n.bp_score) + '٪</span>' : '') + '</div>'
    + (n.description_fa ? '<p class="chan-desc">' + faText(n.description_fa) + '</p>' : '')
    + (n.ai_labeled && n.ai_note_fa ? '<p class="ai-note">' + aiChip(n) + ' ' + esc(n.ai_note_fa) + '</p>' : '')
    + '<div class="chan-foot"><span class="chan-added">افزوده‌شده: ' + esc(n.added_date) + '</span>'
    + '<button class="pick-btn' + (picked ? ' picked' : '') + '" type="button" data-pick="' + n.cid + '">' + (picked ? '★ در انتخاب‌های من' : '☆ انتخاب برتر') + '</button>'
    + '<button class="chan-open" type="button" data-opench="' + n.cid + '">باز کردن کانال ←</button></div>'
    + '</div></article>';
}
  function entryPenaltyFa(p){
  if(p.indexOf("wave>3mo") === 0) return "جریمه‌ی اشباع: موج قدیمی‌تر از ۳ ماه (منفی ۱۰)";
  if(p.indexOf("competitors") === 0) return "جریمه‌ی اشباع: بیش از ۵ رقیب فعال (منفی ۱۵)";
  return "جریمه‌ی اشباع: " + p;
}

function moneyCalc(){
  var goal = parseFloat(document.getElementById("moneyGoal").value) || 0;
  var rpm = parseFloat(document.getElementById("moneyRpm").value) || 0;
  var freq = Math.max(1, parseFloat(document.getElementById("moneyFreq").value) || 1);
  var out = document.getElementById("moneyOut");
  if(!out) return;
  if(rpm <= 0){ out.textContent = "RPM باید بزرگ‌تر از صفر باشد."; return; }
  var monthly = goal / rpm * 1000;
  out.innerHTML = "بازدید لازم ماهانه: <b>" + faNum(fmt(Math.round(monthly))) + "</b> • به ازای هر ویدیو: <b>" + faNum(fmt(Math.round(monthly / freq))) + "</b> بازدید • سقف واقع‌بینانه‌ی تو طبق قاعده‌ی تیم: میانگین بهترین رقیب × ۶۰٪";
}
["moneyGoal","moneyRpm","moneyFreq"].forEach(function(id){ var el = document.getElementById(id); if(el) el.addEventListener("input", moneyCalc); });
document.querySelectorAll("[data-rpm]").forEach(function(b){ b.addEventListener("click", function(){ document.getElementById("moneyRpm").value = b.getAttribute("data-rpm"); moneyCalc(); }); });
moneyCalc();

function renderEntrySection(){
  var el = document.getElementById("entrySection");
  if(!el || typeof ENTRY_SCORES === "undefined") return;
  var list = (ENTRY_SCORES.niches || []).slice().sort(function(a,b){ return b.entry_score - a.entry_score; });
  if(!list.length){ el.style.display = "none"; return; }
  var timPass = list.filter(function(n){ var t = timOf(n.channel_id); return !t || !t.below_tim_threshold; });
  var top5 = (timPass.length >= 5 ? timPass : list).slice(0, 5).map(function(n, i){
    var meta = [esc(n.topic_fa) + " • " + esc(n.style_fa),
      "نرخ برد کانال‌های کوچک: " + faNum(Math.round((n.win_rate_adj != null ? n.win_rate_adj : n.win_rate_small) * 100)) + "٪ (بر اساس " + faNum(n.sample_n != null ? n.sample_n : n.active_competitors) + " کانال" + (n.low_sample ? " — داده کم، با احتیاط" : "") + ")",
      "سختی تولید: " + faNum(n.difficulty) + " از ۳",
      "ماندگاری: " + faNum(Math.round(n.longevity * 100)) + "٪",
      "ریتم رقبا: " + faNum(String(n.cadence_per_week).replace(".", "٫")) + " در هفته",
      "رقیب فعال: " + faNum(n.active_competitors)];
    (n.penalties || []).forEach(function(p){ meta.push(entryPenaltyFa(p)); });
    return '<button class="entry-row" type="button" data-entry-jump="' + esc(n.niche) + '">'
      + '<span class="e-rank">#' + (i + 1) + '</span>'
      + '<span class="e-main"><span class="e-name">' + esc(n.niche) + aiChip(n) + '</span>'
      + '<span class="e-meta">' + meta.join(" • ") + '</span></span>'
      + '<span class="e-scorebox"><span class="e-score">' + n.entry_score + '<small>شاخص ورود</small></span>'
      + '<span class="e-bar"><i style="width:' + Math.max(0, Math.min(100, n.entry_score)) + '%"></i></span></span>'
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
  el.innerHTML = '<h3>🚀 شروع کانال صفرساب — ۵ نیچ طلایی</h3>'
    + '<p class="entry-sub">شاخص ورود (۰ تا ۱۰۰) برای هر ' + faNum(list.length) + ' نیچ: نرخ برد کانال‌های زیر ۱۰ هزار ساب یا زیر ۶ ماه (۴۰٪) + آسانی تولید (۲۵٪) + ماندگاری ویدیوهای بالای ۳۰ روز (۲۰٪) + ریتم انتشار قابل‌مدیریت رقبا (۱۵٪)، با جریمه‌ی اشباع تیم (بیش از ۵ رقیب فعال: منفی ۱۵؛ موج قدیمی‌تر از ۳ ماه: منفی ۱۰)؛ نرخ برد با نمونه‌های کم به سمت میانگین کشیده می‌شود تا «۱۰۰٪ از ۱ کانال» گمراه نکند؛ برای همین بیشتر نیچ‌ها فعلاً زیر ۶۰ می‌نشینند و «۵ نیچ طلایی» بهترین‌های فعلی‌اند، نه حکم قطعی. داده: <b>' + esc(ENTRY_SCORES.generated_fa) + '</b> — روی هر نیچ بزن تا کارتش پایین بیاید.</p>'
    + '<div class="entry-top">' + top5 + '</div>'
    + '<h4 class="matrix-title">🧭 ماتریس ۲×۲ ورود</h4>'
    + '<p class="matrix-axis">محور افقی: سختی تولید (آسان = ۱ تا ۲، سخت = ۳) • محور عمودی: شاخص ورود (بالا = ۶۰ به بالا)</p>'
    + '<div class="matrix">'
    + quad("🟢 شروع فوری", "ورود بالا + تولید آسان — بهترین نقطه برای کانال صفرساب.", "q-go", go)
    + quad("🟡 ارزش تلاش", "ورود بالا ولی تولید سخت — اگر توان ساختش را داری، بازدهش بالاست.", "q-effort", effort)
    + quad("🔵 سریع ولی کم‌بازده", "تولید آسان ولی ورود پایین — برای تست سریع خوب است، نه شرط اصلی.", "q-quick", quick)
    + quad("🔴 فعلاً نه", "ورود پایین + تولید سخت — انرژی‌ات را اینجا نسوزان.", "q-skip", skip)
    + '</div>' + '<div class="entry-sub"><b>رجیستری نیچ‌های تیم:</b> ' + (TIM_SCORES.registry || []).map(function(r){ return esc(r.name) + (r.course_score != null ? ' (نمره‌ی دوره‌ی تیم: ' + timFa(r.course_score) + '/۱۰)' : ''); }).join('، ') + ' — منبع: تیم؛ در انتظار راستی‌آزمایی فیس‌لس پنل. ادعای تیم درباره‌ی دو برابر شدن آستانه‌ی مانیتایز در ۲۰۲۷: راستی‌آزمایی نشده و به‌عنوان قانون اعمال نمی‌شود.</div>';
  el.querySelectorAll(".q-more").forEach(function(b){ b.addEventListener("click", function(){ var q = b.closest(".quad"); var ex2 = q.classList.toggle("expanded"); b.textContent = ex2 ? "بستن ▴" : ("+" + faNum(q.querySelectorAll(".q-extra").length) + " نیچ دیگر ▾"); }); });
}

function renderTopicWaves(){
  var el = document.getElementById("topicWavesSection");
  if(!el) return;
  var tw = (window.__DATA__ && window.__DATA__.TOPIC_WAVES) || null;
  var list = (tw && tw.waves) || [];
  if(!list.length){ el.style.display = "none"; return; }
  var badge = {EARLY:["tw-early","🔥 EARLY — الان بساز"],
               ACTIVE:["tw-active","⚡ ACTIVE — در حال رشد"],
               MATURE:["tw-mature","🧊 MATURE — درس بسته‌بندی"]};
  var order = {EARLY:0, ACTIVE:1, MATURE:2};
  list = list.slice().sort(function(a,b){
    return (order[a.status]-order[b.status]) || (b.wave_score-a.wave_score);
  });
  var cards = list.map(function(w){
    var b = badge[w.status] || badge.MATURE;
    var sat = (w.saturation_ratio == null) ? "—" : faNum(w.saturation_ratio);
    var tl = (w.timeline || []).map(function(t){
      var role = t.role === "originator"
        ? '<span class="tw-role">شروع‌کننده</span>'
        : '<span class="tw-role follower">دنباله‌رو +' + faNum(t.lag_days) + ' روز</span>';
      var vs = (t.views_subs == null) ? "" : ' • بازدید/ساب ' + faNum(t.views_subs) + '×';
      return '<li><img class="tw-thumb" loading="lazy" src="' + esc(t.thumbnail || "") + '" alt="">'
        + '<div class="tw-tl-body"><span class="tw-chan">' + bdi(t.channel) + '</span> ' + role + ' ' + aiChip(t)
        + '<a class="tw-vtitle" href="' + esc(t.url || "#") + '" target="_blank" rel="noopener">' + esc(t.title) + '</a>'
        + '<div class="tw-stats">' + faNum(fmt(t.views)) + ' بازدید' + vs + '</div></div></li>';
    }).join("");
    return '<div class="tw-card"><div class="tw-head"><div>'
      + '<p class="tw-title">🌊 ' + esc(w.wave_title_fa) + '</p>'
      + '<span class="tw-badge ' + b[0] + '">' + b[1] + '</span></div>'
      + '<div class="tw-score"><b>' + faNum(w.wave_score) + '</b><span>امتیاز موج</span></div></div>'
      + (w.core_hook ? '<p class="tw-hook">' + esc(w.core_hook) + '</p>' : '')
      + '<p class="tw-meta"><b>' + faNum(w.channel_count) + ' کانال مستقل</b> • نسبت ریزش ویو نفر آخر به اول: <b>' + sat + '</b></p>'
      + '<ol class="tw-timeline">' + tl + '</ol></div>';
  }).join("");
  var c = tw.counts || {};
  el.innerHTML = '<h3>🌊 موج‌های تأییدشده‌ی ایده</h3>'
    + '<p class="tw-sub">یک ایده‌ی دقیق که دست‌کم ۲ کانال مستقل در کمتر از ۱۰ روز تکرارش کرده‌اند و ترکیده — قبل از اشباع بازار. '
    + '🔥 زودهنگام ' + faNum(c.EARLY || 0) + ' • ⚡ فعال ' + faNum(c.ACTIVE || 0) + ' • 🧊 کهنه ' + faNum(c.MATURE || 0) + '</p>'
    + cards;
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
  el.innerHTML = '<h3>🌊 موج‌های در حال شکل‌گیری — ۱۴ روز اخیر</h3>'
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
    var upd = st ? st.last_update_fa : "۲۲ آذر ۱۴۰۵";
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
    var counts = { all: NICHES.length };
    NICHES.forEach(function(n){ counts[n.topic_fa] = (counts[n.topic_fa] || 0) + 1; });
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
      strip.innerHTML = '<span class="picks-title">⭐ انتخاب‌های من (' + faNum(nichePicks.length) + ' از ۳)</span>'
        + nichePicks.map(function(cid){
            var n = NICHES.filter(function(x){ return x.cid === cid; })[0];
            if(!n) return "";
            return '<span class="pick-chip"><span class="ltr">' + esc(n.name) + '</span><button type="button" data-unpick="' + cid + '" aria-label="حذف ' + esc(n.name) + ' از انتخاب‌ها">✕</button></span>';
          }).join("");
    }else{ strip.hidden = true; strip.innerHTML = ""; }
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
      else{ nichePicks.push(cid); toast("به انتخاب‌های برتر اضافه شد ⭐"); haptic(); }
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
  var vm = { name:n.name, avatar:n.avatar_url, handle:n.handle, subs:n.subs, vcount:n.video_count, desc:n.desc_short,
    videos:(n.top3_videos || []).filter(function(v){ return v.age_days != null && v.age_days <= 90; }).map(function(v){ return { id:v.id, title:v.title, views:v.views, ageDays:v.age_days, dur:v.duration_sec }; }) };
  return '<article class="chan-card niche-card">'
    + shotHeaderHTML(vm, rank)
    + '<div class="chan-main">'
    + '<div class="chan-namerow"><h3 class="chan-name">' + esc(n.name) + '</h3>' + aiChip(n)
    + (n.top_views ? '<span class="chan-views">' + faNum(fmt(n.top_views)) + ' بازدید</span>' : '')
    + '</div>'
    + '<div class="tagchips-row"><span class="nchip">' + esc(n.topic_fa) + '</span><span class="nchip">' + esc(n.style_fa) + '</span>'
    + '<span class="prov-chip">امتیاز موقت نیچ: ' + faNum(n.score) + '</span></div>'
    + (n.description_fa ? '<p class="chan-desc">' + esc(n.description_fa) + '</p>' : '')
    + (n.ai_labeled && n.ai_note_fa ? '<p class="ai-note">' + aiChip(n) + ' ' + esc(n.ai_note_fa) + '</p>' : '')
    + (n.pending_reason_fa ? '<p class="pend-note">⏳ ' + esc(n.pending_reason_fa) + '</p>' : '')
    + (n.faceless_note_fa ? '<p class="verdict-note">' + esc(n.faceless_note_fa) + '</p>' : '')
    + '<div class="chan-foot"><span class="chan-added">افزوده‌شده: ' + esc(n.added_date) + '</span>'
    + '<button class="chan-open" type="button" data-opench="' + n.cid + '">باز کردن کانال ←</button></div>'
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
renderTopicWaves();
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
(function(){try{var ageH=(Date.now()-SCAN_DATE.getTime())/3600000;if(ageH>24){var b=document.createElement("div");b.setAttribute("dir","rtl");b.style.cssText="background:#5a1f1f;color:#ffd7d7;padding:10px 14px;font-size:13px;text-align:center";b.textContent="⚠️ داده‌ی اسکن بیش از ۲۴ ساعت قدیمی است؛ سن ویدیوها با تاریخ امروز حساب می‌شود ولی رتبه‌بندی ممکن است کهنه باشد.";document.body.insertBefore(b,document.body.firstChild);}}catch(e){}})();
;

/* cleanup-20261213: 5-tab nav + sub-tabs + tiered section +
   one-line status + niches Tier-1 hide. DOM moves only. */
(function(){
  var main = document.querySelector("main");
  function faNum(x){ return String(x).replace(/[0-9]/g,function(d){return "۰۱۲۳۴۵۶۷۸۹"[d];}); }
  function fmtFull(n){ return faNum(Number(n||0).toLocaleString("en-US")); }
  function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function bdi(s){ return "<bdi>"+esc(s)+"</bdi>"; }
  function multFmt(m){ return faNum(m>=100?Math.round(m):Math.round(m*10)/10)+"×"; }
  function aiChip(d){ return d&&d.ai===true?'<span class="repeat-badge single">AI</span>':''; }
  function haptic(){ try{ var tg=window.Telegram&&window.Telegram.WebApp;
    if(tg&&tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light"); }catch(e){} }
  function mkView(id){ var v=document.createElement("div"); v.className="view"; v.id="view-"+id; main.appendChild(v); return v; }
  var vLive = mkView("live"), vWaves = mkView("waves");
  ["liveSection","radarSection","weekBestSection"].forEach(function(id){
    var el=document.getElementById(id); if(el) vLive.appendChild(el); });
  ["topicWavesSection","wavesSection"].forEach(function(id){
    var el=document.getElementById(id); if(el) vWaves.appendChild(el); });
  /* one-line status bar at top of live view */
  var status=document.createElement("div"); status.className="status-line"; status.id="statusLine";
  vLive.insertBefore(status, vLive.firstChild);
  function fillStatus(){
    try{
      var st=(typeof LIVE!=="undefined"&&LIVE.stats)||{};
      var mins=null;
      if(typeof LIVE!=="undefined"&&LIVE.generated_at)
        mins=Math.max(0,Math.round((Date.now()-new Date(LIVE.generated_at).getTime())/60000));
      status.innerHTML='<span class="dot-live"></span><span>دیتاسنتر زنده'
        +(st.videos_tracked?' • '+faNum(fmtFull(st.videos_tracked)).replace(/,/g,'٬')+' ویدیو زیر نظر':'')
        +(st.channels_under_radar?' • '+faNum(st.channels_under_radar)+' کانال زیر رادار':'')
        +(mins!=null?' • سینک '+faNum(mins)+' دقیقه پیش':'')+'</span>';
    }catch(e){}
  }
  fillStatus();
  /* tiered section (3-degree) at top of live view, after status */
  var tierSec=document.createElement("section");
  tierSec.className="radar-section"; tierSec.id="tieredSection";
  tierSec.innerHTML='<div class="live-head"><h2 class="live-title">🔥 شکار ۳ درجه‌ای لانگ‌فرم</h2></div>'
    +'<div class="tier-switch" role="tablist" aria-label="درجه‌های شکار">'
    +'<button type="button" data-tier="tier1" aria-pressed="true">🔥 درجه ۱<span class="tc" id="tc-tier1"></span></button>'
    +'<button type="button" data-tier="tier2" aria-pressed="false">⚡ درجه ۲<span class="tc" id="tc-tier2"></span></button>'
    +'<button type="button" data-tier="tier3" aria-pressed="false">💎 درجه ۳<span class="tc" id="tc-tier3"></span></button></div>'
    +'<div class="live-grid" id="tieredGrid"></div>';
  vLive.insertBefore(tierSec, status.nextSibling);
  var curTier="tier1", nonAiOnly=false;
  function renderTiered(){
    var tv=(window.__DATA__&&window.__DATA__.TIERED_VIDEOS)||null;
    var grid=document.getElementById("tieredGrid"); if(!grid) return;
    ["tier1","tier2","tier3"].forEach(function(t){
      var el=document.getElementById("tc-"+t);
      if(el) el.textContent=tv?faNum((tv[t]||[]).length)+" ویدیو":"";
    });
    var items=((tv&&tv[curTier])||[]).filter(function(d){ return !nonAiOnly||d.ai!==true; });
    if(!items.length){ grid.innerHTML='<p style="color:var(--muted);font-size:13.5px;margin:0">در این درجه فعلاً ویدیویی نیست.</p>'; return; }
    grid.innerHTML=items.map(function(d){
      var thumb=d.thumbnail||("https://i.ytimg.com/vi/"+d.video_id+"/hqdefault.jpg");
      var ai=d.ai===true?aiChip(d):(d.ai==null?'<span class="repeat-badge single">❔ نامشخص</span>':'');
      var vs=(d.views_subs!=null)?'<span class="stat">V/S <b class="num">'+faNum(String(Math.round(d.views_subs*10)/10).replace(".", "٫"))+'×</b></span>':'';
      var mult=(d.multiple!=null&&d.multiple>0)?'<span class="stat"><b class="num">'+multFmt(d.multiple)+'</b> میانه</span>':'';
      return '<button class="live-card" type="button" data-open="'+d.video_id+'" aria-label="تماشا در یوتیوب: '+esc(d.title)+'">'
        +'<span class="lthumb"><img src="'+esc(thumb)+'" alt="تامبنیل: '+esc(d.title)+'" loading="lazy" onerror="thumbErr(this)" /></span>'
        +'<span class="lscore">⚡ '+faNum(fmtFull(Math.round(d.vph)))+' VPH</span>'
        +'<span class="lbody"><span class="ltitle">'+esc(d.title)+'</span>'
        +'<span class="lchan">'+bdi(d.channel)+' '+ai+'</span>'
        +'<span class="live-stats"><span class="stat"><b>'+faNum(fmtFull(d.views)).replace(/,/g,"٬")+'</b> بازدید</span>'+vs+mult+'</span>'
        +'</span></button>';
    }).join("");
  }
  tierSec.querySelector(".tier-switch").addEventListener("click",function(e){
    var b=e.target.closest?e.target.closest("[data-tier]"):null; if(!b) return;
    curTier=b.getAttribute("data-tier");
    tierSec.querySelectorAll("[data-tier]").forEach(function(x){
      x.setAttribute("aria-pressed",x===b?"true":"false"); });
    renderTiered(); if(typeof haptic==="function") haptic();
  });
  renderTiered();
  /* sub-tabs: tools -> niches/keywords/competitors/tools ;
     mine -> ideas/saved */
  var SUB={tools:[["niches","نیچ‌های برتر"],["keywords","کلمات کلیدی"],
                  ["competitors","رقیب‌های من"],["tools","ابزارها"]],
           mine:[["ideas","ایده‌ها"],["mine","ذخیره‌شده‌ها"]]};
  var curSub={tools:"niches",mine:"ideas"};
  var LEGACY={niches:"tools",keywords:"tools",competitors:"tools",
              ideas:"mine"};
  function subBar(tab){
    var bar=document.createElement("div"); bar.className="subtab-bar";
    bar.setAttribute("role","tablist");
    bar.innerHTML=SUB[tab].map(function(s){
      return '<button type="button" data-sub="'+s[0]+'" aria-pressed="'
        +(curSub[tab]===s[0])+'">'+s[1]+'</button>'; }).join("");
    bar.addEventListener("click",function(e){
      var b=e.target.closest?e.target.closest("[data-sub]"):null;
      if(!b) return; curSub[tab]=b.getAttribute("data-sub");
      showTab(tab); if(typeof haptic==="function") haptic();
    });
    return bar;
  }
  var bars={};
  function showTab(tab){
    var target=(tab==="tools"||tab==="mine")?curSub[tab]:tab;
    document.querySelectorAll(".view").forEach(function(v){
      v.classList.toggle("active",v.id==="view-"+target); });
    document.querySelectorAll(".bnav [data-nav]").forEach(function(b){
      b.setAttribute("aria-pressed",
        b.getAttribute("data-nav")===tab?"true":"false"); });
    if(SUB[tab]){
      var host=document.getElementById("view-"+target);
      if(host&&!bars[tab]) bars[tab]=subBar(tab);
      if(host&&bars[tab]){
        bars[tab].querySelectorAll("[data-sub]").forEach(function(x){
          x.setAttribute("aria-pressed",
            x.getAttribute("data-sub")===curSub[tab]?"true":"false"); });
        host.insertBefore(bars[tab],host.firstChild);
      }
    }
    window.scrollTo(0,0);
  }
  window.__showTab=showTab;
  document.querySelector(".bnav").addEventListener("click",function(e){
    var b=e.target.closest?e.target.closest("[data-nav]"):null;
    if(!b) return;
    e.stopPropagation();
    var tab=b.getAttribute("data-nav");
    try{ history.pushState(null,"","#"+tab); }catch(err){}
    showTab(tab); if(typeof haptic==="function") haptic();
  },true);
  function route(){
    var hsh=(location.hash||"").replace("#","");
    if(LEGACY[hsh]){ curSub[LEGACY[hsh]]=hsh; showTab(LEGACY[hsh]); }
    else if(["live","waves","channels","mine","tools"].indexOf(hsh)>=0) showTab(hsh);
    else showTab("live");
  }
  window.addEventListener("hashchange",route);
  route();
  /* niches reference: hide non-Tier1 / #shorts entries in UI */
  var NONLATIN=/[\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u0900-\u097F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;
  ["nicheGrid","pendingGrid"].forEach(function(id){
    var g=document.getElementById(id); if(!g) return;
    Array.prototype.forEach.call(g.children,function(card){
      var t=(card.textContent||"").replace(/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g,"");
      if(NONLATIN.test(t)) card.style.display="none";
    });
  });
})();
