import { MemoryDeckContentData } from './types';

export const DEFAULT_MEMORY_DECK_CONTENT: MemoryDeckContentData = {
  title: 'The Memory Deck',
  subtitle: 'An old control room. A quiet place. A collection of things you almost forgot.',
  chapters: [
    {
      id: 'arrival',
      index: 1,
      title: 'Arrival',
      subtitle: 'The outer hatch seals behind you. Someone kept the lights warm.',
    },
    {
      id: 'things_left_behind',
      index: 2,
      title: 'Things Left Behind',
      subtitle: 'A walnut desk, an open diary, and drawers still holding small reminders.',
    },
    {
      id: 'familiar_places',
      index: 3,
      title: 'Familiar Places',
      subtitle: 'Photographs turned over, voices on worn magnetic tape.',
    },
    {
      id: 'things_we_keep',
      index: 4,
      title: 'The Things We Keep',
      subtitle: 'An archive box, a circled date on paper, and a folded letter never sent.',
    },
    {
      id: 'the_last_page',
      index: 5,
      title: 'The Last Page',
      subtitle: 'Beside the wide window, looking out into the quiet dark together.',
    },
  ],
  diary: {
    title: 'Personal Log — Station Aurelia',
    entries: [
      {
        page: 1,
        date: 'October 14',
        heading: 'Moving the Desk Near the Bulkhead',
        body: 'We bolted the old walnut desk into the west plate today. Everyone laughed when we carried timber onto an observation asteroid, but the dark slate needed something that remembers the grain of real trees.\n\nRocky watched from the north window for three hours, tapping twice whenever the wrench slipped.',
        sketch: 'desk_lamp',
        marginNote: 'Keep the brass lamp on low.',
      },
      {
        page: 2,
        date: 'November 02',
        heading: 'Static on Channel Four',
        body: 'Most of the command consoles only read background drift now. That is fine. We stopped pretending this dome was going anywhere.\n\nAt night, when the outer dish turns slow and the starlight comes blue through the north glass, the whole room feels like an old house anchored in quiet water.',
        sketch: 'window_stars',
        marginNote: 'Tape 02 still in deck.',
      },
      {
        page: 3,
        date: 'November 19',
        heading: 'Five Steps Across the Floor',
        body: 'Left a small mug by the resting nook and my spare boots under the bench. Rocky prefers the padded alcove beneath the observation window—says the hull vibrates at a steady F-sharp there.\n\nWhen you turn down the overhead strip, you can see the whole nebula in the glass.',
        sketch: 'rocky_paw',
        marginNote: 'He likes the warm sconce.',
      },
      {
        page: 4,
        date: 'December 03',
        heading: 'What Stays',
        body: "I put the photographs in the top drawer and the folded letter on the blotter so they wouldn't drift if the dampeners shuddered.\n\nIf you find your way back up the bridge someday, take your time. Nothing here is in a hurry.",
        sketch: 'compass_rose',
        marginNote: 'Read this by the window.',
      },
    ],
  },
  photographs: [
    {
      id: 'photo_city_rain',
      title: 'Harbor Platform, Rain',
      location: 'Study Desk',
      motif: 'harbor_lights',
      frontCaption: 'Late tram · Platform 7',
      backDate: 'Sept 08',
      backNote:
        'We stood under the awning for forty minutes waiting out the rain. You kept saying the streetlamps looked like buoys in fog.',
    },
    {
      id: 'photo_observatory_hill',
      title: 'Hilltop Dome Before Launch',
      location: 'Magnetic Board',
      motif: 'hill_observatory',
      frontCaption: 'Old Meridian Ridge',
      backDate: 'Oct 01',
      backNote:
        'Before any of this was built. Remember how cold the thermos tea tasted by midnight, and neither of us wanted to drive down?',
    },
    {
      id: 'photo_window_two_mugs',
      title: 'Two Mugs by the North Glass',
      location: 'Personal Archive',
      motif: 'window_silhouettes',
      frontCaption: 'Memory Deck · First Winter',
      backDate: 'Nov 27',
      backNote:
        'The first quiet evening after we bolted down the resting bench. The nebula turned copper and blue across the floor.',
    },
  ],
  magneticNotes: [
    {
      id: 'note_tea',
      title: 'Desk Reminder',
      text: "Don't forget — spare tape reels are in the east archive box, second shelf down.",
    },
    {
      id: 'note_rocky',
      title: 'For When You Wake Up',
      text: 'Rocky learned a new chord this morning. Tap the brass casing twice if he falls asleep by the glass.',
    },
  ],
  audioLogs: [
    {
      id: 'tape_desk_voice',
      title: 'Cassette 01 · Late Watch',
      durationLabel: '0:24',
      transcript:
        '"Testing level... okay, it\'s rolling. Just wanted to record the sound of the hull settling before I turn in. If you\'re listening to this later—the coffee tin is behind the books, and yes, I finally fixed the squeak in chair three."',
    },
    {
      id: 'tape_archive_chord',
      title: 'Tape 02 · Night Window',
      durationLabel: '0:28',
      transcript:
        '"Listen closely right at the end—that three-note ring isn\'t interference. Rocky figured out how to hum along with the radiator resonance. Kept me company all night."',
    },
  ],
  archive: {
    calendarMonth: 'DECEMBER',
    markedDay: 10,
    calendarNote: 'Circled in red pencil: "Quiet evening — first full orbit past the pale moon."',
    keepsakeTitle: 'Inscribed Brass Astrolabe Box',
    keepsakeInscription: 'For whichever sky holds still longest.',
    keepsakeContents:
      'Inside: a worn brass pocket compass, two dried cedar needles, and a small pebble Rocky placed in the velvet lining.',
  },
  memorySequences: {
    mem_diary_first: {
      id: 'mem_diary_first',
      mood: 'warm',
      speaker: 'Memory',
      text: 'The scent of cedar shavings and warm lamp oil—two voices arguing softly over where to bolt a wooden desk inside an iron dome.',
      duration: 6.2,
    },
    mem_photo_back: {
      id: 'mem_photo_back',
      mood: 'nostalgic',
      speaker: 'Memory',
      text: '"Keep the backs of the photos for the things the camera missed." Pencil graphite smudged slightly under an astronaut\'s thumb.',
      duration: 6.4,
    },
    mem_archive_keepsake: {
      id: 'mem_archive_keepsake',
      mood: 'gentle',
      speaker: 'Memory',
      text: 'You remember him setting the little smooth stone inside the velvet box and smiling without saying a word.',
      duration: 6.4,
    },
    mem_last_page: {
      id: 'mem_last_page',
      mood: 'starlight',
      speaker: 'Memory',
      text: 'Nothing needed fixing here after all. The room was simply waiting for someone to sit by the window and remember it.',
      duration: 7.5,
    },
  },
  rockyPhrases: {
    greeting: [
      'Friendly harmonic chord — Rocky raises his right claw in greeting.',
      'Two brisk taps on the floor plates, followed by a warm rising triad.',
    ],
    desk: [
      'Rocky tilts his carapace toward the open diary and chimes softly.',
      'A gentle double-tap beside the study desk: he remembers this corner.',
    ],
    window: [
      'Rocky settles low beside the resting bench, resonating softly with the starlight.',
      'A long, quiet fifth in stone and air—Rocky is watching the distant ringed world.',
    ],
    archive: [
      'Rocky taps twice near the archive shelves, pointing toward the brass box.',
      'Warm inquisitive hum as he inspects the keepsakes with you.',
    ],
  },
  letterBody:
    "If you are reading this at the walnut desk, then the outer lock still opens smoothly and the brass lamp still throws a warm circle across the blotter.\n\nI left the diary open where we stopped writing, and tucked the old photographs in the drawer so nothing would scatter. Rocky stayed behind to mind the quiet rooms and listen to the radiator hum.\n\nYou don't have to fix anything here. Check the old shelves if you like, turn the pages slowly, and when you're ready, go sit beside the north window for a while.\n\nThe view out across the dark never really belonged to anyone—until we stayed long enough to know it.",
};

export async function loadMemoryDeckContent(): Promise<MemoryDeckContentData> {
  const merged: MemoryDeckContentData = structuredClone(DEFAULT_MEMORY_DECK_CONTENT);
  try {
    const res = await fetch('/content/level2-memory-deck.json', { cache: 'no-store' });
    if (res.ok) {
      const txt = await res.text();
      if (!txt.trimStart().startsWith('<')) {
        const parsed = JSON.parse(txt) as Partial<MemoryDeckContentData>;
        if (parsed.title) merged.title = parsed.title;
        if (parsed.subtitle) merged.subtitle = parsed.subtitle;
        if (Array.isArray(parsed.chapters) && parsed.chapters.length === 5) {
          merged.chapters = parsed.chapters;
        }
        if (parsed.diary?.entries?.length) {
          merged.diary = parsed.diary;
        }
        if (Array.isArray(parsed.photographs) && parsed.photographs.length > 0) {
          merged.photographs = parsed.photographs;
        }
        if (Array.isArray(parsed.magneticNotes) && parsed.magneticNotes.length > 0) {
          merged.magneticNotes = parsed.magneticNotes;
        }
        if (Array.isArray(parsed.audioLogs) && parsed.audioLogs.length > 0) {
          merged.audioLogs = parsed.audioLogs;
        }
        if (parsed.archive) {
          merged.archive = parsed.archive;
        }
        if (parsed.memorySequences) {
          merged.memorySequences = { ...merged.memorySequences, ...parsed.memorySequences };
        }
        if (parsed.rockyPhrases) {
          merged.rockyPhrases = { ...merged.rockyPhrases, ...parsed.rockyPhrases };
        }
      }
    }
  } catch {
    // Keep curated defaults seamlessly
  }

  try {
    const letterRes = await fetch('/content/level2-letter.txt', { cache: 'no-store' });
    if (letterRes.ok) {
      const letterTxt = await letterRes.text();
      const trimmed = letterTxt.trim();
      if (trimmed && !trimmed.startsWith('<!') && !trimmed.startsWith('<html')) {
        merged.letterBody = trimmed;
      }
    }
  } catch {
    // Keep default letterBody
  }

  return merged;
}
