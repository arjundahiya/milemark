"use client";

import { usePathname } from "next/navigation";
import { NavLinks } from "./nav-links";

export function PrimaryNav({ variant }: { variant: "rail" | "tabs" }) {
  const pathname = usePathname();
  return <NavLinks variant={variant} activePathname={pathname} />;
}