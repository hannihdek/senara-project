# SENARA — proyek Android berbasis HTML, CSS, JavaScript

SENARA adalah aplikasi produktivitas dengan login Supabase, tugas, pencatatan transaksi, pusat pengumuman global, dan kerangka notifikasi push Android.

## Isi proyek
- `src/`: aplikasi HTML/CSS/JavaScript.
- `supabase/schema.sql`: tabel, trigger profil, dan Row Level Security.
- `supabase/functions/broadcast/index.ts`: endpoint server untuk mengirim FCM secara aman.
- `capacitor.config.json`: konfigurasi pembungkus Android.

## Prasyarat
Node.js 20+, akun Supabase gratis, akun Firebase, dan Android Studio/Android SDK untuk menghasilkan APK. Android Studio dapat sulit dijalankan hanya dari HP; source ini dapat diedit dari Android, tetapi proses build native biasanya membutuhkan komputer atau cloud build.

## 1. Supabase (gratis sesuai kuota paket)
1. Buat project Supabase.
2. Buka SQL Editor dan jalankan seluruh `supabase/schema.sql`.
3. Buka Project Settings > API. Salin Project URL dan anon/public key ke `src/config.js`.
4. Buat akun pertama di Authentication > Users (atau aktifkan metode pendaftaran yang diinginkan).
5. Salin UUID akun pertama, lalu jalankan query bootstrap owner di bagian akhir schema.
6. Buat akun member melalui Authentication. Trigger akan membuat profil role `member`.
7. Jangan pernah memasukkan `service_role` key ke aplikasi.

## 2. Firebase Cloud Messaging
1. Buat project Firebase.
2. Tambahkan Android app dengan package `id.senara.app`.
3. Unduh `google-services.json` dan letakkan di `android/app/` setelah folder Android dibuat.
4. Aktifkan Firebase Cloud Messaging.
5. Buat service account untuk server dan simpan JSON-nya sebagai secret `FIREBASE_SERVICE_ACCOUNT` pada Supabase Edge Functions. Jangan simpan file/credential ini di frontend atau repo publik.
6. Deploy Edge Function `broadcast`. Setelah itu ubah handler broadcast di `src/main.js` agar setelah menyimpan notifikasi, memanggil `db.functions.invoke('broadcast',{body:{title,body}})` dan menampilkan hasilnya.
7. Periksa FCM token pada tabel `device_tokens`. Pengguna harus memberi izin notifikasi dan perangkat harus online untuk menerima push.

## 3. Jalankan web dan buat Android wrapper
```bash
npm install
npm run web
```
Untuk Android:
```bash
npx cap add android
# pasang google-services.json
npm run android:sync
npx cap open android
```
Lalu build APK melalui Android Studio. Lakukan pengujian pada perangkat Android fisik.

## Akun Admin
Admin pertama tidak dibuat dari halaman aplikasi. Buat user di Supabase Auth, lalu Owner mengubah role melalui SQL bootstrap. Hanya Owner dapat mengubah role/status member dari panel. Jangan membagikan kredensial Owner.

## Catatan fungsi dan batasan yang jujur
- Pengumuman global tersimpan di database dan muncul di Notification Center semua member yang login.
- Push notification memerlukan setup Firebase, file `google-services.json`, FCM server credentials, deploy Edge Function, dan koneksi internet. Sampai semua langkah itu selesai, jangan anggap push sudah aktif.
- Aplikasi saat ini belum mengaktifkan registrasi mandiri, pembayaran VIP, penghapusan user Auth, ataupun kontrol admin lengkap. Panel admin awal mendukung daftar member, perubahan role/status oleh Owner, dan penyimpanan pengumuman.
- Paket gratis memiliki kuota dan kebijakan yang dapat berubah. Periksa batas penggunaan sebelum menjual layanan.
- Sebelum dijual: tambahkan verifikasi email, reset password, kebijakan privasi, syarat layanan, proteksi spam/rate-limit, audit log, backup, pengujian keamanan, dan proses penghapusan akun.
