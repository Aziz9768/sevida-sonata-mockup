import { MY, YEARS, measures, rawResultsFor } from "./data";
import type { Member } from "./data";

/**
 * Version 17 (Madigan POC): the gaps of earlier measurement years. "Open" is a measure not met when that year ended, "closed" is one that was met.
 * "# Open Gaps" on the Members list and the Care Gaps list counts them with this year's open gaps, and the Care Gaps tab of the member lists them.
 */
export const pastGapCounts = (m: Member): { open: number; closed: number } => {
  let open = 0;
  let closed = 0;
  for (const y of YEARS.filter((x) => x !== MY)) {
    const res = rawResultsFor(m, y);
    for (const d of measures) {
      if (res[d.code].state === "Gap") open++;
      else if (res[d.code].state === "Met") closed++;
    }
  }
  return { open, closed };
};
