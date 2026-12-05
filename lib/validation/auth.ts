import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Слишком длинный email")
  .pipe(z.email("Введите корректный email"));

export const passwordSchema = z
  .string()
  .min(10, "Минимум 10 символов")
  .max(128, "Максимум 128 символов")
  .refine((p) => /[a-zа-яё]/i.test(p) && /\d/.test(p), "Пароль должен содержать буквы и цифры");

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Минимум 3 символа")
  .max(24, "Максимум 24 символа")
  .regex(/^[a-z0-9_]+$/, "Только латиница, цифры и _")
  .refine((h) => !RESERVED_HANDLES.has(h), "Этот адрес зарезервирован");

export const RESERVED_HANDLES = new Set(["admin", "administrator", "owner", "moderator", "support", "system", "root", "api", "null", "undefined", "echo", "void"]);

export const displayNameSchema = z.string().trim().min(2, "Минимум 2 символа").max(32, "Максимум 32 символа");

export const registerSchema = z
  .object({
    email: emailSchema,
    handle: handleSchema,
    displayName: displayNameSchema,
    password: passwordSchema,
    passwordConfirm: z.string(),
    acceptTerms: z.literal("on", { error: "Необходимо принять соглашение" }),
  })
  .refine((d) => d.password === d.passwordConfirm, { path: ["passwordConfirm"], message: "Пароли не совпадают" });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Введите пароль").max(128),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({ token: z.string().min(20).max(200), password: passwordSchema, passwordConfirm: z.string() })
  .refine((d) => d.password === d.passwordConfirm, { path: ["passwordConfirm"], message: "Пароли не совпадают" });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Введите текущий пароль"), password: passwordSchema, passwordConfirm: z.string() })
  .refine((d) => d.password === d.passwordConfirm, { path: ["passwordConfirm"], message: "Пароли не совпадают" });

export const profileSchema = z.object({
  displayName: displayNameSchema,
  bio: z.string().trim().max(400, "Максимум 400 символов").optional().default(""),
  profilePublic: z.boolean(),
  allowMessages: z.boolean(),
});

export const minecraftNicknameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,16}$/, "Ник Minecraft: 3–16 символов, латиница, цифры и _");

/** Безопасный редирект после входа: только внутренние пути. */
export function safeNextPath(next: unknown) {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/account";
  return next.slice(0, 200);
}
