// Shapes returned by /api/cycles* (dates are ISO strings of date-only values).

export type CycleKind = "CYCLE" | "HACKATHON";
export type CycleStatus = "PLANNED" | "ACTIVE" | "CLOSED";

export type CycleRow = {
  id: string; code: string; name: string; kind: CycleKind; status: CycleStatus;
  startsOn: string; endsOn: string | null; notes: string | null; _count: { weeks: number };
};

export type Week = {
  id: string; cycleId: string; number: number; startsOn: string; endsOn: string;
  meetingOn: string | null; companyTarget: number | null; atTarget: number | null;
};

export type CycleDetail = Omit<CycleRow, "_count"> & { weeks: Week[] };

export type CyclePerson = { id: string; displayName: string; roles: string[] };
