"use client";

import { MoonIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

const subscribe = () => () => {};

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  // 저장된 테마는 클라이언트에서만 알 수 있어, 마운트 전에는 꺼짐으로 그린다.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  return (
    <Field orientation="horizontal" className="w-auto items-center gap-2">
      <FieldLabel
        htmlFor="theme-switch"
        className="cursor-pointer gap-2 text-muted-foreground"
      >
        <MoonIcon className="size-4" aria-hidden />
        {/* 좁은 화면에서는 헤더 링크가 늘어도 줄바꿈되지 않도록 글자를 숨기고 아이콘만 남긴다. */}
        <span className="sr-only sm:not-sr-only">다크 모드</span>
      </FieldLabel>
      <Switch
        id="theme-switch"
        checked={mounted && resolvedTheme === "dark"}
        onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
      />
    </Field>
  );
}
