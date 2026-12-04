/**
 * Модель доступа: роль → набор разрешений. Проверка выполняется ТОЛЬКО на сервере.
 * Этот файл не содержит секретов и может использоваться в seed-скрипте.
 */
export const PERMISSIONS = {
  "admin.access": "Вход в панель администрации",
  "news.manage": "Создание и редактирование новостей",
  "news.publish": "Публикация и снятие новостей с публикации",
  "news.delete": "Удаление новостей",
  "seasons.manage": "Управление сезонами, хронологией и галереями",
  "lore.manage": "Управление статьями лора, персонажами и артефактами",
  "lore.secret": "Управление секретными материалами и сюжетными флагами",
  "docs.manage": "Управление документацией и FAQ",
  "achievements.manage": "Создание и изменение достижений",
  "achievements.grant": "Выдача, отзыв и скрытие достижений игроков",
  "users.view": "Просмотр профилей и данных пользователей",
  "users.ban": "Блокировка доступа к сайту",
  "users.roles": "Назначение ролей",
  "media.upload": "Загрузка изображений",
  "settings.manage": "Настройки проекта",
  "audit.view": "Просмотр журнала действий",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as PermissionKey[];

export const ROLE_DEFINITIONS: {
  key: string;
  name: string;
  description: string;
  priority: number;
  permissions: PermissionKey[];
}[] = [
  { key: "owner", name: "Owner", description: "Владелец проекта. Полный доступ.", priority: 100, permissions: ALL },
  {
    key: "administrator",
    name: "Administrator",
    description: "Администратор: всё, кроме управления владельцем.",
    priority: 80,
    permissions: ALL,
  },
  {
    key: "moderator",
    name: "Moderator",
    description: "Модерация игроков и достижений.",
    priority: 60,
    permissions: ["admin.access", "users.view", "users.ban", "achievements.grant", "audit.view", "media.upload"],
  },
  {
    key: "editor",
    name: "Editor",
    description: "Редактор контента: новости, сезоны, лор, документы.",
    priority: 40,
    permissions: [
      "admin.access",
      "news.manage",
      "news.publish",
      "seasons.manage",
      "lore.manage",
      "docs.manage",
      "media.upload",
    ],
  },
  { key: "user", name: "User", description: "Игрок.", priority: 0, permissions: [] },
];

export const DEFAULT_ROLE_KEY = "user";

export function hasPermission(perms: readonly string[] | Set<string>, key: PermissionKey) {
  return perms instanceof Set ? perms.has(key) : perms.includes(key);
}
