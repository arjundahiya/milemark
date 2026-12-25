import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NAV_ITEMS } from "./nav-items";

export function isRouteActive(
  pathname: string | null | undefined,
  href: string
): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks({
  variant,
  activePathname,
}: {
  variant: "rail" | "tabs";
  activePathname?: string | null;
}) {
  if (variant === "rail") {
    return (
      <TooltipProvider>
        {NAV_ITEMS.map((item) => {
          const active = isRouteActive(activePathname, item.href);
          const Icon = item.icon;
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150",
                    active
                      ? "bg-accent text-brand"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {active && (
                    <span className="absolute -left-4 h-5 w-[3px] rounded-full bg-brand" />
                  )}
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </TooltipProvider>
    );
  }

  return (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isRouteActive(activePathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-medium transition-colors duration-150",
              active ? "text-brand" : "text-muted-foreground"
            )}
          >
            <span className="relative">
              <Icon
                className="h-[22px] w-[22px]"
                strokeWidth={active ? 2.2 : 1.8}
              />
              {active && (
                <span className="absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-brand" />
              )}
            </span>
            {item.label}
          </Link>
        );
      })}
    </>
  );
}