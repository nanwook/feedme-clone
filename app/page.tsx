import { Converter } from "@/components/converter";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  // 서버에서 검증된 클레임으로만 로그인 여부를 판단한다.
  const { data } = await supabase.auth.getClaims();

  return (
    <main className="flex flex-col gap-6">
      <Converter signedIn={Boolean(data?.claims)} />
    </main>
  );
}
