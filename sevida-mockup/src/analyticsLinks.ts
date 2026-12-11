import { emptyFilters, filterMembers } from "./dashboardData";
import type { DashFilters } from "./dashboardData";
import { CURRENT_YEAR, resultsFor } from "./data";
import type { MeasureCode } from "./data";

/**
 * Version 18 (Research Version): the numbers and bars in Analytics open the Care Gaps list or the Members list already filtered.
 * "Scope" is the set of Analytics filters that were on when the number was clicked. The list rebuilds the same group of members
 * with the same code Analytics used (filterMembers), so the number on the card and the number in the list cannot drift apart.
 */
export interface Scope {
  provider?: string[];
  military?: string;
  sex?: string;
  ageGroup?: string[];
  ageFrom?: string;
  ageTo?: string;
  race?: string[];
  ethnicity?: string[];
  /** Overview only: the Population filter ("closed" = every measure closed, "open" = at least one open gap). */
  pop?: "closed" | "open";
}

const MEASURES: MeasureCode[] = ["BCS-E", "CCS-E", "COL-E", "GSD", "WCV"];

/** The Analytics filters that are switched on, or null when none is. */
export function scopeOf(f: Partial<Pick<DashFilters, "provider" | "military" | "sex" | "ageGroup" | "ageFrom" | "ageTo" | "race" | "ethnicity">>, pop?: string): Scope | null {
  const s: Scope = {};
  if (f.provider?.length) s.provider = f.provider;
  if (f.military) s.military = f.military;
  if (f.sex) s.sex = f.sex;
  if (f.ageGroup?.length) s.ageGroup = f.ageGroup;
  if (f.ageFrom) s.ageFrom = f.ageFrom;
  if (f.ageTo) s.ageTo = f.ageTo;
  if (f.race?.length) s.race = f.race;
  if (f.ethnicity?.length) s.ethnicity = f.ethnicity;
  if (pop === "closed" || pop === "open") s.pop = pop;
  return Object.keys(s).length ? s : null;
}

/** The members the Analytics page counted. */
export function scopeMemberIds(s: Scope, code?: MeasureCode): Set<string> {
  const f: DashFilters = {
    ...emptyFilters(),
    provider: s.provider ?? [],
    military: s.military ?? "",
    sex: s.sex ?? "",
    ageGroup: s.ageGroup ?? [],
    ageFrom: s.ageFrom ?? "",
    ageTo: s.ageTo ?? "",
    race: s.race ?? [],
    ethnicity: s.ethnicity ?? [],
  };
  let list = filterMembers(f, code);
  if (s.pop) {
    list = list.filter((m) => {
      const st = MEASURES.map((c) => resultsFor(m, CURRENT_YEAR)[c].state);
      const open = st.includes("Gap");
      return s.pop === "open" ? open : !open && st.includes("Met");
    });
  }
  return new Set(list.map((m) => m.id));
}

export function scopeParam(s: Scope | null): string {
  return s ? `&sc=${encodeURIComponent(JSON.stringify(s))}` : "";
}

export function parseScope(params: URLSearchParams): Scope | null {
  const raw = params.get("sc");
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Scope;
    return s && typeof s === "object" ? s : null;
  } catch {
    return null;
  }
}

const short = (xs: string[], pcm?: boolean) => (xs.length <= 2 ? xs.join(", ") : `${xs.length} ${pcm ? "managers" : "selected"}`);

/** One line that says which Analytics filters are on, for the notice above the list. */
export function scopeText(s: Scope): string {
  const parts: string[] = [];
  if (s.provider) parts.push(`Primary Care Manager: ${short(s.provider.map((p) => p.replace(/\s*-\s*NPI:.*$/, "")), true)}`);
  if (s.military) parts.push(`Military Status: ${s.military}`);
  if (s.sex) parts.push(`Gender: ${s.sex}`);
  if (s.ageGroup) parts.push(`Age Range: ${short(s.ageGroup)}`);
  if (s.ageFrom || s.ageTo) parts.push(`Age: ${s.ageFrom || "0"} to ${s.ageTo || "any"}`);
  if (s.race) parts.push(`Race: ${short(s.race)}`);
  if (s.ethnicity) parts.push(`Ethnicity: ${short(s.ethnicity)}`);
  if (s.pop) parts.push(s.pop === "open" ? "Population: At Least One Open Gap" : "Population: All Gaps Closed");
  return parts.join(" · ");
}

/** The Care Gaps list for these gaps. */
export function gapsLink(o: { measure?: string; status: "Open" | "Closed"; people?: boolean; scope?: Scope | null }): string {
  const q = [`status=${o.status}`];
  if (o.measure) q.push(`measure=${encodeURIComponent(o.measure)}`);
  if (o.people) q.push("people=1");
  return `/care-gaps?${q.join("&")}${scopeParam(o.scope ?? null)}`;
}

/** The Members list for the members with a gap of this measure and status. */
export function membersLink(o: { measure: string; status: "Open" | "Closed"; scope?: Scope | null }): string {
  return `/members?measure=${encodeURIComponent(o.measure)}&status=${o.status}${scopeParam(o.scope ?? null)}`;
}
