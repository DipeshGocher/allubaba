import behind from '../assets/tiles/behind.jpg';
import catches from '../assets/tiles/catches.jpg';
import comedy from '../assets/tiles/comedy.jpg';
import crickettrolls from '../assets/tiles/crickettrolls.jpg';
import dubbed from '../assets/tiles/dubbed.jpg';
import interviews from '../assets/tiles/interviews.jpg';
import league from '../assets/tiles/league.jpg';
import match from '../assets/tiles/match.jpg';
import moments from '../assets/tiles/moments.jpg';
import play from '../assets/tiles/play.jpg';
import players from '../assets/tiles/players.jpg';
import podcast from '../assets/tiles/podcast.jpg';
import reviews from '../assets/tiles/reviews.jpg';
import shorts from '../assets/tiles/shorts.jpg';
import trailers from '../assets/tiles/trailers.jpg';
import trolls from '../assets/tiles/trolls.jpg';

// ALLU BABA's own pictures for the video tiles, by topic (the client's testing sheet, 29 Dec 2026).
// The website uses these too. An admin can give a tile its own picture instead (YouTube shortcuts).
const TOPICS = [
  [/trailer|teaser/i, trailers],
  [/review/i, reviews],
  [/cricket troll/i, crickettrolls],
  [/troll|meme/i, trolls],
  [/behind|making/i, behind],
  [/comedy/i, comedy],
  [/player/i, players],
  [/interview/i, interviews],
  [/dubbed/i, dubbed],
  [/short film/i, shorts],
  [/podcast/i, podcast],
  [/catch/i, catches],
  [/moment/i, moments],
  [/ipl/i, league],
  [/highlight|match/i, match],
];

/** The built-in picture for a tile, from its English title. */
export const tilePicture = title => TOPICS.find(([topic]) => topic.test(title))?.[1] ?? play;
