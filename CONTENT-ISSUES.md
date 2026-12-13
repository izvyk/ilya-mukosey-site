# Содержимое старого сайта: что исправлено и что нет

Список составлен при переносе старого mukosey.com (папка htdocs) на новый сайт. Технические подробности переноса лежат в `migration-report.md`, сами исправления текста записаны в `scripts/legacy-corrections.mjs`.

## Не исправлено

Эти проблемы не исправить с нашей стороны, нужно решение или материалы.

1. **Два видео в проекте "Арктический груз"** (arctic-cargo, раздел "Видео"): `http://video.tv21.ru/news/41347.mp4` и `http://video.tv21.ru/news/41445.mp4`. Сервер video.tv21.ru не отвечает (ошибка 502), а сайт tv21.ru работает только по http. Даже если видео вернутся, браузер не покажет http-видео на https-странице. Что можно сделать: найти копии видео и загрузить их, например, на YouTube, либо убрать эти два кадра.
2. **Нет двух картинок**, на которые ссылался старый сайт: `htaymyr/htaymyrph4.jpg` (ГИПЕРболоид, раздел "Фото", 5-й кадр) и `novtush/novtushgr9.jpg` (Новое Тушино, раздел "Графика", 10-й кадр). На старом сайте эти кадры тоже были пустыми. На новом они пропущены. Если файлы найдутся, их можно добавить через редактор.
3. **10 публикаций относятся к проектам, которых нет на сайте**: zotmodels (3 публикации), znachimo (2), newms, golovino, mhouse, ipro, konkurs14. Публикации показаны на странице "Пресса", но не привязаны к проекту. Когда проект появится на сайте, его надо выбрать в поле "О каких проектах" у этих публикаций.

## Оставлено как есть

Это не ошибки или менять их не нам. Просто чтобы не искать заново.

- Британское написание в английских текстах (colour, aluminium, storey, modelling). Оно правильное, просто отличается от американского.
- Заголовки чужих статей в прессе оставлены как опубликованы, даже с ошибками. Например, "непропеченых" в заголовке RTVI.
- Намеренные написания названий: АРХИWOOD, ЁLKA, cosmOrelax.
- Раздел панорам по-английски называется "Street", как было на старом сайте.
- Ссылки на сторонние сайты по http (не https) работают, их не трогали. Проблема есть только у встроенного видео и карт, они перечислены выше.
- В старых файлах лежит дубль `akadem/VASIANIN_GUIDe.pdf` (с маленькой "e"). На сайте используется `VASIANIN_GUIDE.pdf`, дубль не перенесён.

## Исправлено

### Ссылки, видео и карты

- Нагатинский затон (2 карты) и Ландшафт Поколение (1 карта): короткие ссылки goo.gl заменены полными адресами Google Maps, на которые они вели. Сервис goo.gl закрыт, и такие ссылки в любой момент могут перестать работать.
- Музей На-Гора: карта wikimapia переведена с http на https, иначе браузер её не показывал.
- 12x13: 2 видео YouTube переведены с http на https.
- АММА Норильск, английская версия: исправлена сломанная ссылка "Studio 911" в характеристиках.
- Английская биография: исправлены сломанные ссылки "Project Russia", "Project International" и "ABD Architects".
- Ссылки внутри текстов на старые страницы (`data/<проект>.html`, `awards.html`, `mukosey.html`) ведут на новые адреса.
- Ссылки в текстах, которые переключали галерею (Академгородок МАРШ, Пандемические чтения, Трудности перевода и ещё 6 проектов), теперь ведут на нужный кадр.
- Ручные переносы в названиях разделов галереи ("Визуали-зации", "Карты+Панорамы") сохранены как мягкие переносы. В узком меню слово переносится там же, где раньше.

### Опечатки и слова со смешанными алфавитами

Смешанные алфавиты не видны глазами, но мешают поиску на сайте и в поисковиках. Например, английское "Complex", начинающееся с русской "С".

| Где | Было | Стало | Что |
| --- | --- | --- | --- |
| Награды | Дучшая коллаборация | Лучшая коллаборация | опечатка |
| Награды | Shortlisted in nomunation | Shortlisted in nomination | опечатка |
| Академгородок МАРШ (akademgorodok-march) | психогеоргафические | психогеографические | опечатка |
| У дома «Дыхание» (around-the-breathe) | соответсвовать | соответствовать | опечатка |
| Курский ЦУМ (cds-kursk) | влядельцы | владельцы | опечатка |
| Центр ЭС (ec-centre) | полностю | полностью | опечатка |
| Центр ЭС (ec-centre) | яаляется | является | опечатка |
| ГИПЕРболоид (hyperboloid) | гиперолоид | гиперболоид | опечатка |
| Западное Кунцево (kuntsevo-west) | расраску | раскраску | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | напоминет | напоминает | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | она казажется | она кажется | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | отражют | отражают | опечатка |
| Музей На-Гора (na-gora-museum) | калопий | калорий | опечатка |
| Панельное домостроение в России (panel-construction-in-russia) | прокомментрировал | прокомментировал | опечатка |
| Репортажи (reportages) | интревьюеры | интервьюеры | опечатка |
| «Скандинавский» ландшафт (skandinavsky-landscape) | зхдесь | здесь | опечатка |
| «Скандинавский» ландшафт (skandinavsky-landscape) | значитлельно | значительно | опечатка |
| Четыре болванки (the-four-dummies) | соотвествовует | соответствует | опечатка |
| Четыре болванки (the-four-dummies) | котейнеров | контейнеров | опечатка |
| Ватутинки 9 (vatutinki-9) | внутренниий | внутренний | опечатка |
| Ватутинки 9 (vatutinki-9) | имеет сыой | имеет свой | опечатка |
| Академгородок МАРШ (akademgorodok-march) | e[amining | examining | опечатка |
| Академгородок МАРШ (akademgorodok-march) | psychogeorgaphic | psychogeographic | опечатка |
| Академгородок МАРШ (akademgorodok-march) | bacalaureate | baccalaureate | опечатка |
| АММА Норильск (amma-norilsk) | museumfunded | museum-funded | нет дефиса |
| АММА Норильск (amma-norilsk) | brightlylit | brightly lit | нет пробела |
| АММА Норильск (amma-norilsk) | lightlytinted | lightly tinted | нет пробела |
| Арбатская площадь (arbatskaya-square) | earth lenels | earth levels | опечатка |
| Курский ЦУМ (cds-kursk) | The lates wing | The latest wing | опечатка |
| Каретный сарай (coach-shed) | aircamers | air chambers | опечатка |
| Центр ЭС (ec-centre) | is glased | is glazed | опечатка |
| Гемакор (hemacore) | worplaces | workplaces | опечатка |
| ГИПЕРболоид (hyperboloid) | woooden | wooden | опечатка |
| Западное Кунцево (kuntsevo-west) | bpulevard | boulevard | опечатка |
| Западное Кунцево (kuntsevo-west) | curved contoir | curved contour | опечатка |
| Западное Кунцево (kuntsevo-west) | smoke axtract | smoke extract | опечатка |
| Западное Кунцево (kuntsevo-west) | The firelanes | The fire lanes | нет пробела |
| Жидкий свет (liquid-light) | volum | volume | опечатка |
| Беседки в Марфино (marfino-pergolas) | rithm | rhythm | опечатка |
| Мичурино (michurino) | toponimics | toponymics | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | horisontal | horizontal | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | tytanic | titanic | опечатка |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | recearch | research | опечатка |
| Музей На-Гора (na-gora-museum) | calopias | calories | опечатка |
| Петровско-Разумовское (petrovsko-razumovskoe) | operttion | operation | опечатка |
| Петровско-Разумовское (petrovsko-razumovskoe) | tranzit | transit | опечатка |
| Ландшафт Поколение (pokoleniye-landscape) | landscaspe | landscape | опечатка |
| Коворкинг Правда (pravda-coworking) | typografic | typographic | опечатка |
| Репортажи (reportages) | dispertion | dispersion | опечатка |
| Ржевская (rzhevskaya) | cilindrical | cylindrical | опечатка |
| Салют-Рекламфильм (salut-reklamfilm) | idustrial | industrial | опечатка |
| Шереметьевская (sheremetyevskaya) | toponimy | toponymy | опечатка |
| «Скандинавский» ландшафт (skandinavsky-landscape) | signifi- cantly | significantly | остаток переноса |
| Сокольники кино (sokolniki-movie-club) | shoulde | should | опечатка |
| Терехово (terekhovo) | motiv | motif | опечатка |
| Четыре болванки (the-four-dummies) | consisits | consists | опечатка |
| Конструктор кварталов (urban-transformer) | hight | height | опечатка |
| Конструктор кварталов (urban-transformer) | plihth | plinth | опечатка |
| Ватутинки 2122 (vatutinki-2122) | paniramas | panoramas | опечатка |
| Пресса | willbe built | will be built | нет пробела |
| Пресса | with cityzens | with citizens | опечатка |
| Пресса | iddentity | identity | опечатка |
| Пресса | shouldnt | shouldn't | опечатка |
| 12x13 (12x13) | сosmOrelax | cosmOrelax | русская с в английском слове |
| У кинотеатра «Родина» (around-rodina) | Cада | Сада | латинская C в русском слове |
| Центр ЭС (ec-centre) | Сonservation | Conservation | русская С в английском слове |
| ГИПЕРболоид (hyperboloid) | thesу | the | опечатка, русская у |
| Мичурино (michurino) | Thу option | The option | опечатка, русская у |
| Музей Советской Арктики (museum-of-the-soviet-arctic) | tragiс | tragic | русская с в английском слове |
| Панельное домостроение в России (panel-construction-in-russia) | Ups and Downsю | Ups and Downs. | опечатка, русская ю |
| Петровско-Разумовское (petrovsko-razumovskoe) | сomplex | complex | русская с в английском слове |
| Репортажи (reportages) | MARСHow | MARCHow | русская С в английском слове |
| Четыре болванки (the-four-dummies) | Сomplex | Complex | русская С в английском слове |
| Пресса | Mолодые | Молодые | латинская M в русском слове |
| Пресса | Сlothespins | Clothespins | русская С в английском слове |
