# AI Companion

Proyek aplikasi pendamping AI dengan karakter yang bisa diajak bermain peran, mengingat percakapan, serta melanjutkan obrolan dari teks ke panggilan suara atau video. UI dan titik masuk aplikasi akan dikembangkan sendiri di proyek ini. Repositori `9dbit/Sonic` sementara menampung proyek di branch `project/ai-companion`.

## Kode yang sudah tersedia

Empat submodule berikut berisi kode sumber untuk dievaluasi. Git mengunci masing-masing pada satu commit. Pada tahap ini, keempatnya dapat diambil bersama. Integrasi menjadi satu aplikasi masih merupakan tahap berikutnya.

| Direktori | Kegunaan untuk proyek | Lisensi kode utama |
| --- | --- | --- |
| [Agnai](companions/agnai) | Katalog karakter, roleplay, dan lorebook | AGPL-3.0 |
| [HerAndHim](companions/herandhim) | Memori percakapan dan selfie karakter | AGPL-3.0 |
| [YuriOS](companions/yurios) | Karakter dengan memori, suara, dan avatar | Apache-2.0 |
| [LiveKit Agents](companions/livekit-agents) | Panggilan suara dan video. Contoh avatar ada di `examples/avatar/` | Apache-2.0 untuk framework |

Lisensi dan atribusi tersedia di setiap submodule. Model, aset, dan layanan eksternal mengikuti ketentuan sumber masing-masing.

## Mengambil proyek

```sh
git clone --single-branch --branch project/ai-companion --recurse-submodules https://github.com/9dbit/Sonic.git ai-companion
cd ai-companion
git submodule status --recursive
```

Setelah mengambil pembaruan branch, jalankan `git submodule update --init --recursive` untuk memakai versi yang tercatat pada commit tersebut.

## Prototipe Maya

Aplikasi mandiri ada di `maya/`. Jalankan dengan Node.js 22 atau lebih baru dan `node maya/server.mjs`. Server memakai `PORT` (default 8080). Dockerfile hanya menyertakan aplikasi Maya.

- `MAYA_TEST_CODE` membuka akses penguji. Gunakan rahasia acak di server. Tautan dapat membawa kode pada fragmen `#invite=...` yang dihapus dari bilah alamat setelah dibaca.
- `QWEN_BASE_URL` mengarah ke llama.cpp server privat dengan alias `maya-qwen`. Pilot memakai Qwen2.5-1.5B-Instruct Q4_K_M. Chat dan panggilan membaca riwayat serta catatan yang sama.
- `OPENAI_API_KEY` mengaktifkan dua koneksi WebRTC. GPT-Live 1.1 memakai `/v1/live/sessions`. GPT-Realtime 2.1 memakai `/v1/realtime/calls`. Kunci hanya digunakan oleh server.
- Avatar 2D orisinal mengikuti amplitudo keluaran audio. Panggilan memakai mikrofon penguji. Durasi sesi di UI dibatasi lima menit. Browser menyimpan transkrip lintas kunjungan hanya jika penguji mengaktifkannya.
- Masuk, katakan dalam chat bahwa presentasi hari Jumat, lalu koreksi menjadi Senin saat menelepon. Kembali ke chat dan tanyakan harinya. Catatan bisa disunting atau dihapus melalui Pengaturan. Ringkasan uji dapat diunduh tanpa isi percakapan.
