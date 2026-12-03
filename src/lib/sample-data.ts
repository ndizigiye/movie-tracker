import type { MediaType, Provider, TitleDetails, TitleSummary } from "./types";

/**
 * Built-in demo catalogue, used while no TMDB_API_KEY is configured.
 *
 * Ids are real TMDB ids, so a watchlist built against the demo catalogue keeps
 * working once the app switches to live data. Which service carries which title
 * is illustrative only and is not kept up to date.
 */

export const SAMPLE_PROVIDERS: Provider[] = [
  { id: 8, name: "Netflix", logoPath: null, color: "#e50914" },
  { id: 337, name: "Disney+", logoPath: null, color: "#1a5fd0" },
  { id: 119, name: "Prime Video", logoPath: null, color: "#0a9bd6" },
  { id: 1899, name: "HBO Max", logoPath: null, color: "#7a3ff2" },
  { id: 72, name: "Videoland", logoPath: null, color: "#f0502d" },
  { id: 350, name: "Apple TV+", logoPath: null, color: "#6b7280" },
  { id: 1773, name: "SkyShowtime", logoPath: null, color: "#c0329b" },
  { id: 76, name: "Viaplay", logoPath: null, color: "#d81b60" },
  { id: 360, name: "NPO Start", logoPath: null, color: "#f57c00" },
  { id: 11, name: "MUBI", logoPath: null, color: "#2f49b5" },
];

interface SampleTitle {
  id: number;
  mediaType: MediaType;
  title: string;
  year: number;
  rating: number;
  genres: string[];
  runtimeMinutes?: number;
  seasons?: number;
  overview: string;
  providerIds: number[];
}

const movie = (
  id: number,
  title: string,
  year: number,
  rating: number,
  runtimeMinutes: number,
  genres: string[],
  providerIds: number[],
  overview: string,
): SampleTitle => ({ id, mediaType: "movie", title, year, rating, runtimeMinutes, genres, providerIds, overview });

const series = (
  id: number,
  title: string,
  year: number,
  rating: number,
  seasons: number,
  genres: string[],
  providerIds: number[],
  overview: string,
): SampleTitle => ({ id, mediaType: "tv", title, year, rating, seasons, genres, providerIds, overview });

// Ordered roughly by popularity; this order is what "popular" lists show.
const SAMPLE_TITLES: SampleTitle[] = [
  series(66732, "Stranger Things", 2016, 8.6, 5, ["Sci-Fi", "Mystery"], [8],
    "A boy vanishes from a small Indiana town, and his friends uncover secret experiments and a girl with strange powers."),
  movie(438631, "Dune", 2021, 7.8, 155, ["Sci-Fi", "Adventure"], [1899, 8],
    "The heir of a noble house is sent to a desert planet that holds the most valuable substance in the universe."),
  series(100088, "The Last of Us", 2023, 8.6, 2, ["Drama", "Sci-Fi"], [1899],
    "Twenty years after a pandemic, a hardened survivor escorts a teenage girl across a ruined United States."),
  movie(872585, "Oppenheimer", 2023, 8.1, 180, ["Drama", "History"], [1773, 119],
    "The story of the physicist who led the project that built the first atomic bomb."),
  series(136315, "The Bear", 2022, 8.2, 4, ["Drama", "Comedy"], [337],
    "A fine-dining chef returns to Chicago to run his family's chaotic sandwich shop."),
  movie(27205, "Inception", 2010, 8.4, 148, ["Sci-Fi", "Action"], [8, 1899],
    "A thief who steals secrets from dreams is offered a way home in exchange for planting an idea instead."),
  series(95396, "Severance", 2022, 8.4, 2, ["Mystery", "Drama"], [350],
    "Office workers have their memories surgically split between their work and personal lives."),
  movie(346698, "Barbie", 2023, 7.0, 114, ["Comedy", "Fantasy"], [1899],
    "Barbie leaves Barbieland for the real world and finds it less perfect than expected."),
  series(1396, "Breaking Bad", 2008, 8.9, 5, ["Crime", "Drama"], [8],
    "A chemistry teacher with a terminal diagnosis starts making methamphetamine to provide for his family."),
  movie(545611, "Everything Everywhere All at Once", 2022, 7.8, 140, ["Sci-Fi", "Comedy"], [119, 72],
    "A laundromat owner discovers she must connect with versions of herself across the multiverse."),
  series(126308, "Shōgun", 2024, 8.5, 1, ["Drama", "History"], [337],
    "An English sailor shipwrecked in feudal Japan becomes entangled in a lord's fight for survival."),
  movie(157336, "Interstellar", 2014, 8.4, 169, ["Sci-Fi", "Drama"], [119, 1773],
    "With Earth failing, a former pilot leads a mission through a wormhole in search of a new home."),
  series(93405, "Squid Game", 2021, 7.8, 3, ["Thriller", "Drama"], [8],
    "Hundreds of people deep in debt compete in children's games for a huge prize, with deadly stakes."),
  movie(361743, "Top Gun: Maverick", 2022, 8.2, 131, ["Action", "Drama"], [1773],
    "A veteran test pilot returns to train a new generation for a near-impossible mission."),
  series(76331, "Succession", 2018, 8.4, 4, ["Drama"], [1899],
    "The children of an ageing media tycoon fight for control of the family empire."),
  movie(546554, "Knives Out", 2019, 7.8, 131, ["Mystery", "Comedy"], [8],
    "A detective investigates the death of a crime novelist and his very suspicious family."),
  series(106379, "Fallout", 2024, 8.2, 2, ["Sci-Fi", "Action"], [119],
    "Two centuries after nuclear war, a vault dweller steps out into a strange and violent wasteland."),
  movie(496243, "Parasite", 2019, 8.5, 133, ["Thriller", "Comedy"], [72, 119],
    "A struggling family talks its way into jobs with a wealthy household, with unforeseen consequences."),
  series(83867, "Andor", 2022, 8.3, 2, ["Sci-Fi", "Thriller"], [337],
    "A thief is drawn into the early rebellion against the Galactic Empire."),
  movie(324857, "Spider-Man: Into the Spider-Verse", 2018, 8.4, 117, ["Animation", "Action"], [8],
    "A Brooklyn teenager becomes Spider-Man and meets his counterparts from other dimensions."),
  series(95480, "Slow Horses", 2022, 8.0, 4, ["Thriller", "Drama"], [350],
    "A team of disgraced British intelligence agents works under a brilliant, impossible boss."),
  movie(155, "The Dark Knight", 2008, 8.5, 152, ["Action", "Crime"], [1899],
    "Batman faces the Joker, a criminal who wants to plunge Gotham into chaos."),
  series(94997, "House of the Dragon", 2022, 8.3, 2, ["Fantasy", "Drama"], [1899],
    "Two centuries before Game of Thrones, the Targaryen dynasty tears itself apart over succession."),
  movie(466420, "Killers of the Flower Moon", 2023, 7.5, 206, ["Crime", "History"], [350],
    "A string of murders strikes the Osage Nation after oil is found on its land in 1920s Oklahoma."),
  series(119051, "Wednesday", 2022, 8.4, 2, ["Comedy", "Mystery"], [8],
    "Wednesday Addams investigates a series of killings while attending Nevermore Academy."),
  movie(354912, "Coco", 2017, 8.2, 105, ["Animation", "Family"], [337],
    "A boy who dreams of being a musician finds himself in the Land of the Dead."),
  series(97546, "Ted Lasso", 2020, 8.5, 3, ["Comedy", "Drama"], [350],
    "An American football coach is hired to manage an English football club despite knowing nothing about the sport."),
  movie(129, "Spirited Away", 2001, 8.5, 125, ["Animation", "Fantasy"], [8],
    "A ten-year-old girl wanders into a world of spirits and must work to free her parents."),
  series(76479, "The Boys", 2019, 8.5, 4, ["Action", "Comedy"], [119],
    "A group of vigilantes takes on corrupt superheroes who abuse their powers."),
  movie(661374, "Glass Onion", 2022, 7.0, 140, ["Mystery", "Comedy"], [8],
    "Detective Benoit Blanc travels to a tech billionaire's Greek island for a murder-mystery party that turns real."),
  series(87108, "Chernobyl", 2019, 8.7, 1, ["Drama", "History"], [1899],
    "A dramatisation of the 1986 nuclear disaster and the people who worked to contain it."),
  movie(299534, "Avengers: Endgame", 2019, 8.2, 181, ["Action", "Sci-Fi"], [337],
    "The remaining Avengers attempt to undo the destruction caused by Thanos."),
  series(82856, "The Mandalorian", 2019, 8.4, 3, ["Sci-Fi", "Adventure"], [337],
    "A lone bounty hunter in the outer reaches of the galaxy protects a mysterious child."),
  movie(398978, "The Irishman", 2019, 7.6, 209, ["Crime", "Drama"], [8],
    "A hitman looks back on his decades working for a crime family and for Jimmy Hoffa."),
  series(70523, "Dark", 2017, 8.4, 3, ["Mystery", "Sci-Fi"], [8],
    "The disappearance of two children exposes the secrets linking four families across time."),
  movie(776503, "CODA", 2021, 7.9, 112, ["Drama", "Music"], [350],
    "The only hearing member of a deaf family is torn between her love of singing and her family's fishing business."),
  series(65494, "The Crown", 2016, 8.2, 6, ["Drama", "History"], [8],
    "The reign of Queen Elizabeth II, from her wedding to the early twenty-first century."),
  movie(13, "Forrest Gump", 1994, 8.5, 142, ["Drama", "Romance"], [1773, 8],
    "A kind-hearted man from Alabama drifts through several defining moments of American history."),
  movie(508442, "Soul", 2020, 8.1, 101, ["Animation", "Comedy"], [337],
    "A music teacher on the verge of his big break finds his soul separated from his body."),
  movie(120467, "The Grand Budapest Hotel", 2014, 8.0, 100, ["Comedy", "Drama"], [337],
    "A legendary concierge and his lobby boy are caught up in the theft of a priceless painting."),
  movie(244786, "Whiplash", 2014, 8.4, 107, ["Drama", "Music"], [72],
    "A young drummer is pushed to breaking point by a ruthless conservatory instructor."),
  movie(603, "The Matrix", 1999, 8.2, 136, ["Sci-Fi", "Action"], [1899],
    "A hacker learns that reality is a simulation and joins the fight against its machine rulers."),
  movie(475557, "Joker", 2019, 8.1, 122, ["Crime", "Drama"], [1899],
    "A failed comedian in Gotham City descends into violence."),
  movie(76600, "Avatar: The Way of Water", 2022, 7.6, 192, ["Sci-Fi", "Adventure"], [337],
    "Jake Sully and his family seek refuge with a reef clan as an old threat returns to Pandora."),
  // Deliberately on no subscription service, to show the "not on your services" state.
  movie(680, "Pulp Fiction", 1994, 8.5, 154, ["Crime", "Thriller"], [],
    "The stories of two hitmen, a boxer and a gangster's wife intertwine in Los Angeles."),
];

const providerById = new Map(SAMPLE_PROVIDERS.map((p) => [p.id, p]));

const toSummary = (t: SampleTitle): TitleSummary => ({
  id: t.id,
  mediaType: t.mediaType,
  title: t.title,
  year: t.year,
  posterPath: null,
  overview: t.overview,
  rating: t.rating,
  providerIds: t.providerIds,
});

export function sampleSearch(query: string): TitleSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SAMPLE_TITLES.filter((t) => t.title.toLowerCase().includes(q)).map(toSummary);
}

export function sampleDiscover(providerIds: number[], type: MediaType | "all"): TitleSummary[] {
  return SAMPLE_TITLES.filter(
    (t) =>
      (type === "all" || t.mediaType === type) &&
      (providerIds.length === 0 || t.providerIds.some((id) => providerIds.includes(id))),
  ).map(toSummary);
}

export function sampleTitle(mediaType: MediaType, id: number): TitleDetails | null {
  const t = SAMPLE_TITLES.find((s) => s.mediaType === mediaType && s.id === id);
  if (!t) return null;
  return {
    ...toSummary(t),
    backdropPath: null,
    tagline: null,
    genres: t.genres,
    runtimeMinutes: t.runtimeMinutes ?? null,
    seasons: t.seasons ?? null,
    offers: {
      stream: t.providerIds.flatMap((pid) => providerById.get(pid) ?? []),
      rent: [],
      buy: [],
    },
    watchLink: null,
    trailers: [],
  };
}

export function sampleProviderIds(mediaType: MediaType, id: number): number[] | null {
  return SAMPLE_TITLES.find((s) => s.mediaType === mediaType && s.id === id)?.providerIds ?? null;
}
