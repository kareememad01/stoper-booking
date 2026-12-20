// STOPER — by Kareem Emad | Admin dashboard (Google sign-in, admin email only)
import { db, auth, ADMIN_EMAIL, PLACEHOLDER_WHATSAPP, DEFAULT_SETTINGS, DEFAULT_SERVICES, DEFAULT_PROVIDERS, esc, money, imgUrl, dateStr, fmtDate, fmtTime, waNumber, toast, compressImage, DAY_NAMES, clone } from './config.js?v=3';
import { collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, getDoc, getDocs, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';

const STATUS = { pending:'قيد الانتظار', confirmed:'مؤكد', cancelled:'ملغي', completed:'مكتمل' };
let root, bookings = [], services = [], providers = [], settings = clone(DEFAULT_SETTINGS);
let tab = 'bookings', settingsPainted = false;
let editSvc = null, editProv = null, svcImage = '', provImage = '', heroImage = '';
let fSearch = '', fDate = '', fStatus = '';
const $ = id => document.getElementById(id);
const val = id => ($(id)?.value || '').trim();

export function renderAdmin(el, addUnsub){
  root = el; getRedirectResult(auth).catch(e => { console.error(e); toast('تعذر إكمال تسجيل الدخول: ' + (e.code||e.message), false); });
  const unsub = onAuthStateChanged(auth, user => {
    if(!user) return paintLogin();
    if((user.email||'').toLowerCase() !== ADMIN_EMAIL){
      root.innerHTML = `<div class="login-box"><div style="font-size:52px">🔒</div>
        <h2>هذا الحساب غير مصرّح له</h2>
        <p>لوحة التحكم متاحة فقط لحساب الإدارة.<br>الحساب الحالي: <strong dir="ltr">${esc(user.email||'')}</strong></p>
        <button class="btn" id="outBtn">تسجيل الخروج واختيار حساب آخر</button></div>`;
      $('outBtn').onclick = () => signOut(auth);
      return;
    }
    paintDashboard(user, addUnsub);
  });
  addUnsub(unsub);
}

function paintLogin(){
  root.innerHTML = `<div class="login-box">
    <div class="brand-mark" style="margin:auto;width:58px;height:58px;font-size:30px">S</div>
    <h2>لوحة تحكم STOPER</h2>
    <p>سجّل الدخول بحساب Google الخاص بالإدارة لإدارة الحجوزات والخدمات والأسعار والصور ومواعيد العمل — بدون أي أكواد.</p>
    <button class="g-btn" id="gBtn">
      <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.6 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
      تسجيل الدخول بـ Google</button>
    <p class="note" style="margin-top:16px">مسموح فقط لحساب الإدارة المسجّل في النظام</p></div>`;
  $('gBtn').onclick = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt:'select_account' });
    try{ const isMobile = window.matchMedia('(pointer:coarse)').matches || window.innerWidth < 860; if(isMobile){ toast('جاري تحويلك لتسجيل الدخول بـ Google…'); await signInWithRedirect(auth, provider); } else { await signInWithPopup(auth, provider); } }
    catch(e){ console.error(e); if(e.code==='auth/popup-blocked' || e.code==='auth/popup-closed-by-user' || e.code==='auth/cancelled-popup-request'){ toast('جاري تحويلك لتسجيل الدخول…'); await signInWithRedirect(auth, provider).catch(()=>{}); } else toast('تعذر تسجيل الدخول: ' + (e.code||e.message) + ' — افتح الرابط في Chrome أو Safari وليس داخل تطبيق آخر', false); }
  };
}

async function seedIfEmpty(){
  try{
    const svcSnap = await getDocs(collection(db,'services'));
    const setSnap = await getDoc(doc(db,'settings','main'));
    if(!svcSnap.empty && setSnap.exists()) return;
    const batch = writeBatch(db);
    if(svcSnap.empty){
      DEFAULT_SERVICES.forEach(s => batch.set(doc(collection(db,'services')), s));
      const provSnap = await getDocs(collection(db,'providers'));
      if(provSnap.empty) DEFAULT_PROVIDERS.forEach(p => batch.set(doc(collection(db,'providers')), p));
    }
    if(!setSnap.exists()) batch.set(doc(db,'settings','main'), DEFAULT_SETTINGS);
    await batch.commit();
    toast('تم تجهيز البيانات التجريبية — عدّلها من هنا في أي وقت');
  }catch(e){ console.error(e); }
}

function paintDashboard(user, addUnsub){
  settingsPainted = false;
  root.innerHTML = `<div class="admin-wrap">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div><h1 style="margin:0">لوحة التحكم</h1><p style="margin:0;color:var(--mut)">مرحباً ${esc(user.displayName||'')} · <span dir="ltr">${esc(user.email)}</span></p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost sm" href="#/">👀 عرض الموقع</a>
      <button class="btn ghost sm" id="outBtn">تسجيل الخروج</button></div>
    </div>
    <div class="stats" id="stats"></div>
    <div class="tabs">
      <button class="tab" data-tab="bookings">📅 الحجوزات</button>
      <button class="tab" data-tab="services">💆 الخدمات والأسعار والصور</button>
      <button class="tab" data-tab="providers">👩‍⚕️ مقدمو الخدمة</button>
      <button class="tab" data-tab="settings">⚙️ الإعدادات ومواعيد العمل</button>
    </div>
    <div id="adminContent"></div>
  </div>`;
  $('outBtn').onclick = () => signOut(auth);
  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; paintTab(); });
  seedIfEmpty();
  addUnsub(onSnapshot(collection(db,'bookings'), snap => {
    bookings = snap.docs.map(d => ({ id:d.id, ...d.data() }))
      .sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
    paintStats(); if(tab==='bookings') paintBookings();
  }, e => console.error(e)));
  addUnsub(onSnapshot(collection(db,'services'), snap => {
    services = snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a,b)=>(a.order||99)-(b.order||99));
    if(tab==='services') paintServiceList();
  }));
  addUnsub(onSnapshot(collection(db,'providers'), snap => {
    providers = snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a,b)=>(a.order||99)-(b.order||99));
    if(tab==='providers') paintProviderList();
  }));
  addUnsub(onSnapshot(doc(db,'settings','main'), snap => {
    if(snap.exists()) settings = { ...clone(DEFAULT_SETTINGS), ...snap.data() };
    if(tab==='settings' && !settingsPainted) paintSettings();
  }));
  paintStats(); paintTab();
}

function paintStats(){
  const el = $('stats'); if(!el) return;
  const today = dateStr(new Date());
  const active = bookings.filter(b => b.status==='pending' || b.status==='confirmed');
  el.innerHTML = `
    <div class="stat"><b>${bookings.filter(b=>b.date===today && b.status!=='cancelled').length}</b><span>حجوزات اليوم</span></div>
    <div class="stat"><b>${active.filter(b=>b.date>=today).length}</b><span>حجوزات قادمة</span></div>
    <div class="stat"><b>${bookings.filter(b=>b.status==='pending').length}</b><span>بانتظار التأكيد</span></div>
    <div class="stat"><b>${bookings.length}</b><span>إجمالي الحجوزات</span></div>`;
}
function paintTab(){
  root.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('sel', b.dataset.tab===tab));
  if(tab==='bookings') paintBookingsTab();
  else if(tab==='services') paintServicesTab();
  else if(tab==='providers') paintProvidersTab();
  else { settingsPainted = false; paintSettings(); }
}

// ---- Bookings ----
function paintBookingsTab(){
  $('adminContent').innerHTML = `<div class="panel">
    <div class="filters">
      <div class="field"><label>بحث بالاسم أو الموبايل أو الخدمة</label><input id="fSearch" placeholder="ابحث هنا…" value="${esc(fSearch)}"></div>
      <div class="field"><label>اليوم</label><input id="fDate" type="date" value="${esc(fDate)}"></div>
      <div class="field"><label>الحالة</label><select id="fStatus">
        <option value="">كل الحالات</option>
        ${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${fStatus===k?'selected':''}>${v}</option>`).join('')}
      </select></div>
    </div>
    <div id="bookingList"></div></div>`;
  $('fSearch').oninput = e => { fSearch = e.target.value; paintBookings(); };
  $('fDate').onchange = e => { fDate = e.target.value; paintBookings(); };
  $('fStatus').onchange = e => { fStatus = e.target.value; paintBookings(); };
  paintBookings();
}
function paintBookings(){
  const el = $('bookingList'); if(!el) return;
  const q = fSearch.trim().toLowerCase();
  const list = bookings.filter(b =>
    (!fDate || b.date===fDate) && (!fStatus || b.status===fStatus) &&
    (!q || [b.customerName,b.phone,b.serviceName,b.providerName].join(' ').toLowerCase().includes(q)));
  if(!list.length){ el.innerHTML = '<div class="empty">لا توجد حجوزات مطابقة — الحجوزات الجديدة ستظهر هنا فوراً</div>'; return; }
  el.innerHTML = list.map(b => {
    const waMsg = encodeURIComponent(`مرحباً ${b.customerName}، بخصوص حجزك (${b.serviceName}) يوم ${fmtDate(b.date)} الساعة ${fmtTime(b.time)}`);
    return `<div class="booking">
      <div style="flex:1;min-width:220px">
        <h3>${esc(b.customerName)} <span class="pill ${esc(b.status)}">${STATUS[b.status]||esc(b.status)}</span></h3>
        <div class="meta">${esc(b.serviceName)} · ${money(b.price)} · مع ${esc(b.providerName||'—')}<br>
        📅 ${fmtDate(b.date)} — 🕐 ${fmtTime(b.time)}<br>
        📱 <span dir="ltr">${esc(b.phone)}</span>${b.notes?`<br>📝 ${esc(b.notes)}`:''}</div>
      </div>
      <div class="actions">
        <a class="btn ghost sm" href="tel:${esc(b.phone)}">📞 اتصال</a>
        <a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/${waNumber(b.phone)}?text=${waMsg}">💬 واتساب</a>
        ${b.status!=='confirmed'?`<button class="btn sm" data-act="confirmed" data-id="${esc(b.id)}">تأكيد</button>`:''}
        ${b.status!=='completed'?`<button class="btn ghost sm" data-act="completed" data-id="${esc(b.id)}">إتمام</button>`:''}
        ${b.status!=='cancelled'?`<button class="btn danger sm" data-act="cancelled" data-id="${esc(b.id)}">إلغاء</button>`:''}
        <button class="btn danger sm" data-act="delete" data-id="${esc(b.id)}">🗑 حذف</button>
      </div></div>`;
  }).join('');
  el.querySelectorAll('[data-act]').forEach(btn => btn.onclick = () => bookingAction(btn.dataset.id, btn.dataset.act, btn));
}
async function bookingAction(id, act, btn){
  const b = bookings.find(x => x.id===id); if(!b) return;
  try{
    if(act==='delete'){
      if(btn && !btn.dataset.armed){ btn.dataset.armed='1'; btn.textContent='⚠️ اضغط مرة أخرى للتأكيد'; return; }
      const batch = writeBatch(db);
      batch.delete(doc(db,'bookings',id));
      batch.delete(doc(db,'slots',id));
      await batch.commit(); toast('تم حذف الحجز وتحرير الموعد');
    } else {
      await updateDoc(doc(db,'bookings',id), { status:act });
      if(act==='cancelled') await deleteDoc(doc(db,'slots',id)).catch(()=>{});
      else await setDoc(doc(db,'slots',id), { providerId:b.providerId, date:b.date, time:b.time, status:act, createdAt:serverTimestamp() }, { merge:true });
      toast(act==='cancelled' ? 'تم إلغاء الحجز وتحرير الموعد للحجز من جديد' : 'تم تحديث حالة الحجز');
    }
  }catch(e){ console.error(e); toast('حدث خطأ، حاول مرة أخرى', false); }
}

// ---- Image field helper ----
function imageFieldHTML(prefix, current){
  return `<div class="field full"><label>الصورة</label>
    <img class="preview" id="${prefix}-preview" src="${esc(imgUrl(current))}" alt="" onerror="this.style.display='none'" onload="this.style.display='block'">
    <input id="${prefix}-url" placeholder="الصق رابط صورة أو رابط Google Drive" value="${current && !current.startsWith('data:') ? esc(current) : ''}" dir="ltr" style="text-align:left">
    <label class="btn ghost sm" style="cursor:pointer">📷 أو ارفع صورة من جهازك (تُضغط تلقائياً)
      <input id="${prefix}-file" type="file" accept="image/*" hidden></label></div>`;
}
function wireImageField(prefix, setImage){
  const urlIn = $(prefix+'-url'), fileIn = $(prefix+'-file'), prev = $(prefix+'-preview');
  urlIn.oninput = () => { setImage(urlIn.value.trim()); prev.src = imgUrl(urlIn.value.trim()); };
  fileIn.onchange = async () => {
    if(!fileIn.files[0]) return;
    try{
      toast('جاري ضغط الصورة…');
      const data = await compressImage(fileIn.files[0]);
      setImage(data); urlIn.value = ''; prev.src = data; prev.style.display='block';
      toast('تم تجهيز الصورة — اضغط حفظ لتظهر على الموقع');
    }catch(e){ toast(e.message, false); }
  };
}

// ---- Services ----
function paintServicesTab(){
  $('adminContent').innerHTML = `
    <div class="panel"><h2 id="svcFormTitle" style="margin-top:0">➕ إضافة خدمة جديدة</h2>
      <div class="form-grid">
        <div class="field"><label>اسم الخدمة *</label><input id="sf-name" placeholder="مثال: تنظيف بشرة"></div>
        <div class="field"><label>السعر (ج.م) *</label><input id="sf-price" type="number" min="0" placeholder="300"></div>
        <div class="field"><label>المدة (دقيقة) *</label><input id="sf-duration" type="number" min="5" step="5" value="30"></div>
        <div class="field"><label>ترتيب الظهور</label><input id="sf-order" type="number" placeholder="1"></div>
        <div class="field full"><label>وصف قصير</label><textarea id="sf-desc" rows="2" placeholder="وصف يجذب العميل"></textarea></div>
        <div id="sf-image-wrap" style="display:contents"></div>
        <label style="display:flex;gap:8px;align-items:center;font-weight:800"><input type="checkbox" id="sf-active" checked style="width:20px;height:20px"> ظاهرة للعملاء</label>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
        <button class="btn" id="sf-save">💾 حفظ الخدمة</button>
        <button class="btn ghost" id="sf-cancel" style="display:none">إلغاء التعديل</button>
      </div></div>
    <div class="panel"><h2 style="margin-top:0">الخدمات الحالية</h2><div id="svcList"></div></div>`;
  resetServiceForm();
  $('sf-save').onclick = saveService;
  $('sf-cancel').onclick = resetServiceForm;
  paintServiceList();
}
function resetServiceForm(){
  editSvc = null; svcImage = '';
  ['sf-name','sf-price','sf-desc','sf-order'].forEach(id => { if($(id)) $(id).value=''; });
  if($('sf-duration')) $('sf-duration').value = 30;
  if($('sf-active')) $('sf-active').checked = true;
  if($('svcFormTitle')) $('svcFormTitle').textContent = '➕ إضافة خدمة جديدة';
  if($('sf-cancel')) $('sf-cancel').style.display = 'none';
  const wrap = $('sf-image-wrap');
  if(wrap){ wrap.innerHTML = imageFieldHTML('sf',''); wireImageField('sf', v => svcImage = v); }
}
function paintServiceList(){
  const el = $('svcList'); if(!el) return;
  if(!services.length){ el.innerHTML = '<div class="empty">لا توجد خدمات بعد</div>'; return; }
  el.innerHTML = services.map(s => `<div class="list-item">
    ${s.image?`<img src="${esc(imgUrl(s.image))}" alt="" onerror="this.style.display='none'">`:''}
    <div class="grow"><h3>${esc(s.name)} ${s.active===false?'<span class="pill cancelled">مخفية</span>':''}</h3>
    <p>${esc(s.desc||'')} · ${money(s.price)} · ${Number(s.duration||30)} دقيقة</p></div>
    <div class="actions"><button class="btn ghost sm" data-edit="${esc(s.id)}">✏️ تعديل</button>
    <button class="btn danger sm" data-del="${esc(s.id)}">🗑 حذف</button></div></div>`).join('');
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const s = services.find(x => x.id===b.dataset.edit); if(!s) return;
    editSvc = s.id; svcImage = s.image || '';
    $('sf-name').value = s.name||''; $('sf-price').value = s.price??'';
    $('sf-duration').value = s.duration||30; $('sf-order').value = s.order||'';
    $('sf-desc').value = s.desc||''; $('sf-active').checked = s.active!==false;
    $('svcFormTitle').textContent = '✏️ تعديل: ' + s.name;
    $('sf-cancel').style.display = '';
    $('sf-image-wrap').innerHTML = imageFieldHTML('sf', svcImage);
    wireImageField('sf', v => svcImage = v);
    window.scrollTo({top:0,behavior:'smooth'});
  });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const s = services.find(x => x.id===b.dataset.del);
    if(!b.dataset.armed){ b.dataset.armed='1'; b.textContent='⚠️ اضغط مرة أخرى للتأكيد'; return; }
    await deleteDoc(doc(db,'services',b.dataset.del)); toast('تم حذف الخدمة');
    if(editSvc===b.dataset.del) resetServiceForm();
  });
}
async function saveService(){
  const name = val('sf-name'), price = Number(val('sf-price')), duration = Number(val('sf-duration'));
  if(!name) return toast('أدخل اسم الخدمة', false);
  if(!(price>=0)) return toast('أدخل سعراً صحيحاً', false);
  if(!(duration>0)) return toast('أدخل مدة صحيحة', false);
  const data = { name, price, duration, desc:val('sf-desc'),
    order:Number(val('sf-order')) || (services.length+1),
    active:$('sf-active').checked, image:svcImage };
  try{
    if(editSvc) await updateDoc(doc(db,'services',editSvc), data);
    else await addDoc(collection(db,'services'), data);
    toast('تم حفظ الخدمة — ظهرت على الموقع الآن ✅'); resetServiceForm();
  }catch(e){ console.error(e); toast('تعذر الحفظ — ربما الصورة كبيرة جداً', false); }
}

// ---- Providers ----
function paintProvidersTab(){
  $('adminContent').innerHTML = `
    <div class="panel"><h2 id="provFormTitle" style="margin-top:0">➕ إضافة مقدم خدمة</h2>
      <div class="form-grid">
        <div class="field"><label>الاسم *</label><input id="pf-name" placeholder="مثال: د. سارة أحمد"></div>
        <div class="field"><label>المسمى / التخصص</label><input id="pf-role" placeholder="مثال: أخصائية بشرة"></div>
        <div class="field"><label>ترتيب الظهور</label><input id="pf-order" type="number" placeholder="1"></div>
        <div id="pf-image-wrap" style="display:contents"></div>
        <label style="display:flex;gap:8px;align-items:center;font-weight:800"><input type="checkbox" id="pf-active" checked style="width:20px;height:20px"> ظاهر للعملاء</label>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
        <button class="btn" id="pf-save">💾 حفظ</button>
        <button class="btn ghost" id="pf-cancel" style="display:none">إلغاء التعديل</button>
      </div></div>
    <div class="panel"><h2 style="margin-top:0">مقدمو الخدمة الحاليون</h2><div id="provList"></div></div>`;
  resetProviderForm();
  $('pf-save').onclick = saveProvider;
  $('pf-cancel').onclick = resetProviderForm;
  paintProviderList();
}
function resetProviderForm(){
  editProv = null; provImage = '';
  ['pf-name','pf-role','pf-order'].forEach(id => { if($(id)) $(id).value=''; });
  if($('pf-active')) $('pf-active').checked = true;
  if($('provFormTitle')) $('provFormTitle').textContent = '➕ إضافة مقدم خدمة';
  if($('pf-cancel')) $('pf-cancel').style.display = 'none';
  const wrap = $('pf-image-wrap');
  if(wrap){ wrap.innerHTML = imageFieldHTML('pf',''); wireImageField('pf', v => provImage = v); }
}
function paintProviderList(){
  const el = $('provList'); if(!el) return;
  if(!providers.length){ el.innerHTML = '<div class="empty">لا يوجد مقدمو خدمة — سيحجز العملاء بدون اختيار شخص</div>'; return; }
  el.innerHTML = providers.map(p => `<div class="list-item">
    ${p.image?`<img src="${esc(imgUrl(p.image))}" alt="" onerror="this.style.display='none'">`:''}
    <div class="grow"><h3>${esc(p.name)} ${p.active===false?'<span class="pill cancelled">مخفي</span>':''}</h3><p>${esc(p.role||'')}</p></div>
    <div class="actions"><button class="btn ghost sm" data-edit="${esc(p.id)}">✏️ تعديل</button>
    <button class="btn danger sm" data-del="${esc(p.id)}">🗑 حذف</button></div></div>`).join('');
  el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const p = providers.find(x => x.id===b.dataset.edit); if(!p) return;
    editProv = p.id; provImage = p.image || '';
    $('pf-name').value = p.name||''; $('pf-role').value = p.role||'';
    $('pf-order').value = p.order||''; $('pf-active').checked = p.active!==false;
    $('provFormTitle').textContent = '✏️ تعديل: ' + p.name;
    $('pf-cancel').style.display = '';
    $('pf-image-wrap').innerHTML = imageFieldHTML('pf', provImage);
    wireImageField('pf', v => provImage = v);
    window.scrollTo({top:0,behavior:'smooth'});
  });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const p = providers.find(x => x.id===b.dataset.del);
    if(!b.dataset.armed){ b.dataset.armed='1'; b.textContent='⚠️ اضغط مرة أخرى للتأكيد'; return; }
    await deleteDoc(doc(db,'providers',b.dataset.del)); toast('تم الحذف');
    if(editProv===b.dataset.del) resetProviderForm();
  });
}
async function saveProvider(){
  const name = val('pf-name');
  if(!name) return toast('أدخل الاسم', false);
  const data = { name, role:val('pf-role'), order:Number(val('pf-order')) || (providers.length+1),
    active:$('pf-active').checked, image:provImage };
  try{
    if(editProv) await updateDoc(doc(db,'providers',editProv), data);
    else await addDoc(collection(db,'providers'), data);
    toast('تم الحفظ — ظهر على الموقع الآن ✅'); resetProviderForm();
  }catch(e){ console.error(e); toast('تعذر الحفظ — ربما الصورة كبيرة جداً', false); }
}

// ---- Settings ----
function paintSettings(){
  const el = $('adminContent'); if(!el) return;
  settingsPainted = true;
  heroImage = settings.heroImage || '';
  const isPlaceholder = waNumber(settings.whatsapp) === PLACEHOLDER_WHATSAPP;
  el.innerHTML = `<div class="panel"><h2 style="margin-top:0">⚙️ إعدادات النشاط</h2>
    ${isPlaceholder?'<div class="warn">⚠️ رقم الواتساب الحالي رقم تجريبي مؤقت (placeholder) — ضع رقم واتساب النشاط الحقيقي هنا قبل مشاركة الموقع مع العملاء، وإلا ستصل رسائل الحجز لرقم غير صحيح.</div>':''}
    <div class="form-grid">
      <div class="field"><label>اسم العيادة / الصالون *</label><input id="st-name" value="${esc(settings.businessName||'')}"></div>
      <div class="field"><label>رقم واتساب النشاط (بكود الدولة) *</label><input id="st-wa" dir="ltr" style="text-align:left" placeholder="2010xxxxxxxx" value="${esc(settings.whatsapp||'')}"></div>
      <div class="field full"><label>جملة ترحيبية تحت الاسم</label><input id="st-tagline" value="${esc(settings.tagline||'')}"></div>
      <div class="field"><label>مدة كل موعد (دقيقة)</label><select id="st-slot">
        ${[15,20,30,45,60].map(m=>`<option value="${m}" ${Number(settings.slotDuration)===m?'selected':''}>${m} دقيقة</option>`).join('')}
      </select></div>
      <div class="field"><label>أيام إجازة إضافية (تواريخ مفصولة بفاصلة)</label><input id="st-daysoff" dir="ltr" style="text-align:left" placeholder="2026-12-25, 2027-01-01" value="${esc((settings.daysOff||[]).join(', '))}"></div>
      <div id="st-image-wrap" style="display:contents"></div>
    </div>
    <h3>🕐 مواعيد العمل اليومية</h3>
    ${DAY_NAMES.map((name,i)=>{ const d = (settings.days||{})[i] || {off:false,open:'10:00',close:'22:00'}; return `
      <div class="day-row" data-day="${i}">
        <strong>${name}</strong>
        <div class="field"><label>من</label><input type="time" class="d-open" value="${esc(d.open)}"></div>
        <div class="field"><label>إلى</label><input type="time" class="d-close" value="${esc(d.close)}"></div>
        <label style="display:flex;gap:6px;align-items:center;font-weight:800;padding-bottom:12px"><input type="checkbox" class="d-off" ${d.off?'checked':''} style="width:19px;height:19px"> إجازة</label>
      </div>`; }).join('')}
    <button class="btn" id="st-save" style="margin-top:14px">💾 حفظ الإعدادات</button>
    <p class="note" style="text-align:right">كل التعديلات هنا تظهر على موقع الحجز فوراً بدون تحديث الصفحة.</p></div>`;
  $('st-image-wrap').innerHTML = imageFieldHTML('st', heroImage).replace('الصورة','صورة الغلاف الرئيسية');
  wireImageField('st', v => heroImage = v);
  $('st-save').onclick = async () => {
    const name = val('st-name'), wa = waNumber(val('st-wa'));
    if(!name) return toast('أدخل اسم النشاط', false);
    if(wa.length < 10) return toast('أدخل رقم واتساب صحيح بكود الدولة (مثال: 2010xxxxxxxx)', false);
    const days = {};
    el.querySelectorAll('.day-row').forEach(row => {
      days[row.dataset.day] = {
        off: row.querySelector('.d-off').checked,
        open: row.querySelector('.d-open').value || '10:00',
        close: row.querySelector('.d-close').value || '22:00'
      };
    });
    const daysOff = val('st-daysoff').split(',').map(s=>s.trim()).filter(s=>/^\d{4}-\d{2}-\d{2}$/.test(s));
    try{
      await setDoc(doc(db,'settings','main'), {
        businessName:name, whatsapp:wa, tagline:val('st-tagline'),
        slotDuration:Number($('st-slot').value), heroImage, days, daysOff
      });
      toast('تم حفظ الإعدادات — ظهرت على الموقع الآن ✅');
      settingsPainted = false;
    }catch(e){ console.error(e); toast('تعذر حفظ الإعدادات', false); }
  };
}
