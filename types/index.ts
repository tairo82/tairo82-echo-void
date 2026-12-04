export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Введённые значения (без паролей) — чтобы форма не очищалась после ошибки */
  values?: Record<string, string>;
};
export * from "./server";
