# Ujian Matematika SMP

Aplikasi ujian berbasis Next.js untuk Vercel.

- Siswa masuk dan langsung berada di ruang ujian. Selama ujian, siswa hanya melihat PDF soal.
- Guru menekan **Mulai ujian** / **Akhiri ujian** dari dashboard dan memantau aktivitas keluar layar tiap siswa.
- Data siswa, daftar ujian, status, dan log disimpan di Google Spreadsheet. PDF soal disimpan di folder Google Drive terbatas dan dibaca server lewat service account.
- Tidak ada password, ID, atau kunci rahasia di dalam kode. Semuanya lewat environment variable.

## Keamanan

- Tidak ada rute PDF publik. `/api/pdf/[id]` selalu memeriksa sesi login, status ujian `Berlangsung`, dan kecocokan ID berkas dengan ujian aktif.
- Password siswa hanya dibaca di server untuk verifikasi login dan tidak pernah dikirim ke browser.
- Folder Google Drive tidak perlu (dan tidak boleh) dibagikan ke publik. Cukup bagikan ke email service account sebagai Viewer.
- Spreadsheet cukup dibagikan ke email service account sebagai Editor.

## Susunan Google Spreadsheet

Buat satu Spreadsheet dengan 4 tab. Baris pertama tiap tab harus berisi judul kolom persis seperti ini:

**Siswa**

| no | nama | kelas | password |
| --- | --- | --- | --- |

**Ujian**

| id_ujian | judul | status |
| --- | --- | --- |

`status` berisi `Menunggu`, `Berlangsung`, atau `Selesai`. Aplikasi menulis baris `Ujian` dan `Status` secara otomatis saat guru menekan **Mulai ujian**; `id_ujian` adalah ID berkas PDF di Google Drive.

**Status**

| id_ujian | no | status | jumlah_keluar | total_detik | update_terakhir |
| --- | --- | --- | --- | --- | --- |

**Log**

| waktu | id_ujian | no | kejadian |
| --- | --- | --- | --- |

## Setup Google Cloud

1. Buat project di Google Cloud Console, aktifkan **Google Sheets API** dan **Google Drive API**.
2. Buat **Service Account**, lalu buat kunci JSON. Catat `client_email` dan `private_key`.
3. Bagikan folder Drive soal ke `client_email` sebagai **Viewer**. Jangan bagikan folder ke "siapa saja yang punya tautan".
4. Bagikan Spreadsheet ke `client_email` sebagai **Editor**.

## Environment variable

Salin `.env.example` menjadi `.env.local` untuk lokal, atau isi di Vercel Project Settings → Environment Variables:

| Nama | Isi |
| --- | --- |
| `SESSION_SECRET` | string acak panjang (contoh: `openssl rand -hex 32`) |
| `GURU_USERNAME` | nama pengguna guru |
| `GURU_PASSWORD_HASH` | hash dari `node scripts/hash-password.js "kata-sandi"` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` service account |
| `GOOGLE_PRIVATE_KEY` | `private_key` service account (pakai `\n` untuk baris baru) |
| `SPREADSHEET_ID` | ID Spreadsheet dari URL-nya |
| `DRIVE_FOLDER_ID` | ID folder Drive berisi PDF soal |

## Pengembangan lokal

```bash
npm install
npm run dev
```

## Deploy ke Vercel

Hubungkan repositori ke Vercel, isi semua environment variable di atas, lalu deploy. Tidak perlu konfigurasi tambahan.

## Cara mengetes

1. Isi Spreadsheet tab `Siswa` dengan minimal satu siswa (misalnya `no=1`, `nama=Siswa Uji`, `kelas=9A`, `password=rahasia123`).
2. Taruh satu PDF di folder Drive yang sudah dibagikan ke service account.
3. Buka web. Pastikan halaman pertama adalah login, tanpa daftar nama siswa, tanpa info akun guru, dan tanpa link Drive di footer.
4. Coba buka `/api/pdf/<ID_PDF>` langsung tanpa login: harus ditolak (401).
5. Login sebagai siswa. Halaman harus menampilkan "Menunggu guru memulai ujian" dan mengecek status otomatis.
6. Di browser lain, login sebagai guru, tekan **Mulai ujian** pada PDF. Dalam beberapa detik halaman siswa berubah menampilkan PDF dan aturan bahwa keluar layar dicatat.
7. Pastikan tidak ada tombol/input jawaban dan tidak ada kunci jawaban di halaman siswa.
8. Klik, geser, dan perbesar PDF di halaman siswa: jumlah keluar tidak boleh bertambah.
9. Pindah ke tab lain atau buka aplikasi lain di HP, lalu kembali. Di dashboard guru status siswa berubah menjadi **Keluar layar**, jumlah keluar bertambah, total detik bertambah, dan muncul notifikasi.
10. Tekan **Akhiri ujian**. Halaman siswa menampilkan "Ujian sudah diakhiri" dan PDF tertutup. Buka lagi `/api/pdf/<ID_PDF>` (walau sudah login): harus ditolak (403).
11. Periksa Spreadsheet: tab `Status` dan `Log` terisi sesuai aktivitas di atas.
12. Buka di layar HP: login, ruang tunggu, viewer PDF, dan dashboard guru harus nyaman dibaca dan tombolnya cukup besar.
