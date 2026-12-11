import { useState } from "react";
import {
  Box,
  Checkbox,
  Chip,
  ListItemText,
  MenuItem,
  Slider,
  Stack,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { TextField, SelectField, DateField } from "../Form/fields";
import type { Option } from "../Form/fields";
import { COMPARE_OPERATORS } from "./types";
import type {
  Column,
  DatePreset,
  DateRangeValue,
  FilterState,
  FilterValue,
} from "./types";

/**
 * Pick several values from a drop-down with an "All" row on top.
 * "All" ticked means every value is ticked too (stored as an empty list = no filter).
 * Clicking "All" while it is ticked un-ticks everything, so you can tick just the ones you want. If you close the list
 * without ticking anything, it goes back to All. Ticking every value again also goes back to All.
 * The chosen values show as small chips with an x, so one can be removed without opening the list.
 */
function MultiSelectFilter({
  label,
  options,
  value,
  onChange,
  allLabel = "All",
  pickOneFromAll = false,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Opt-in: with "All" ticked, clicking one value picks only that value (before, it un-ticked it and kept the others). */
  pickOneFromAll?: boolean;
  /** The words for "no filter" (default "All"), for example "All Age Ranges". */
  allLabel?: string;
}) {
  const [cleared, setCleared] = useState(false);
  const all =
    !cleared && (value.length === 0 || value.length === options.length);
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  return (
    <TextField
      select
      label={label}
      value={value}
      slotProps={{
        select: {
          multiple: true,
          displayEmpty: true,
          renderValue: (v: unknown) => {
            const picked = v as string[];
            if (cleared)
              return <span style={{ opacity: 0.6 }}>Pick one or more</span>;
            if (picked.length === 0 || picked.length === options.length)
              return allLabel;
            return (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                {picked.map((x) => (
                  <Chip
                    key={x}
                    size="small"
                    label={labelOf(x)}
                    onMouseDown={(e) => e.stopPropagation()}
                    onDelete={() => {
                      const next = picked.filter((p) => p !== x);
                      onChange(next);
                    }}
                    deleteIcon={
                      <CloseIcon aria-label={`Remove ${labelOf(x)}`} />
                    }
                    sx={{
                      maxWidth: "100%",
                      fontWeight: 600,
                      fontSize: ".75rem",
                    }}
                  />
                ))}
              </Box>
            );
          },
          onClose: () => setCleared(false),
          MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } },
        },
      }}
      onChange={() => undefined}
    >
      <MenuItem
        value="__all__"
        onClick={() => {
          if (all) {
            // "All" is on: clear every tick so the person can tick only what they want
            setCleared(true);
          } else {
            setCleared(false);
            onChange([]);
          }
        }}
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        <Checkbox size="small" checked={all} sx={{ p: 0.5, mr: 1 }} />
        <ListItemText
          primary={allLabel}
          slotProps={{ primary: { sx: { fontWeight: 700 } } }}
        />
      </MenuItem>
      {options.map((o) => {
        const checked = all || value.includes(o.value);
        return (
          <MenuItem
            key={o.value}
            value={o.value}
            onClick={() => {
              if (pickOneFromAll && all) {
                setCleared(false);
                onChange([o.value]);
                return;
              }
              const current = all ? options.map((x) => x.value) : value;
              const next = checked
                ? current.filter((x) => x !== o.value)
                : [...current, o.value];
              setCleared(false);
              // everything ticked, or the last one un-ticked, both mean "All" (no filter)
              onChange(
                next.length === options.length || next.length === 0 ? [] : next,
              );
            }}
          >
            <Checkbox size="small" checked={checked} sx={{ p: 0.5, mr: 1 }} />
            <ListItemText primary={o.label} />
          </MenuItem>
        );
      })}
    </TextField>
  );
}

/** A to Z by what the viewer reads, numbers in number order ("3-11" before "12-17"). `ordered` keeps the caller's order. */
export function sortOptions(options: Option[], ordered?: boolean): Option[] {
  if (ordered) return options;
  return [...options].sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" }),
  );
}

/** One labelled field for every column that has a `filter`. Used by the Filters panel and the phone sheet. */
export function FilterFields<T>({
  columns,
  filters,
  onChange,
  groups,
}: {
  columns: Column<T>[];
  filters: FilterState;
  onChange: (key: string, value: FilterValue | undefined) => void;
  /** Headings to group the filters under, in this order (a filter names its heading with `filterGroup`). Filters with no heading come first. */
  groups?: string[];
}) {
  // An operator picked before its number is typed has no value to live in yet (a filter with no number is no filter), so it waits here.
  const [pendingOps, setPendingOps] = useState<Record<string, string>>({});
  // A required filter (Measurement year) always has a value, so it stays on top. A `filterPinned` filter comes next. The rest are A to Z by the label people read.
  const labelOf = (c: Column<T>) => c.filterLabel ?? c.header;
  const isRequired = (c: Column<T>) =>
    (c.filter as { required?: boolean }).required === true;
  const filterable = columns
    .filter((c) => c.filter && (c.filterAccessor ?? c.accessor))
    .sort(
      (x, y) =>
        Number(isRequired(y)) - Number(isRequired(x)) ||
        Number(y.filterPinned === true) - Number(x.filterPinned === true) ||
        (x.filterOrder ?? 1e9) - (y.filterOrder ?? 1e9) ||
        labelOf(x).localeCompare(labelOf(y), undefined, {
          numeric: true,
          sensitivity: "base",
        }),
    );
  if (filterable.length === 0) {
    return (
      <Typography sx={{ fontSize: ".8125rem", color: "ink.500" }}>
        No filters are set up for this table.
      </Typography>
    );
  }
  /** The options of a select: a list that follows another filter (County follows State) or the fixed list. */
  const optionsOf = (f: { options: Option[]; optionsFor?: (x: FilterState) => Option[] }) =>
    f.optionsFor ? f.optionsFor(filters) : f.options;
  const renderField = (c: Column<T>) => {
        const f = c.filter!;
        const label = c.filterLabel ?? c.header;
        const value = filters[c.key];
        switch (f.type) {
          case "text":
            return (
              <TextField
                key={c.key}
                label={label}
                size="small"
                value={(value as string) ?? ""}
                onChange={(e) => onChange(c.key, e.target.value)}
                placeholder="Contains…"
              />
            );
          case "select":
            return (
              <SelectField
                key={c.key}
                label={label}
                size="small"
                placeholder={f.allLabel ?? "All"}
                value={
                  (value as string) ??
                  (f.required ? (optionsOf(f)[0]?.value ?? "") : "")
                }
                onChange={(v) => onChange(c.key, v)}
                options={
                  f.required
                    ? optionsOf(f)
                    : [
                        { value: "", label: f.allLabel ?? "All" },
                        ...sortOptions(optionsOf(f), f.ordered),
                      ]
                }
              />
            );
          case "multiselect":
            return (
              <MultiSelectFilter
                key={c.key}
                label={label}
                options={sortOptions(f.options, f.ordered)}
                value={(value as string[]) ?? []}
                onChange={(v) => onChange(c.key, v)}
                allLabel={f.allLabel}
                pickOneFromAll={f.pickOneFromAll}
              />
            );
          case "dateRange": {
            const range = (value as DateRangeValue | undefined) ?? {};
            const presets = f.presets ?? [];
            const isOn = (x: DatePreset) =>
              x.blank
                ? !!range.blank
                : !range.blank &&
                  !!(range.from || range.to) &&
                  range.from === x.from &&
                  range.to === x.to;
            return (
              <Box key={c.key}>
                <Typography
                  sx={{
                    fontSize: ".8125rem",
                    fontWeight: 600,
                    color: "text.secondary",
                    mb: 0.625,
                  }}
                >
                  {label}
                </Typography>
                {presets.length > 0 && (
                  <Stack
                    direction="row"
                    useFlexGap
                    spacing={0.75}
                    sx={{ flexWrap: "wrap", mb: 1 }}
                    role="group"
                    aria-label={`${label} quick picks`}
                  >
                    {presets.map((x) => {
                      const on = isOn(x);
                      return (
                        <Chip
                          key={x.label}
                          size="small"
                          clickable
                          label={x.label}
                          aria-pressed={on}
                          color={on ? "primary" : "default"}
                          variant={on ? "filled" : "outlined"}
                          onClick={() =>
                            onChange(
                              c.key,
                              on
                                ? undefined
                                : x.blank
                                  ? { blank: true }
                                  : { from: x.from, to: x.to },
                            )
                          }
                          sx={{ fontWeight: 600, fontSize: ".75rem" }}
                        />
                      );
                    })}
                  </Stack>
                )}
                {f.labelled && (
                  <Stack direction="row" spacing={1} sx={{ mb: 0.5 }}>
                    <Typography sx={{ flex: 1, fontSize: ".75rem", color: "ink.500" }}>From</Typography>
                    <Typography sx={{ flex: 1, fontSize: ".75rem", color: "ink.500" }}>To (optional)</Typography>
                  </Stack>
                )}
                <Stack direction="row" spacing={1}>
                  <DateField
                    slotProps={{ htmlInput: { "aria-label": `${label} from` } }}
                    size="small"
                    value={range.from ?? ""}
                    onChange={(e) =>
                      onChange(c.key, { from: e.target.value, to: range.to })
                    }
                  />
                  <DateField
                    slotProps={{ htmlInput: { "aria-label": `${label} to` } }}
                    size="small"
                    value={range.to ?? ""}
                    onChange={(e) =>
                      onChange(c.key, { from: range.from, to: e.target.value })
                    }
                  />
                </Stack>
              </Box>
            );
          }
          case "numberUnit": {
            const [num = "", unit0] = String(
              (value as string | undefined) ?? "",
            ).split("|");
            const unit = unit0 || f.units[0].value;
            const set = (n: string, u: string) =>
              onChange(c.key, n === "" ? undefined : `${n}|${u}`);
            return (
              <Box key={c.key}>
                <Typography
                  sx={{
                    fontSize: ".8125rem",
                    fontWeight: 600,
                    color: "text.secondary",
                    mb: 0.625,
                  }}
                >
                  {label}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    type="number"
                    size="small"
                    placeholder="Number"
                    slotProps={{
                      htmlInput: { "aria-label": label, min: 0, step: 1 },
                    }}
                    value={num}
                    onChange={(e) =>
                      set(e.target.value.replace(/^-+/, ""), unit)
                    }
                  />
                  <SelectField
                    size="small"
                    value={unit}
                    onChange={(u) => set(num, u)}
                    options={f.units.map((x) => ({
                      value: x.value,
                      label: x.label,
                    }))}
                    slotProps={{ htmlInput: { "aria-label": `${label} unit` } }}
                  />
                </Stack>
              </Box>
            );
          }
          case "numberCompare": {
            const [op0, num = ""] = String(
              (value as string | undefined) ?? "",
            ).split("|");
            const keep = (f as { keepOperator?: boolean }).keepOperator === true;
            const op = op0 || (keep ? pendingOps[c.key] : undefined) || "=";
            const set = (o: string, n: string) => {
              if (keep) setPendingOps((p) => ({ ...p, [c.key]: o }));
              onChange(c.key, n === "" ? undefined : `${o}|${n}`);
            };
            return (
              <Box key={c.key}>
                <Typography
                  sx={{
                    fontSize: ".8125rem",
                    fontWeight: 600,
                    color: "text.secondary",
                    mb: 0.625,
                  }}
                >
                  {label}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <SelectField
                    size="small"
                    value={op}
                    onChange={(o) => set(o, num)}
                    options={COMPARE_OPERATORS.map((o) => ({
                      value: o,
                      label: o,
                    }))}
                    slotProps={{ htmlInput: { "aria-label": `${label} operator` } }}
                  />
                  <TextField
                    type="number"
                    size="small"
                    placeholder="0 or more"
                    slotProps={{
                      htmlInput: { "aria-label": label, min: 0, step: 1 },
                    }}
                    value={num}
                    onChange={(e) =>
                      set(
                        op,
                        e.target.value === ""
                          ? ""
                          : String(Math.max(0, Math.floor(Number(e.target.value)))),
                      )
                    }
                  />
                </Stack>
              </Box>
            );
          }
          case "numberRange": {
            const range = (value as DateRangeValue | undefined) ?? {};
            const lo = f.min;
            const hi = f.max;
            const sliderOn = lo !== undefined && hi !== undefined;
            const num = (s: string | undefined, d: number) =>
              s === undefined || s === "" || isNaN(Number(s))
                ? d
                : Math.min(hi ?? d, Math.max(lo ?? d, Number(s)));
            return (
              <Box key={c.key}>
                <Typography
                  sx={{
                    fontSize: ".8125rem",
                    fontWeight: 600,
                    color: "text.secondary",
                    mb: 0.625,
                  }}
                >
                  {label}
                </Typography>
                {sliderOn && (
                  <Box sx={{ px: 1.25, mb: 0.5 }}>
                    <Slider
                      size="small"
                      min={lo}
                      max={hi}
                      value={[num(range.from, lo), num(range.to, hi)]}
                      onChange={(_, v) => {
                        const [a, z] = v as number[];
                        // Both handles at the ends = no filter
                        onChange(c.key, {
                          ...range,
                          from: a === lo ? "" : String(a),
                          to: z === hi ? "" : String(z),
                        });
                      }}
                      valueLabelDisplay="auto"
                      getAriaLabel={(i) =>
                        i === 0 ? `${label} from (slider)` : `${label} to (slider)`
                      }
                    />
                  </Box>
                )}
                <Stack direction="row" spacing={1}>
                  <TextField
                    type="number"
                    size="small"
                    placeholder={f.labels?.from ?? "From"}
                    slotProps={{
                      htmlInput: { "aria-label": `${label} ${f.labels?.from ?? "from"}`, min: 0 },
                    }}
                    value={range.from ?? ""}
                    onChange={(e) =>
                      onChange(c.key, { ...range, from: e.target.value })
                    }
                  />
                  <TextField
                    type="number"
                    size="small"
                    placeholder={f.labels?.to ?? "To"}
                    slotProps={{
                      htmlInput: { "aria-label": `${label} ${f.labels?.to ?? "to"}`, min: 0 },
                    }}
                    value={range.to ?? ""}
                    onChange={(e) =>
                      onChange(c.key, { ...range, to: e.target.value })
                    }
                  />
                </Stack>
              </Box>
            );
          }
        }
  };
  const grouped = !!groups && filterable.some((c) => c.filterGroup);
  if (!grouped) return <Stack spacing={2}>{filterable.map(renderField)}</Stack>;
  const names = [...(groups ?? [])];
  const loose = filterable.filter((c) => !c.filterGroup || !names.includes(c.filterGroup));
  return (
    <Stack spacing={2.5}>
      {loose.length > 0 && <Stack spacing={2}>{loose.map(renderField)}</Stack>}
      {names.map((g) => {
        const inGroup = filterable.filter((c) => c.filterGroup === g);
        return inGroup.length === 0 ? null : (
          <Stack key={g} spacing={2} role="group" aria-label={g}>
            <Typography
              sx={{
                fontSize: ".75rem",
                fontWeight: 700,
                letterSpacing: ".04em",
                textTransform: "uppercase",
                color: "ink.500",
                borderBottom: 1,
                borderColor: "divider",
                pb: 0.5,
              }}
            >
              {g}
            </Typography>
            {inGroup.map(renderField)}
          </Stack>
        );
      })}
    </Stack>
  );
}
