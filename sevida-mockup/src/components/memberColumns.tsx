import { useMemo } from "react";
import { clinicOf, countyOfMember, countyOptions, displayName, pcmPerson, stateNameOf, stateOptions } from "../v16Data";
import { COUNTIES_BY_STATE, US_STATES } from "../usPlaces";
import type { ReactNode } from "react";
import { Stack, Typography } from "@mui/material";
import { StatusChip, Term } from "sevida-ui";
import type { Column, DatePreset } from "sevida-ui";
import { TableLink } from "./TableLink";
import { groupOfRecord } from "./ClinicalTab";
import { memberExtras } from "../recordFields";
import {
  outreachResults,
  dataRefreshedOf,
  evidenceKindsFor,
  evidenceCodeOf,
  evidenceNameOf,
  fmtDay,
  gapDueOf,
  parseDay,
  useGaps,
} from "../careGaps";
import type { GapView } from "../careGaps";
import { encRows, medRows } from "../v8Records";
import {
  CURRENT_YEAR,
  DEMO_NOW,
  YEARS,
  yearOptions,
  a1cBandOf,
  a1cBands,
  ageStatusOf,
  latestA1c,
  ageAtYearEnd,
  careManagers,
  careTeamOf,
  careTeams,
  fmtDate,
  measures,
  members,
  rawResultsFor,
  spokenLanguageOf,
  stateLabel,
  stateTone,
  militaryOf,
  memberStates,
  memberCounties,
  raceGroupOf,
  ethnicityGroupOf,
  primaryCareOf,
  NO_PCP,
  memberForYear,
  v3Extra,
  hashOf,
} from "../data";
import type { Member, MeasureCode } from "../data";
import { getVersion } from "../version";
import type { VersionId } from "../version";
import {
  AGE_RANGES,
  GENDER_V3,
  militaryOptions,
  ageLabel,
  ageParts,
  ageRangeOf,
  ethnicityV3,
  gapShort,
  genderV3,
  memberIdsOf,
  militaryV3,
  RECOMMENDED_SENTENCE,
  raceV3,
  RACE_V12,
  ETHNICITY_V12,
  tricareIdOf,
  v3GapOptions,
  V3_GAP_LABEL,
} from "../v3Data";
import {
  AGE_GROUPS,
  LABEL,
  OPEN_GAP_VALUES,
  measureOptions,
  openGapsLabel,
  MILITARY_VALUES,
  RESULT_STATES,
  SEX_VALUES,
  ageGroupFor,
} from "../sharedFilters";

const ENC_CACHE = new Map<string, ReturnType<typeof encRows>>();
const opt = (list: string[]) => list.map((v) => ({ value: v, label: v }));
const sortedSet = (xs: string[]) =>
  [...new Set(xs)].sort((a, b) => a.localeCompare(b));
const raceValues = sortedSet(members.map(raceGroupOf));
const ethnicityValues = sortedSet(members.map(ethnicityGroupOf));
const pcpValues = sortedSet(
  members.map((m) => primaryCareOf(m)?.p.name ?? NO_PCP),
);
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inDays = (n: number) =>
  new Date(DEMO_NOW.getFullYear(), DEMO_NOW.getMonth(), DEMO_NOW.getDate() + n);
/** Quick picks for the Next appointment filter, counted from the demo's today. */
export const apptPresets: DatePreset[] = [
  { label: "Next 7 days", from: iso(inDays(0)), to: iso(inDays(7)) },
  { label: "Next 14 days", from: iso(inDays(0)), to: iso(inDays(14)) },
  { label: "Later", from: iso(inDays(15)) },
  { label: "No appointment", blank: true },
];
/**
 * One name per diagnosis code, so the filter lists a code once: the longest description the data uses for it, without the notes in
 * brackets ("(problem list)", "(supplemental claim, $0)").
 */
const cleanDx = (t: string) => t.replace(/\s*\(.*\)\s*$/, "").trim();
const dxName = new Map<string, string>();
for (const m of members)
  for (const e of m.events)
    if (groupOfRecord(e) === "diagnoses") {
      const t = cleanDx(e.text);
      if (t.length > (dxName.get(e.code)?.length ?? 0)) dxName.set(e.code, t);
    }
/** "E11.9 · Type 2 diabetes without complications" for each diagnosis the member has in a year (claims and EHR problem list). */
export const diagnosesOfYear = (m: Member, year: number) =>
  sortedSet(
    memberForYear(m, year)
      .events.filter((e) => groupOfRecord(e) === "diagnoses")
      .map((e) => `${e.code} · ${dxName.get(e.code) ?? cleanDx(e.text)}`),
  );
const diagnosisValues = sortedSet(
  YEARS.flatMap((y) => members.flatMap((m) => diagnosesOfYear(m, y))),
);
/** Version 17 (Madigan POC, FR-406 / FR-407): the medications a member has on the Medications tab in a year, one name each. */
export const medicationsOfYear = (m: Member, year: number) =>
  sortedSet(medRows(memberForYear(m, year)).map((r) => r.name));
const medicationValues = sortedSet(
  YEARS.flatMap((y) => members.flatMap((m) => medicationsOfYear(m, y))),
);
/** Version 17 (Members Page filters story): the ages each measure covers, as the story lists them (age on 31 December of the measurement year). */
const MEASURE_AGE_RANGES = [
  { label: "BCS-E: ages 40-74", min: 40, max: 74 },
  { label: "CCS-E: ages 21-64", min: 21, max: 64 },
  { label: "COL-E: ages 45-75", min: 45, max: 75 },
  { label: "GSD: ages 18-75", min: 18, max: 75 },
  { label: "WCV: ages 3-21", min: 3, max: 21 },
];
/** Version 17: every county of every state, labelled with its state ("Cook County, Illinois"), for the County filter when no State is chosen. */
const ALL_COUNTY_OPTIONS = US_STATES.flatMap((st) =>
  (COUNTIES_BY_STATE[st] ?? []).map((c) => ({ value: `${c}, ${st}`, label: `${c}, ${st}` })),
).sort((a, b) => a.label.localeCompare(b.label));
/** Version 17: the Gap Name filter reads as in the Members Page filters story. */
export const GAP_NAME_OPTIONS_V17 = [
  { value: "BCS-E", label: "BCS-E - Breast Cancer Screening" },
  { value: "CCS-E", label: "CCS-E - Cervical Cancer Screening" },
  { value: "COL-E", label: "COL-E - Colorectal Cancer Screening" },
  { value: "GSD", label: "GSD - Glycemic Status Assessment for Patients With Diabetes" },
  { value: "WCV", label: "WCV - Child and Adolescent Well-Care Visits" },
];
const resultValues = sortedSet(
  measures.flatMap((x) =>
    (["Met", "Gap", "Review", "Excluded"] as const).map(
      (st) => `${x.code}: ${stateLabel[st]}`,
    ),
  ),
);

/** A member in one measurement year. A row without a year is the current year. */
export type MemberRow = Member & { year?: number };
/** One row per member per measurement year, newest year first. */
export const memberYearRows = (
  list: Member[],
  years: number[] = YEARS,
): MemberRow[] => years.flatMap((y) => list.map((m) => ({ ...m, year: y })));
export const yearOf = (r: MemberRow) => r.year ?? CURRENT_YEAR;
export const getMemberRowId = (r: MemberRow) => `${r.id}-${yearOf(r)}`;
/** A past year has final results only: no care manager work, appointments or outreach. */
const isPast = (r: MemberRow) => yearOf(r) !== CURRENT_YEAR;
export const NOT_CONTACTED = "Not contacted yet";
const dateCell = (d: Date | null, none = "–") => (d ? fmtDate(d) : none);

/**
 * The first columns of every table that lists members (Members, and the members inside a quality measure).
 * Defined once so the two tables show the same member columns, with the same names and the same hidden-by-default ones.
 * `of` finds the member in a row, so the same columns work for a plain member row or a row that wraps one.
 */
export function memberColumns<T>(
  of: (row: T) => Member,
  yearOfRow: (row: T) => number = () => CURRENT_YEAR,
): Column<T>[] {
  return [
    {
      key: "name",
      header: "Member name",
      accessor: (r) => of(r).name,
      sortable: true,
      primary: true,
      defaultPinned: true,
      render: (r) => (
        <TableLink to={`/members/${of(r).id}`}>{of(r).name}</TableLink>
      ),
    },
    {
      key: "id",
      header: "Member ID",
      accessor: (r) => of(r).id,
      sortable: true,
      nowrap: true,
      render: (r) => (
        <TableLink to={`/members/${of(r).id}`}>{of(r).id}</TableLink>
      ),
    },
    {
      key: "insurance",
      header: "Insurance number",
      help: "The number on the member's insurance card (Subscriber or Family ID in the member file). Type it in the search box or the filter to find one member. Demo values: the demo members have no such number, so it is made up.",
      accessor: (r) => memberExtras(of(r)).subscriberId,
      sortable: true,
      nowrap: true,
      hideBelow: "lg",
      filter: { type: "text" },
    },
    {
      key: "first",
      header: "First name",
      help: "The member's first name. Use it with Last name, Date of birth or Insurance number in the Filters panel to narrow the list to one person.",
      accessor: (r) => of(r).first,
      sortable: true,
      defaultHidden: true,
      hideBelow: "lg",
      filter: { type: "text" },
    },
    {
      key: "last",
      header: "Last name",
      help: "The member's last name. Use it with First name, Date of birth or Insurance number in the Filters panel to narrow the list to one person.",
      accessor: (r) => of(r).last,
      sortable: true,
      defaultHidden: true,
      hideBelow: "lg",
      filter: { type: "text" },
    },
    {
      key: "dob",
      header: "Date of birth",
      help: "The member's date of birth. Use it with the name and Member ID to be sure it is the right person.",
      accessor: (r) => of(r).dob,
      render: (r) => fmtDate(of(r).dob),
      sortable: true,
      nowrap: true,
      filter: { type: "dateRange" },
    },
    {
      key: "age",
      header: "Age",
      help: "Age on December 31 of the measurement year.",
      accessor: (r) => ageAtYearEnd(of(r).dob, yearOfRow(r)),
      sortable: true,
      align: "right",
      hideBelow: "md",
      // Slider plus From / To boxes: pick any range, not only the preset age groups.
      filter: { type: "numberRange", min: 0, max: 100 },
    },
    {
      key: "sex",
      header: "Sex",
      accessor: (r) => (of(r).gender === "female" ? "Female" : "Male"),
      sortable: true,
      hideBelow: "lg",
      filter: { type: "select", options: opt(SEX_VALUES) },
    },
    {
      key: "lang",
      header: "Spoken language",
      defaultHidden: true,
      accessor: (r) => spokenLanguageOf(of(r)),
      sortable: true,
      hideBelow: "lg",
    },
  ];
}

/**
 * What is still needed to close a gap in this measure: any one of these records. The text is kept short (two names, then "N more")
 * so a measure with many accepted tests (COL-E) does not make the row tall; the hover shows every one with its date window.
 */
export function missingEvidenceFor(code: MeasureCode, year: number) {
  const kinds = evidenceKindsFor(code, year);
  const names = kinds.map((k) => k.label.replace(" (sDNA-FIT)", ""));
  const labels =
    names.length <= 2
      ? names.join(" or ")
      : `${names[0]}, ${names[1]} or ${names.length - 2} more`;
  const windows = kinds.map((k) => `${k.label} ${k.windowText}`).join(". Or: ");
  return { labels, windows };
}

/**
 * The member facets (age group, race, ethnicity, primary care provider, state, county, military status) as columns.
 * One definition for every table that lists members or their gaps, so the same filter has the same name and values everywhere.
 */
export function memberFacets<T>(
  of: (row: T) => Member,
  yearOfRow: (row: T) => number = () => CURRENT_YEAR,
): Record<
  "ageGroup" | "race" | "ethnicity" | "pcp" | "state" | "county" | "military",
  Column<T>
> {
  return {
    ageGroup: {
      key: "ageGroup",
      header: "Age group",
      help: "Age on December 31 of the measurement year, in groups. Use it to find, for example, the 12–17 group for well-care visits.",
      accessor: (r) => ageGroupFor(ageAtYearEnd(of(r).dob, yearOfRow(r))),
      sortable: true,
      defaultHidden: true,
      filter: {
        type: "multiselect",
        ordered: true,
        options: opt(AGE_GROUPS.map((g) => g.label)),
      },
    },
    race: {
      key: "race",
      header: "Race",
      help: "The member's race, grouped, from the member file. A member with more than one race is shown as Two or more races.",
      accessor: (r) => raceGroupOf(of(r)),
      sortable: true,
      defaultHidden: true,
      hideBelow: "lg",
      filter: { type: "multiselect", options: opt(raceValues) },
    },
    ethnicity: {
      key: "ethnicity",
      header: "Ethnicity",
      help: "Hispanic or Latino, Not Hispanic or Latino, or Unknown, from the member file.",
      accessor: (r) => ethnicityGroupOf(of(r)),
      sortable: true,
      defaultHidden: true,
      hideBelow: "lg",
      filter: { type: "multiselect", options: opt(ethnicityValues) },
    },
    pcp: {
      key: "pcp",
      header: "Primary care provider",
      help: 'The member\'s primary care provider, from the provider file. Members with none on file show "No primary care provider on file".',
      accessor: (r) => primaryCareOf(of(r))?.p.name ?? NO_PCP,
      sortable: true,
      defaultHidden: true,
      hideBelow: "lg",
      filter: { type: "multiselect", options: opt(pcpValues) },
    },
    state: {
      key: "state",
      header: "State",
      help: "The state in the member's mailing address, from the member file (State column).",
      accessor: (r) => stateNameOf(of(r)),
      sortable: true,
      nowrap: true,
      hideBelow: "lg",
      // Off by default so the table stays short enough to read a row without scrolling sideways. Switch on in Columns.
      defaultHidden: true,
      filter: { type: "select", options: opt(stateOptions(memberStates)) },
    },
    county: {
      key: "county",
      header: "County",
      help: "Proposed new column of the member file. The ingestion spec has no County field yet, so it has to be added (or looked up from the Zip code). The values here are sample data.",
      accessor: (r) => countyOfMember(of(r)),
      sortable: true,
      nowrap: true,
      hideBelow: "lg",
      defaultHidden: true,
      filter: { type: "select", options: opt(countyOptions(memberCounties)) },
    },
    military: {
      key: "military",
      header: "Military status",
      help: "Proposed new column of the member file. The ingestion spec has no military status field yet, so it has to be added. The values here are sample data.",
      accessor: (r) => militaryOf(of(r)),
      sortable: true,
      nowrap: true,
      hideBelow: "lg",
      defaultHidden: true,
      filter: {
        type: "select",
        options: opt(MILITARY_VALUES),
      },
    },
  };
}

/** Columns that version 2 of the Members list no longer shows (they stay in the code and in version 1). */
const REMOVED_IN_V2 = new Set([
  "excluded",
  "first",
  "last",
  "lang",
  "ageGroup",
  "pcp",
  "state",
  "county",
  "military",
  "ageStatus",
  "closed",
  "evDate",
  "evCode",
  "appt",
  "lastContact",
  "contactResult",
  "team",
  "cm",
  "updated",
  "diagnosis",
  "results",
  "a1c",
]);
const raceSourceValues = sortedSet(members.map((m) => m.raceSource));

/** In the Columns panel of version 2, columns sit under these headings (A to Z inside each). Member name and Member ID stay first, with no heading. */
const V2_GROUP: Record<string, string> = {
  age: "Demographics",
  dob: "Demographics",
  ethnicity: "Demographics",
  ethnicitySource: "Demographics",
  sex: "Demographics",
  race: "Demographics",
  raceSource: "Demographics",
  insurance: "Demographics",
  year: "Care Gaps",
  eligible: "Care Gaps",
  openCount: "Care Gaps",
  gaps: "Care Gaps",
  found: "Care Gaps",
  missing: "Care Gaps",
  excluded: "Care Gaps",
};

/**
 * Version 2 of the Members list (Jira LPP-16069, "Member search column updates from 10/22 call", Proof Point column):
 * the same columns as version 1 with some taken out, some renamed (Subscriber ID, Gender, Gap Measures, Gap Identified Date),
 * Race and Ethnicity shown with their sources, one gap date per gap measure, and a HEDIS Measures Eligibility column.
 * Columns sit under Demographics and Care Gaps, A to Z. Diagnosis and HbA1c moved to the member page.
 */
function versionTwo(
  all: Column<MemberRow>[],
  extra: { eligible: Column<MemberRow>; found: Column<MemberRow> },
): Column<MemberRow>[] {
  const byKey = (k: string) => all.find((c) => c.key === k)!;
  const sourceCol = (
    label: string,
    key: string,
    what: string,
  ): Column<MemberRow> => ({
    key,
    header: label,
    help: `Where the member's ${what} came from, for example Health Plan Collected or the enrollment files. The member file records one source for race and ethnicity together, so the two columns match for now.`,
    accessor: (m) => m.raceSource,
    sortable: true,
    hideBelow: "lg",
    filter: { type: "multiselect", options: opt(raceSourceValues) },
  });
  const list: Column<MemberRow>[] = [];
  for (const c of all) {
    if (REMOVED_IN_V2.has(c.key) || c.key === "race" || c.key === "ethnicity")
      continue;
    if (c.key === "insurance") {
      list.push({
        ...c,
        header: "Subscriber ID",
        help: "The ID on the member's insurance card (Subscriber or Family ID in the member file). Type it in the search box or the filter to find one member. Demo values: the demo members have no such ID, so it is made up.",
      });
    } else if (c.key === "sex") {
      list.push(
        { ...c, header: "Gender" },
        { ...byKey("race"), defaultHidden: false },
        { ...byKey("ethnicity"), defaultHidden: false },
        sourceCol("Race source", "raceSource", "race"),
        sourceCol("Ethnicity source", "ethnicitySource", "ethnicity"),
      );
    } else if (c.key === "openCount") {
      list.push(
        extra.eligible,
        {
          ...c,
          filterLabel: "Open gaps",
          help: c.help?.replace("the Measure filter", "the Gap Measures filter"),
        },
      );
    } else if (c.key === "gaps") {
      list.push({
        ...c,
        header: "Gap measures",
        filterLabel: "Gap measures",
        help: c.help?.replace("The Gaps column", "This column"),
      });
    } else if (c.key === "found") {
      list.push(extra.found);
    } else {
      list.push(c);
    }
  }
  // Table order: Member name and Member ID first, then Demographics A to Z, then Care Gaps A to Z.
  const grouped = list.map((c) => ({ ...c, group: V2_GROUP[c.key] }));
  const lead = grouped.filter((c) => !c.group);
  const sortAZ = (g: string) =>
    grouped
      .filter((c) => c.group === g)
      .sort((a, b) => a.header.localeCompare(b.header));
  return [...lead, ...sortAZ("Demographics"), ...sortAZ("Care Gaps")];
}

/**
 * Every column of the member table. The Members list and the members inside a quality measure both use this,
 * so the two tables always show the same columns in the same order.
 */
export function useMemberTableColumns(
  only?: MeasureCode,
  withYear = false,
  /** Which version of the mockup to build the columns for. Version 1 is the table as it was; version 2 is the slimmer table (see src/version.tsx). */
  version: VersionId = 1,
): Column<MemberRow>[] {
  const { openOf: openOfNow, gapsOf: gapsOfNow } = useGaps();
  return useMemo<Column<MemberRow>[]>(() => {
    // Care work exists for the current year only. A past year has none, so these are empty for it.
    const openOf = (m: MemberRow): GapView[] => (isPast(m) ? [] : openOfNow(m));
    const gapsOf = (m: MemberRow): GapView[] => (isPast(m) ? [] : gapsOfNow(m));
    /** The measures still not met: the open gaps now, or at the end of a past year. */
    const gapCodes = (m: MemberRow): MeasureCode[] =>
      isPast(m)
        ? measures
            .filter(
              (x) =>
                (!only || x.code === only) &&
                rawResultsFor(m, yearOf(m))[x.code].state === "Gap",
            )
            .map((x) => x.code)
        : openOf(m).map((g) => g.def.code);
    const diagnosesOf = (m: MemberRow) => diagnosesOfYear(m, yearOf(m));
    /** "BCS-E: Met" for every measure the member is in (not for measures that do not apply to them). */
    const resultLines = (m: MemberRow) =>
      measures.flatMap((x) => {
        const st = rawResultsFor(m, yearOf(m))[x.code].state;
        return st === "Not eligible" ? [] : [`${x.code}: ${stateLabel[st]}`];
      });
    const facets = memberFacets<MemberRow>((m) => m, yearOf);
    const primary = (m: MemberRow): GapView | null => openOf(m)[0] ?? null;
    const yearColumn: Column<MemberRow> = {
      key: "year",
      header: "Measurement year",
      help: "The year the results are for. The current year is being worked now. A past year shows final results only: no care-gap work, appointments or outreach.",
      accessor: (m) => String(yearOf(m)),
      sortable: true,
      nowrap: true,
      filter: { type: "select", options: yearOptions, required: true },
    };
    const earliest = (m: MemberRow) =>
      openOf(m)
        .map((g) => g.identified)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    const nextAppt = (m: MemberRow) =>
      openOf(m)
        .map((g) => g.nextAppointment)
        .filter((d): d is Date => !!d)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    const updated = (m: MemberRow) => {
      if (isPast(m)) return null;
      const latest = gapsOf(m).map((g) => g.lastUpdated.getTime());
      return new Date(Math.max(dataRefreshedOf(m).getTime(), ...latest));
    };
    // Evidence belongs to the gaps: the record that closed each closed gap, one line per gap, in the usual measure order.
    const closedOf = (m: MemberRow): GapView[] =>
      gapsOf(m).filter(
        (g) => g.status === "Closed" && (!only || g.def.code === only),
      );
    const evidenceOf = (m: MemberRow) =>
      closedOf(m).flatMap((g) => {
        const c = g.work.closed;
        const rec = c && g.work.evidence.find((x) => x.id === c.evidenceId);
        return rec
          ? [
              {
                code: g.def.code,
                date: parseDay(rec.date),
                title:
                  rec.value !== undefined
                    ? `${evidenceNameOf(rec.kind)}: ${rec.value}%`
                    : evidenceNameOf(rec.kind),
                // The technical code goes in the small text, under the name of the test or service.
                sub: evidenceCodeOf(rec.kind) ?? "",
              },
            ]
          : [];
      });
    const latestEvidence = (m: MemberRow) =>
      evidenceOf(m)
        .map((x) => x.date)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    /** What is still needed to close each open gap: any one of these records. */
    const missingOf = (m: MemberRow) =>
      openOf(m)
        .filter((g) => !only || g.def.code === only)
        .map((g) => ({
          code: g.def.code,
          ...missingEvidenceFor(g.def.code, yearOf(m)),
        }));
    const evidenceCol = (
      key: string,
      header: string,
      line: (x: {
        code: MeasureCode;
        date: Date;
        title: string;
        sub: string;
      }) => string,
      extra: Partial<Column<MemberRow>> = {},
    ): Column<MemberRow> => ({
      key,
      header,
      accessor: (m) => evidenceOf(m).map(line),
      render: (m) => {
        const ev = evidenceOf(m);
        return ev.length === 0 ? (
          "–"
        ) : (
          <Stack spacing={0.5} alignItems="flex-start">
            {ev.map((x) => (
              <span key={x.code}>{line(x)}</span>
            ))}
          </Stack>
        );
      },
      hideBelow: "lg",
      ...extra,
    });
    const lastOutreach = (m: MemberRow) =>
      openOf(m)
        .flatMap((g) => g.work.outreach)
        .sort((a, b) => b.when.localeCompare(a.when))[0];
    const lastContact = (m: MemberRow) => {
      if (openOf(m).length === 0) return null;
      const o = lastOutreach(m);
      return o ? new Date(o.when) : null;
    };
    const contactResult = (m: MemberRow) =>
      openOf(m).length === 0
        ? null
        : (lastOutreach(m)?.result ?? NOT_CONTACTED);
    const excludedOf = (m: MemberRow) =>
      measures.filter(
        (x) => rawResultsFor(m, yearOf(m))[x.code].state === "Excluded",
      );
    // Inside one measure: how this member came out for it (Met, Not met, Excluded, Needs review).
    const resultColumn: Column<MemberRow> | null = only
      ? {
          key: "result",
          header: "Measure result",
          help: "How the member came out for this measure in the measurement year. Not met is the care gap. Needs review means the evidence is missing or conflicting, so it is not counted as a gap yet. Excluded members are not in the rate.",
          accessor: (m) => stateLabel[rawResultsFor(m, yearOf(m))[only].state],
          sortable: true,
          nowrap: true,
          render: (m) => {
            const st = rawResultsFor(m, yearOf(m))[only].state;
            return <StatusChip tone={stateTone[st]} label={stateLabel[st]} />;
          },
          filter: {
            type: "select",
            options: opt(RESULT_STATES.map((x) => stateLabel[x])),
          },
        }
      : null;
    const all: Column<MemberRow>[] = [
      ...(() => {
        const base = memberColumns<MemberRow>((m) => m, yearOf);
        const lead = [
          ...base.slice(0, 2),
          ...(withYear ? [yearColumn] : []),
          ...(resultColumn ? [resultColumn] : []),
        ];
        return [...lead, ...base.slice(2)];
      })(),
      {
        key: "openCount",
        header: "Open gaps",
        help: "How many of this member's care gaps are not closed yet. The Gaps column lists them, and Closed gaps lists the ones already closed this year. In the Filters panel, pick measures in the Measure filter first and the count then covers only those measures (2 open gaps across BCS and CCS). For a past year it counts the measures that were not met when the year ended.",
        accessor: (m) => gapCodes(m).length,
        sortable: true,
        align: "right",
        nowrap: true,
        filterLabel: LABEL.openGaps,
        // On the Members list: pick how many. Inside one measure a member has at most one open gap, so it stays yes / no.
        filterAccessor: (m, f) => {
          // With measures picked in the Measure filter, count only the open gaps in those measures.
          const picked = (f.gaps as string[] | undefined) ?? [];
          const n = gapCodes(m).filter(
            (c) => picked.length === 0 || picked.includes(c),
          ).length;
          if (only) return n > 0 ? "Has an open gap" : "No open gaps";
          return openGapsLabel(n);
        },
        filter: {
          type: "select",
          ordered: true,
          options: opt(
            only ? ["Has an open gap", "No open gaps"] : OPEN_GAP_VALUES,
          ),
        },
      },
      facets.ageGroup,
      facets.race,
      facets.ethnicity,
      facets.pcp,
      {
        key: "gaps",
        header: "Gaps",
        // In the Filters panel this is "Measure", right under Measurement year.
        filterLabel: "Measure",
        filterPinned: true,
        help: "The measures where this member has an open care gap, by the short form of the measure. Hover a short form to read the full name. The Open gaps column counts them. A gap that was closed is not listed here: see Closed gaps.",
        accessor: (m) => gapCodes(m),
        render: (m) => {
          const codes = gapCodes(m);
          return codes.length === 0 ? (
            "None"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {codes.map((c) => (
                <StatusChip
                  key={c}
                  tone="primary"
                  label={c}
                  tip={measures.find((x) => x.code === c)?.name}
                />
              ))}
            </Stack>
          );
        },
        // Inside one measure this filter makes no sense (every row is that measure), so it is left out there.
        filter: only
          ? undefined
          : {
              type: "multiselect",
              options: measureOptions,
            },
      },
      {
        key: "found",
        header: "Gap identified",
        help: "The earliest date any of this member's open gaps was found. Demo date: the spec has no such field.",
        accessor: earliest,
        render: (m) => dateCell(earliest(m)),
        sortable: true,
        nowrap: true,
        filter: { type: "dateRange" },
      },
      {
        key: "missing",
        header: "Missing evidence",
        help: "What is still needed to close each open gap: any one of the listed records. Hover the text to see the date window for each one. Members with no open gap show a dash.",
        accessor: (m) => missingOf(m).map((x) => `${x.code}: ${x.labels}`),
        render: (m) => {
          const ms = missingOf(m);
          return ms.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {ms.map((x) => (
                <span key={x.code}>
                  <b>{x.code}</b>: <Term tip={x.windows}>{x.labels}</Term>
                </span>
              ))}
            </Stack>
          );
        },
        hideBelow: "lg",
        width: 260,
      },
      {
        key: "closed",
        header: "Closed gaps",
        defaultHidden: false,
        help: "Gaps closed in the current measurement year (January 1 to December 31), with the day each was closed. A closed gap is no longer counted in Open gaps. The Evidence date and Evidence code columns show the record that closed it. A past year has no care-gap work, so it shows a dash.",
        accessor: (m) =>
          closedOf(m).map((g) => `${g.def.code}: ${fmtDay(g.work.closed!.on)}`),
        render: (m) => {
          const cs = closedOf(m);
          return cs.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {cs.map((g) => (
                <span key={g.id}>
                  <Term tip={g.def.name}>
                    <b>{g.def.code}</b>
                  </Term>
                  : {fmtDay(g.work.closed!.on)}
                </span>
              ))}
            </Stack>
          );
        },
        hideBelow: "lg",
        filterLabel: "Closed gap in measure",
        filterAccessor: (m) => closedOf(m).map((g) => g.def.code),
        filter: only
          ? undefined
          : { type: "multiselect", options: measureOptions },
      },
      {
        ...evidenceCol(
          "evDate",
          "Evidence date",
          (x) => (only ? "" : `${x.code}: `) + fmtDate(x.date),
          {
            help: "The service date of the record that closed each closed gap, one line per gap (same measures as Closed gaps). Open gaps have no evidence yet: see Missing evidence. Sorting and the date filter use the latest.",
            accessor: latestEvidence,
            sortable: true,
            nowrap: true,
            filter: { type: "dateRange" },
          },
        ),
        render: (m) => {
          const ev = evidenceOf(m);
          return ev.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {ev.map((x) => (
                <span key={x.code}>
                  {!only && (
                    <>
                      <Term tip={measures.find((d) => d.code === x.code)?.name}>
                        {x.code}
                      </Term>
                      :{" "}
                    </>
                  )}
                  {fmtDate(x.date)}
                </span>
              ))}
            </Stack>
          );
        },
      },
      {
        ...evidenceCol("evCode", "Evidence", (x) => x.title, {
          help: "The record that closed each closed gap, one line per gap: the test or service (and its result, for a lab) in larger text, with its code under it, for example Hemoglobin A1c: 7.8% and 4548-4 (LOINC). Open gaps have no evidence yet: see Missing evidence.",
        }),
        render: (m) => {
          const ev = evidenceOf(m);
          return ev.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.75} alignItems="flex-start">
              {ev.map((x) => (
                <span key={x.code}>
                  {!only && <b>{x.code}: </b>}
                  <b>{x.title}</b>
                  {x.sub && (
                    <>
                      <br />
                      <Typography
                        component="span"
                        sx={{ fontSize: ".75rem", color: "ink.500" }}
                      >
                        {x.sub}
                      </Typography>
                    </>
                  )}
                </span>
              ))}
            </Stack>
          );
        },
      },
      {
        key: "excluded",
        header: "Excluded from",
        help: "The measures this member is excluded from, because an exclusion applies (for example a colectomy for COL-E). An excluded member has no care gap for that measure.",
        accessor: (m) => excludedOf(m).map((x) => x.code),
        render: (m) => {
          const ex = excludedOf(m);
          return ex.length === 0 ? (
            "None"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {ex.map((x) => (
                <StatusChip
                  key={x.code}
                  tone="neutral"
                  label={x.code}
                  tip={x.name}
                />
              ))}
            </Stack>
          );
        },
        filter: {
          type: "multiselect",
          options: measureOptions,
        },
      },
      {
        key: "diagnosis",
        header: "Diagnosis",
        help: "The diagnoses on file for the member in the measurement year, from claims and the EHR problem list (code and name). Pick one or more in the Filters panel to find members who have any of them.",
        accessor: (m) => diagnosesOf(m),
        render: (m) => {
          const d = diagnosesOf(m);
          return d.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {d.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </Stack>
          );
        },
        defaultHidden: true,
        hideBelow: "lg",
        filter: { type: "multiselect", options: opt(diagnosisValues) },
      },
      ...(only
        ? []
        : [
            {
              key: "results",
              header: "Measure results",
              help: "How the member came out in each measure they are in: Met, Not met, Excluded or Needs review. Pick, for example, BCS-E: Met in the Filters panel to find the members who met breast cancer screening.",
              accessor: (m: MemberRow) => resultLines(m),
              render: (m: MemberRow) => {
                const l = resultLines(m);
                return l.length === 0 ? (
                  "–"
                ) : (
                  <Stack spacing={0.5} alignItems="flex-start">
                    {l.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                  </Stack>
                );
              },
              defaultHidden: true,
              hideBelow: "lg",
              filterLabel: "Measure result",
              filter: {
                type: "multiselect" as const,
                options: opt(resultValues),
              },
            } as Column<MemberRow>,
          ]),
      {
        key: "a1c",
        header: "Latest HbA1c",
        help: "The most recent final HbA1c result of the year, for members the diabetes blood sugar measure (GSD) counts. Above 9% is poor control, a clinical priority even when the test was done. No result means no final test, or a lab that sent no value.",
        accessor: (m) => latestA1c(m, yearOf(m))?.value ?? null,
        render: (m) => {
          const t = latestA1c(m, yearOf(m));
          return t && t.value !== undefined ? `${t.value}%` : "–";
        },
        sortable: true,
        align: "right",
        nowrap: true,
        defaultHidden: only !== "GSD",
        filterAccessor: (m) => a1cBandOf(m, yearOf(m)),
        filter: { type: "select", ordered: true, options: opt(a1cBands) },
      },
      {
        key: "ageStatus",
        header: "Age status",
        help: "Ages out next year: the member is at the top age of a measure in the measurement year. Just aged in: the member reached the lowest age of a measure that year. Based on age on December 31 of that year, with that year's age ranges.",
        accessor: (m) =>
          measures
            .filter((x) => !only || x.code === only)
            .flatMap((x) => {
              const a = ageStatusOf(m, x.code, yearOf(m));
              return a ? [`${x.code}: ${a.toLowerCase()}`] : [];
            }),
        render: (m) => {
          const l = measures
            .filter((x) => !only || x.code === only)
            .flatMap((x) => {
              const a = ageStatusOf(m, x.code, yearOf(m));
              return a ? [`${x.code}: ${a.toLowerCase()}`] : [];
            });
          return l.length === 0 ? (
            "–"
          ) : (
            <Stack spacing={0.5} alignItems="flex-start">
              {l.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </Stack>
          );
        },
        defaultHidden: true,
        hideBelow: "lg",
        filterAccessor: (m) =>
          measures
            .filter((x) => !only || x.code === only)
            .flatMap((x) => {
              const a = ageStatusOf(m, x.code, yearOf(m));
              return a ? [a] : [];
            }),
        filter: {
          type: "multiselect",
          options: opt(["Ages out next year", "Just aged in"]),
        },
      },
      {
        key: "appt",
        header: "Next appointment",
        help: "The soonest scheduled visit across this member's open gaps. Demo data: the spec has no appointment file.",
        accessor: nextAppt,
        render: (m) => dateCell(nextAppt(m), isPast(m) ? "–" : "None"),
        sortable: true,
        nowrap: true,
        filter: { type: "dateRange", presets: apptPresets },
      },
      {
        key: "lastContact",
        header: "Last contact",
        help: "The most recent outreach logged on any of this member's open gaps. Demo data: the contact log is made up.",
        accessor: lastContact,
        render: (m) =>
          dateCell(lastContact(m), isPast(m) ? "–" : NOT_CONTACTED),
        sortable: true,
        nowrap: true,
        filter: { type: "dateRange" },
      },
      {
        key: "contactResult",
        header: "Contact result",
        help: "What happened at the most recent contact. Not contacted yet means no outreach is logged on any of the member's open gaps, so staff will not repeat a call.",
        accessor: contactResult,
        render: (m) => contactResult(m) ?? "–",
        sortable: true,
        hideBelow: "lg",
        filter: {
          type: "multiselect",
          options: opt([NOT_CONTACTED, ...outreachResults]),
        },
      },
      {
        key: "team",
        header: "Care team",
        help: "The team that looks after this member. Demo data: the spec has no care team field.",
        accessor: (m) => careTeamOf(m).team,
        sortable: true,
        hideBelow: "lg",
        filter: { type: "multiselect", options: opt(careTeams) },
      },
      {
        key: "cm",
        header: "Care manager",
        help: "The member's primary care manager. When the member has an open gap, it is the care manager of the first open gap, in the usual measure order. Demo name: the spec has no care manager field.",
        accessor: (m) => primary(m)?.careManager ?? careTeamOf(m).manager,
        sortable: true,
        hideBelow: "lg",
        filter: { type: "multiselect", options: opt(careManagers) },
      },
      facets.state,
      facets.county,
      facets.military,
      {
        key: "updated",
        header: "Last updated",
        help: "The later of the last data refresh and the last change to a care gap. The refresh date is demo data: the spec has no per-member date.",
        accessor: updated,
        render: (m) => {
          const u = updated(m);
          return u ? fmtDay(u.toISOString()) : "–";
        },
        sortable: true,
        nowrap: true,
        hideBelow: "lg",
        filter: { type: "dateRange" },
      },
    ];
    // Version 2 only. Gap identified shows one date per open gap instead of the earliest one.
    const foundMulti: Column<MemberRow> = {
      key: "found",
      header: "Gap identified date",
      help: "The date each open care gap was found, one line per gap, with the measure it belongs to (same measures as Gap Measures). Sorting and the date filter use the earliest one. Demo dates: the spec has no such field.",
      accessor: earliest,
      render: (m) => {
        // Same order as the Gap Measures column, so each date lines up with its measure.
        const gs = openOf(m);
        return gs.length === 0 ? (
          dateCell(null)
        ) : (
          <Stack spacing={0.5} alignItems="flex-start">
            {gs.map((g) => (
              <span key={g.id}>
                <Term tip={g.def.name}>
                  <b>{g.def.code}</b>
                </Term>
                : {fmtDate(g.identified)}
              </span>
            ))}
          </Stack>
        );
      },
      sortable: true,
      nowrap: true,
      filter: { type: "dateRange" },
    };
    // Version 2 only. The measures whose eligible population (the members a measure counts) the member is in.
    const eligibleOf = (m: MemberRow) =>
      measures.filter(
        (x) =>
          (!only || x.code === only) &&
          rawResultsFor(m, yearOf(m))[x.code].state !== "Not eligible",
      );
    const eligibleCol: Column<MemberRow> = {
      key: "eligible",
      header: "HEDIS measures eligibility",
      help: "All the HEDIS measures this member is part of, by the short form of the measure. Hover a short form to read the full name. It is the same list as Members in Measure on the Quality Measures page, so a member who is excluded from a measure still shows it here. A dash means no measure counts the member.",
      accessor: (m) => eligibleOf(m).map((x) => x.code),
      render: (m) => {
        const l = eligibleOf(m);
        return l.length === 0 ? (
          "–"
        ) : (
          <Stack spacing={0.5} alignItems="flex-start">
            {l.map((x) => (
              <StatusChip
                key={x.code}
                tone="neutral"
                label={x.code}
                tip={x.name}
              />
            ))}
          </Stack>
        );
      },
      filterLabel: "HEDIS measures eligibility",
      filter: only ? undefined : { type: "multiselect", options: measureOptions },
    };

    // ---------------------------------------------------------------- Version 3 (final requirements sheet, Members Page tab)
    // Default columns: Member Name (pinned), Tricare ID, Age, Gender, Gap Name(s), # Open Gaps, Gap Identified Date.
    // Everything else the sheet lists is a hidden column the user can switch on. Filters follow the sheet's filter list.
    const versionThreeColumns = (): Column<MemberRow>[] => {
      // Version 8 follows the Jira tickets (LPP-16069) and the 10/22 call notes: info icons only where the ticket has one, no Closed Gaps,
      // Gap Closed On or Military Status columns, and HEDIS Measures Eligibility and Recommended Actions as optional columns.
      const v8 = version >= 8;
      const nameCol = all.find((c) => c.key === "name")!;
      const idCol = all.find((c) => c.key === "id")!;
      const subCol = all.find((c) => c.key === "insurance")!;
      const noWrapTwo = (items: ReactNode[], every: ReactNode) =>
        items.length <= 2 ? (
          <Stack spacing={0.5} alignItems="flex-start">
            {items}
          </Stack>
        ) : (
          <Stack spacing={0.5} alignItems="flex-start">
            {items[0]}
            <Term tip={every}>
              <span>+{items.length - 1} more</span>
            </Term>
          </Stack>
        );
      const openGapsOf = (m: MemberRow) => openOf(m);
      const closedGaps = (m: MemberRow) =>
        gapsOf(m).filter((g) => g.status === "Closed");
      const lastClosed = (m: MemberRow) =>
        closedGaps(m)
          .map((g) => new Date(g.work.closed!.on))
          .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
      const sourceCol = (
        label: string,
        key: string,
        what: string,
      ): Column<MemberRow> => ({
        key,
        header: label,
        help: `Where the member's ${what} came from, for example Health Plan Collected or the enrollment files. The member file records one source for race and ethnicity together, so the two columns match for now.`,
        accessor: (m) => m.raceSource,
        sortable: true,
        defaultHidden: true,
        group: "Demographics",
        hideBelow: "lg",
      });
      const valuesOf = (f: (m: Member) => string) =>
        sortedSet([...members, ...v3Extra].map(f));
      return [
        { ...nameCol, group: undefined },
        {
          key: "tricare",
          header: "Tricare ID",
          ...(v8
            ? {}
            : {
                help: "The member's Tricare ID. Type it in the search box to find one member. Sample data: the demo members have no such number, so it is made up.",
              }),
          accessor: (m) => tricareIdOf(m),
          sortable: true,
          nowrap: true,
          group: "IDs",
        },
        {
          key: "age",
          header: "Age",
          ...(v8
            ? {}
            : {
                help: "Age today: days under 1 month, months under 1 year, then years and months (for example 3 days, 8 months, 7 years 2 months).",
              }),
          accessor: (m) => ageParts(m.dob).days,
          render: (m) => ageLabel(m.dob),
          sortable: true,
          nowrap: true,
          group: "Demographics",
        },
        {
          key: "sex",
          filterOrder: 10,
          header: "Gender",
          accessor: (m) => genderV3(m),
          sortable: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: { type: "select", ordered: true, options: opt(GENDER_V3) },
        },
        {
          key: "gaps",
          filterOrder: 1,
          header: "Gap Name(s)",
          filterLabel: "Gap Name",
          filterPinned: true,
          help: v8
            ? "The HEDIS care gap"
            : "The care gaps this member still has open, by short form of the measure. Hover a short form to read the full name. At most two lines: when there are more, hover +N more to see them all. A gap that was closed is not listed here.",
          group: "Care Gaps",
          accessor: (m) => {
            const a = openGapsOf(m).map((g) => gapShort(g.def.code));
            return a.length ? a : null;
          },
          sortable: true,
          render: (m) => {
            const gs = openGapsOf(m);
            return gs.length === 0 ? (
              "None"
            ) : (
              noWrapTwo(
                gs.map((g) => (
                  <StatusChip
                    key={g.id}
                    tone="primary"
                    label={gapShort(g.def.code)}
                    tip={V3_GAP_LABEL[g.def.code]}
                  />
                )),
                gs.map((g) => V3_GAP_LABEL[g.def.code]).join(", "),
              )
            );
          },
          // Gap Name and Gap Status work as a pair: the member needs a gap with that name that is in that status.
          filterAccessor: (m, f) => {
            const st = (f.gapStatus as string[] | undefined) ?? [];
            return gapsOf(m)
              .filter((g) => st.length === 0 || st.includes(g.status))
              .map((g) => g.def.code);
          },
          filter: { type: "multiselect", options: v3GapOptions },
        },
        {
          key: "openCount",
          filterOrder: 11,
          header: "# Open Gaps",
          filterLabel: "# Open Gaps",
          help: v8
            ? "Number of measures whose criteria have not been met for the member"
            : "How many care gaps this member still has open. A plain count.",
          group: "Care Gaps",
          accessor: (m) => openGapsOf(m).length,
          sortable: true,
          align: "right",
          nowrap: true,
          filter: { type: "numberCompare", keepOperator: version >= 16 },
        },
        {
          key: "found",
          filterOrder: 9,
          header: "Gap Identified Date",
          help: v8
            ? "Date on which the gap was identified. Based on information used to identify the gap - e.g. claims service date if known, otherwise shows the run date when the Gaps in Care engine was last run."
            : "The date each open care gap was found, one line per gap, with the measure it belongs to. At most two lines. Sorting and the date filter use the earliest one. Demo dates: the spec has no such field.",
          group: "Care Gaps",
          accessor: earliest,
          render: (m) => {
            const gs = openGapsOf(m);
            return gs.length === 0
              ? dateCell(null)
              : noWrapTwo(
                  gs.map((g) => (
                    <span key={g.id}>
                      <Term tip={V3_GAP_LABEL[g.def.code]}>
                        <b>{gapShort(g.def.code)}</b>
                      </Term>
                      : {fmtDate(g.identified)}
                    </span>
                  )),
                  gs
                    .map(
                      (g) => `${gapShort(g.def.code)}: ${fmtDate(g.identified)}`,
                    )
                    .join(", "),
                );
          },
          sortable: true,
          nowrap: true,
          filter: { type: "dateRange" },
        },
        // ---- hidden columns the user can switch on
        // Version 4: the measures this member has already closed, in the same chip style as Gap Name(s).
        ...(version >= 4 && !v8
          ? [
              {
                key: "closedGaps",
                header: "Closed Gaps",
                help: "The care gaps this member has already closed, by short form of the measure. Hover a short form to read the full name. At most two lines: when there are more, hover +N more to see them all. The day each was closed is in Gap Closed On.",
                group: "Care Gaps",
                defaultHidden: true,
                accessor: (m: MemberRow) => {
                  const a = closedGaps(m).map((g) => gapShort(g.def.code));
                  return a.length ? a : null;
                },
                sortable: true,
                render: (m: MemberRow) => {
                  const gs = closedGaps(m);
                  return gs.length === 0 ? (
                    "None"
                  ) : (
                    noWrapTwo(
                      gs.map((g) => (
                        <StatusChip
                          key={g.id}
                          tone="primary"
                          label={gapShort(g.def.code)}
                          tip={V3_GAP_LABEL[g.def.code]}
                        />
                      )),
                      gs.map((g) => V3_GAP_LABEL[g.def.code]).join(", "),
                    )
                  );
                },
              } as Column<MemberRow>,
            ]
          : []),
        ...(v8
          ? []
          : [
        {
          key: "closedDate",
          filterOrder: 8,
          header: version >= 4 ? "Gap Closed On" : "Gap Closed Date",
          help: "The day each closed care gap was closed, one line per gap, with the measure it belongs to. At most two lines. Sorting and the date filter use the latest one.",
          group: "Care Gaps",
          defaultHidden: true,
          accessor: lastClosed,
          render: (m) => {
            const gs = closedGaps(m);
            return gs.length === 0
              ? "–"
              : noWrapTwo(
                  gs.map((g) => (
                    <span key={g.id}>
                      <Term tip={V3_GAP_LABEL[g.def.code]}>
                        <b>{gapShort(g.def.code)}</b>
                      </Term>
                      : {fmtDay(g.work.closed!.on)}
                    </span>
                  )),
                  gs
                    .map(
                      (g) =>
                        `${gapShort(g.def.code)}: ${fmtDay(g.work.closed!.on)}`,
                    )
                    .join(", "),
                );
          },
          sortable: true,
          nowrap: true,
          filter: { type: "dateRange" },
        } as Column<MemberRow>,
          ]),
        { ...idCol, defaultHidden: true, group: "IDs", nowrap: true },
        {
          ...subCol,
          header: "Subscriber ID",
          ...(v8 ? { help: "An ID that may be used by more than one family member." } : {}),
          defaultHidden: true,
          group: "IDs",
          filter: undefined,
        },
        {
          key: "genesisEhr",
          header: "Genesis EHR ID",
          help: "The member's ID in the Genesis EHR.",
          accessor: (m) => memberIdsOf(m)[3].value,
          sortable: true,
          nowrap: true,
          defaultHidden: true,
          group: "IDs",
        },
        {
          key: "dob",
          filterOrder: 6,
          header: "Date of Birth",
          help: "The member's date of birth.",
          accessor: (m) => m.dob,
          render: (m) => fmtDate(m.dob),
          sortable: true,
          nowrap: true,
          defaultHidden: true,
          group: "Demographics",
          filter: { type: "dateRange" },
        },
        {
          key: "ethnicity",
          filterOrder: 7,
          header: "Ethnicity",
          help:
            getVersion() >= 12
              ? "Hispanic or Latino, Not Hispanic or Latino, or Unknown, from the member file. Declined means the member was asked and did not answer."
              : "Hispanic or Latino, Not Hispanic or Latino, or Unknown, from the member file. None means the file has no ethnicity for the member.",
          accessor: (m) => ethnicityV3(m),
          sortable: true,
          defaultHidden: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: {
            type: "multiselect",
            options: opt(getVersion() >= 12 ? ETHNICITY_V12 : valuesOf(ethnicityV3)),
          },
        },
        sourceCol("Ethnicity Source", "ethnicitySource", "ethnicity"),
        ...(v8
          ? []
          : [
        {
          key: "military",
          filterOrder: 12,
          header: "Military Status",
          help: "Proposed new column of the member file. We likely do not have this data yet. The values here are sample data. A dash means the file says nothing.",
          accessor: (m) => militaryV3(m),
          render: (m) => militaryV3(m) ?? "–",
          sortable: true,
          nowrap: true,
          defaultHidden: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: { type: "select", ordered: true, options: opt(militaryOptions()) },
        } as Column<MemberRow>,
          ]),
        {
          key: "race",
          filterOrder: 13,
          header: "Race",
          help:
            getVersion() >= 12
              ? "The member's race, grouped, from the member file. A member with more than one race is shown as Two or more races. Unknown means the file has no race for the member. Declined means the member was asked and did not answer."
              : "The member's race, grouped, from the member file. A member with more than one race is shown as Two or more races. None means the file has no race for the member.",
          accessor: (m) => raceV3(m),
          sortable: true,
          defaultHidden: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: { type: "multiselect", options: opt(getVersion() >= 12 ? RACE_V12 : valuesOf(raceV3)) },
        },
        sourceCol("Race Source", "raceSource", "race"),
        ...(v8
          ? [
              // 10/22 call: HEDIS Measures Eligibility (every measure the member is part of) and Recommended Actions as optional columns.
              {
                ...eligibleCol,
                header: "HEDIS Measures Eligibility",
                help: undefined,
                group: "Care Gaps",
                defaultHidden: true,
                sortable: true,
              } as Column<MemberRow>,
              {
                key: "recommended",
                header: "Recommended Actions",
                help: "Actions to take to close the gap. A gap will show as Closed once evidence such as claims confirms the closure. Conducting the activity does not automatically close the gap.",
                group: "Care Gaps",
                defaultHidden: true,
                width: 300,
                accessor: (m: MemberRow) => {
                  const a = openGapsOf(m).map((g) =>
                    RECOMMENDED_SENTENCE(g.def.code, CURRENT_YEAR),
                  );
                  return a.length ? a : null;
                },
                render: (m: MemberRow) => {
                  const gs = openGapsOf(m);
                  return gs.length === 0
                    ? "–"
                    : noWrapTwo(
                        gs.map((g) => (
                          <span key={g.id}>
                            <b>{gapShort(g.def.code)}:</b>{" "}
                            {RECOMMENDED_SENTENCE(g.def.code, CURRENT_YEAR)}
                          </span>
                        )),
                        gs
                          .map(
                            (g) =>
                              `${gapShort(g.def.code)}: ${RECOMMENDED_SENTENCE(g.def.code, CURRENT_YEAR)}`,
                          )
                          .join(" "),
                      );
                },
                searchable: false,
              } as Column<MemberRow>,
            ]
          : []),
        // ---- filters with no column of their own
        {
          key: "gapStatus",
          filterOrder: 2,
          header: "Gap Status",
          filterOnly: true,
          searchable: false,
          filterPinned: true,
          accessor: (m) => gapsOf(m).map((g) => g.status),
          filterAccessor: (m, f) => {
            const names = (f.gaps as string[] | undefined) ?? [];
            return gapsOf(m)
              .filter((g) => names.length === 0 || names.includes(g.def.code))
              .map((g) => g.status);
          },
          filter: {
            type: "multiselect",
            ordered: true,
            pickOneFromAll: version >= 18,
            options: opt(["Open", "Closed"]),
          },
        },
        {
          key: "ageRange",
          filterOrder: 3,
          header: "Age Range",
          filterOnly: true,
          searchable: false,
          accessor: (m) => ageRangeOf(m.dob),
          filter: {
            type: "multiselect",
            ordered: true,
            options: opt(AGE_RANGES.map((r) => r.label)),
          },
        },
        {
          key: "ageMin",
          filterOrder: 4,
          header: "Age Min",
          filterOnly: true,
          searchable: false,
          accessor: (m) => ageParts(m.dob).months,
          filter: {
            type: "numberUnit",
            bound: "min",
            units: [
              { value: "year", label: "year", perUnit: 12 },
              { value: "month", label: "month", perUnit: 1 },
            ],
          },
        },
        {
          key: "ageMax",
          filterOrder: 5,
          header: "Age Max",
          filterOnly: true,
          searchable: false,
          accessor: (m) => ageParts(m.dob).months,
          filter: {
            type: "numberUnit",
            bound: "max",
            units: [
              { value: "year", label: "year", perUnit: 12 },
              { value: "month", label: "month", perUnit: 1 },
            ],
          },
        },
      ];
    };

    // ---------------------------------------------------------------- Version 11 (LPP-16069 as updated, Application Tables tab, Mansi's selector standard)
    // Default table: Member Name, Tricare ID, Date of Birth, Age, Sex, Military Status, Primary Care Manager, # Open Gaps, Open Gaps, Earliest Gap Due Date.
    // The array below is in table order, and the Columns panel lists the groups and the columns inside them in that same order.
    const versionElevenColumns = (base: Column<MemberRow>[]): Column<MemberRow>[] => {
      const by = (k: string) => base.find((c) => c.key === k)!;
      const allBy = (k: string) => all.find((c) => c.key === k)!;
      const dueDate = new Date(CURRENT_YEAR, 11, 31);
      // Version 17 (Madigan POC, Member List story): a member's row also lists the gaps of earlier measurement years (BCS (2025)), open or closed.
      // Only the member's current-year row exists in the list, so these come from the results of the earlier year. Empty before Version 17.
      const pastGaps = (m: MemberRow, state: "Gap" | "Met"): { code: MeasureCode; year: number }[] =>
        getVersion() >= 17 && !isPast(m)
          ? YEARS.filter((y) => y !== CURRENT_YEAR).flatMap((y) =>
              measures.filter((x) => rawResultsFor(m, y)[x.code].state === state).map((x) => ({ code: x.code, year: y })),
            )
          : [];
      const pastLine = (g: { code: MeasureCode; year: number }) => `${V3_GAP_LABEL[g.code]} (${g.year})`;
      // Version 18 (Research Version): "open" means open in the current measurement year, the same number as Analytics and the Care Gaps list.
      // A gap of an earlier year was not met when that year ended: it is listed as "Not met" and is not counted as open.
      const pastOpen = (m: MemberRow) => (getVersion() >= 18 ? [] : pastGaps(m, "Gap"));
      const openTotal = (m: MemberRow) => openOf(m).length + pastOpen(m).length;
      /** Version 17: every gap of the member, any year, with its status: the pairs the Gap Name, Gap Status and Measurement Year filters work on. */
      const gapItems = (m: MemberRow): { code: MeasureCode; status: string; year: number }[] => [
        ...gapsOf(m).map((g) => ({ code: g.def.code, status: g.status as string, year: CURRENT_YEAR })),
        // Version 18: a measure the run found met is a closed gap too (Analytics counts it), so "Closed" here is the same number as the Analytics tile.
        ...(getVersion() >= 18 && !isPast(m)
          ? measures
              .filter((x) => rawResultsFor(m, CURRENT_YEAR)[x.code].state === "Met")
              .map((x) => ({ code: x.code, status: "Closed", year: CURRENT_YEAR }))
          : []),
        ...pastGaps(m, "Gap").map((g) => ({ code: g.code, status: getVersion() >= 18 ? "Not met" : "Open", year: g.year })),
        ...pastGaps(m, "Met").map((g) => ({ code: g.code, status: "Closed", year: g.year })),
      ];
      /** The gaps that satisfy the other gap filters (name, status, year). `skip` leaves one of them out, so a filter does not look at itself. */
      const gapsFor = (m: MemberRow, f: Record<string, unknown>, skip?: "gaps" | "gapStatus" | "measurementYear") => {
        const names = skip === "gaps" ? [] : ((f.gaps as string[] | undefined) ?? []);
        const st = skip === "gapStatus" ? [] : ((f.gapStatus as string[] | undefined) ?? []);
        const ys = skip === "measurementYear" ? [] : ((f.measurementYear as string[] | undefined) ?? []);
        return gapItems(m).filter(
          (g) =>
            (names.length === 0 || names.includes(g.code)) &&
            (st.length === 0 || st.includes(g.status)) &&
            (ys.length === 0 || ys.includes(String(g.year))),
        );
      };
      /** Version 17: the filter settings every Members list filter shares. */
      const f17 = (x: Partial<Column<MemberRow>>): Partial<Column<MemberRow>> => (getVersion() >= 17 ? x : {});
      /** The open gap due first, across every measurement year: a gap of an earlier year was due on 31 December of that year. */
      const earliestGap = (m: MemberRow): { code: MeasureCode; due: Date } | null => {
        const all = [
          ...openOf(m).map((g) => ({ code: g.def.code, due: getVersion() >= 16 ? gapDueOf(g.id) : dueDate })),
          ...pastOpen(m).map((g) => ({ code: g.code, due: new Date(g.year, 11, 31) })),
        ];
        return all.length ? all.reduce((a, b) => (b.due.getTime() < a.due.getTime() ? b : a)) : null;
      };
      // Version 16: every open gap has its own due date, so the earliest one is the soonest of them.
      const earliestDue = (m: MemberRow) => {
        if (getVersion() >= 17) return earliestGap(m)?.due ?? null;
        const open = openOf(m);
        if (!open.length) return null;
        return getVersion() >= 16 ? new Date(Math.min(...open.map((g) => gapDueOf(g.id).getTime()))) : dueDate;
      };
      const sexOf = (m: MemberRow) => {
        const g = genderV3(m);
        return g === "Other" && getVersion() < 17 ? "Unknown" : g;
      };
      const pcm = (m: MemberRow) => {
        const p = pcmPerson(m);
        return p ? `${p.name} - NPI: ${p.npi}` : null;
      };
      // Version 16: Last Visit and Next Appointment come from the member's Encounters tab, so the list and the tab always agree.
      const encOf = (m: MemberRow) => {
        let r = ENC_CACHE.get(m.id);
        if (!r) {
          r = encRows(m);
          ENC_CACHE.set(m.id, r);
        }
        return r;
      };
      const lastVisit = (m: MemberRow) => {
        if (getVersion() >= 16) {
          const d = encOf(m)
            .filter((x) => x.date.getTime() <= DEMO_NOW.getTime() && ["Completed", "Arrived", "Triaged", "In Progress"].includes(x.status))
            .map((x) => x.date.getTime());
          return d.length ? new Date(Math.max(...d)) : null;
        }
        const days = m.events
          .filter((e) => e.kind === "EHR visit" && e.date.getTime() <= DEMO_NOW.getTime())
          .map((e) => e.date.getTime());
        return days.length ? new Date(Math.max(...days)) : null;
      };
      // Version 16: the label already starts with the code, so the code is not repeated ("BCS - Breast Cancer Screening (2026)").
      const gapLine = (g: GapView) =>
        getVersion() >= 16 ? `${V3_GAP_LABEL[g.def.code]} (${CURRENT_YEAR})` : `${gapShort(g.def.code)} - ${V3_GAP_LABEL[g.def.code]} (${CURRENT_YEAR})`;
      const lines = (xs: string[]) => (
        <Stack spacing={0.5} alignItems="flex-start">
          {xs.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </Stack>
      );
      const dodOf = (m: MemberRow) => String(1000000000 + (hashOf(`${m.id}-dod`) % 9000000000));
      const sample = " Sample data: the demo members have none, so it is made up.";
      const DAY_MS = 86_400_000;
      // Created On never comes before the member's birth, and Last Updated never before Created On or after today.
      const createdOfMember = (m: MemberRow) => {
        const base = new Date(2024, hashOf(`${m.id}-co`) % 12, 1 + (hashOf(`${m.id}-cd`) % 27));
        const c = base.getTime() > m.dob.getTime() ? base : new Date(m.dob.getTime() + (1 + (hashOf(`${m.id}-cd`) % 30)) * DAY_MS);
        return c.getTime() > DEMO_NOW.getTime() ? DEMO_NOW : c;
      };
      const updatedOfMember = (m: MemberRow) => {
        const c = createdOfMember(m);
        const u = new Date(2026, hashOf(`${m.id}-lu`) % 9, 1 + (hashOf(`${m.id}-ld`) % 27));
        const out = u.getTime() >= c.getTime() ? u : new Date(c.getTime() + (hashOf(`${m.id}-ld`) % 30) * DAY_MS);
        return out.getTime() > DEMO_NOW.getTime() ? DEMO_NOW : out;
      };
      const ageNowOf = (dob: Date) => {
        const before = DEMO_NOW.getMonth() < dob.getMonth() || (DEMO_NOW.getMonth() === dob.getMonth() && DEMO_NOW.getDate() < dob.getDate());
        return DEMO_NOW.getFullYear() - dob.getFullYear() - (before ? 1 : 0);
      };
      const nameCol = by("name");
      return [
        // ---- Identifiers
        {
          ...nameCol,
          group: "Identifiers",
          help: undefined,
          ...(getVersion() >= 16 ? { exportValue: (m: MemberRow) => displayName(m) } : {}),
          render: getVersion() >= 16 ? (m: MemberRow) => <TableLink to={`/members/${m.id}`}>{displayName(m)}</TableLink> : nameCol.render,
        },
        {
          key: "dodId",
          header: "DoD ID",
          help: getVersion() >= 16 ? undefined : "The member's Department of Defense ID. Kept for the demo and discussion." + sample,
          accessor: (m) => dodOf(m),
          sortable: true,
          nowrap: true,
          defaultHidden: true,
          group: "Identifiers",
        },
        // Version 16 (LPP-16069): the column is called Member ID.
        { ...by("tricare"), group: "Identifiers", help: undefined, header: getVersion() >= 16 ? "Member ID" : by("tricare").header },
        {
          ...by("genesisEhr"),
          header: "Genesis MRN",
          help: getVersion() >= 16 ? "The member's ID in the Genesis EHR" : "The member's ID in the Genesis EHR. Supplied by and unique to Madigan.",
          group: "Identifiers",
        },
        // ---- Demographics
        { ...by("dob"), defaultHidden: false, help: undefined, group: "Demographics", ...f17({ filterGroup: "Demographics", filterOrder: 1, filter: { type: "dateRange", labelled: true } }) },
        // Version 16: an exported file reads "51 years 8 months", the same as the table (not a day count), and the full name with the middle initial.
        { ...by("age"), help: undefined, group: "Demographics", ...(getVersion() >= 16 ? { exportValue: (m: MemberRow) => ageLabel(m.dob) } : {}) },
        {
          ...allBy("ageGroup"),
          header: "Age Group",
          help: getVersion() >= 16 ? undefined : "Age group, from the application's standard ranges.",
          // Version 16: the group is worked out from the age shown in the Age column, so the two never disagree.
          ...(getVersion() >= 16 ? { accessor: (m: MemberRow) => ageGroupFor(ageNowOf(m.dob)) } : {}),
          group: "Demographics",
          defaultHidden: true,
          filter: undefined,
        },
        {
          key: "sex",
          filterOrder: 10,
          // Version 16 (LPP-16069): the column is called Gender.
          header: getVersion() >= 16 ? "Gender" : "Sex",
          help: undefined,
          accessor: (m) => sexOf(m),
          sortable: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: { type: "select", ordered: true, options: opt(["Male", "Female", "Unknown"]) },
          ...f17({ filterGroup: "Demographics", filterOrder: 5, filter: { type: "select", ordered: true, options: opt(["Male", "Female", "Unknown", "Other"]) } }),
        },
        {
          key: "military",
          filterOrder: 12,
          header: "Military Status",
          help: getVersion() >= 16 ? undefined : "The member's military status, from the member file. Madigan does not send this yet, so a dash means no data.",
          accessor: (m) => militaryV3(m),
          render: (m) => militaryV3(m) ?? "–",
          sortable: true,
          nowrap: true,
          hideBelow: "lg",
          group: "Demographics",
          filter: { type: "select", ordered: true, options: opt(militaryOptions()) },
          ...f17({ filterGroup: "Demographics", filterOrder: 6 }),
        },
        { ...by("race"), defaultHidden: true, help: undefined, group: "Demographics", ...f17({ filterGroup: "Demographics", filterOrder: 7 }) },
        { ...by("ethnicity"), defaultHidden: true, help: undefined, group: "Demographics", ...f17({ filterGroup: "Demographics", filterOrder: 8 }) },
        { ...allBy("state"), filterOrder: 14, header: "State", help: getVersion() >= 16 ? "Member's state of residence" : "The state the member lives in, from the member file.", group: "Demographics", defaultHidden: true, ...f17({ filterGroup: "Demographics", filterOrder: 9, filter: { type: "select", options: opt(US_STATES) } }) },
        { ...allBy("county"), filterOrder: 15, header: "County", help: getVersion() >= 16 ? "Member's county of residence" : "The county the member lives in. Madigan does not send this yet.", group: "Demographics", defaultHidden: true,
          // Version 17: with a State chosen only that State's counties are listed, and a new State starts the County again.
          ...f17({
            filterGroup: "Demographics",
            filterOrder: 10,
            filterAccessor: (m: MemberRow) => `${countyOfMember(m)}, ${stateNameOf(m)}`,
            filter: {
              type: "select",
              ordered: true,
              options: [],
              dependsOn: "state",
              optionsFor: (f) => {
                const st = typeof f.state === "string" ? f.state : "";
                return st ? (COUNTIES_BY_STATE[st] ?? []).map((c) => ({ value: `${c}, ${st}`, label: c })) : ALL_COUNTY_OPTIONS;
              },
            },
          }),
        },
        // ---- Care Team & Engagement
        {
          key: "pcm",
          header: "Primary Care Manager",
          accessor: (m) => pcm(m),
          render: (m) => pcm(m) ?? "–",
          sortable: true,
          hideBelow: "lg",
          group: "Care Team & Engagement",
        },
        {
          key: "clinic",
          header: "Clinic",
          help: getVersion() >= 16 ? undefined : "The clinic of the member's primary care manager." + sample,
          accessor: (m) => (clinicOf(m) === "–" ? null : clinicOf(m)),
          render: (m) => clinicOf(m),
          sortable: true,
          defaultHidden: true,
          group: "Care Team & Engagement",
        },
        {
          key: "lastVisit",
          header: "Last Visit",
          help: getVersion() >= 16 ? "Date of last encounter." : "Date of the member's last encounter.",
          accessor: (m) => lastVisit(m),
          render: (m) => dateCell(lastVisit(m)),
          sortable: true,
          nowrap: true,
          defaultHidden: true,
          group: "Care Team & Engagement",
        },
        { ...allBy("appt"), header: "Next Appointment", help: getVersion() >= 16 ? "Date of next scheduled visit." : "Date of the member's next scheduled visit. Madigan does not send appointments yet.",
 group: "Care Team & Engagement", defaultHidden: true, filter: undefined },
        { ...allBy("contactResult"), key: "outreachStatus", header: "Outreach Status", help: getVersion() >= 16 ? undefined : "Needs Madigan input.", group: "Care Team & Engagement", defaultHidden: true, filter: undefined },
        { ...allBy("lastContact"), key: "lastOutreach", header: "Last Outreach", help: getVersion() >= 16 ? undefined : "Needs Madigan input.", group: "Care Team & Engagement", defaultHidden: true, filter: undefined },
        // ---- Care Gaps
        {
          ...by("openCount"),
          help: "Number of measures whose criteria have not been met for the member",
          // Version 17: the count includes the open gaps of earlier measurement years. The filter is "At Least" and "At Most" and follows the Measurement Year filter.
          ...(getVersion() >= 17 ? { accessor: openTotal } : {}),
          ...f17({
            filterGroup: "Care Gaps",
            filterOrder: 1,
            filterLabel: "# Open Gaps",
            filterAccessor: (m: MemberRow, f) =>
              gapsFor(m, f, "gaps").filter((g) => g.status === "Open").length,
            filter: { type: "numberRange", labels: { from: "At Least", to: "At Most" } },
          }),
          // Version 16 (LPP-16069): the number opens the member's Care Gaps tab.
          render:
            getVersion() >= 16
              ? (m: MemberRow) => {
                  const n = openTotal(m);
                  return n > 0 ? <TableLink to={`/members/${m.id}`}>{n}</TableLink> : n;
                }
              : undefined,
        },
        {
          ...by("gaps"),
          header: "Open Gaps",
          filterLabel: getVersion() >= 17 ? "Gap Name" : "Open Gap Name",
          help: "The HEDIS care gap and Measurement Year",
          // Version 12 (Application Tables): the default table has no gap name or due date column; they stay in the Columns panel.
          defaultHidden: getVersion() >= 12,
          // Version 16 (LPP-16069): the Care Gaps group has # Open Gaps, Open Gap (Measurement Year) and Closed Gap (Measurement Year); this column stays only as the Open Gap Name filter.
          ...(getVersion() >= 16 ? { filterOnly: true, group: undefined } : {}),
          // Version 17: the name filter also finds the gaps of earlier measurement years (open ones as Open, closed ones as Closed).
          ...f17({
            filterGroup: "Care Gaps",
            filterOrder: 2,
            filterPinned: false,
            filterAccessor: (m: MemberRow, f) => gapsFor(m, f, "gaps").map((g) => g.code),
            filter: { type: "multiselect", ordered: true, options: GAP_NAME_OPTIONS_V17 },
          }),
        },
        {
          key: "openGapMY",
          header: "Open Gap (Measurement Year)",
          help: "The HEDIS care gap and Measurement Year",
          group: "Care Gaps",
          defaultHidden: true,
          accessor: (m) => {
            const a = [...openOf(m).map(gapLine), ...pastOpen(m).map(pastLine)];
            return a.length ? a : null;
          },
          render: (m) => {
            const a = [...openOf(m).map(gapLine), ...pastOpen(m).map(pastLine)];
            return a.length ? lines(a) : "None";
          },
          searchable: false,
        },
        {
          key: "closedGapMY",
          filterOrder: 2.5,
          header: "Closed Gap (Measurement Year)",
          filterLabel: "Closed Gap Name",
          help: "The HEDIS care gap and Measurement Year",
          group: "Care Gaps",
          defaultHidden: true,
          accessor: (m) => {
            const a = [...gapsOf(m).filter((g) => g.status === "Closed").map(gapLine), ...pastGaps(m, "Met").map(pastLine)];
            return a.length ? a : null;
          },
          render: (m) => {
            const a = [...gapsOf(m).filter((g) => g.status === "Closed").map(gapLine), ...pastGaps(m, "Met").map(pastLine)];
            return a.length ? lines(a) : "None";
          },
          filterAccessor: (m) => [
            ...gapsOf(m).filter((g) => g.status === "Closed").map((g) => g.def.code),
            ...pastGaps(m, "Met").map((g) => g.code),
          ],
          filter: { type: "multiselect", options: v3GapOptions },
          ...f17({ filter: undefined }),
          searchable: false,
        },
        // Version 16 (SevidaLite count ticket): the closed count, one per measure, the same rule as the Closed Gap Name filter.
        ...(getVersion() >= 16
          ? [
              {
                key: "closedCount",
                filterOrder: 2.6,
                header: "# Closed Gaps",
                filterLabel: "# Closed Gaps",
                help: getVersion() >= 17 ? undefined : "Number of measures whose criteria have been met for the member",
                group: "Care Gaps",
                defaultHidden: true,
                accessor: (m: MemberRow) =>
                  isPast(m)
                    ? 0
                    : new Set(gapsOf(m).filter((g) => g.status === "Closed").map((g) => g.def.code)).size +
                      pastGaps(m, "Met").length +
                      // Version 18: the measures the run found met count as closed gaps too.
                      (getVersion() >= 18 ? measures.filter((x) => rawResultsFor(m, CURRENT_YEAR)[x.code].state === "Met").length : 0),
                sortable: true,
                align: "right" as const,
                nowrap: true,
                filter: { type: "numberCompare" as const, keepOperator: version >= 16 },
                ...f17({ filter: undefined }),
              } as Column<MemberRow>,
            ]
          : []),
        {
          key: "earliestDue",
          filterOrder: 9,
          header: "Earliest Gap Due Date",
          help: "Date on which the next recommended action is due to close an open gap. For members with multiple gaps, the earliest date is given.",
          group: "Care Gaps",
          defaultHidden: getVersion() >= 12 ? true : undefined,
          accessor: (m) => earliestDue(m),
          render: (m) => dateCell(earliestDue(m)),
          sortable: true,
          nowrap: true,
          searchable: false,
          filter: { type: "dateRange" },
          ...f17({ filter: undefined }),
        },
        {
          key: "recommendedAction",
          header: "Recommended Action",
          help: getVersion() >= 17 ? "Recommendation on next steps to close the earliest Gap Due." : "Recommendation on next steps to close the earliest gap due.",
          group: "Care Gaps",
          defaultHidden: true,
          width: 300,
          accessor: (m) => {
            if (getVersion() >= 17) {
              const e = earliestGap(m);
              return e ? RECOMMENDED_SENTENCE(e.code, CURRENT_YEAR) : null;
            }
            const g = openOf(m)[0];
            return g ? RECOMMENDED_SENTENCE(g.def.code, CURRENT_YEAR) : null;
          },
          render: (m) => {
            if (getVersion() >= 17) {
              const e = earliestGap(m);
              return e ? RECOMMENDED_SENTENCE(e.code, CURRENT_YEAR) : "–";
            }
            const g = openOf(m)[0];
            return g ? RECOMMENDED_SENTENCE(g.def.code, CURRENT_YEAR) : "–";
          },
          searchable: false,
        },
        // ---- Records (Version 16, LPP-16069: hidden by default)
        ...(getVersion() >= 16
          ? [
              {
                key: "createdOn",
                header: "Created On",
                help: getVersion() >= 17 ? undefined : "Date the member record was created.",
                group: "Records",
                defaultHidden: true,
                sortable: true,
                nowrap: true,
                searchable: false,
                accessor: (m: MemberRow) => createdOfMember(m),
                render: (m: MemberRow) => dateCell(createdOfMember(m)),
              } as Column<MemberRow>,
              {
                key: "createdBy",
                header: "Created By",
                help: getVersion() >= 17 ? undefined : "Who or what created the member record.",
                group: "Records",
                defaultHidden: true,
                sortable: true,
                searchable: false,
                accessor: () => "System (Madigan eligibility file)",
              } as Column<MemberRow>,
              {
                key: "lastUpdated",
                header: "Last Updated",
                help: getVersion() >= 17 ? undefined : "Date the member record last changed.",
                group: "Records",
                defaultHidden: true,
                sortable: true,
                nowrap: true,
                searchable: false,
                accessor: (m: MemberRow) => updatedOfMember(m),
                render: (m: MemberRow) => dateCell(updatedOfMember(m)),
              } as Column<MemberRow>,
            ]
          : []),
        // ---- Clinical (Version 17, Madigan POC FR-406 / FR-407): filters in the Filters panel only. They are not columns, so the Columns panel keeps its five groups.
        ...(getVersion() >= 17
          ? [
              {
                key: "diagnosis",
                filterOrder: 1,
                filterGroup: "Clinical",
                filterOnly: true,
                header: "Diagnosis",
                help: "Diagnoses on file for the member in the measurement year, from claims and the EHR problem list (code and name). Pick one or more to find members who have any of them.",
                defaultHidden: true,
                accessor: (m: MemberRow) => diagnosesOfYear(m, yearOf(m)),
                render: (m: MemberRow) => {
                  const d = diagnosesOfYear(m, yearOf(m));
                  return d.length === 0 ? "–" : lines(d);
                },
                filter: { type: "multiselect" as const, options: opt(diagnosisValues) },
              } as Column<MemberRow>,
              {
                key: "medication",
                filterOrder: 2,
                filterGroup: "Clinical",
                filterOnly: true,
                header: "Medication",
                help: "Medications on file for the member in the measurement year, from pharmacy claims. Pick one or more to find members who have any of them.",
                defaultHidden: true,
                accessor: (m: MemberRow) => medicationsOfYear(m, yearOf(m)),
                render: (m: MemberRow) => {
                  const d = medicationsOfYear(m, yearOf(m));
                  return d.length === 0 ? "–" : lines(d);
                },
                filter: { type: "multiselect" as const, options: opt(medicationValues) },
              } as Column<MemberRow>,
              {
                key: "a1c",
                filterOrder: 3,
                filterGroup: "Clinical",
                filterOnly: true,
                header: "Latest HbA1c",
                filterLabel: "Latest HbA1c band",
                help: "Most recent final HbA1c result of the year. Above 9% is poor control. No result means no final test, or a lab that sent no value.",
                defaultHidden: true,
                accessor: (m: MemberRow) => latestA1c(m, yearOf(m))?.value ?? null,
                render: (m: MemberRow) => {
                  const t = latestA1c(m, yearOf(m));
                  return t && t.value !== undefined ? `${t.value}%` : "–";
                },
                sortable: true,
                align: "right" as const,
                nowrap: true,
                filterAccessor: (m: MemberRow) => a1cBandOf(m, yearOf(m)),
                filter: { type: "select" as const, ordered: true, options: opt(a1cBands) },
              } as Column<MemberRow>,
            ]
          : []),
        // ---- filters with no column of their own
        // Version 17 (Search story): the search reads the name as it is shown ("Jane M Doe"), not only "Jane Doe".
        ...(getVersion() >= 17
          ? [{ key: "nameSearch", header: "Member Name", filterOnly: true, accessor: (m: MemberRow) => displayName(m) } as Column<MemberRow>]
          : []),
        ...(getVersion() >= 17
          ? [
              // ---- Version 17 (Members Page filters story): Age, Measurement Year, Gap Status and the two gap dates, filters only.
              {
                ...by("ageRange"),
                filterGroup: "Demographics",
                filterOrder: 2,
                filterLabel: "Age",
                // A member can be in the standard range and in several measure ranges at once: the filter finds any chosen one.
                accessor: (m: MemberRow) => [
                  ageRangeOf(m.dob),
                  ...MEASURE_AGE_RANGES.filter((r) => {
                    const a = ageAtYearEnd(m.dob, CURRENT_YEAR);
                    return a >= r.min && a <= r.max;
                  }).map((r) => r.label),
                ],
                filter: {
                  type: "multiselect",
                  ordered: true,
                  allLabel: "All Age Ranges",
                  options: opt([...AGE_RANGES.map((r) => r.label), ...MEASURE_AGE_RANGES.map((r) => r.label)]),
                },
              } as Column<MemberRow>,
              { ...by("ageMin"), filterGroup: "Demographics", filterOrder: 3, filterLabel: "Minimum age" } as Column<MemberRow>,
              { ...by("ageMax"), filterGroup: "Demographics", filterOrder: 4, filterLabel: "Maximum age (optional)" } as Column<MemberRow>,
              {
                key: "measurementYear",
                header: "Measurement Year",
                filterOnly: true,
                searchable: false,
                filterGroup: "Care Gaps",
                filterOrder: 3,
                accessor: (m: MemberRow) => gapItems(m).map((g) => String(g.year)),
                filterAccessor: (m: MemberRow, f) => gapsFor(m, f, "measurementYear").map((g) => String(g.year)),
                filter: { type: "multiselect", ordered: true, options: opt(["2025", "2026"]) },
              } as Column<MemberRow>,
              {
                ...by("gapStatus"),
                filterGroup: "Care Gaps",
                filterOrder: 4,
                filterPinned: false,
                accessor: (m: MemberRow) => gapItems(m).map((g) => g.status),
                filterAccessor: (m: MemberRow, f) => gapsFor(m, f, "gapStatus").map((g) => g.status),
              } as Column<MemberRow>,
              {
                key: "gapIdentified",
                header: "Gap Identified Date",
                filterOnly: true,
                searchable: false,
                filterGroup: "Care Gaps",
                filterOrder: 5,
                // The earliest date a matching open gap was identified. Gaps of earlier measurement years have no such date in the sample data.
                accessor: (m: MemberRow) =>
                  openOf(m)
                    .map((g) => g.identified)
                    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null,
                filterAccessor: (m: MemberRow, f) => {
                  const keep = gapsFor(m, f, "measurementYear").filter((g) => g.year === CURRENT_YEAR && g.status === "Open").map((g) => g.code);
                  const ys = (f.measurementYear as string[] | undefined) ?? [];
                  if (ys.length > 0 && !ys.includes(String(CURRENT_YEAR))) return null;
                  return (
                    openOf(m)
                      .filter((g) => keep.includes(g.def.code))
                      .map((g) => g.identified)
                      .sort((a, b) => a.getTime() - b.getTime())[0] ?? null
                  );
                },
                filter: { type: "dateRange", labelled: true },
              } as Column<MemberRow>,
              {
                key: "gapClosedDate",
                header: "Gap Closed Date",
                filterOnly: true,
                searchable: false,
                filterGroup: "Care Gaps",
                filterOrder: 6,
                // The latest date a matching closed gap was closed. Gaps of earlier measurement years have no such date in the sample data.
                accessor: (m: MemberRow) =>
                  gapsOf(m)
                    .filter((g) => g.status === "Closed" && g.work.closed)
                    .map((g) => new Date(g.work.closed!.on))
                    .sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
                filterAccessor: (m: MemberRow, f) => {
                  const ys = (f.measurementYear as string[] | undefined) ?? [];
                  if (ys.length > 0 && !ys.includes(String(CURRENT_YEAR))) return null;
                  const keep = gapsFor(m, f, "measurementYear").filter((g) => g.year === CURRENT_YEAR && g.status === "Closed").map((g) => g.code);
                  return (
                    gapsOf(m)
                      .filter((g) => g.status === "Closed" && g.work.closed && keep.includes(g.def.code))
                      .map((g) => new Date(g.work.closed!.on))
                      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null
                  );
                },
                filter: { type: "dateRange", labelled: true },
              } as Column<MemberRow>,
            ]
          : [by("gapStatus"), by("ageRange"), by("ageMin"), by("ageMax")]),
      ];
    };

    const final =
      version >= 11 && !only
        ? versionElevenColumns(versionThreeColumns())
        : version >= 3 && !only
        ? versionThreeColumns()
        : version === 2
        ? versionTwo(all, { eligible: eligibleCol, found: foundMulti })
        : all;
    // The search box looks at the member's name, Member ID and insurance number only (Version 17 also reads the name as shown, with the middle initial). Without this a name such as "Paul" also found members whose care manager is Paul.
    return final.map((c) => ({
      ...c,
      searchable:
        version >= 3
          ? c.key === "name" || c.key === "tricare" || (version >= 17 && c.key === "nameSearch")
          : c.key === "name" || c.key === "id" || c.key === "insurance",
    }));
  }, [openOfNow, gapsOfNow, only, withYear, version]);
}
