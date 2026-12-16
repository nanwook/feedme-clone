import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();

  // 서버에서 검증된 클레임으로만 접근을 판단한다. 클라이언트 상태는 믿지 않는다.
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) {
    redirect("/auth/login?next=/settings");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .single();

  return (
    <main className="flex justify-center pt-8">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>설정</CardTitle>
          <CardDescription>내 프로필을 확인하고 표시 이름을 바꿉니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            userId={userId}
            email={profile?.email ?? ""}
            initialDisplayName={profile?.display_name ?? ""}
          />
        </CardContent>
      </Card>
    </main>
  );
}
