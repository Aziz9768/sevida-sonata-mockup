/**
 * Version 3 helpers: values the final requirements sheet asks for that the demo data did not have
 * (Tricare ID, Age as days / months / years + months, Gender Other and Unknown, the nine Military Status values, "None" for
 * no race or ethnicity). They are made up per member, the same every time. Versions 1 and 2 never call these.
 */
import { DEMO_NOW, hashOf, ethnicityGroupOf, raceGroupOf } from "./data";
import type { Member, MeasureCode } from "./data";
import { getVersion } from "./version";
import { cityOf, stateCodeOf, zipOf } from "./v16Data";

/** The gap names as the sheet writes them (Navigation Menu and Members Page tabs). */

export const V3_GAP_LABEL: Record<MeasureCode, string> = {
  "BCS-E": "BCS - Breast Cancer Screening",
  "CCS-E": "CCS - Cervical Cancer Screening",
  "COL-E": "COL - Colorectal Cancer Screening",
  // The sheet writes a dot here; the Jira tickets (LPP-16069) write a hyphen like the other three. Version 8 follows the tickets.
  get GSD() {
    return `GSD ${getVersion() >= 8 ? "-" : "·"} Glycemic Status Assessment for Patients With Diabetes`;
  },
  get WCV() {
    return `WCV ${getVersion() >= 8 ? "-" : "·"} Child and Adolescent Well-Care Visits`;
  },
};
/** Version 16 (Care Gaps tickets): on the Care Gaps screens the WCV gap name is "WCV - Well Child Visit" (the tab hover keeps the full HEDIS name). */
export const cgLabel = (code: string): string =>
  getVersion() >= 16 && code === "WCV" ? "WCV - Well Child Visit" : V3_GAP_LABEL[code as MeasureCode];
export const cgGapOptions = (Object.keys(V3_GAP_LABEL) as MeasureCode[]).map((c) => ({
  value: c,
  get label() {
    return cgLabel(c);
  },
}));
/** BCS-E is written BCS in the sheet. */
export const gapShort = (code: string) => code.replace(/-E$/, "");
export const v3GapOptions = (Object.keys(V3_GAP_LABEL) as MeasureCode[]).map(
  (c) => ({
    value: c,
    get label() {
      return V3_GAP_LABEL[c];
    },
  }),
);

/** 11 digits, like a DoD benefits number. Sample data. */
export const tricareIdOf = (m: Member) =>
  String(10000000000 + (hashOf(`${m.id}-tricare`) % 80000000000));

/** Every ID a member can have. Tricare ID and Member ID show in the header, the rest open in the "See more IDs" pop-up. Sample data: only Member ID is real, the others are made up the same way every time. */
export interface MemberId {
  type: string;
  value: string;
  source: string;
}
export const memberIdsOf = (m: Member): MemberId[] => {
  const h = hashOf(m.id);
  return [
    { type: "Tricare ID", value: tricareIdOf(m), source: "Tricare enrollment file" },
    { type: "Member ID", value: m.id, source: "Sevida" },
    { type: "Subscriber ID", value: `SUB-${100000 + (h % 900000)}`, source: "Member file (insurance card)" },
    { type: "Genesis EHR ID", value: `EHR-${1000000 + (hashOf(`${m.id}-ehr`) % 9000000)}`, source: "Genesis EHR" },
  ];
};

const GENDER_OVERRIDE: Record<string, "Other" | "Unknown"> = {
  M1010: "Other",
  M1060: "Other",
  M1011: "Unknown",
  M1303: "Unknown",
};
export const GENDER_V3 = ["Male", "Female", "Other", "Unknown"];
/** Version 13, sample data: about one member in 25 has no sex on file, so the Gaps By Sex chart has an Unknown bar. Only the label changes: nobody is added or removed. */
const unknownV12 = (m: Member) => getVersion() >= 13 && hashOf(`${m.id}-sexunk`) % 25 === 0;
export const genderV3 = (m: Member) =>
  GENDER_OVERRIDE[m.id] ?? (unknownV12(m) ? "Unknown" : m.gender === "female" ? "Female" : "Male");

export const MILITARY_V3 = [
  "Active Duty",
  "Active Duty Family Member",
  "Guard/Reserve - Active",
  "Guard/Reserve Family Member",
  "Guard/Reserve - Inactive",
  "Retiree",
  "Retiree Family Member",
  "Survivor",
  "Other",
];
/** Members the file says nothing about show a dash. A few get each of the nine values so every filter choice finds someone. */
/** Every TRICARE member has a military status. Active and retired members come from the data; the rest are spread over the nine values, with family members for children. */
/** Version 8: the five values of LPP-16144 / LPP-16069, written as the tickets write them. */
export const MILITARY_V8 = [
  "Active Duty (AD)",
  "Full-Time National Guard Duty (FTNGD)",
  "Selected Reserve (SELRES)",
  "Individual Ready Reserve (IRR)",
  "Retired",
];
/** The Military Status choices of the version being shown. */
export const militaryOptions = () => (getVersion() >= 8 ? MILITARY_V8 : MILITARY_V3);
export const militaryV3 = (m: Member, year = DEMO_NOW.getFullYear()): string => {
  // Version 16 (LPP-16069): a status that fits the member's age. Children and many spouses are family members with no status of their own ("–");
  // nobody under 18 serves, and retirement comes after 20 years of service.
  if (getVersion() >= 16) {
    const before = DEMO_NOW.getMonth() < m.dob.getMonth() || (DEMO_NOW.getMonth() === m.dob.getMonth() && DEMO_NOW.getDate() < m.dob.getDate());
    const age = DEMO_NOW.getFullYear() - m.dob.getFullYear() - (before ? 1 : 0);
    const r = hashOf(`${m.id}-mil`) % 100;
    if (age < 18) return "–";
    if (m.military === "Active" && age <= 60) return MILITARY_V8[0];
    if (m.military === "Retired" && age >= 38) return MILITARY_V8[4];
    if (age < 38) return r < 50 ? MILITARY_V8[0] : r < 68 ? MILITARY_V8[2] : r < 78 ? MILITARY_V8[1] : r < 82 ? MILITARY_V8[3] : "–";
    if (age < 60) return r < 20 ? MILITARY_V8[0] : r < 28 ? MILITARY_V8[2] : r < 33 ? MILITARY_V8[1] : r < 38 ? MILITARY_V8[3] : r < 78 ? MILITARY_V8[4] : "–";
    return r < 75 ? MILITARY_V8[4] : "–";
  }
  if (getVersion() >= 8) {
    if (m.military === "Active") return MILITARY_V8[0];
    if (m.military === "Retired") return MILITARY_V8[4];
    return MILITARY_V8[(hashOf(`${m.id}-mil`) >>> 4) % MILITARY_V8.length];
  }
  if (m.military === "Active") return "Active Duty";
  if (m.military === "Retired") return "Retiree";
  const h = hashOf(`${m.id}-mil`);
  const age = year - m.dob.getFullYear();
  const pool =
    age < 18
      ? ["Active Duty Family Member", "Retiree Family Member", "Guard/Reserve Family Member", "Survivor"]
      : [
          "Active Duty Family Member",
          "Retiree Family Member",
          "Retiree",
          "Guard/Reserve - Active",
          "Guard/Reserve - Inactive",
          "Guard/Reserve Family Member",
          "Active Duty",
          "Survivor",
          "Other",
        ];
  return pool[(h >>> 4) % pool.length];
};

export const NONE = "None";
/** Version 12 (Balsamiq board): Race and Ethnicity use the FHIR values plus Unknown and Declined, and never "None". */
export const RACE_V12 = [
  "American Indian or Alaska Native",
  "Asian",
  "Black or African American",
  "Native Hawaiian or Other Pacific Islander",
  "White",
  "Other race",
  "Two or more races",
  "Unknown",
  "Declined",
];
export const ETHNICITY_V12 = ["Hispanic or Latino", "Not Hispanic or Latino", "Unknown", "Declined"];
const raceV12 = (m: Member) => {
  if (m.raceCodes.length === 0) return "Unknown";
  const g = raceGroupOf(m);
  return g === "Unknown" && m.raceCodes.includes("ASKU") ? "Declined" : (g ?? "Unknown");
};
const ethnicityV12 = (m: Member) => (m.ethnicityCode === "ASKU" ? "Declined" : ethnicityGroupOf(m));
export const raceV3 = (m: Member) =>
  getVersion() >= 12 ? raceV12(m) : m.raceCodes.length === 0 ? NONE : (raceGroupOf(m) ?? NONE);
export const ethnicityV3 = (m: Member) =>
  getVersion() >= 12 ? ethnicityV12(m) : m.ethnicityCode === "" ? NONE : ethnicityGroupOf(m);


/* ------------------------------------------------------------------ member header (sheet wireframe, Member Details Page tab) */

const POSTINGS = [
  "Joint Base Lewis-McChord, WA",
  "Fort Liberty, NC",
  "Naval Station Norfolk, VA",
  "Travis Air Force Base, CA",
  "Fort Cavazos, TX",
];
const MARITAL = ["Married", "Single", "Divorced", "Widowed"];
const fmtPhone = (p: string) =>
  /^\d{10}$/.test(p) ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : p;
/**
 * Values the header's expanded block shows that the demo data does not have (mailing address, current posting location, email,
 * marital status). Made up per member, the same every time. Residential address and phone are the demo's own.
 */
export const sampleProfileOf = (m: Member) => {
  const h = hashOf(`${m.id}-profile`);
  const residential = `${m.street}, ${cityOf(m)}, ${stateCodeOf(m)} ${zipOf(m)}`;
  const adult = DEMO_NOW.getFullYear() - m.dob.getFullYear() >= 18;
  const military = militaryV3(m);
  return {
    residential,
    mailing:
      h % 4 === 0
        ? `PO Box ${1000 + (h % 8000)}, ${cityOf(m)}, ${stateCodeOf(m)} ${zipOf(m)}`
        : residential,
    posting: /Active Duty|Guard\/Reserve - Active|Full-Time National Guard/.test(military)
      ? POSTINGS[h % POSTINGS.length]
      : "–",
    phone: fmtPhone(m.phone),
    email: `${m.first}.${m.last}@example.com`.toLowerCase().replace(/[^a-z0-9.@]/g, ""),
    marital: adult ? MARITAL[(h >>> 3) % MARITAL.length] : "Single",
  };
};

/* ------------------------------------------------------------------ age */

/** Whole months and days between a date of birth and the demo's today. */
export function ageParts(dob: Date, now: Date = DEMO_NOW) {
  let months =
    (now.getFullYear() - dob.getFullYear()) * 12 +
    (now.getMonth() - dob.getMonth());
  if (now.getDate() < dob.getDate()) months--;
  const days = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(dob.getFullYear(), dob.getMonth(), dob.getDate())) /
      86400000,
  );
  return { days, months, years: Math.floor(months / 12) };
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** Days under 1 month, months under 1 year, years + months from then on ("3 days", "8 months", "7 years 2 months"). */
export function ageLabel(dob: Date, now: Date = DEMO_NOW): string {
  const { days, months, years } = ageParts(dob, now);
  if (months < 1) return plural(days, "day");
  if (months < 12) return plural(months, "month");
  const rest = months % 12;
  return rest === 0
    ? plural(years, "year")
    : `${plural(years, "year")} ${plural(rest, "month")}`;
}

/** The fixed age ranges of the Age Range filter. The first one is 0 to 28 days; each next one starts where the one before ends. */
export const AGE_RANGES: {
  label: string;
  test: (p: ReturnType<typeof ageParts>) => boolean;
}[] = [
  { label: "Neonate / Newborn (0-28 days)", test: (p) => p.days <= 28 },
  {
    // Version 7: the ranges do not overlap (Infant ends at 11 months, Toddler is 1 to 2 years, Preschool starts at 3).
    get label() {
      return getVersion() >= 7 ? "Infant (1-11 months)" : "Infant (1-12 months)";
    },
    test: (p) => p.days > 28 && p.months < 12,
  },
  {
    get label() {
      return getVersion() >= 7 ? "Toddler (1-2 years)" : "Toddler (1-3 years)";
    },
    test: (p) => p.years >= 1 && p.years < 3,
  },
  { label: "Preschool (3-5 years)", test: (p) => p.years >= 3 && p.years < 6 },
  {
    label: "School-age child (6-12 years)",
    test: (p) => p.years >= 6 && p.years < 13,
  },
  { label: "Adolescent (13-17 years)", test: (p) => p.years >= 13 && p.years < 18 },
  { label: "Young adult (18-39 years)", test: (p) => p.years >= 18 && p.years < 40 },
  {
    label: "Middle-aged adult (40-64 years)",
    test: (p) => p.years >= 40 && p.years < 65,
  },
  { label: "Older adult (65+ years)", test: (p) => p.years >= 65 },
];
/** Version 7: the whole years each age range covers, so a measure can list only the ranges that apply to it. */
const AGE_RANGE_YEARS: [number, number][] = [
  [0, 0], [0, 0], [1, 2], [3, 5], [6, 12], [13, 17], [18, 39], [40, 64], [65, 200],
];
/** The labels of the age ranges that overlap ages lo to hi. */
export const ageRangesBetween = (lo: number, hi: number) =>
  AGE_RANGES.filter((_, i) => AGE_RANGE_YEARS[i][1] >= lo && AGE_RANGE_YEARS[i][0] <= hi).map((r) => r.label);
export const ageRangeOf = (dob: Date, now: Date = DEMO_NOW) => {
  const p = ageParts(dob, now);
  return AGE_RANGES.find((r) => r.test(p))?.label ?? "";
};

/** The Missing Evidence column of version 3: two or three words per gap (the hover still lists every accepted record). */
export const MISSING_SHORT: Record<MeasureCode, string> = {
  "BCS-E": "Mammogram",
  "CCS-E": "Cervical cytology",
  "COL-E": "Colorectal screening",
  GSD: "HbA1c result",
  WCV: "Well-care visit",
};

/** Version 8 (LPP-16144): the Recommended Actions text is a sentence written by the AI, not a short label. Open gaps only. */
export const RECOMMENDED_SENTENCE = (code: MeasureCode, year: number): string =>
  getVersion() >= 16
    ? ({
        "BCS-E": "Schedule a mammogram before the due date.",
        "CCS-E": "Schedule a cervical cancer screening (cervical cytology) before the due date.",
        "COL-E": "Schedule a colonoscopy, or send a stool-based screening test kit, before the due date.",
        GSD: "Order an HbA1c test and record the result before the due date.",
        WCV: "Schedule a well-care visit with a primary care provider before the due date.",
      })[code]
    : ({
    "BCS-E": `Schedule a mammogram before Dec 31, ${year}.`,
    "CCS-E": `Schedule a cervical cancer screening (cervical cytology) before Dec 31, ${year}.`,
    "COL-E": `Schedule a colonoscopy, or send a stool-based screening test kit, before Dec 31, ${year}.`,
    GSD: `Order an HbA1c test and record the result before Dec 31, ${year}.`,
    WCV: `Schedule a well-care visit with a primary care provider before Dec 31, ${year}.`,
  })[code];

/** "Who is Considered" and "What is Left to Close the Gap" on the Care Gap page, as the sheet words them (typos fixed). GSD is blank in the sheet. */
export const V3_WHO: Record<MeasureCode, string> = {
  get "BCS-E"() {
    return `Females aged ${getVersion() >= 15 ? 40 : getVersion() >= 7 ? 42 : 52}–74 years who were recommended for a breast cancer screening.`;
  },
  get "CCS-E"() {
    return `Females aged ${getVersion() >= 15 ? 21 : 24}–64 years who were recommended for a routine cervical cancer screening.`;
  },
  get "COL-E"() {
    return `Members aged ${getVersion() >= 15 ? 45 : 46}–75 years.`;
  },
  GSD: "",
  WCV: "Members aged 3–21 years that had no more than one gap of up to 45 days during the continuous enrollment period.",
};
export const V3_LEFT: Record<MeasureCode, string[]> = {
  "BCS-E": [
    "Bilateral or unilateral mammogram performed during the measurement period.",
  ],
  get "CCS-E"() {
    return [
    `If aged ${getVersion() >= 15 ? 21 : 24}–64, cervical cytology 2 years prior or during the measurement period.`,
    // Version 18: the hrHPV test counts in the measurement period too, as the other look-back rules say (to check against the CCS measure specification).
    `OR if aged 30–64, cervical high-risk human papillomavirus (hrHPV) testing 4 years prior to${getVersion() >= 18 ? " or during" : ""} the measurement period.`,
    ];
  },
  "COL-E": [
    "Fecal occult blood test during the measurement period.",
    "OR stool DNA (sDNA) with FIT test 2 years prior to or during the measurement period.",
    "OR flexible sigmoidoscopy 4 years prior to or during the measurement period.",
    "OR CT colonography 4 years prior to or during the measurement period.",
    "OR colonoscopy 9 years prior to or during the measurement period.",
  ],
  GSD: [],
  WCV: [
    "At least one comprehensive well-care visit with a PCP or OB/GYN during the measurement period.",
  ],
};

/* ------------------------------------------------------------------ dashboards: short measure definitions for tooltips (sheet rows HED-001 to HED-005, DC-010) */

type Code = "BCS-E" | "CCS-E" | "COL-E" | "GSD" | "WCV";
export const V3_DEFINITION: Record<Code, string> = {
  get "BCS-E"() {
    return `Women aged ${getVersion() >= 15 ? 40 : getVersion() >= 7 ? 42 : 52}–74 on Dec 31 who were recommended breast cancer screening.`;
  },
  get "CCS-E"() {
    return `Women aged ${getVersion() >= 15 ? 21 : 24}–64 on Dec 31 who were recommended routine cervical cancer screening.`;
  },
  get "COL-E"() {
    return `Members aged ${getVersion() >= 15 ? 45 : 46}–75 on Dec 31 who were recommended colorectal cancer screening.`;
  },
  get GSD() {
    return getVersion() >= 12 ? "Members aged 18–75 with diabetes. The result is the most recent final HbA1c (or GMI) of the measurement period." : "Members aged 18–75 with diabetes. The result is the lowest final HbA1c of the measurement period.";
  },
  WCV: "Members aged 3–21 enrolled with at most one 45-day gap.",
};
export const V3_EXCLUSIONS: Record<Code, string> = {
  "BCS-E": "Hospice, death, one-sided or two-sided mastectomy, gender-affirming chest surgery, age 66+ in an I-SNP or long-term institution, age 66+ with frailty and advanced illness.",
  "CCS-E": "Hospice, death, no cervix (hysterectomy, agenesis or acquired absence), palliative care.",
  "COL-E": "Hospice, death, colorectal cancer, total colectomy, palliative care, age 66+ in an I-SNP or long-term institution, age 66+ with frailty and advanced illness.",
  GSD: "Hospice, death.",
  WCV: "Hospice, death.",
};
export const V3_MET: Record<Code, string> = {
  "BCS-E": "At least one mammogram from Oct 1 two years before the period through the end of the period.",
  get "CCS-E"() {
    return `Cervical cytology (age ${getVersion() >= 15 ? 21 : 24}–64) in the period or the two years before, or a high-risk HPV test (age 30–64) in the period or the four years before.`;
  },
  "COL-E": "Stool test (FIT) this year, sDNA-FIT in the last 3 years, CT colonography or sigmoidoscopy in the last 5, colonoscopy in the last 10.",
  get GSD() {
    return getVersion() >= 12 ? "Most recent final HbA1c of the period is below 8%." : "Lowest final HbA1c of the period is below 8%.";
  },
  WCV: "A well-care visit with a PCP or OB/GYN (video and phone visits do not count).",
};
