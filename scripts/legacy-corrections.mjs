// Fixes for errors in the legacy content, applied by migrate-legacy.mjs to the files it writes.
// Each entry: [file (relative to src/), wrong text, right text, note]. Every entry must match at
// least once; the migration reports any that no longer do. CONTENT-ISSUES.md lists them for people.

export const textCorrections = [
  // Awards
  ['_data/awards.yaml', 'Дучшая коллаборация', 'Лучшая коллаборация', 'typo'],
  ['_data/awards.yaml', 'Shortlisted in nomunation', 'Shortlisted in nomination', 'typo'],

  // Russian typos in project texts
  ['projects/akademgorodok-march/index.md', 'психогеоргафические', 'психогеографические', 'typo'],
  ['projects/around-the-breathe/index.md', 'соответсвовать', 'соответствовать', 'typo'],
  ['projects/cds-kursk/index.md', 'влядельцы', 'владельцы', 'typo'],
  ['projects/ec-centre/index.md', 'полностю', 'полностью', 'typo'],
  ['projects/ec-centre/index.md', 'яаляется', 'является', 'typo'],
  ['projects/hyperboloid/index.md', 'гиперолоид', 'гиперболоид', 'typo'],
  ['projects/kuntsevo-west/index.md', 'расраску', 'раскраску', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'напоминет', 'напоминает', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'она казажется', 'она кажется', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'отражют', 'отражают', 'typo'],
  ['projects/na-gora-museum/index.md', 'калопий', 'калорий', 'typo'],
  ['projects/panel-construction-in-russia/index.md', 'прокомментрировал', 'прокомментировал', 'typo'],
  ['projects/reportages/index.md', 'интревьюеры', 'интервьюеры', 'typo'],
  ['projects/skandinavsky-landscape/index.md', 'зхдесь', 'здесь', 'typo'],
  ['projects/skandinavsky-landscape/index.md', 'значитлельно', 'значительно', 'typo'],
  ['projects/the-four-dummies/index.md', 'соотвествовует', 'соответствует', 'typo'],
  ['projects/the-four-dummies/index.md', 'котейнеров', 'контейнеров', 'typo'],
  ['projects/vatutinki-9/index.md', 'внутренниий', 'внутренний', 'typo'],
  ['projects/vatutinki-9/index.md', 'имеет сыой', 'имеет свой', 'typo'],

  // English typos in project texts
  ['projects/akademgorodok-march/index.md', 'e\\[amining', 'examining', 'typo'],
  ['projects/akademgorodok-march/index.md', 'psychogeorgaphic', 'psychogeographic', 'typo'],
  ['projects/akademgorodok-march/index.md', 'bacalaureate', 'baccalaureate', 'typo'],
  ['projects/amma-norilsk/index.md', 'museumfunded', 'museum-funded', 'missing hyphen'],
  ['projects/amma-norilsk/index.md', 'brightlylit', 'brightly lit', 'missing space'],
  ['projects/amma-norilsk/index.md', 'lightlytinted', 'lightly tinted', 'missing space'],
  ['projects/arbatskaya-square/index.md', 'earth lenels', 'earth levels', 'typo'],
  ['projects/cds-kursk/index.md', 'The lates wing', 'The latest wing', 'typo'],
  ['projects/coach-shed/index.md', 'aircamers', 'air chambers', 'typo'],
  ['projects/ec-centre/index.md', 'is glased', 'is glazed', 'typo'],
  ['projects/hemacore/index.md', 'worplaces', 'workplaces', 'typo'],
  ['projects/hyperboloid/index.md', 'woooden', 'wooden', 'typo'],
  ['projects/kuntsevo-west/index.md', 'bpulevard', 'boulevard', 'typo'],
  ['projects/kuntsevo-west/index.md', 'curved contoir', 'curved contour', 'typo'],
  ['projects/kuntsevo-west/index.md', 'smoke axtract', 'smoke extract', 'typo'],
  ['projects/kuntsevo-west/index.md', 'The firelanes', 'The fire lanes', 'missing space'],
  ['projects/liquid-light/index.md', 'volum ', 'volume ', 'typo'],
  ['projects/marfino-pergolas/index.md', 'rithm', 'rhythm', 'typo'],
  ['projects/michurino/index.md', 'toponimics', 'toponymics', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'horisontal', 'horizontal', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'tytanic', 'titanic', 'typo'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'recearch', 'research', 'typo'],
  ['projects/na-gora-museum/index.md', 'calopias', 'calories', 'typo'],
  ['projects/petrovsko-razumovskoe/index.md', 'operttion', 'operation', 'typo'],
  ['projects/petrovsko-razumovskoe/index.md', 'tranzit', 'transit', 'typo'],
  ['projects/pokoleniye-landscape/index.md', 'landscaspe', 'landscape', 'typo'],
  ['projects/pravda-coworking/index.md', 'typografic', 'typographic', 'typo'],
  ['projects/reportages/index.md', 'dispertion', 'dispersion', 'typo'],
  ['projects/rzhevskaya/index.md', 'cilindrical', 'cylindrical', 'typo'],
  ['projects/salut-reklamfilm/index.md', 'idustrial', 'industrial', 'typo'],
  ['projects/sheremetyevskaya/index.md', 'toponimy', 'toponymy', 'typo'],
  ['projects/skandinavsky-landscape/index.md', 'signifi- cantly', 'significantly', 'hyphenation left over'],
  ['projects/sokolniki-movie-club/index.md', 'shoulde ', 'should ', 'typo'],
  ['projects/terekhovo/index.md', 'motiv ', 'motif ', 'typo'],
  ['projects/the-four-dummies/index.md', 'consisits', 'consists', 'typo'],
  ['projects/urban-transformer/index.md', 'hight', 'height', 'typo'],
  ['projects/urban-transformer/index.md', 'plihth', 'plinth', 'typo'],
  ['projects/vatutinki-2122/index.md', 'paniramas', 'panoramas', 'typo'],

  // English typos in press titles
  ['_data/press.yaml', 'willbe built', 'will be built', 'missing space'],
  ['_data/press.yaml', 'with cityzens', 'with citizens', 'typo'],
  ['_data/press.yaml', 'iddentity', 'identity', 'typo'],
  ['_data/press.yaml', 'shouldnt', "shouldn't", 'typo'],

  // Words that mix Cyrillic and Latin letters (look right, break search and spell check)
  ['projects/12x13/index.md', 'сosmOrelax', 'cosmOrelax', 'Cyrillic с in a Latin word'],
  ['projects/around-rodina/index.md', 'Cада', 'Сада', 'Latin C in a Russian word'],
  ['projects/ec-centre/index.md', 'Сonservation', 'Conservation', 'Cyrillic С in a Latin word'],
  ['projects/hyperboloid/index.md', 'thesу', 'the', 'typo with a Cyrillic у'],
  ['projects/michurino/index.md', 'Thу option', 'The option', 'typo with a Cyrillic у'],
  ['projects/museum-of-the-soviet-arctic/index.md', 'tragiс', 'tragic', 'Cyrillic с in a Latin word'],
  ['projects/panel-construction-in-russia/index.md', 'Ups and Downsю', 'Ups and Downs.', 'typo with a Cyrillic ю'],
  ['projects/petrovsko-razumovskoe/index.md', 'сomplex', 'complex', 'Cyrillic с in a Latin word'],
  ['projects/reportages/index.md', 'MARСHow', 'MARCHow', 'Cyrillic С in a Latin word'],
  ['projects/the-four-dummies/index.md', 'Сomplex', 'Complex', 'Cyrillic С in a Latin word'],
  ['_data/press.yaml', 'Mолодые', 'Молодые', 'Latin M in a Russian word'],
  ['_data/press.yaml', 'Сlothespins', 'Clothespins', 'Cyrillic С in a Latin word'],
];

// Embeds the browser cannot show. goo.gl links were expanded to the addresses they pointed to.
export const embedCorrections = [
  ['https://goo.gl/qCT5Cx', 'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d1370.1605749965497!2d37.70472697616651!3d55.685133280274414!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e1!3m2!1sru!2sru!4v1527633425960', 'goo.gl short link expanded'],
  ['https://goo.gl/zbskDE', 'https://www.google.com/maps/embed?pb=!4v1527633475121!6m8!1m7!1sbSMW7k3RCQjrPgctUbwE0w!2m2!1d55.68474050281931!2d37.70643812516677!3f303.8010824343516!4f-1.7238126551179818!5f0.7820865974627469', 'goo.gl short link expanded'],
  ['https://goo.gl/NgAQQN', 'https://www.google.com/maps/embed?pb=!1m13!1m11!1m3!1d820.2955768738982!2d37.57618248222488!3d55.85035317564365!2m2!1f0!2f0!3m2!1i1024!2i768!4f13.1!5e1!3m2!1sen!2sru!4v1533218681714', 'goo.gl short link expanded'],
  ['http://wikimapia.org/', 'https://wikimapia.org/', 'http embed moved to https'],
];
