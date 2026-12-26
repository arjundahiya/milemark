import Dexie, { type Table } from "dexie";

export type Sport = "run" | "ride" | "walk" | "swim" | "row";

export type ActivitySource = "manual" | "gpx" | "tcx" | "fit" | "demo";

export interface TrackPoint {
  t: number;
  lat: number;
  lon: number;
  altitude?: number;
  hearRate?: number;
  distance?: number;
}

export interface Split {
  index: number;
  distanceM: number;
  durationSec: number;
  elevationGainM?: number;
  avgHr?: number;
}

export interface HrSample {
  t: number;
  hearRate: number;
}

export interface Activity {
  id?: number;
  uuid: string;
  sport: Sport;
  name?: string;
  startedAt: number;
  durationSec: number;
  distanceM: number;
  elevationGainM: number;
  elevationMinM?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  route: TrackPoint[];
  splits: Split[];
  hrSeries?: HrSample[];
  source: ActivitySource;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Goal {
  id?: number;
  weekStart: string;
  targetDistanceM: number;
}

export interface Settings {
  id: string;
  units: "metric" | "imperial";
  theme: "dark" | "light" | "system";
  demoSeeded: boolean;
  demoCenter: { lat: number; lon: number };
  maxHr?: number;
  lastBackupAt?: number;
  backupNudgeDismissedAt?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  id: "settings",
  units: "metric",
  theme: "dark",
  demoSeeded: false,
  demoCenter: { lat: 52.3695, lon: 4.9045 },
};

class MilemarkDB extends Dexie {
  activities!: Table<Activity, number>;
  goals!: Table<Goal, number>;
  settings!: Table<Settings, string>;

  constructor() {
    super("milemark");
    this.version(1).stores({
      activities: "++id, &uuid, startedAt, sport, source, [startedAt+sport]",
      goals: "++id, &weekStart",
      settings: "id",
    });
  }
}

export const db = new MilemarkDB();