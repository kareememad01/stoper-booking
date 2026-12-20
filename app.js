// STOPER — by Kareem Emad | Public booking flow + privacy + routing
import { db, DEFAULT_SETTINGS, DEFAULT_SERVICES, DEFAULT_PROVIDERS, esc, money, imgUrl, dateStr, fmtDate, fmtTime, waNumber, toast, DAY_NAMES, clone } from './config.js?v=4';
import { collection, doc, onSnapshot, query, where, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

const appEl = document.getElementById('app');
let unsubs = [];
const clearUnsubs = () => { unsubs.forEach(u => { try{u();}catch(e){} }); unsubs = []; };

let settings = clone(DEFAULT_SETTINGS);
let services = [], providers = [], takenSlots = [];
let sel = { serviceId:null, providerId:null, date:null, time:null };
let slotsUnsub = null;

const svc = () => services.find(s => s.id === sel.serviceId);
const prov = () => providers.find(p => p.id === sel.providerId);
const providerKey = () => sel.providerId || 'any';

function route(){
  clearUnsubs();
  if(slotsUnsub){ slotsUnsub(); slotsUnsub = null; }
  const h = location.hash || '#/';
  window.scrollTo(0,0);
  if(h.startsWith('#/admin')){
    appEl.innerHTML = '<div class="loading">جاري تحميل لوحة التحكم…</div>';
    import('./admin.js?v=4').then(m => m.renderAdmin(appEl, u => unsubs.push(u)))
      .catch(e => { appEl.innerHTML = '<div class="loading">تعذر تحميل لوحة التحكم، حدّث الصفحة</div>'; console.error(e); });
  } else if(h.startsWith('#/privacy')){
    renderPrivacy();
  } else {
    renderHome();
  }
}
window.addEventListener('hashchange', route);

// ---------------- Public booking ----------------
function renderHome(){
  sel = { serviceId:null, providerId:null, date:null, time:null };
  appEl.innerHTML = `
  <section class="hero">
    <img class="bg" id="heroImg" alt="">
    <div class="hero-in">
      <span class="badge">✦ حجز أونلاين — بدون تسجيل</span>
      <h1 id="bizName">…</h1>
      <p id="bizTagline"></p>
      <a class="btn gold" href="#book" onclick="document.getElementById('book').scrollIntoView({behavior:'smooth'});return false;">احجز موعدك الآن ↓</a><div class="trust"><span>✓ بدون تسجيل حساب</span><span>⚡ مواعيد متاحة لحظياً</span><span>💬 تأكيد عبر واتساب</span><span>🔒 بدون حجز مكرر</span></div>
    </div>
  </section>
  <div class="wrap" id="book">
    <section class="step">
      <div class="step-head"><span class="step-num">١</span><div><h2>اختر الخدمة</h2><p>الأسعار والمدة موضحة على كل خدمة</p></div></div>
      <div class="grid" id="svcGrid"><div class="loading">جاري تحميل الخدمات…</div></div>
    </section>
    <section class="step" id="provStep">
      <div class="step-head"><span class="step-num">٢</span><div><h2>اختر مقدم الخدمة</h2><p>من تفضّل أن يقدّم لك الخدمة؟</p></div></div>
      <div class="prov-grid" id="provGrid"></div>
    </section>
    <section class="step">
      <div class="step-head"><span class="step-num">٣</span><div><h2>اختر اليوم والوقت</h2><p>تظهر فقط المواعيد المتاحة فعلياً</p></div></div>
      <div class="dates" id="dateRow"></div>
      <div class="slots" id="slotGrid"></div>
    </section>
    <section class="step">
      <div class="step-head"><span class="step-num">٤</span><div><h2>بياناتك وتأكيد الحجز</h2><p>سنرسل تأكيداً عبر واتساب</p></div></div>
      <form id="bookForm" novalidate>
        <div class="form-grid">
          <div class="field"><label for="cName">الاسم بالكامل *</label><input id="cName" autocomplete="name" placeholder="مثال: أحمد محمد" required></div>
          <div class="field"><label for="cPhone">رقم الموبايل (واتساب) *</label><input id="cPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" required></div>
          <div class="field full"><label for="cNotes">ملاحظات (اختياري)</label><textarea id="cNotes" rows="2" maxlength="500" placeholder="أي تفاصيل تريد إخبارنا بها"></textarea></div>
        </div>
        <div class="summary" id="summary"></div>
        <div class="confirm-bar">
          <button class="btn wa" id="confirmBtn" type="submit">✅ تأكيد الحجز وإرسال واتساب</button>
          <p class="note">بالضغط على تأكيد، سيُحفظ حجزك وسيُفتح واتساب لإرسال تفاصيله. راجع <a href="#/privacy">سياسة الخصوصية</a>.</p>
        </div>
      </form>
    </section>
  </div>`;
  document.getElementById('bookForm').addEventListener('submit', submitBooking);
  // Live data: admin edits appear here without refresh
  unsubs.push(onSnapshot(doc(db,'settings','main'), snap => {
    settings = snap.exists() ? { ...clone(DEFAULT_SETTINGS), ...snap.data() } : clone(DEFAULT_SETTINGS);
    paintHero(); paintDates(); paintSlots(); paintSummary();
  }, () => { paintHero(); paintDates(); }));
  unsubs.push(onSnapshot(collection(db,'services'), snap => {
    const list = snap.docs.map(d => ({ id:d.id, ...d.data() })).filter(s => s.active !== false)
      .sort((a,b) => (a.order||99)-(b.order||99));
    services = list.length ? list : DEFAULT_SERVICES.map((s,i) => ({ id:'sample-'+(i+1), ...s }));
    if(!svc()) sel.serviceId = services[0]?.id || null;
    paintServices(); paintSlots(); paintSummary();
  }, () => {
    services = DEFAULT_SERVICES.map((s,i) => ({ id:'sample-'+(i+1), ...s }));
    sel.serviceId = services[0].id; paintServices(); paintSummary();
  }));
  unsubs.push(onSnapshot(collection(db,'providers'), snap => {
    const list = snap.docs.map(d => ({ id:d.id, ...d.data() })).filter(p => p.active !== false)
      .sort((a,b) => (a.order||99)-(b.order||99));
    providers = list.length ? list : DEFAULT_PROVIDERS.map((p,i) => ({ id:'sample-p'+(i+1), ...p }));
    if(!prov()) sel.providerId = providers[0]?.id || null;
    paintProviders(); listenSlots(); paintSummary();
  }, () => {
    providers = DEFAULT_PROVIDERS.map((p,i) => ({ id:'sample-p'+(i+1), ...p }));
    sel.providerId = providers[0].id; paintProviders(); listenSlots();
  }));
  paintHero(); paintDates(); paintSummary();
}

function paintHero(){
  const n = document.getElementById('bizName'); if(!n) return;
  n.textContent = settings.businessName || 'احجز موعدك';
  document.getElementById('bizTagline').textContent = settings.tagline || '';
  document.getElementById('heroImg').src = imgUrl(settings.heroImage) || DEFAULT_SETTINGS.heroImage;
  document.title = `حجز موعد | ${settings.businessName || 'STOPER'}`;
}
function paintServices(){
  const g = document.getElementById('svcGrid'); if(!g) return;
  if(!services.length){ g.innerHTML = '<div class="empty">لا توجد خدمات متاحة حالياً</div>'; return; }
  g.innerHTML = services.map(s => `
    <button type="button" class="svc ${s.id===sel.serviceId?'sel':''}" data-svc="${esc(s.id)}">
      ${s.image ? `<img src="${esc(imgUrl(s.image))}" alt="${esc(s.name)}" loading="lazy" onerror="this.style.display='none'">` : ''}
      <span class="svc-body" style="display:block">
        <h3>${esc(s.name)}</h3><p>${esc(s.desc||'')}</p>
        <span class="svc-meta"><span class="price">${money(s.price)}</span><span class="dur">⏱ ${Number(s.duration||30)} دقيقة</span></span>
      </span>
    </button>`).join('');
  g.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => {
    sel.serviceId = b.dataset.svc; sel.time = null;
    paintServices(); paintSlots(); paintSummary();
    document.getElementById('provStep')?.scrollIntoView({behavior:'smooth',block:'start'});
  });
}
function paintProviders(){
  const g = document.getElementById('provGrid'); if(!g) return;
  const step = document.getElementById('provStep');
  if(!providers.length){ if(step) step.style.display='none'; return; }
  if(step) step.style.display='';
  g.innerHTML = providers.map(p => `
    <button type="button" class="prov ${p.id===sel.providerId?'sel':''}" data-prov="${esc(p.id)}">
      ${p.image ? `<img src="${esc(imgUrl(p.image))}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none'">` : ''}
      <h3>${esc(p.name)}</h3><p>${esc(p.role||'')}</p>
    </button>`).join('');
  g.querySelectorAll('[data-prov]').forEach(b => b.onclick = () => {
    sel.providerId = b.dataset.prov; sel.time = null;
    paintProviders(); paintSlots(); paintSummary();
  });
}
function isOffDay(d){
  const ds = dateStr(d);
  if((settings.daysOff||[]).includes(ds)) return true;
  const cfg = (settings.days||{})[d.getDay()];
  return !cfg || cfg.off;
}
function paintDates(){
  const row = document.getElementById('dateRow'); if(!row) return;
  const days = [];
  for(let i=0;i<14;i++){ const d = new Date(); d.setDate(d.getDate()+i); days.push(d); }
  if(!sel.date || isOffDay(new Date(sel.date+'T12:00:00')) || sel.date < dateStr(new Date())){
    const first = days.find(d => !isOffDay(d));
    sel.date = first ? dateStr(first) : dateStr(days[0]);
    sel.time = null; listenSlots();
  }
  row.innerHTML = days.map(d => {
    const ds = dateStr(d), off = isOffDay(d);
    return `<button type="button" class="date-chip ${ds===sel.date?'sel':''} ${off?'off':''}" data-date="${ds}" ${off?'disabled':''}>
      <span class="dow">${DAY_NAMES[d.getDay()]}</span><br><span class="dnum">${d.getDate()}</span><br>
      <span class="mon">${d.toLocaleDateString('ar-EG',{month:'short'})}${off?' · إجازة':''}</span></button>`;
  }).join('');
  row.querySelectorAll('[data-date]').forEach(b => b.onclick = () => {
    sel.date = b.dataset.date; sel.time = null;
    paintDates(); listenSlots(); paintSummary();
  });
}
function listenSlots(){
  if(slotsUnsub){ slotsUnsub(); slotsUnsub = null; }
  if(!sel.date) return;
  const q = query(collection(db,'slots'), where('date','==',sel.date));
  slotsUnsub = onSnapshot(q, snap => {
    takenSlots = snap.docs.map(d => d.data());
    paintSlots();
  }, () => { takenSlots = []; paintSlots(); });
}
function slotTimes(){
  if(!sel.date) return [];
  const d = new Date(sel.date+'T12:00:00');
  if(isOffDay(d)) return [];
  const cfg = settings.days[d.getDay()];
  const step = Math.max(10, Number(settings.slotDuration)||30);
  const dur = Number(svc()?.duration)||step;
  const [oh,om] = cfg.open.split(':').map(Number);
  const [ch,cm] = cfg.close.split(':').map(Number);
  const open = oh*60+om, close = ch*60+cm;
  const now = new Date();
  const isToday = sel.date === dateStr(now);
  const nowMin = now.getHours()*60 + now.getMinutes();
  const out = [];
  for(let t=open; t+dur<=close; t+=step){
    if(isToday && t <= nowMin) continue;
    out.push(`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`);
  }
  return out;
}
function paintSlots(){
  const g = document.getElementById('slotGrid'); if(!g) return;
  const taken = new Set(takenSlots.filter(s => s.providerId === providerKey()).map(s => s.time));
  const times = slotTimes().filter(t => !taken.has(t));
  if(sel.time && !times.includes(sel.time)) sel.time = null;
  if(!times.length){
    g.innerHTML = '<div class="empty" style="grid-column:1/-1">لا توجد مواعيد متاحة في هذا اليوم — جرّب يوماً آخر أو مقدم خدمة آخر</div>';
    paintSummary(); return;
  }
  g.innerHTML = times.map(t =>
    `<button type="button" class="slot ${t===sel.time?'sel':''}" data-time="${t}">${fmtTime(t)}</button>`).join('');
  g.querySelectorAll('[data-time]').forEach(b => b.onclick = () => {
    sel.time = b.dataset.time; paintSlots(); paintSummary();
  });
  paintSummary();
}
function paintSummary(){
  const el = document.getElementById('summary'); if(!el) return;
  const s = svc(), p = prov();
  el.innerHTML = `<h3>ملخص الحجز</h3>
    <div class="row"><span>الخدمة</span><strong>${s?esc(s.name):'— اختر خدمة —'}</strong></div>
    ${providers.length?`<div class="row"><span>مقدم الخدمة</span><strong>${p?esc(p.name):'—'}</strong></div>`:''}
    <div class="row"><span>اليوم</span><strong>${sel.date?fmtDate(sel.date):'—'}</strong></div>
    <div class="row"><span>الوقت</span><strong>${sel.time?fmtTime(sel.time):'— اختر وقتاً —'}</strong></div>
    <div class="row total"><span>الإجمالي عند الحضور</span><strong>${s?money(s.price):'—'}</strong></div>`;
}
async function submitBooking(e){
  e.preventDefault();
  const name = document.getElementById('cName').value.trim();
  const phoneRaw = document.getElementById('cPhone').value.trim();
  const phone = phoneRaw.replace(/[\s-]/g,'');
  const notes = document.getElementById('cNotes').value.trim();
  const s = svc(), p = prov();
  if(!s) return toast('من فضلك اختر خدمة أولاً', false);
  if(providers.length && !p) return toast('من فضلك اختر مقدم الخدمة', false);
  if(!sel.date || !sel.time) return toast('من فضلك اختر اليوم والوقت المتاح', false);
  if(name.length < 2) return toast('من فضلك أدخل الاسم بالكامل', false);
  if(!/^\+?[0-9]{7,15}$/.test(phone)) return toast('من فضلك أدخل رقم موبايل صحيح', false);
  const btn = document.getElementById('confirmBtn');
  btn.disabled = true; btn.textContent = 'جاري حفظ الحجز…';
  const waWin = window.open('about:blank','_blank');
  const bookedDate = sel.date, bookedTime = sel.time; const slotId = `${providerKey()}_${sel.date}_${sel.time.replace(':','')}`;
  const booking = {
    serviceId:s.id, serviceName:s.name,
    providerId:providerKey(), providerName:p?p.name:'بدون تفضيل',
    date:sel.date, time:sel.time,
    customerName:name, phone, notes,
    status:'pending', price:Number(s.price)||0, duration:Number(s.duration)||30,
    createdAt:serverTimestamp()
  };
  try{
    const batch = writeBatch(db);
    batch.set(doc(db,'bookings',slotId), booking);
    batch.set(doc(db,'slots',slotId), {
      providerId:providerKey(), date:sel.date, time:sel.time,
      status:'pending', createdAt:serverTimestamp()
    });
    await batch.commit();
  }catch(err){
    console.error(err);
    if(waWin) waWin.close();
    btn.disabled = false; btn.textContent = '✅ تأكيد الحجز وإرسال واتساب';
    sel.time = null; paintSlots();
    return toast('عذراً، هذا الموعد تم حجزه للتو أو لم يعد متاحاً. اختر وقتاً آخر من فضلك', false);
  }
  const msg = [
    `مرحباً ${settings.businessName||''} 👋`,
    'أود تأكيد حجز موعد:',
    `• الخدمة: ${s.name} (${money(s.price)})`,
    p ? `• مقدم الخدمة: ${p.name}` : null,
    `• اليوم: ${fmtDate(bookedDate)}`,
    `• الوقت: ${fmtTime(bookedTime)}`,
    `• الاسم: ${name}`,
    `• الموبايل: ${phoneRaw}`,
    notes ? `• ملاحظات: ${notes}` : null,
    'شكراً لكم 🌸'
  ].filter(Boolean).join('\n');
  const waLink = `https://wa.me/${waNumber(settings.whatsapp)}?text=${encodeURIComponent(msg)}`;
  if(waWin) waWin.location.href = waLink;
  appEl.innerHTML = `<div class="wrap"><section class="step success">
    <div class="big">✓</div><h2>تم استلام حجزك بنجاح!</h2>
    <p><strong>${esc(s.name)}</strong>${p?` مع ${esc(p.name)}`:''}<br>${fmtDate(bookedDate)} — الساعة ${fmtTime(bookedTime)}</p>
    <p>أرسل رسالة الواتساب لتأكيد الحجز معنا، وسنتواصل معك عند الحاجة.</p>
    <p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
      <a class="btn wa" href="${waLink}" target="_blank" rel="noopener">💬 إرسال التأكيد عبر واتساب</a>
      <a class="btn ghost" href="#/" onclick="location.reload();return false;">حجز موعد آخر</a>
    </p></section></div>`;
  window.scrollTo(0,0);
}

// ---------------- Privacy ----------------
function renderPrivacy(){
  appEl.innerHTML = `<div class="wrap"><article class="prose">
    <h1>سياسة الخصوصية</h1>
    <p>توضح هذه الصفحة البيانات التي يجمعها نظام الحجز هذا وكيف تُستخدم، بناءً على طريقة عمل النظام فعلياً.</p>
    <h2>ما البيانات التي نجمعها؟</h2>
    <p>عند حجز موعد نجمع فقط: الاسم، رقم الموبايل، الخدمة ومقدم الخدمة واليوم والوقت المختار، وأي ملاحظات تكتبها بنفسك. لا نطلب إنشاء حساب ولا كلمة مرور من العملاء، ولا نجمع بيانات دفع عبر الموقع.</p>
    <h2>أين تُحفظ البيانات؟</h2>
    <p>تُحفظ بيانات الحجز في قاعدة بيانات Firebase (Google) الخاصة بصاحب النشاط، ولا يطّلع عليها إلا صاحب النشاط عبر لوحة تحكم محمية بتسجيل دخول Google. المواعيد المحجوزة تظهر للزوار كأوقات غير متاحة فقط، دون أي بيانات شخصية.</p>
    <h2>واتساب</h2>
    <p>بعد تأكيد الحجز يُفتح تطبيق واتساب برسالة جاهزة تحتوي تفاصيل حجزك لإرسالها إلى رقم النشاط. إرسال الرسالة يتم بضغطك على زر الإرسال داخل واتساب، وتخضع محادثات واتساب لسياسة خصوصية واتساب نفسها.</p>
    <h2>كيف نستخدم بياناتك؟</h2>
    <p>نستخدم الاسم ورقم الموبايل فقط لإدارة موعدك: التأكيد أو التذكير أو إعادة الجدولة أو الإلغاء عند الحاجة. لا نبيع بياناتك ولا نشاركها مع أطراف تسويقية.</p>
    <h2>حذف بياناتك</h2>
    <p>يمكنك طلب حذف حجزك وبياناتك في أي وقت بالتواصل مع النشاط عبر واتساب، وسيتم حذف الحجز من لوحة التحكم.</p>
    <h2>صور وروابط خارجية</h2>
    <p>قد تُحمّل صور الخدمات من روابط يضيفها صاحب النشاط (مثل Google Drive)، وتخضع تلك الخدمات لسياساتها الخاصة.</p>
    <p style="margin-top:28px"><a class="btn" href="#/">العودة للحجز</a></p>
  </article></div>`;
}

route();
