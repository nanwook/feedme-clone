"use client";

import { AlertCircleIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function SavedError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
        <AlertDescription>연결이 불안정할 수 있습니다. 잠시 뒤 다시 시도해 주세요.</AlertDescription>
        <div className="col-start-2 mt-2">
          <Button variant="outline" size="sm" onClick={reset}>
            다시 시도
          </Button>
        </div>
      </Alert>
    </main>
  );
}
