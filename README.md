# Catfeed Dashboard

Dashboard web (React) untuk alat tempat makan dan minum kucing. ThingsBoard tetap jadi backend:
perangkat, MQTT, rule engine, alarm, dan Telegram. Web ini hanya membaca dan mengirim perintah lewat REST API ThingsBoard.

```
ESP32 ──MQTT TLS──► ThingsBoard ◄──REST (HTTPS)── Catfeed Dashboard
```

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env      # lalu isi VITE_TB_URL dan nama perangkat
npm run dev               # buka http://localhost:5173
```

Belum punya perangkat atau server? Klik **Coba mode demo** di halaman login. Mode demo meniru perangkat
dan aturan firmware di browser, cocok untuk mencoba tampilan dan untuk presentasi cadangan.

Build untuk hosting (Vercel, Netlify, GitHub Pages):

```bash
npm run build             # hasil di folder dist/
```

## Isi dashboard

| Kartu | Isi | Sumber data |
|---|---|---|
| Kontrol | Saklar mode otomatis, tombol Kasih makan dan Kasih minum, pemberian hari ini, perintah terakhir | Shared attribute `mode_otomatis`, RPC `kasihMakan` / `kasihMinum` |
| Makan hari ini | Status tiap jadwal (sudah, gagal, terlewat, nanti) dan garis waktu 24 jam | Telemetri event makan + atribut `jadwal` |
| Pemberian terakhir | Kapan, porsi (perkiraan), lama pintu dibuka, status air | Telemetri `porsi_g`, `durasi_buka_ms`, `air_status` |
| Box pakan | Suhu, RH, grafik 24 jam rata-rata per jam | Telemetri `temp_box`, `rh_box` |
| Alarm aktif | Alarm dari rule engine | `/api/alarm` |
| Riwayat pemberian | Grafik total pakan per hari (14 hari) dan tabel 30 hari, ekspor CSV | Telemetri event makan |
| Pengaturan jadwal | Ubah jam makan dan porsi, cek apakah perangkat sudah menerapkan | Shared attribute `jadwal`, `porsi_g`; client attribute `jadwal_perangkat`, `porsi_g_perangkat` |

## Takaran waktu (tanpa load cell)

Alat ini tidak memakai load cell. Porsi diatur dari **lama pintu hopper dibuka**:

```
lama_buka_ms = porsi_g / laju_g_per_s × 1000
```

- `laju_g_per_s` (shared attribute) = berapa gram pakan keluar per detik saat pintu terbuka. Nilainya didapat dari
  **Kalibrasi takaran pakan** di halaman Uji aktuator: buka pintu N detik, timbang hasilnya pakai timbangan dapur,
  ulangi 3 kali, simpan rata-ratanya.
- Setelah tiap pemberian, firmware mengirim `porsi_g` = `laju × lama buka` (**perkiraan**, bukan hasil timbang),
  `target_porsi_g`, dan `durasi_buka_ms`. Firmware juga melaporkan `laju_g_per_s_perangkat` di client attribute.
- Karena tidak ada timbangan, dashboard tidak menampilkan sisa makanan, dan alarm nafsu makan tidak dipakai.
- Laju bisa berubah kalau isi hopper tinggal sedikit atau ganti merek pakan. Kalibrasi ulang kalau porsinya terasa meleset.

### Dua varian: normal dan testing (load cell)

Pilih lewat `.env`, kode yang dipakai sama:

| | `VITE_LOADCELL=false` (normal) | `VITE_LOADCELL=true` (testing) |
|---|---|---|
| Pintu dibuka | takaran waktu | takaran waktu (sama) |
| `porsi_g` | perkiraan `laju × lama buka`, tampil "± 30 g" | hasil timbang load cell, tampil "30 g" |
| `sisa_g` | tidak dikirim | sisa di mangkuk sebelum dibuang |
| `status_makan = gagal` | hanya kalau pintu gagal bergerak | juga kalau yang keluar < setengah porsi |
| Riwayat | grafik total pakan per hari | grafik sisa (% porsi), alarm nafsu makan aktif |
| Header | – | badge "Uji load cell" |

Rule chain tidak perlu diubah: cabang alarm nafsu makan hanya jalan kalau `sisa_g` dikirim.
Simulator punya saklar yang sama: `LOADCELL=true` di `.env` simulator.

Menjalankan varian testing tanpa mengubah `.env`:

```powershell
$env:VITE_LOADCELL="true"; npm run dev
```

Data diambil ulang tiap 10 detik (nilai terkini, atribut, alarm) dan tiap 60 detik (grafik dan riwayat).

## Halaman Uji aktuator (`#/uji`)

Menu **Uji aktuator** di header. Dipakai saat merakit untuk menggerakkan tiap servo ke sudut tertentu
dan menyalakan pompa beberapa detik, lalu mencatat sudut yang pas untuk firmware.

- Hanya jalan di mode manual dan saat perangkat tidak sedang bekerja. Kalau masih otomatis, ada tombol pindah ke manual.
- Setiap perintah dan balasan perangkat (diterima / ditolak + alasan / tidak sampai) tercatat di **Log perintah** beserta lamanya.

| RPC | Params | Balasan |
|---|---|---|
| `ujiServo` | `{"servo":"flap"|"tilt","sudut":0-180}` (`flap` = servo pintu) | `{"status":"diterima","servo":"flap","sudut":90}` |
| `ujiTakaran` | `{"ms":200-10000}` | `{"status":"diterima","ms":2000}`: pintu dibuka selama `ms` lalu ditutup lagi |
| `ujiPompa` | `{"ms":100-5000}` | `{"status":"diterima","ms":1000}` |

Ditolak dengan `{"status":"ditolak","alasan":...}`: `mode otomatis aktif`, `perangkat sedang bekerja`
(termasuk saat pompa uji masih menyala), atau `parameter tidak valid`.

Simulator dan mode demo sudah mendukung RPC ini. `ujiTakaran` ditangani seperti `ujiPompa`:
buka pintu, catat `pintuUjiSampai = millis() + ms`, lalu tutup pintunya dari `loop()`. Di firmware, tambahkan ke callback RPC yang sama
dengan `kasihMakan` (sesuaikan nama variabelnya):

```cpp
// di dalam callback MQTT, cabang topik v1/devices/me/rpc/request/{id}
// doc = JSON request yang sudah di-parse (ArduinoJson), resp = JsonDocument balasan
const char* method = doc["method"] | "";
if (strcmp(method, "ujiServo") == 0 || strcmp(method, "ujiPompa") == 0) {
  if (modeOtomatis)                        { resp["status"] = "ditolak"; resp["alasan"] = "mode otomatis aktif"; }
  else if (sibuk || millis() < pompaUjiSampai) { resp["status"] = "ditolak"; resp["alasan"] = "perangkat sedang bekerja"; }
  else if (strcmp(method, "ujiServo") == 0) {
    const char* s = doc["params"]["servo"] | "";
    int sudut = doc["params"]["sudut"] | -1;
    Servo* sv = !strcmp(s, "flap") ? &servoFlap : !strcmp(s, "tilt") ? &servoTilt : nullptr;
    if (!sv || sudut < 0 || sudut > 180) { resp["status"] = "ditolak"; resp["alasan"] = "parameter tidak valid"; }
    else { sv->write(sudut); resp["status"] = "diterima"; resp["servo"] = s; resp["sudut"] = sudut; }
  } else {
    int ms = doc["params"]["ms"] | 0;
    if (ms < 100 || ms > 5000) { resp["status"] = "ditolak"; resp["alasan"] = "parameter tidak valid"; }
    else { digitalWrite(PIN_RELAY, RELAY_ON); pompaUjiSampai = millis() + ms; resp["status"] = "diterima"; resp["ms"] = ms; }
  }
}
// balas: publish ke "v1/devices/me/rpc/response/" + id

// di loop(): matikan pompa uji tanpa delay()
if (pompaUjiSampai && millis() >= pompaUjiSampai) { digitalWrite(PIN_RELAY, RELAY_OFF); pompaUjiSampai = 0; }
```

Pakai `delay()` di callback akan memblokir MQTT, jadi pompa dimatikan dari `loop()`.

## Yang perlu disiapkan di ThingsBoard

1. **Device** dengan nama sesuai `VITE_TB_DEVICE_NAME` (misalnya `catfeed-01`), memakai token dari `secrets.h` firmware.
2. **Customer** "Pemilik", lalu **assign device** ke Customer itu dan buat **user** untuk pemilik. Login di dashboard memakai akun user ini, bukan akun tenant admin.
3. **Shared attribute** awal di device: `mode_otomatis = true`, `jadwal = ["07:00","14:00","19:00"]`, `porsi_g = 30`.
   `laju_g_per_s` diisi lewat Kalibrasi takaran di halaman Uji aktuator.
4. **Rule chain** untuk alarm dan Telegram (PRD 3.7), dan aturan sinkronisasi failsafe (PRD bagian 2).

## Kalau browser menolak (CORS)

Gejala: login gagal dengan pesan "Tidak bisa menghubungi server ThingsBoard", dan di console browser ada error CORS.

- Saat pengembangan: isi `VITE_TB_PROXY=true` di `.env`, lalu jalankan ulang `npm run dev`. Permintaan diteruskan lewat Vite.
- Saat sudah di-hosting: izinkan domain dashboard di pengaturan CORS server ThingsBoard (`spring.mvc.cors` di `thingsboard.yml`). Ini hanya bisa kalau kalian mengelola server ThingsBoard sendiri.

## Catatan keamanan (untuk analisis ancaman)

- Login memakai akun Customer ThingsBoard. Token disimpan di `sessionStorage`, jadi hilang saat tab ditutup. Tidak ada kredensial yang ditanam di kode.
- File `.env` hanya berisi alamat server dan nama perangkat, bukan rahasia. Tetap jangan di-commit.
- Perintah dikirim sebagai RPC **non-persistent** dengan timeout 5 detik, jadi tidak ada perintah makan yang tertunda lalu jalan berjam-jam kemudian.
- Firmware tetap memvalidasi semua perintah (mode, batas harian, jeda). Tombol yang dinonaktifkan di web hanya kenyamanan, bukan pengaman.
- **Batasan:** di ThingsBoard Community Edition, semua user di Customer yang sama bisa memanggil API kontrol. Akses "lihat saja" untuk pet sitter tidak bisa dijamin dengan menyembunyikan tombol. Untuk pet sitter, pakai dashboard publik ThingsBoard yang read-only.

## Struktur

```
src/
  api/thingsboard.js   klien REST ThingsBoard (login, telemetri, atribut, RPC, alarm)
  api/demo.js          perangkat tiruan untuk mode demo
  api/config.js        variabel .env dan batas dari firmware
  lib/hooks.js         pengambilan data berkala
  lib/derive.js        status jadwal hari ini, online/offline, mode
  lib/format.js        format waktu, angka, jadwal, CSV
  components/          kartu-kartu dashboard
  components/UjiPage.jsx  halaman Uji aktuator
```
