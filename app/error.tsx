"use client";

import { Container } from "@/components/container";
import { ErrorContent } from "@/components/error-content";
import { Logo } from "@/components/logo";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <header className="border-b">
        <Container className="flex h-16 items-center">
          <Logo />
        </Container>
      </header>
      <main className="flex flex-1">
        <Container className="flex">
          <ErrorContent error={error} retry={retry} href="/" label="Back to home" />
        </Container>
      </main>
    </>
  );
}
