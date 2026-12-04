export const NEWS_CATEGORY_LABELS: Record<string, string> = {
  PROJECT: "Новости проекта",
  UPDATE: "Обновления",
  EVENT: "События",
  STORY: "Сюжет",
  ANNOUNCEMENT: "Объявления",
  CONTEST: "Конкурсы",
};

export const NEWS_CATEGORY_SLUGS: Record<string, string> = {
  project: "PROJECT",
  updates: "UPDATE",
  events: "EVENT",
  story: "STORY",
  announcements: "ANNOUNCEMENT",
  contests: "CONTEST",
};

export const LORE_CATEGORY_LABELS: Record<string, string> = {
  WORLD_HISTORY: "История мира",
  CIVILIZATIONS: "Древние цивилизации",
  CHARACTERS: "Персонажи",
  RIFTS: "Разломы",
  ARTIFACTS: "Артефакты",
  ORGANIZATIONS: "Организации",
  MYSTERIES: "Загадки",
  TIMELINE: "Хронология",
  SECRET: "Секретные материалы",
};

export const LORE_CATEGORY_SLUGS: Record<string, string> = {
  history: "WORLD_HISTORY",
  civilizations: "CIVILIZATIONS",
  characters: "CHARACTERS",
  rifts: "RIFTS",
  artifacts: "ARTIFACTS",
  organizations: "ORGANIZATIONS",
  mysteries: "MYSTERIES",
  timeline: "TIMELINE",
  secret: "SECRET",
};

export const LORE_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  WORLD_HISTORY: "Как мир стал таким, каким его застали первые путники.",
  CIVILIZATIONS: "Народы, что жили здесь задолго до нас — и исчезли.",
  CHARACTERS: "Те, кто оставил след в истории Пустоты.",
  RIFTS: "Трещины в ткани реальности и то, что из них звучит.",
  ARTIFACTS: "Предметы, в которых до сих пор пульсирует чужая энергия.",
  ORGANIZATIONS: "Ордены, гильдии и тайные круги.",
  MYSTERIES: "Вопросы, на которые у мира пока нет ответа.",
  TIMELINE: "Летопись событий от Первого Эха до наших дней.",
  SECRET: "Материалы, доступные лишь тем, кто прошёл достаточно далеко.",
};

export const SEASON_STATUS_LABELS: Record<string, string> = {
  UPCOMING: "Скоро",
  ACTIVE: "Активен",
  FINISHED: "Завершён",
};

export const SEASON_EVENT_KIND_LABELS: Record<string, string> = {
  STORY: "Сюжет",
  EVENT: "Событие",
  UPDATE: "Обновление",
  MILESTONE: "Веха",
};

export const RARITY_LABELS: Record<string, string> = {
  COMMON: "Обычное",
  UNCOMMON: "Необычное",
  RARE: "Редкое",
  EPIC: "Эпическое",
  LEGENDARY: "Легендарное",
};

export const RARITY_ORDER = ["LEGENDARY", "EPIC", "RARE", "UNCOMMON", "COMMON"] as const;

export const ACHIEVEMENT_CATEGORY_LABELS: Record<string, string> = {
  STORY: "Сюжет",
  EXPLORATION: "Исследование",
  COMBAT: "Сражения",
  COMMUNITY: "Сообщество",
  EVENT: "События",
  SPECIAL: "Особые",
};

export const DOC_CATEGORY_LABELS: Record<string, string> = {
  RULES: "Правила",
  GUIDES: "Руководства",
  HELP: "Помощь",
  LEGAL: "Правовые документы",
};

export const ACTIVITY_LABELS: Record<string, string> = {
  REGISTERED: "Регистрация",
  EMAIL_VERIFIED: "Email подтверждён",
  LOGIN: "Вход",
  PASSWORD_CHANGED: "Смена пароля",
  MINECRAFT_LINKED: "Minecraft",
  MINECRAFT_UNLINKED: "Minecraft",
  ACHIEVEMENT: "Достижение",
  STORY: "Сюжет",
  PROFILE_UPDATED: "Профиль",
};
