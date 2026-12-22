import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/container";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { notFoundDays, StatusPage } from "@/components/status-page";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1">
        <Container className="flex">
          <StatusPage
            days={notFoundDays}
            title="This page"
            accent="missed a day."
            text="It doesn't exist, or it has moved. Your streak is safe."
          >
            <Link href="/" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}>
              Back to home
            </Link>
          </StatusPage>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
