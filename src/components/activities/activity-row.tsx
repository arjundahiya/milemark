import Link from "next/link";
import type { Activity } from "@/lib/db";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  SPORT_LABEL,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { SportIcon } from "@/components/sport-icon";

export function ActivityRow({ activity }: { activity: Activity }) {
  const units = useUnits();
  return (
    <li>
      <Link
        href={`/activities/${activity.uuid}`}
        className="group flex items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-accent/60"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
          <SportIcon sport={activity.sport} className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {activity.name ?? SPORT_LABEL[activity.sport]}
          </span>
          <span className="block text-xs text-muted-foreground">
            {formatDay(activity.startedAt)} · {SPORT_LABEL[activity.sport]}
          </span>
        </span>
        <span className="hidden text-right sm:block">
          <span className="numeral block text-sm font-medium">
            {formatDistance(activity.distanceM, units)}
          </span>
          <span className="numeral block text-xs text-muted-foreground">
            {formatPaceFor(activity.sport, activity.durationSec / Math.max(1, activity.distanceM), units)}
          </span>
        </span>
        {activity.sport !== "row" && (
          <span className="numeral hidden w-20 text-right text-sm text-muted-foreground lg:block">
            {formatElevation(activity.elevationGainM, units)}
          </span>
        )}
        <span className="numeral w-16 text-right text-sm text-muted-foreground">
          {formatDuration(activity.durationSec)}
        </span>
      </Link>
    </li>
  );
}