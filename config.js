// STOPER — by Kareem Emad | Shared Firebase config + sample defaults + helpers
// The Firebase web config below is public by design (not a secret).
// Security is enforced by Firestore Rules: only the admin email can write.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';

export const ADMIN_EMAIL = 'kareememad12007925@gmail.com';
export const PLACEHOLDER_WHATSAPP = '201000000000';export const clone = o => JSON.parse(JSON.stringify(o));

const firebaseConfig = {
  apiKey: 'AIzaSyCh82OtcvzRof1U3LnoVJ_WX1ED04x9Iek',
  authDomain: 'stoper-booking.firebaseapp.com',
  projectId: 'stoper-booking',
  storageBucket: 'stoper-booking.firebasestorage.app',
  messagingSenderId: '529637780369',
  appId: '1:529637780369:web:e3d3e5fb83da3f15348830'
};
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// ---- Sample defaults (placeholders — Kareem edits everything from /#/admin) ----
export const DEFAULT_SETTINGS = {
  businessName: 'عيادة / صالون تجريبي',
  tagline: 'احجز موعدك في دقيقة — اختر الخدمة والوقت المناسب لك',
  whatsapp: PLACEHOLDER_WHATSAPP,
  slotDuration: 30,
  heroImage: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1600&q=80',
  // weekday: 0=Sunday .. 6=Saturday
  days: {
    0:{off:false,open:'10:00',close:'22:00'},1:{off:false,open:'10:00',close:'22:00'},
    2:{off:false,open:'10:00',close:'22:00'},3:{off:false,open:'10:00',close:'22:00'},
    4:{off:false,open:'10:00',close:'22:00'},5:{off:true,open:'10:00',close:'22:00'},
    6:{off:false,open:'10:00',close:'22:00'}
  },
  daysOff: []
};
export const DEFAULT_SERVICES = [
  {name:'كشف / استشارة',desc:'تقييم شامل وخطة علاج مناسبة لحالتك',price:300,duration:30,active:true,order:1,image:'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80'},
  {name:'تنظيف بشرة عميق',desc:'تنظيف وترطيب ونضارة فورية للبشرة',price:450,duration:60,active:true,order:2,image:'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80'},
  {name:'قص وتصفيف شعر',desc:'قص عصري وتصفيف يناسب ملامحك',price:200,duration:45,active:true,order:3,image:'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80'},
  {name:'جلسة مساج استرخاء',desc:'استرخاء كامل وتخفيف التوتر وآلام العضلات',price:500,duration:60,active:true,order:4,image:'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80'},
  {name:'مانيكير وباديكير',desc:'عناية كاملة بالأظافر واليدين والقدمين',price:250,duration:45,active:true,order:5,image:'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80'},
  {name:'تبييض أسنان',desc:'ابتسامة أفتح في جلسة واحدة بأمان',price:1200,duration:60,active:true,order:6,image:'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=900&q=80'}
];
export const DEFAULT_PROVIDERS = [
  {name:'د. سارة أحمد',role:'أخصائية بشرة وتجميل',active:true,order:1,image:'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=600&q=80'},
  {name:'أ. محمد علي',role:'خبير تصفيف وعناية بالشعر',active:true,order:2,image:'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=600&q=80'},
  {name:'د. نور الدين',role:'طبيب أسنان',active:true,order:3,image:'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=80'}
];

// ---- Helpers ----
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = n => `${Number(n||0).toLocaleString('ar-EG')} ج.م`;
export const DAY_NAMES = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
export function imgUrl(u){
  if(!u) return '';
  const m = String(u).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1000` : u;
}
export function dateStr(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function fmtDate(s){
  if(!s) return '';
  const d = new Date(s+'T12:00:00');
  return d.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
export function fmtTime(t){
  if(!t) return '';
  let [h,m] = t.split(':').map(Number);
  const ap = h >= 12 ? 'مساءً' : 'صباحاً';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2,'0')} ${ap}`;
}
export function waNumber(p){
  let d = String(p||'').replace(/[^0-9]/g,'');
  if(d.startsWith('00')) d = d.slice(2);
  if(d.startsWith('0')) d = '20' + d.slice(1);
  return d;
}
export function toast(msg, ok=true){
  const el = document.createElement('div');
  el.className = 'toast ' + (ok ? 'ok' : 'err');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(()=>el.classList.add('show'),10);
  setTimeout(()=>{ el.classList.remove('show'); setTimeout(()=>el.remove(),300); }, 4200);
}
// Compress an uploaded image to a data URL (stored in Firestore, no paid storage needed)
export function compressImage(file, max=900){
  return new Promise((resolve,reject)=>{
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width*scale); c.height = Math.round(img.height*scale);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      URL.revokeObjectURL(url);
      let q = 0.75, out = c.toDataURL('image/jpeg', q);
      while(out.length > 650000 && q > 0.35){ q -= 0.12; out = c.toDataURL('image/jpeg', q); }
      if(out.length > 800000) return reject(new Error('الصورة كبيرة جداً، جرّب صورة أصغر'));
      resolve(out);
    };
    img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    img.src = url;
  });
}
