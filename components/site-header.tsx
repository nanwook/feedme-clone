import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { ThemeSwitch } from "@/components/theme-switch";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  // 서버에서 검증된 클레임으로만 로그인 여부를 판단한다.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);

  return (
    <header className="flex items-center justify-between py-1">
      <Link href="/" className="flex items-center gap-2 text-base font-semibold">
        <span
          aria-hidden
          className="grid size-6.5 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground"
        >
          md
        </span>
        feedme
      </Link>
      <div className="flex items-center gap-2">
        {isSignedIn ? (
          <>
            <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              저장한 글
            </Link>
            <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              설정
            </Link>
            <SignOutButton />
          </>
        ) : (
          <Link href="/auth/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            로그인
          </Link>
        )}
        <ThemeSwitch />
      </div>
    </header>
  );
}
