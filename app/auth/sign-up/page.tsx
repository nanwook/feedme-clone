import { Suspense } from "react";

import { SignUpForm } from "@/components/sign-up-form";

export default function SignUpPage() {
  return (
    <main className="flex justify-center pt-8">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </main>
  );
}
