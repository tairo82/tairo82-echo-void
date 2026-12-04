// Стартовые сезоны. Даты и тексты — заготовки, редактируются в панели администрации.

export const SEASONS = [
  {
    number: 1,
    slug: "season-1-probuzhdenie",
    title: "Пробуждение",
    subtitle: "Сезон I",
    status: "ACTIVE",
    startDate: "2026-11-14",
    endDate: null as string | null,
    accentColor: "#8b5cf6",
    coverUrl: "/images/seasons/season-1.svg",
    description:
      "Над Серым Перевалом раскрылся первый Разлом, и мир, молчавший три тысячи лет, снова зазвучал. Путникам предстоит узнать, что разбудило Пустоту, — и кто проснулся вместе с ней.",
    storyline: `## Пролог

Тишина длилась три тысячи лет. Затем, в одну безлунную ночь, над Серым Перевалом раздался звук — низкий, вибрирующий, проникающий сквозь камень. Утром путники увидели трещину в небе.

## Основная сюжетная линия

**Глава 1. Звук в ночи.** Игроки прибывают в пограничный лагерь и становятся свидетелями рождения Разлома. Первые твари-отзвуки атакуют поселение.

**Глава 2. Архив.** Следуя за гулом камертона, путники находят вход в Архив Хранителей — и пробуждают Вейру, Последнюю Хранительницу.

**Глава 3. Ритуал.** Вейра обучает игроков Ритуалу Запечатывания. Первый Разлом закрыт — но цена оказывается выше, чем ожидалось.

**Глава 4. Голоса в камне.** Кассиан Безгласный и Орден Отзвука предлагают иной путь: слушать Пустоту, а не бороться с ней. Мир разделяется на тех, кто запечатывает, и тех, кто слушает.

**Глава 5. Обратный отсчёт.** Монолиты начинают считать. Финал сезона определят решения игроков.`,
    mechanics: `- **Разломы** — динамические события в мире. Разломы растут, если их не запечатывать, и меняют ландшафт вокруг.
- **Ритуал Запечатывания** — кооперативная механика: несколько игроков удерживают ритуальные точки, пока Разлом «допевается».
- **Резонанс** — новая шкала персонажа. Растёт рядом с Разломами и открывает особые способности, но привлекает тварей.
- **Сюжетные флаги** — участие в ключевых событиях открывает скрытые материалы лора на сайте.
- **Фракции** — выбор между Хранителями и Орденом Отзвука влияет на задания и финал сезона.
- **Шрамы** — запечатанные Разломы оставляют зоны с редкими ресурсами.`,
    events: [
      { date: "2026-11-14", kind: "MILESTONE", title: "Открытие сезона", description: "Сервер открывает двери. Первые путники прибывают в пограничный лагерь." },
      { date: "2026-11-15", kind: "STORY", title: "Звук в ночи", description: "Над Серым Перевалом раскрывается первый Разлом. Его слышит весь мир." },
      { date: "2026-11-19", kind: "STORY", title: "Архив найден", description: "Игроки находят вход в Архив Хранителей и пробуждают Вейру." },
      { date: "2026-11-22", kind: "EVENT", title: "Первый Ритуал", description: "Общее событие сервера: запечатывание Разлома у Серого Перевала." },
      { date: "2026-11-27", kind: "UPDATE", title: "Обновление «Резонанс»", description: "Добавлена шкала Резонанса и новые твари-отзвуки." },
      { date: "2026-12-01", kind: "STORY", title: "Голоса в камне", description: "Появляется Кассиан Безгласный. Основан Орден Отзвука." },
    ],
  },
  {
    number: 2,
    slug: "season-2-raskolotye-nebesa",
    title: "Расколотые Небеса",
    subtitle: "Сезон II",
    status: "UPCOMING",
    startDate: null,
    endDate: null,
    accentColor: "#3b8cf0",
    coverUrl: "/images/seasons/season-2.svg",
    description: "Разломы поднимаются в небо. Острова, вырванные из земли, парят над миром — и на них есть следы тех, кто жил там раньше.",
    storyline: "Подробности сюжета будут раскрыты ближе к старту сезона.",
    mechanics: "Механики сезона находятся в разработке.",
    events: [],
  },
  {
    number: 3,
    slug: "season-3-glubiny-bezmolviya",
    title: "Глубины Безмолвия",
    subtitle: "Сезон III",
    status: "UPCOMING",
    startDate: null,
    endDate: null,
    accentColor: "#c084fc",
    coverUrl: "/images/seasons/season-3.svg",
    description: "Тоннели Камнепевцев ведут вниз, к Залам Глушения. Там, где звук умирает, ждёт ответ на вопрос, куда уходит эхо.",
    storyline: "Подробности сюжета будут раскрыты ближе к старту сезона.",
    mechanics: "Механики сезона находятся в разработке.",
    events: [],
  },
  {
    number: 4,
    slug: "season-4-hor-zabytyh",
    title: "Хор Забытых",
    subtitle: "Сезон IV",
    status: "UPCOMING",
    startDate: null,
    endDate: null,
    accentColor: "#22d3ee",
    coverUrl: "/images/seasons/season-4.svg",
    description: "Разломы начинают звучать в унисон. Хор становится громче — и в нём слышны знакомые голоса.",
    storyline: "Подробности сюжета будут раскрыты ближе к старту сезона.",
    mechanics: "Механики сезона находятся в разработке.",
    events: [],
  },
  {
    number: 5,
    slug: "season-5-poslednee-eho",
    title: "Последнее Эхо",
    subtitle: "Сезон V",
    status: "UPCOMING",
    startDate: null,
    endDate: null,
    accentColor: "#f2b45a",
    coverUrl: "/images/seasons/season-5.svg",
    description: "Песня мира подходит к концу. Чем она завершится — решат игроки.",
    storyline: "Подробности сюжета будут раскрыты ближе к старту сезона.",
    mechanics: "Механики сезона находятся в разработке.",
    events: [],
  },
];

export const ACHIEVEMENTS = [
  { key: "first_steps", title: "Первые шаги", description: "Впервые зайти на сервер.", icon: "footprints", rarity: "COMMON", category: "EXPLORATION" },
  { key: "linked_soul", title: "Связанная душа", description: "Привязать Minecraft-аккаунт к профилю сайта.", icon: "link", rarity: "COMMON", category: "COMMUNITY" },
  { key: "heard_the_sound", title: "Звук в ночи", description: "Быть на сервере в момент рождения первого Разлома.", icon: "audio-lines", rarity: "UNCOMMON", category: "STORY", season: 1 },
  { key: "archive_found", title: "Хранитель памяти", description: "Найти вход в Архив Хранителей.", icon: "library", rarity: "RARE", category: "STORY", season: 1 },
  { key: "rift_sealer", title: "Запечатывающий", description: "Принять участие в Ритуале Запечатывания.", icon: "shield", rarity: "RARE", category: "STORY", season: 1 },
  { key: "echo_hunter", title: "Охотник на отзвуки", description: "Победить 100 тварей-отзвуков.", icon: "swords", rarity: "UNCOMMON", category: "COMBAT" },
  { key: "cartographer", title: "Картограф пограничья", description: "Исследовать 10 000 блоков мира.", icon: "map", rarity: "UNCOMMON", category: "EXPLORATION" },
  { key: "monolith_listener", title: "Слушающий тишину", description: "Прикоснуться к Безмолвному Монолиту и выжить.", icon: "ear", rarity: "EPIC", category: "STORY", hidden: true, season: 1 },
  { key: "heart_of_spire", title: "Сердце Шпиля", description: "Найти Сердце Шпиля в руинах Ал'Таира.", icon: "gem", rarity: "EPIC", category: "EXPLORATION", season: 1 },
  { key: "first_echo", title: "Осколок Первого Эха", description: "???", icon: "sparkles", rarity: "LEGENDARY", category: "SPECIAL", hidden: true },
  { key: "founder", title: "Основатель", description: "Участвовать в открытии проекта в первую неделю Первого сезона.", icon: "crown", rarity: "LEGENDARY", category: "EVENT", season: 1 },
  { key: "voice_of_world", title: "Голос мира", description: "Принять участие в голосовании за судьбу мира.", icon: "vote", rarity: "RARE", category: "COMMUNITY" },
];
