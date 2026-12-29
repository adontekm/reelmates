// Server only, with no imports, so scripts/build-films.mjs can use it too.
// A tag is something a film is about. The numbers are TMDB keyword ids.
export const TAGS = {
  Heist: [10051, 15363, 2492, 156031], 'Con artists': [10453, 3202], Undercover: [11199], 'Prison break': [9777], Gangsters: [3149, 10391, 10291], Detective: [703, 155790, 161982, 158927], 'Missing person': [156091], 'Serial killer': [10714], Whodunit: [12570, 207046],
  Superheroes: [9715], Space: [9882, 14626], Dinosaurs: [12616], 'Giant monsters': [161791, 11100], Pirates: [12988, 157186], Disaster: [189411, 10617], 'End of the world': [4458], 'Martial arts': [779], Spies: [470], Assassins: [782],
  'Haunted house': [3358], Supernatural: [256183, 9712, 15001, 2626], Ghosts: [162846], Slasher: [12339], Zombies: [12377], Monsters: [1299, 3133, 158126], 'Psychological horror': [295907], 'Found footage': [163053],
  'Buddy comedy': [167541], 'Dark comedy': [10123], Satire: [8201], Parody: [9755, 11931], Slapstick: [9253, 286227], Screwball: [155457], 'Stoner comedy': [54169], 'Road trip': [7312], 'High school': [6270], Friendship: [6054],
  'Rom-com': [9799], 'Falling in love': [13072, 9673], Wedding: [13027], 'Coming of age': [10683],
  Loss: [9872, 697, 34079, 3737, 255665, 10201, 157213, 4129, 33476], Tearjerker: [156924, 6564, 10163, 1647, 276222, 10703, 186956, 34265, 278730, 365954], Holocaust: [1739], 'A person and their animal': [2526], 'Parents and kids': [240119],
  'Time travel': [4379], 'Time loop': [10854], Memory: [1453], 'Other realities': [], 'Artificial intelligence': [], 'Big twist': [275311, 326438, 3874], Surreal: [9887, 3307, 3298], 'Split personality': [156761, 169411], 'Told out of order': [157171], 'Mind games': [12565, 272553],
  Survival: [10349, 18029, 201713], 'Cat and mouse': [15076, 226499], 'On the run': [10562, 10718], Hostage: [1562], Kidnapping: [1930], 'Against the clock': [4776], Conspiracy: [10410],
  'True story': [], 'Real person': [5565], Musical: [4344], Holiday: [65], Sports: [6075],
  // These say how a film feels. People add them loosely, so they only nudge a match, and they never show on the page.
  '~funny': [320420, 309974, 319397, 303310, 325765], '~warm': [288816, 275276, 319357, 325782, 325784, 325832, 324713, 259376], '~tense': [314730, 316832, 321464, 251667],
  '~sad': [4232, 211659, 325854, 10614], '~romantic': [324429], '~scary': [325818, 325839, 325825],
}
// Tags whose TMDB keyword has a longer name. The build script matches these by name.
export const TAG_NAMES = { 'based on true story': 'True story', 'artificial intelligence (a.i.)': 'Artificial intelligence', 'alternative reality': 'Other realities', 'virtual reality': 'Other realities', 'parallel universe': 'Other realities', multiverse: 'Other realities', 'parallel world': 'Other realities', simulation: 'Other realities', 'dream world': 'Other realities', 'mind fuck': 'Mind games' }
const byId = new Map(Object.entries(TAGS).flatMap(([tag, ids]) => ids.map(id => [id, tag])))
export const tagsOf = keywords => [...new Set((keywords ?? []).map(k => byId.get(k.id) ?? TAG_NAMES[k.name?.toLowerCase()]).filter(Boolean))]

const [ACTION, ADVENTURE, ANIMATION, COMEDY, CRIME, DRAMA, FAMILY, FANTASY, HORROR, MYSTERY, ROMANCE, SCIFI, THRILLER, WAR, WESTERN] = [28, 12, 16, 35, 80, 18, 10751, 14, 27, 9648, 10749, 878, 53, 10752, 37]
export const GENRE_NAMES = { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 53: 'Thriller', 10752: 'War', 37: 'Western' }

// How well each genre and tag suits a mood, from 0 to 1. `need` must be there and `avoid` rules a film out. `cool` takes
// that much off for a genre that pulls the other way, so a drama with a few jokes doesn't pass for a comedy.
export const MOODS = {
  laughs: { need: [COMEDY], genres: { [COMEDY]: 0.8 }, tone: '~funny', tags: { 'Buddy comedy': 1, Parody: 1, Slapstick: 1, Screwball: 1, 'Stoner comedy': 1, Satire: 0.85, 'Rom-com': 0.8, 'High school': 0.85, 'Road trip': 0.85 }, avoid: [WAR], cool: { [DRAMA]: 0.35, [THRILLER]: 0.35, [CRIME]: 0.12, [ROMANCE]: 0.1, [HORROR]: 0.15, [ANIMATION]: 0.12, [FANTASY]: 0.05 } },
  light: { need: [FAMILY, ANIMATION, COMEDY], genres: { [FAMILY]: 0.85, [ANIMATION]: 0.75, [COMEDY]: 0.75 }, tone: '~warm', tags: { Musical: 0.85, Holiday: 0.8, 'Rom-com': 0.9, Slapstick: 0.9 }, avoid: [HORROR, THRILLER, CRIME, WAR, WESTERN], heavy: ['Loss', 'Tearjerker', 'Dark comedy', 'Survival', 'Serial killer', 'Holocaust', 'Assassins'], rated: ['R', 'NC-17'], cool: { [DRAMA]: 0.35, [ACTION]: 0.2 } },
  love: { need: [ROMANCE], genres: { [ROMANCE]: 0.75 }, tone: '~romantic', tags: { 'Rom-com': 1, 'Falling in love': 1, Wedding: 0.85 }, avoid: [HORROR, WAR], cool: { [THRILLER]: 0.35, [CRIME]: 0.35, [ACTION]: 0.3, [SCIFI]: 0.05, [FAMILY]: 0.2, [ANIMATION]: 0.2 } },
  cry: { need: [DRAMA, ROMANCE], genres: {}, tone: '~sad', tags: { Tearjerker: 1, Loss: 0.75, Holocaust: 0.9, 'A person and their animal': 0.8, 'Parents and kids': 0.7 }, avoid: [HORROR], cool: { [ACTION]: 0.4, [CRIME]: 0.4, [THRILLER]: 0.4, [SCIFI]: 0.25, [ADVENTURE]: 0.25, [COMEDY]: 0.1, [WESTERN]: 0.3, [FANTASY]: 0.1, [MYSTERY]: 0.2, [WAR]: 0.1 } },
  big: { need: [ACTION, ADVENTURE], genres: { [ACTION]: 0.8, [ADVENTURE]: 0.7, [SCIFI]: 0.6 }, tags: { Superheroes: 0.9, Space: 0.9, Dinosaurs: 1, 'Giant monsters': 1, Pirates: 1, Disaster: 0.95, 'End of the world': 0.95, 'Martial arts': 0.9, Spies: 0.95 }, avoid: [], cool: { [DRAMA]: 0.15, [ROMANCE]: 0.1, [HORROR]: 0.1 } },
  crime: { genres: { [CRIME]: 0.55 }, tags: { Heist: 1, 'Con artists': 0.95, Gangsters: 0.9, Undercover: 0.85, 'Prison break': 0.8 }, avoid: [HORROR, FAMILY], cool: { [SCIFI]: 0.3, [FANTASY]: 0.35, [WAR]: 0.2, [ADVENTURE]: 0.1 }, off: ['Superheroes'] },
  solve: { need: [MYSTERY, CRIME, THRILLER], genres: { [MYSTERY]: 0.7 }, tags: { Whodunit: 1, Detective: 0.85, 'Missing person': 0.85, Conspiracy: 0.75, 'Serial killer': 0.7 }, avoid: [], cool: { [ACTION]: 0.25, [SCIFI]: 0.15, [HORROR]: 0.15 } },
  edge: { need: [THRILLER], genres: { [THRILLER]: 0.75 }, tone: '~tense', tags: { Hostage: 1, 'Against the clock': 1, 'Cat and mouse': 1, 'On the run': 0.9, Survival: 0.95, Kidnapping: 0.9, Assassins: 0.85, 'Serial killer': 0.85 }, avoid: [], cool: { [COMEDY]: 0.4, [ROMANCE]: 0.25, [ANIMATION]: 0.2, [FANTASY]: 0.15 } },
  scares: { need: [HORROR], genres: { [HORROR]: 0.75 }, tone: '~scary', tags: { 'Haunted house': 1, Supernatural: 1, Ghosts: 0.95, Slasher: 0.95, 'Psychological horror': 0.95, 'Found footage': 0.9, Zombies: 0.85, Monsters: 0.85 }, avoid: [FAMILY], cool: { [COMEDY]: 0.4, [ACTION]: 0.25, [ROMANCE]: 0.2, [CRIME]: 0.1, [DRAMA]: 0.05 } },
  bend: { need: [SCIFI, MYSTERY, THRILLER, FANTASY, DRAMA], genres: {}, tags: { 'Time loop': 1, 'Big twist': 0.95, 'Mind games': 0.85, 'Other realities': 0.95, 'Split personality': 1, Surreal: 0.85, Memory: 0.95, 'Told out of order': 0.75, 'Time travel': 0.8, 'Artificial intelligence': 0.7 }, avoid: [FAMILY], cool: { [COMEDY]: 0.2, [ANIMATION]: 0.15, [ADVENTURE]: 0.15, [CRIME]: 0.05 }, off: ['Superheroes'] },
  true: { genres: {}, tags: { 'Real person': 1, 'True story': 0.95 }, avoid: [], cool: { [HORROR]: 0.3, [FANTASY]: 0.4, [SCIFI]: 0.4, [COMEDY]: 0.05, [ROMANCE]: 0.05 } },
}
