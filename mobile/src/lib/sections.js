// Which sections the menus and Discover show, and their order on Discover. Admins choose this in the admin panel
// (Settings, App sections). Used by the app, the website and the admin panel. The server has the same ids in modules/admin.js.

export const SECTIONS = [
  'tv', 'radio', 'news', 'movienews', 'papers', 'videos', 'movies', 'ott', 'jobs', 'market', 'cricket', 'rooms', 'fotd',
  'membership', 'referral', 'nearby', 'cinemanews',
];
/** These two have no tile on Discover, only a place in the menu. */
export const MENU_ONLY = ['nearby', 'cinemanews'];

// The menus are lists of titles, so this says which section each title belongs to. Other titles, such as Settings, always show.
const TITLES = {
  'discover.LiveTv': 'tv', 'discover.LiveRadio': 'radio', 'discover.MovieNews': 'movienews', 'papers.title': 'papers',
  'discover.MovieVideos': 'videos', 'discover.Watch': 'videos', 'discover.Movies': 'movies', 'discover.OttPlatforms': 'ott',
  'market.ottShort': 'ott', 'discover.Jobs': 'jobs', 'discover.Cricket': 'cricket', 'room.title': 'rooms',
  'discover.FanOfTheDay': 'fotd', 'membership.title': 'membership', 'points.title': 'referral', 'nearby.title': 'nearby',
  'discover.News': 'cinemanews',
};

export const sectionShown = (settings, id) => !settings.app_sections?.hidden?.includes(id);
export const titleShown = (settings, title) => !TITLES[title] || sectionShown(settings, TITLES[title]);

/** Every section in the admin's order. New sections, which the admin has not placed yet, come last. */
export const sectionOrder = value => {
  const chosen = (value?.order ?? []).filter(id => SECTIONS.includes(id));
  return [...chosen, ...SECTIONS.filter(id => !chosen.includes(id))];
};

/** Discover's tiles, without the hidden ones and in the admin's order. The first item of each tile is its section. */
export const discoverTiles = (settings, tiles) => {
  const order = sectionOrder(settings.app_sections);
  return tiles.filter(([id]) => sectionShown(settings, id)).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
};
