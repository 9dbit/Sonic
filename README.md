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
