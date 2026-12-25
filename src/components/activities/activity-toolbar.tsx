"use client";

import { List, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Sport } from "@/lib/db";
import { SPORT_LABEL } from "@/lib/format";
import { SportIcon } from "@/components/sport-icon";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SportFilter = Sport | "all";
export type RangeFilter = "all" | "30d" | "90d" | "year";
export type SortFilter = "newest" | "oldest" | "distance" | "duration";

export interface ActivityFilters {
  sport: SportFilter;
  range: RangeFilter;
  sort: SortFilter;
  search: string;
}

export const DEFAULT_FILTERS: ActivityFilters = {
  sport: "all",
  range: "all",
  sort: "newest",
  search: "",
};

const SPORT_PILLS: { value: SportFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "run", label: SPORT_LABEL.run },
  { value: "ride", label: SPORT_LABEL.ride },
  { value: "walk", label: SPORT_LABEL.walk },
  { value: "swim", label: SPORT_LABEL.swim },
  { value: "row", label: SPORT_LABEL.row },
];

const RANGE_OPTIONS: { value: RangeFilter; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "year", label: "This year" },
];

const SORT_OPTIONS: { value: SortFilter; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "distance", label: "Longest distance" },
  { value: "duration", label: "Longest duration" },
];

export function ActivityToolbar({
  filters,
  onChange,
}: {
  filters: ActivityFilters;
  onChange: (patch: Partial<ActivityFilters>) => void;
}) {
  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Filter by sport"
        className="flex flex-wrap items-center gap-1.5"
      >
        {SPORT_PILLS.map((pill) => {
          const active = filters.sport === pill.value;
          return (
            <button
              key={pill.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ sport: pill.value })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {pill.value === "all" ? (
                <List className="size-3.5" aria-hidden="true" />
              ) : (
                <SportIcon sport={pill.value} className="size-3.5" />
              )}
              {pill.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search
            className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={filters.search}
            onChange={(event) => onChange({ search: event.target.value })}
            placeholder="Search activities…"
            aria-label="Search activities"
            className="pl-8 pr-8"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ search: "" })}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <Select
          value={filters.range}
          onValueChange={(value) => onChange({ range: value as RangeFilter })}
        >
          <SelectTrigger className="w-36" aria-label="Filter by date range">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RANGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.sort}
          onValueChange={(value) => onChange({ sort: value as SortFilter })}
        >
          <SelectTrigger className="w-40" aria-label="Sort activities">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}