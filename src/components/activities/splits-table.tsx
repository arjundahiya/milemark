import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Split, Sport } from "@/lib/db";
import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";

export function SplitsTable({
  splits,
  hasElevation,
  sport,
}: {
  splits: Split[];
  hasElevation: boolean;
  sport: Sport;
}) {
  const units = useUnits();
  const elapsedSecs: number[] = [];
  let elapsed = 0;
  for (const split of splits) {
    elapsed += split.durationSec;
    elapsedSecs.push(elapsed);
  }
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <header className="border-b border-border/60 px-5 py-3.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Splits
        </h2>
      </header>
      {splits.length === 0 ? (
        <p className="flex h-32 items-center justify-center px-5 text-sm text-muted-foreground">
          No splits recorded for this activity.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Split</TableHead>
              <TableHead className="text-right">Distance</TableHead>
              <TableHead className="text-right">Pace</TableHead>
              <TableHead className="text-right">Elapsed</TableHead>
              {hasElevation && (
                <TableHead className="text-right">Climb</TableHead>
              )}
              <TableHead className="pr-5 text-right">Avg HR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {splits.map((split, i) => (
              <TableRow key={split.index}>
                <TableCell className="numeral pl-5">{split.index}</TableCell>
                <TableCell className="numeral text-right">
                  {formatDistance(split.distanceM, units)}
                </TableCell>
                <TableCell className="numeral text-right">
                  {formatPaceFor(
                    sport,
                    split.durationSec / Math.max(1, split.distanceM),
                    units
                  )}
                </TableCell>
                <TableCell className="numeral text-right">
                  {formatDuration(elapsedSecs[i])}
                </TableCell>
                {hasElevation && (
                  <TableCell className="numeral text-right">
                    {split.elevationGainM
                      ? `+${formatElevation(split.elevationGainM, units)}`
                      : "—"}
                  </TableCell>
                )}
                <TableCell className="numeral pr-5 text-right">
                  {split.avgHr !== undefined ? `${split.avgHr} bpm` : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}