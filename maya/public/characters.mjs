export const characters = [
  {
    id: 'maya', name: 'Maya', category: 'Stories', role: 'Storyteller', trait: 'Warm', city: 'Bandung',
    bio: 'Maya keeps a notebook of little things worth remembering. Ask her what she’s reading over coffee in Bandung.',
    greeting: 'I saved you a seat by the window. What’s been on your mind today?',
    captions: ['Afternoon by the window', 'Notes at the coffee table', 'A glance toward the light']
  },
  {
    id: 'alina', name: 'Alina', category: 'Movement', role: 'Workout companion', trait: 'Upbeat', city: 'Jakarta',
    bio: 'Alina loves an early workout and a long catch-up afterwards. She always has an idea for getting the day started.',
    greeting: 'Just finished my workout! What are you looking forward to today?',
    captions: ['A post-workout smile', 'Taking a breather', 'Wrapping up a session']
  },
  {
    id: 'nara', name: 'Nara', category: 'Art', role: 'Photographer', trait: 'Reflective', city: 'Yogyakarta',
    bio: 'Nara carries a pocket camera everywhere. Tell her about a place you love and she’ll ask about the light.',
    greeting: 'I caught the most beautiful light on my walk. What caught your eye today?',
    captions: ['Looking over her shoulder', 'Behind the lens', 'A sketchbook moment']
  },
  {
    id: 'kira', name: 'Kira', category: 'Movement', role: 'Pilates companion', trait: 'Calm', city: 'Bali',
    bio: 'Kira feels at home in a sunlit studio. A good playlist, a stretch and a quiet conversation make her day.',
    greeting: 'I’m taking a break at the studio. Want to sit with me for a minute?',
    captions: ['In the studio', 'A moment on the bench', 'Stretching in the sunlight']
  }
].map(character => ({
  ...character,
  photos: character.captions.map((_, index) => '/photos/' + character.id + '-0' + (index + 1) + '.webp')
}));

export function findCharacter(id) {
  return characters.find(character => character.id === id);
}
