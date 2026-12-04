"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, X } from "lucide-react";
import { Input, Label } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { uploadImageAction } from "@/features/admin/media-actions";

/** Поле изображения: URL вручную или безопасная загрузка файла на сервер. */
export function ImageField({ name, label, defaultValue, kind = "cover", errors }: { name: string; label: string; defaultValue?: string | null; kind?: "cover" | "gallery" | "branding"; errors?: string[] }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    fd.set("kind", kind);
    start(async () => {
      const r = await uploadImageAction(fd);
      if (r.url) {
        setValue(r.url);
        toast("Изображение загружено");
      } else toast(r.error ?? "Ошибка загрузки", "error");
      if (fileRef.current) fileRef.current.value = "";
    });
  };

  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-20 w-32 shrink-0 rounded-lg border border-line object-cover" />
        ) : (
          <div className="grid h-20 w-32 shrink-0 place-items-center rounded-lg border border-dashed border-line-strong text-ink-faint">
            <ImagePlus className="size-5" />
          </div>
        )}
        <div className="flex-1 space-y-2">
          <Input id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} placeholder="/media/… или https://…" />
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button type="button" size="sm" variant="secondary" loading={pending} onClick={() => fileRef.current?.click()}>
              Загрузить файл
            </Button>
            {value && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setValue("")}>
                <X className="size-4" /> Очистить
              </Button>
            )}
          </div>
        </div>
      </div>
      {errors?.[0] && <p className="mt-1.5 text-sm text-danger">{errors[0]}</p>}
    </div>
  );
}
