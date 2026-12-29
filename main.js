import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, CONFIGURED } from './config.js';
import { PushNotifications } from '@capacitor/push-notifications';
import { Capacitor } from '@capacitor/core';

const db = CONFIGURED ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const app = document.querySelector('#app');
let session = null, profile = null, page = 'home', pushToken = null;

const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function shell(content){
 app.innerHTML=`<div class="shell"><header class="top"><div class="brand"><div class="brand-mark">S</div><div><b>SENARA</b><small>SECURE LIFE MANAGEMENT</small></div></div><span class="pill">${profile?.role==='owner'?'OWNER':profile?.role==='admin'?'ADMIN':'MEMBER'}</span></header>${content}</div>${session?`<nav class="nav">${[['home','Home'],['tasks','Tugas'],['finance','Keuangan'],['notices','Notifikasi'],...(profile?.role==='owner'||profile?.role==='admin'?[['admin','Admin']]:[])].map(([k,v])=>`<button data-page="${k}" class="${page===k?'active':''}">${v}</button>`).join('')}<button id="logout">Keluar</button></nav>`:''}`;
 app.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;render()});
 const lo=app.querySelector('#logout'); if(lo)lo.onclick=logout;
}
function authView(msg=''){
 app.innerHTML=`<main class="shell" style="max-width:480px;padding-top:12vh"><div class="brand"><div class="brand-mark">S</div><div><b>SENARA</b><small>SECURE LIFE MANAGEMENT</small></div></div><section class="card" style="margin-top:28px"><div class="eyebrow">MEMBER ACCESS</div><h1 style="font:600 28px 'Space Grotesk'">Selamat datang.</h1><p class="muted small">Masuk ke akun SENARA Anda.</p><form id="login"><label>Email</label><input class="field" name="email" type="email" required autocomplete="username"><label>Password</label><input class="field" name="password" type="password" required autocomplete="current-password"><button class="btn">Masuk</button><p class="error">${esc(msg)}</p></form><p class="muted small">Belum memiliki akun? Hubungi pengelola SENARA untuk mendapatkan akses.</p></section></main>`;
 app.querySelector('#login').onsubmit=async e=>{e.preventDefault();if(!db)return authView('Backend belum dikonfigurasi. Ikuti README_SETUP.md.');const f=new FormData(e.target);const {error}=await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error)return authView(error.message);await loadProfile();};
}
async function loadProfile(){const {data:{session:s}}=await db.auth.getSession();session=s;if(!session){profile=null;return authView()}const {data,error}=await db.from('profiles').select('*').eq('id',session.user.id).single();if(error){await db.auth.signOut();return authView('Profil error: ' + error.message + ' | code: ' + error.code);}profile=data;profile.role=profile.role||'member';profile.status=profile.status||'active';render();}
async function registerPush(){
 if(!Capacitor.isNativePlatform())return;
 try{
  let perm=await PushNotifications.checkPermissions();
  if(perm.receive!=='granted')perm=await PushNotifications.requestPermissions();
  if(perm.receive!=='granted')return;
  await PushNotifications.register();
  PushNotifications.addListener('registration',async token=>{pushToken=token.value;await db.from('device_tokens').upsert({user_id:session.user.id,token:token.value,platform:'android'},{onConflict:'token'});});
  PushNotifications.addListener('registrationError',e=>console.warn('FCM registration:',e));
  PushNotifications.addListener('pushNotificationReceived',n=>console.log('Push diterima',n));
  PushNotifications.addListener('pushNotificationActionPerformed',()=>{page='notices';render()});
 }catch(e){console.warn('Push setup:',e)}
}
async function logout(){await db.auth.signOut();session=null;profile=null;authView()}
async function render(){
 if(!session)return authView();
 if(page==='home')return home();
 if(page==='notices')return notices();
 if(page==='admin')return admin();
 if(page==='tasks')return tasks();
 if(page==='finance')return finance();
}
async function home(){
 const [t,n,f]=await Promise.all([db.from('tasks').select('id',{count:'exact',head:true}).eq('user_id',session.user.id).eq('done',false),db.from('notifications').select('id',{count:'exact',head:true}).eq('is_global',true),db.from('transactions').select('amount').eq('user_id',session.user.id)]);
 const total=(f.data||[]).reduce((a,x)=>a+Number(x.amount),0);
 shell(`<section class="hero"><div class="eyebrow">YOUR PERSONAL COMMAND CENTER</div><h1>Selamat datang,<br>${esc(profile.display_name||session.user.email.split('@')[0])}.</h1><p class="muted">Kelola aktivitas dan pantau hal penting dari satu tempat.</p></section><div class="grid"><div class="card"><h3>Tugas tertunda</h3><div class="value">${t.count||0}</div></div><div class="card"><h3>Pengumuman tersedia</h3><div class="value">${n.count||0}</div></div><div class="card"><h3>Catatan transaksi</h3><div class="value">${(f.data||[]).length}</div></div><div class="card"><h3>Saldo bersih tercatat</h3><div class="value" style="font-size:19px">Rp ${total.toLocaleString('id-ID')}</div></div></div><div class="section"><h2>Ringkasan akun</h2></div><div class="card"><div class="row"><span class="muted small">Status akun</span><b>${esc(profile.status)}</b></div><div class="row" style="margin-top:12px"><span class="muted small">Tipe akses</span><b>${esc(profile.role.toUpperCase())}</b></div></div>`);
}
async function notices(){
 const {data,error}=await db.from('notifications').select('*').eq('is_global',true).order('created_at',{ascending:false}).limit(100);
 shell(`<div class="section"><h2>Pusat notifikasi</h2><span class="pill">PENGUMUMAN</span></div>${error?`<p class="error">${esc(error.message)}</p>`:(data||[]).length?data.map(n=>`<article class="notice"><div class="row"><b>${esc(n.title)}</b><span class="tag">${new Date(n.created_at).toLocaleDateString('id-ID')}</span></div><p>${esc(n.body)}</p></article>`).join(''):'<div class="empty">Belum ada pengumuman.</div>'}`);
}
async function tasks(){
 const {data}=await db.from('tasks').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false});
 shell(`<div class="section"><h2>Daftar tugas</h2></div><form id="taskform" class="card"><label>Nama tugas</label><input class="field" name="title" required maxlength="120"><button class="btn">Tambah tugas</button></form>${(data||[]).map(x=>`<article class="notice row"><span>${esc(x.title)} ${x.done?'✓':''}</span><button class="pill" data-done="${x.id}" data-value="${!x.done}">${x.done?'Buka':'Selesai'}</button></article>`).join('')||'<div class="empty">Belum ada tugas.</div>'}`);
 app.querySelector('#taskform').onsubmit=async e=>{e.preventDefault();await db.from('tasks').insert({user_id:session.user.id,title:new FormData(e.target).get('title')});tasks()};
 app.querySelectorAll('[data-done]').forEach(b=>b.onclick=async()=>{await db.from('tasks').update({done:b.dataset.value==='true'}).eq('id',b.dataset.done);tasks()});
}
async function finance(){
 const {data}=await db.from('transactions').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false});
 shell(`<div class="section"><h2>Keuangan pribadi</h2></div><form id="moneyform" class="card"><label>Deskripsi</label><input class="field" name="title" required maxlength="100"><div class="split"><div><label>Jenis</label><select class="field" name="kind"><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select></div><div><label>Nominal (Rp)</label><input class="field" name="amount" type="number" min="1" required></div></div><button class="btn">Simpan transaksi</button></form>${(data||[]).map(x=>`<article class="notice row"><div><b>${esc(x.title)}</b><p>${x.kind==='income'?'Pemasukan':'Pengeluaran'}</p></div><b>Rp ${Number(x.amount).toLocaleString('id-ID')}</b></article>`).join('')||'<div class="empty">Belum ada transaksi.</div>'}`);
 app.querySelector('#moneyform').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);await db.from('transactions').insert({user_id:session.user.id,title:f.get('title'),kind:f.get('kind'),amount:Number(f.get('amount'))*(f.get('kind')==='expense'?-1:1)});finance()};
}
async function admin(){
 if(!['owner','admin'].includes(profile.role))return shell('<div class="card">Akses ditolak.</div>');
 const {data:members}=await db.from('profiles').select('id,email,display_name,role,status,created_at').order('created_at',{ascending:false}).limit(200);
 shell(`<div class="section"><h2>Admin Control Center</h2><span class="pill">AUTHORIZED</span></div><form id="broadcast" class="card"><div class="eyebrow">GLOBAL BROADCAST</div><h3>Kirim pengumuman ke semua member</h3><label>Judul</label><input class="field" name="title" required maxlength="100"><label>Pesan</label><textarea class="field" name="body" required maxlength="1000" rows="4"></textarea><button class="btn">Kirim pengumuman</button><p class="muted small">Pengumuman tersimpan untuk semua member. Push Android dikirim melalui fungsi server yang dikonfigurasi terpisah.</p></form><div class="section"><h2>Manajemen member</h2></div>${(members||[]).map(m=>`<article class="notice"><div class="row"><b>${esc(m.display_name||m.email||m.id.slice(0,8))}</b><span class="tag">${esc(m.role)}</span></div><p>${esc(m.email||'')} · ${esc(m.status)}</p>${profile.role==='owner'?`<div class="row"><select class="field" data-role="${m.id}"><option value="member" ${m.role==='member'?'selected':''}>Member</option><option value="vip" ${m.role==='vip'?'selected':''}>VIP</option><option value="admin" ${m.role==='admin'?'selected':''}>Admin</option></select><select class="field" data-status="${m.id}"><option value="active" ${m.status==='active'?'selected':''}>Aktif</option><option value="suspended" ${m.status==='suspended'?'selected':''}>Ditangguhkan</option></select><button class="pill" data-save="${m.id}">Simpan</button></div>`:''}</article>`).join('')||'<div class="empty">Belum ada member.</div>'}`);
 app.querySelector('#broadcast').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const {error}=await db.from('notifications').insert({title:f.get('title'),body:f.get('body'),is_global:true,created_by:session.user.id});if(error)alert(error.message);else{alert('Pengumuman tersimpan dan tampil di Pusat Notifikasi seluruh member.');notices()}};
 app.querySelectorAll('[data-save]').forEach(b=>b.onclick=async()=>{const id=b.dataset.save;const role=app.querySelector(`[data-role="${id}"]`).value;const status=app.querySelector(`[data-status="${id}"]`).value;const {error}=await db.from('profiles').update({role,status}).eq('id',id);if(error)alert(error.message);else admin()});
}
async function start(){if(!CONFIGURED){authView('');return}await loadProfile()}
start();
