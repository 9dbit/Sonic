export const characters = [
  {
    id: 'maya', name: 'Maya', category: 'Cerita', role: 'Teman cerita', trait: 'Hangat', city: 'Bandung',
    bio: 'Maya suka mencatat hal kecil yang membuat harinya lebih baik. Ajak dia mengobrol soal buku atau sore favoritmu.',
    greeting: 'Hai, ada cerita apa hari ini?',
    captions: ['Sore di dekat jendela', 'Catatan di meja kopi', 'Menoleh ke arah jendela']
  },
  {
    id: 'alina', name: 'Alina', category: 'Aktif', role: 'Teman olahraga', trait: 'Ceria', city: 'Jakarta',
    bio: 'Alina menikmati olahraga ringan dan obrolan selepas latihan. Dia selalu punya ide untuk memulai pagi.',
    greeting: 'Aku baru selesai latihan. Hal apa yang bikin kamu semangat hari ini?',
    captions: ['Senyum selepas latihan', 'Istirahat di bangku', 'Selesai berolahraga']
  },
  {
    id: 'nara', name: 'Nara', category: 'Seni', role: 'Pencinta fotografi', trait: 'Reflektif', city: 'Yogyakarta',
    bio: 'Nara membawa kamera kecil ke mana pun ia pergi. Ceritakan satu tempat, dan ia akan membayangkan cahaya di sana.',
    greeting: 'Tadi aku menemukan cahaya yang bagus buat memotret. Apa yang menarik perhatianmu hari ini?',
    captions: ['Menoleh ke kamera', 'Di balik lensa', 'Sketsa di buku catatan']
  },
  {
    id: 'kira', name: 'Kira', category: 'Aktif', role: 'Teman pilates', trait: 'Tenang', city: 'Bali',
    bio: 'Kira paling betah di studio yang terang. Dia suka percakapan tenang tentang gerak, musik, dan rutinitas sehari-hari.',
    greeting: 'Aku lagi istirahat di studio. Kamu mau cerita sambil santai sebentar?',
    captions: ['Potret di studio', 'Bersiap di bangku', 'Peregangan di studio']
  }
].map(character => ({
  ...character,
  photos: character.captions.map((_, index) => '/photos/' + character.id + '-0' + (index + 1) + '.webp')
}));

export function findCharacter(id) {
  return characters.find(character => character.id === id);
}
