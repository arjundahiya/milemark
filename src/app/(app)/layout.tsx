import { AppShell } from "@/components/shell/app-shell";
import { DemoSeedGate } from "@/components/shell/demo-seed-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <DemoSeedGate>{children}</DemoSeedGate>
    </AppShell>
  );
}