/** Состав сборки. Версии совпадают с public/downloads/echo-void-*.mrpack: меняйте их вместе. */
export const PACK = {
  version: "1.2.0",
  minecraft: "1.21.1",
  neoforge: "21.1.268",
  file: "/downloads/echo-void-1.2.0.mrpack",
};

export type ModItem = { name: string; note: string; url: string; size: number; page?: string };

/** Свои моды проекта: файлы лежат на сайте. */
export const OWN_MODS: ModItem[] = [
  { name: "Echo: Beyond the Void", note: "Сюжет, эхо-вирус, исследования и лаборатории", url: "/downloads/echovoid-2.1.0.jar", size: 19332391 },
  { name: "Echo: Create Integration", note: "Связка Echo: Beyond the Void и Create. Нужны оба мода", url: "/downloads/echocreate-1.1.0.jar", size: 467668 },
  { name: "ЭХО: Протокол выживания", note: "Режим «Охотник против выживших»", url: "/downloads/echoprotocol-neoforge-1.21.1-0.14.0.jar", size: 4524319 },
  { name: "Меню «Эхо Пустоты»", note: "Главное меню и окна в стиле сервера. Только для игрока, на сервер не ставится", url: "/downloads/echo-void-menu-neoforge-1.21.1-1.1.0.jar", size: 170116 },
  { name: "Открытие сервера", note: "Событие и подарки первого дня. Только для сервера, игрокам не нужен", url: "/downloads/echo-opening-neoforge-1.21.1-1.3.0.jar", size: 550649 },
];

/** Чужие моды: скачиваются только с Modrinth, файлы на сайте не храним. */
export const MOD_GROUPS: { title: string; mods: ModItem[] }[] = [
  {
    title: "Create и аддоны",
    mods: [
      { name: "Create", note: "Механизмы, конвейеры и автоматизация", url: "https://cdn.modrinth.com/data/LNytGWDc/versions/UjX6dr61/create-1.21.1-6.0.10.jar", size: 19123767, page: "https://modrinth.com/mod/create" },
      { name: "Create: Steam 'n' Rails", note: "Больше поездов и путей", url: "https://cdn.modrinth.com/data/ZzjhlDgM/versions/l00Hjetd/Steam_Rails-1.8.2%2Bneoforge-mc1.21.1.jar", size: 17061750, page: "https://modrinth.com/mod/create-steam-n-rails" },
      { name: "Create Aeronautics", note: "Летающие корабли и машины", url: "https://cdn.modrinth.com/data/oWaK0Q19/versions/demX2roU/create-aeronautics-bundled-1.21.1-1.3.3.jar", size: 33133981, page: "https://modrinth.com/mod/create-aeronautics" },
      { name: "Create Big Cannons", note: "Большие пушки и снаряды", url: "https://cdn.modrinth.com/data/GWp4jCJj/versions/bOiDu0LS/createbigcannons-5.11.7%2Bmc.1.21.1.jar", size: 3771506, page: "https://modrinth.com/mod/create-big-cannons" },
      { name: "Create Jetpack", note: "Реактивный ранец", url: "https://cdn.modrinth.com/data/UbFnAd4l/versions/sCwiqLqq/create_jetpack-forge-5.2.1.jar", size: 495109, page: "https://modrinth.com/mod/create-jetpack" },
      { name: "Create: Diesel Generators", note: "Дизельные двигатели", url: "https://cdn.modrinth.com/data/ZM3tt6p1/versions/yzsE99E2/createdieselgenerators-1.21.1-1.3.16.jar", size: 3155795, page: "https://modrinth.com/mod/create-diesel-generators" },
      { name: "Create: New Age", note: "Электричество", url: "https://cdn.modrinth.com/data/FTeXqI9v/versions/IwtuwMZy/create-new-age-1.2.0%2Bneoforge-mc1.21.1.jar", size: 1644485, page: "https://modrinth.com/mod/create-new-age" },
      { name: "Create Ore Excavation", note: "Добыча руды машинами", url: "https://cdn.modrinth.com/data/ResbpANg/versions/tivxiPTo/createoreexcavation-1.21-1.6.8.jar", size: 476990, page: "https://modrinth.com/mod/create-ore-excavation" },
      { name: "Create: Connected", note: "Дополнительные механизмы", url: "https://cdn.modrinth.com/data/Vg5TIO6d/versions/nu0SRAzo/create_connected-1.3.4-mc1.21.1.jar", size: 6806594, page: "https://modrinth.com/mod/create-connected" },
      { name: "Create: Enchantment Industry", note: "Автоматическое зачарование", url: "https://cdn.modrinth.com/data/JWGBpFUP/versions/qUpvzZ83/create-enchantment-industry-2.4.2.jar", size: 1283517, page: "https://modrinth.com/mod/create-enchantment-industry" },
      { name: "Create Stuff 'N Additions", note: "Инструменты и снаряжение", url: "https://cdn.modrinth.com/data/aq9qUUQG/versions/jsZVY2a0/create-stuff-additions_neoforge-1.21.1_v2.1.5a.jar", size: 1075620, page: "https://modrinth.com/mod/create-stuff-additions" },
      { name: "Create: Copycats+", note: "Блоки, принимающие вид других", url: "https://cdn.modrinth.com/data/UT2M39wf/versions/zLlVJXf0/copycats-3.0.11%2Bmc.1.21.1-neoforge.jar", size: 1805121, page: "https://modrinth.com/mod/copycats" },
      { name: "Create: Bells & Whistles", note: "Декор для поездов и построек", url: "https://cdn.modrinth.com/data/gJ5afkVv/versions/w0mifib8/bellsandwhistles-0.4.7-1.21.1.jar", size: 193619, page: "https://modrinth.com/mod/bellsandwhistles" },
      { name: "Create: Design n' Decor", note: "Промышленный декор", url: "https://cdn.modrinth.com/data/x49wilh8/versions/uQsIRky8/Design-n-Decor-1.21.1-2.2b.jar", size: 6329899, page: "https://modrinth.com/mod/create-design-n-decor" },
    ],
  },
  {
    title: "Общение",
    mods: [
      { name: "Simple Voice Chat", note: "Голосовой чат рядом с игроками", url: "https://cdn.modrinth.com/data/9eGKb6K1/versions/iR08ksVF/voicechat-neoforge-1.21.1-2.6.27.jar", size: 4936802, page: "https://modrinth.com/mod/simple-voice-chat" },
      { name: "Emotecraft", note: "Эмоции и жесты", url: "https://cdn.modrinth.com/data/pZ2wrerK/versions/fu6N0NgM/emotecraft-for-MC1.21.1-2.4.12-neoforge.jar", size: 861829, page: "https://modrinth.com/mod/emotecraft" },
    ],
  },
  {
    title: "Библиотеки",
    mods: [
      { name: "Sable", note: "Нужна для Create Aeronautics", url: "https://cdn.modrinth.com/data/T9PomCSv/versions/vmXpTRHT/sable-neoforge-1.21.1-2.0.7.jar", size: 13035732, page: "https://modrinth.com/mod/sable" },
      { name: "Create: Dragons Plus", note: "Нужна для Enchantment Industry", url: "https://cdn.modrinth.com/data/dzb1a5WV/versions/U3tvQkHl/CreateDragonsPlus-1.11.10.jar", size: 1110283, page: "https://modrinth.com/mod/create-dragons-plus" },
      { name: "Kotlin for Forge", note: "Нужна для Create Jetpack", url: "https://cdn.modrinth.com/data/ordsPcFz/versions/v0NdfFtE/kotlinforforge-5.14.0-all.jar", size: 7545646, page: "https://modrinth.com/mod/kotlin-for-forge" },
      { name: "Ritchie's Projectile Library", note: "Нужна для Create Big Cannons", url: "https://cdn.modrinth.com/data/B3pb093D/versions/hZ6B2Z0x/ritchiesprojectilelib-2.1.2%2Bmc.1.21.1-neoforge.jar", size: 76369, page: "https://modrinth.com/mod/rpl" },
    ],
  },
];
