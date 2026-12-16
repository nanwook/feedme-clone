"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

type ProfileFormProps = {
  userId: string;
  email: string;
  initialDisplayName: string;
};

export function ProfileForm({ userId, email, initialDisplayName }: ProfileFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    setSaved(false);

    const supabase = createClient();
    // RLS가 본인 행만 허용하므로 id 조건은 의도를 드러내는 용도다.
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() || null })
      .eq("id", userId)
      .select("id");

    if (error) {
      setError(error.message);
    } else if (!data?.length) {
      setError("프로필을 저장하지 못했습니다.");
    } else {
      setSaved(true);
      router.refresh();
    }
    setIsLoading(false);
  }

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="email">이메일</FieldLabel>
          <Input id="email" type="email" value={email} readOnly disabled />
          <FieldDescription>가입할 때 쓴 이메일은 바꿀 수 없습니다.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="display-name">표시 이름</FieldLabel>
          <Input
            id="display-name"
            value={displayName}
            maxLength={50}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
        {error && <FieldError>{error}</FieldError>}
        {saved && (
          <p role="status" className="text-sm text-muted-foreground">
            저장했습니다.
          </p>
        )}
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "저장하는 중..." : "저장"}
        </Button>
      </FieldGroup>
    </form>
  );
}
