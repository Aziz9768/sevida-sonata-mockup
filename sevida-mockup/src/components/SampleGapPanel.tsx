import { useState } from "react";
import { Stack, Typography } from "@mui/material";
import { Button, DateField, InfoBanner, Modal, SelectField, StatusChip, TextField } from "sevida-ui";
import { careManagers, DEMO_NOW } from "../data";

/**
 * Version 18 (Research Version): the three gap actions the review asked for, as sample panels. They are PROPOSED: the requirement is not
 * written yet, so the panels only show what the fields could be. Save stores nothing and says so.
 */
export type SampleAction = "call" | "assign" | "proof";

const TITLES: Record<SampleAction, string> = { call: "Log a Call", assign: "Assign to Someone", proof: "Add Proof" };
const today = () => {
  const d = DEMO_NOW;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

export function SampleGapPanel({ action, onClose, memberName }: { action: SampleAction | null; onClose: () => void; memberName: string }) {
  const [saved, setSaved] = useState(false);
  const [a, setA] = useState("");
  const [b, setB] = useState(today());
  const [note, setNote] = useState("");
  const close = () => {
    setSaved(false);
    setA("");
    setB(today());
    setNote("");
    onClose();
  };
  if (!action) return null;
  return (
    <Modal
      open
      onClose={close}
      title={TITLES[action]}
      size="md"
      actions={
        saved ? (
          <Button onClick={close}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => setSaved(true)}>Save (sample)</Button>
          </>
        )
      }
    >
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <StatusChip tone="warning" label="Proposed - needs requirement" />
          <Typography variant="body2" color="text.secondary">
            For {memberName}. Sample panel: nothing is saved.
          </Typography>
        </Stack>
        {saved ? (
          <InfoBanner tone="info">Sample only. Nothing was saved, because this action has no requirement yet.</InfoBanner>
        ) : action === "call" ? (
          <>
            <SelectField
              label="Call outcome"
              value={a}
              onChange={setA}
              options={opts(["Reached, visit scheduled", "Reached, declined", "No answer, left a message", "Wrong number"])}
            />
            <DateField label="Call date" value={b} onChange={(e) => setB(e.target.value)} />
            <TextField label="Notes" multiline minRows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        ) : action === "assign" ? (
          <>
            <SelectField label="Assign to" value={a} onChange={setA} options={opts(careManagers)} />
            <DateField label="Follow up by" value={b} onChange={(e) => setB(e.target.value)} />
            <TextField label="Note for the person" multiline minRows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        ) : (
          <>
            <SelectField label="Type of proof" value={a} onChange={setA} options={opts(["Claim", "EHR record", "Lab result", "Patient report"])} />
            <DateField label="Date of service" value={b} onChange={(e) => setB(e.target.value)} />
            <TextField label="Where it came from, or file name" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
      </Stack>
    </Modal>
  );
}
