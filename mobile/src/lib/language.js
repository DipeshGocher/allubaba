// Which films and channels go with the language of the app. Used by the app and the website.

/** The language to start a Telugu / Hindi switch with. English readers start with Telugu, unless the switch has English too. */
export const contentLanguage = (appLanguage, withEnglish) =>
  appLanguage === 'hi' || (withEnglish && appLanguage === 'en') ? appLanguage : 'te';

/** Films in the member's language first, then the others in the same order. */
export const ownFirst = (movies, language) => [...movies.filter(m => m.language === language), ...movies.filter(m => m.language !== language)];
