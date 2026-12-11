import { useState } from "react";
import type { ReactNode } from "react";
import { Box, Collapse, Divider, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { Card, DetailGrid, IconButton, StatusChip } from "sevida-ui";
import { DEMO_NOW, enrollmentStatusOf, fmtDate, fmtEnd, languageNames, NO_PCP } from "../data";
import { getVersion } from "../version";
import { memberExtras } from "../recordFields";
import type { Member } from "../data";
import {
  ageLabel,
  ethnicityV3,
  genderV3,
  memberIdsOf,
  militaryV3,
  raceV3,
  sampleProfileOf,
} from "../v3Data";
import { Field } from "./Field";
import { MemberIdsModalV3 } from "./MemberIdsV3";
import { clinicOf, displayName } from "../v16Data";
import { pcmOf } from "../v7Data";

/**
 * Version 4 member header: the look of the original header (name, date of birth and status chip on top, a divider, small-capital
 * labels over values, a boxed expand button) filled with the fields the final sheet asks for:
 * Tricare ID, Age, Genesis EHR ID with "See all IDs", Military Status, Open Care Gaps, Gap Data Last Updated, and the expanded
 * block (Residential Address, Mailing Address, Current Posting Location, Phone Number, Email, Marital Status, Race, Race Source,
 * Ethnicity, Ethnicity Source). Same on the Member page and the Care Gap page.
 */
export function MemberHeaderV4({
  m,
  openGaps,
  earlierOpen,
  closedGaps,
  updated,
  nameTo,
  measuresMet,
  actions,
}: {
  m: Member;
  openGaps: number;
  /** Version 18: open gaps of earlier measurement years, not counted in `openGaps`. Shown as a link to the Care Gaps tab. */
  earlierOpen?: number;
  /** Version 16: the number of measures with a closed care gap (SevidaLite count ticket). */
  closedGaps?: number;
  updated?: Date;
  /** Version 8: "3 of 4". */
  measuresMet?: string;
  /** Version 8: the Print / Download button, top right (LPP-16072). */
  actions?: ReactNode;
  /** When set, the member name is a link to this path (used on the Care Gap page to go back to the Member page). */
  nameTo?: string;
}) {
  const v8 = getVersion() >= 8;
  // Version 11 (LPP-16072 / Mansi): the sex label replaces Gender, and the open care gaps count opens the Care Gaps tab.
  const v11 = getVersion() >= 11;
  // Version 16 (decided with the Members List ticket): "Sex" becomes "Gender" and "Tricare ID" becomes "Member ID".
  const v16 = getVersion() >= 16;
  const [open, setOpen] = useState(false);
  const [idsOpen, setIdsOpen] = useState(false);
  const ids = memberIdsOf(m);
  const genesis = ids.find((i) => i.type === "Genesis EHR ID")!;
  const tricare = ids.find((i) => i.type === "Tricare ID")!;
  const enrolled = enrollmentStatusOf(m, DEMO_NOW).label === "Enrolled";
  const p = sampleProfileOf(m);
  const detailsId = `member-details-${m.id}`;

  return (
    <Card>
      <Stack spacing={1.5}>
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="baseline"
          sx={{ flexWrap: "wrap", rowGap: 0.5, minWidth: 0 }}
        >
          <Typography variant="h6" component="h1" sx={{ overflowWrap: "anywhere" }}>
            {nameTo ? (
              <Link component={RouterLink} to={nameTo} variant="inherit" underline="hover" color="secondary">
                {displayName(m)}
              </Link>
            ) : (
              displayName(m)
            )}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            DOB {fmtDate(m.dob)}
          </Typography>
          <StatusChip
            tone={enrolled ? "success" : "neutral"}
            label={`Tricare Enrollment: ${enrolled ? "Active" : "Inactive"}`}
          />
          {m.dod && <StatusChip tone="neutral" label="Deceased" />}
          {actions && <Box sx={{ ml: "auto !important" }}>{actions}</Box>}
        </Stack>

        <Divider />

        <Stack direction="row" alignItems="flex-start" spacing={2}>
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
                lg: "repeat(6, minmax(0, 1fr))",
              },
            }}
          >
            {v8 ? (
              // LPP-16072 summary card: Tricare ID (with See All IDs), Age, Gender, Open Care Gaps, Measures Met, Last Updated.
              <>
                <Field label={v16 ? "Member ID" : "Tricare ID"}>
                  {tricare.value}
                  <Link
                    component="button"
                    type="button"
                    underline="always"
                    onClick={() => setIdsOpen(true)}
                    sx={{ display: "block", fontSize: ".8125rem", fontWeight: 500, textAlign: "left" }}
                  >
                    See All IDs
                  </Link>
                </Field>
                <Field label="Age">{ageLabel(m.dob)}</Field>
                <Field label={v11 && !v16 ? "Sex" : "Gender"}>{v11 ? sexV11(m) : genderV3(m)}</Field>
              </>
            ) : (
              <>
                <Field label="Tricare ID">{tricare.value}</Field>
                <Field label="Age">{ageLabel(m.dob)}</Field>
                <Field label="Genesis EHR ID">
                  {genesis.value}
                  <Link
                    component="button"
                    type="button"
                    underline="always"
                    onClick={() => setIdsOpen(true)}
                    sx={{ display: "block", fontSize: ".8125rem", fontWeight: 500, textAlign: "left" }}
                  >
                    See all IDs
                  </Link>
                </Field>
                <Field label="Military Status">{militaryV3(m)}</Field>
              </>
            )}
            <Field label="Open Care Gaps">
              {v11 ? (
                <Link component={RouterLink} to={`/members/${m.id}?tab=gaps`} underline="always" color="secondary" variant="inherit">
                  {openGaps}
                </Link>
              ) : (
                openGaps
              )}
              {earlierOpen ? (
                <Link component={RouterLink} to={`/members/${m.id}?tab=gaps`} underline="always" color="secondary" sx={{ display: "block", fontSize: ".8125rem" }}>
                  {`+${earlierOpen} from earlier years`}
                </Link>
              ) : null}
            </Field>
            {getVersion() >= 16 && closedGaps !== undefined && (
              <Field label="Closed Care Gaps">
                <Link component={RouterLink} to={`/members/${m.id}?tab=gaps`} underline="always" color="secondary" variant="inherit">
                  {closedGaps}
                </Link>
              </Field>
            )}
            {v8 && <Field label="Measures Met">{measuresMet ?? "–"}</Field>}
            <Field label="Gap Data Last Updated">
              {updated ? fmtDate(updated) : "Not received"}
            </Field>
            {/* Version 16: the member's Primary Care Manager and Clinic, the same as the Members list and Care Gaps. */}
            {getVersion() >= 16 && <Field label="Primary Care Manager">{pcmOf(m) === NO_PCP ? "Unassigned" : pcmOf(m)}</Field>}
            {getVersion() >= 16 && <Field label="Clinic">{clinicOf(m)}</Field>}
            {/* Version 18: the phone number is visible without opening the details, so care staff can call from the header. */}
            {getVersion() >= 18 && <Field label="Phone Number">{p.phone}</Field>}
          </Box>
          <Box
            sx={{
              alignSelf: "stretch",
              display: "flex",
              alignItems: "center",
              pl: 2,
              borderLeft: 1,
              borderColor: "divider",
            }}
          >
            <IconButton
              aria-label={open ? "Hide member details" : "Show all member details"}
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen((v) => !v)}
              variant="boxed"
            >
              <KeyboardArrowDownIcon
                sx={{
                  transition: "transform .2s",
                  transform: open ? "rotate(180deg)" : "none",
                }}
              />
            </IconButton>
          </Box>
        </Stack>

        <Collapse in={open} unmountOnExit id={detailsId}>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Divider />
            {v8 ? (
              <V8Details m={m} p={p} />
            ) : (
            <DetailGrid
              columns={4}
              items={[
                { label: "Residential Address", value: p.residential },
                { label: "Mailing Address", value: p.mailing },
                { label: "Current Posting Location", value: p.posting },
                { label: "Phone Number", value: p.phone },
                { label: "Email", value: p.email },
                { label: "Marital Status", value: p.marital },
                { label: "Race", value: raceV3(m) },
                { label: "Race Source", value: m.raceSource },
                { label: "Ethnicity", value: ethnicityV3(m) },
                { label: "Ethnicity Source", value: m.raceSource },
              ]}
            />
            )}
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {getVersion() >= 11
                ? "Sample data: the demo members have no phone number or address on file, so some of these are made up the same way every time."
                : v8
                ? "Sample data: the demo members have no marital status, posting location, email or payer extras, so some of these are made up the same way every time."
                : "Sample data: the demo members have no email, marital status or posting location, so these are made up the same way every time."}
            </Typography>
          </Stack>
        </Collapse>
      </Stack>
      <MemberIdsModalV3 m={m} open={idsOpen} onClose={() => setIdsOpen(false)} />
    </Card>
  );
}

/** Version 11: the Members list shows Male / Female / Unknown, so the header does the same. */
const sexV11 = (m: Member) => {
  const g = genderV3(m);
  return g === "Other" ? "Unknown" : g;
};

/** Version 8 expanded header (LPP-16072): Contact Information, Demographics and Payer Information. */
function V8Details({
  m,
  p,
}: {
  m: Member;
  p: ReturnType<typeof sampleProfileOf>;
}) {
  const seg = [...m.segments].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(-1)[0];
  const med = [...m.medicare].sort((a, b) => a.start.getTime() - b.start.getTime()).slice(-1)[0];
  const yn = (b: boolean | undefined) => (b === undefined ? "Not sent" : b ? "Yes" : "No");
  const adult = DEMO_NOW.getFullYear() - m.dob.getFullYear() >= 18;
  const sub = (title: string) => (
    <Typography sx={{ fontSize: ".8125rem", fontWeight: 700, color: "text.secondary" }}>
      {title}
    </Typography>
  );
  const dis = m.disability === "Disabled" ? "Disabled" : m.disability === "Not Disabled" ? "Not disabled" : "Not sent";
  if (getVersion() >= 11) {
    // LPP-16072: Contact, Demographics and Payer, with exactly the fields the ticket lists.
    return (
      <Stack spacing={2}>
        <Stack spacing={1}>
          {sub("Contact Information")}
          <DetailGrid
            columns={4}
            items={[
              { label: "Phone Number", value: p.phone },
              { label: "Address", value: p.residential },
              { label: "Parent/Guardian/Caretaker", value: m.caretaker ?? (adult ? "–" : "Not sent") },
            ]}
          />
        </Stack>
        <Stack spacing={1}>
          {sub("Demographics")}
          <DetailGrid
            columns={4}
            items={[
              { label: "Race", value: raceV3(m) },
              { label: "Race Data Source", value: m.raceSource || "Not sent" },
              { label: "Ethnicity", value: ethnicityV3(m) },
              { label: "Ethnicity Data Source", value: m.raceSource },
              { label: "Spoken Language", value: m.spoken ? (languageNames[m.spoken] ?? m.spoken) : "Not sent" },
              { label: "Disability Status", value: dis },
              { label: "Military Status", value: militaryV3(m) },
              { label: "Hospice", value: med ? yn(med.hospice) : "–" },
              { label: "Long-Term Institutional Status", value: med ? yn(med.lti) : "–" },
              { label: "Low Income Subsidy", value: med ? yn(med.lis) : "–" },
            ]}
          />
        </Stack>
        <Stack spacing={1}>
          {sub("Payer Information")}
          <DetailGrid
            columns={4}
            items={[
              { label: "Start Date", value: seg ? fmtDate(seg.start) : "Not sent" },
              { label: "End Date", value: seg ? fmtEnd(seg.end) : "Not sent" },
              { label: "Subscriber or Family ID", value: memberExtras(m).subscriberId },
              { label: "Payer", value: seg?.payer ?? "Not sent" },
              { label: "Drug Benefit", value: yn(seg?.drug) },
              { label: "Medical Benefit", value: yn(seg?.medical) },
            ]}
          />
        </Stack>
      </Stack>
    );
  }
  return (
    <Stack spacing={2}>
      <Stack spacing={1}>
        {sub("Contact Information")}
        <DetailGrid
          columns={4}
          items={[
            { label: "Phone Number", value: p.phone },
            { label: "Residential Address", value: p.residential },
            { label: "Mailing Address", value: p.mailing },
            { label: "Parent/Guardian/Caretaker", value: m.caretaker ?? (adult ? "–" : "Not sent") },
            { label: "Subscriber or Family ID", value: memberExtras(m).subscriberId },
            { label: "Current Posting Location", value: p.posting },
            { label: "Email", value: p.email },
            { label: "Marital Status", value: p.marital },
          ]}
        />
      </Stack>
      <Stack spacing={1}>
        {sub("Demographics")}
        <DetailGrid
          columns={4}
          items={[
            { label: "Race", value: raceV3(m) },
            { label: "Race Data Source", value: m.raceSource || "Not sent" },
            { label: "Ethnicity", value: ethnicityV3(m) },
            { label: "Ethnicity Data Source", value: m.raceSource },
            { label: "Spoken Language", value: m.spoken ? (languageNames[m.spoken] ?? m.spoken) : "Not sent" },
            { label: "Disability Status", value: dis },
            { label: "Military Status", value: militaryV3(m) },
          ]}
        />
      </Stack>
      <Stack spacing={1}>
        {sub("Payer Information")}
        <DetailGrid
          columns={4}
          items={[
            { label: "Start Date", value: seg ? fmtDate(seg.start) : "Not sent" },
            { label: "End Date", value: seg ? fmtEnd(seg.end) : "Not sent" },
            { label: "Payer", value: seg?.payer ?? "Not sent" },
            { label: "Drug Benefit", value: yn(seg?.drug) },
            { label: "Medical Benefit", value: yn(seg?.medical) },
            { label: "Hospice", value: med ? yn(med.hospice) : "–" },
            { label: "Long-Term Institutional Status", value: med ? yn(med.lti) : "–" },
            { label: "Low Income Subsidy", value: med ? yn(med.lis) : "–" },
          ]}
        />
      </Stack>
    </Stack>
  );
}
