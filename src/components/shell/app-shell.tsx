import Link from "next/link";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { PageSkeleton } from "./page-skeleton";
import { PageTransition } from "./page-transition";
import { PrimaryNav } from "./primary-nav";
import { ThemeToggle } from "./theme-toggle";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col items-center border-r border-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center justify-center">
          <Link href="/" aria-label="Milemark home">
            <Logo withWordmark={false} />
          </Link>
        </div>
        <nav
          className="flex flex-1 flex-col items-center gap-1.5 pt-4"
          aria-label="Primary"
        >
          <Suspense fallback={<NavLinks variant="rail" activePathname={null} />}>
            <PrimaryNav variant="rail" />
          </Suspense>
        </nav>
        <div className="flex h-16 items-center justify-center">
          <ThemeToggle />
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/85 px-5 backdrop-blur-md lg:hidden">
        <Link href="/" aria-label="Milemark home">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>

      <div className="lg:pl-[76px]">
        <main className="mx-auto w-full max-w-6xl px-5 pb-28 pt-8 lg:px-10 lg:pb-14 lg:pt-10">
          <Suspense fallback={<PageSkeleton />}>
            <PageTransition>{children}</PageTransition>
          </Suspense>
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-md lg:hidden"
        aria-label="Primary"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-stretch">
          <Suspense fallback={<NavLinks variant="tabs" activePathname={null} />}>
            <PrimaryNav variant="tabs" />
          </Suspense>
        </div>
      </nav>
    </div>
  );
}