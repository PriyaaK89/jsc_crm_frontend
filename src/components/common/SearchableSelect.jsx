// components/common/SearchableSelect.jsx — NEW (31 Dec 2026, Package 9)
//
// A drop-in replacement for Chakra's <Select> that lets the user TYPE to find an option
// (party / ledger lists, stock item lists). Use it exactly like the Select it replaces:
//
//   <SearchableSelect placeholder="Select Party" value={form.ledger_id}
//       onChange={(e) => handleChange("ledger_id", e.target.value)}>
//     {ledgers.map((l) => <option key={l.id} value={l.id}>{l.ledger_name}</option>)}
//   </SearchableSelect>
//
// - the <option> children (also inside fragments, arrays and <optgroup>) become the options
// - onChange gets an event-like object: e.target.value (string, like a Select), e.target.name,
//   e.target.selectedOptions[0].text — so the existing handlers keep working unchanged
// - placeholder (or an <option value="">…</option>) = no choice; the × clears back to "" (like
//   choosing the placeholder in the old Select)
// - isDisabled / disabled, pointerEvents="none" / isReadOnly (locked), isInvalid, isRequired, size (sm / md / lg), height, fontSize, width props
// - the menu opens above modals (portal to <body>); dark mode uses the existing .crm-rs styles
import React, { forwardRef, useMemo } from "react";
import ReactSelect, { createFilter } from "react-select";
import { Box } from "@chakra-ui/react";

const textOf = (node) => {
  if (node === null || node === undefined || node === false || node === true) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement(node)) return textOf(node.props.children);
  return "";
};

// <option> / <optgroup> children -> [{ value, label, isDisabled, group }]
export const optionsFromChildren = (children) => {
  const out = [];
  const walk = (nodes, group) => {
    React.Children.forEach(nodes, (ch) => {
      if (!React.isValidElement(ch)) return;
      if (ch.type === React.Fragment) return walk(ch.props.children, group);
      if (ch.type === "optgroup") return walk(ch.props.children, ch.props.label || group);
      if (ch.type === "option") {
        if (ch.props.hidden) return;
        const label = textOf(ch.props.children);
        const value = ch.props.value !== undefined && ch.props.value !== null ? String(ch.props.value) : label;
        out.push({ value, label: label || value, isDisabled: !!ch.props.disabled, group: group || null });
        return;
      }
      // any other wrapper element: look inside it
      if (ch.props && ch.props.children) walk(ch.props.children, group);
    });
  };
  walk(children, null);
  return out;
};

const HEIGHT = { xs: 24, sm: 32, md: 40, lg: 48 };
const pxOf = (v, d) => {
  if (v === undefined || v === null || v === "") return d;
  if (typeof v === "number") return v;
  const m = /^(\d+(?:\.\d+)?)px$/.exec(String(v).trim());
  return m ? Number(m[1]) : d;
};

const WRAPPER_PROPS = ["w", "width", "maxW", "maxWidth", "minW", "minWidth", "flex", "m", "mt", "mb", "ml", "mr", "mx", "my", "gridColumn", "display"];

const SearchableSelect = forwardRef(function SearchableSelect(props, ref) {
  const {
    children, value, onChange, onBlur, name, id, placeholder, isDisabled, disabled, isInvalid, isRequired,
    size = "md", height, h, fontSize, isClearable, menuPlacement = "auto", noOptionsText = "No match — keep typing or clear",
    "data-testid": testId, autoFocus, onFocus,
  } = props;

  // pointerEvents="none" / isReadOnly were used to lock a Select (approval screens): keep it locked
  const locked = props.pointerEvents === "none" || !!props.isReadOnly;

  const all = useMemo(() => optionsFromChildren(children), [children]);
  // an explicit empty option is the "nothing chosen" entry (its text is the placeholder)
  const emptyOpt = all.find((o) => o.value === "");
  const options = useMemo(() => all.filter((o) => o.value !== ""), [all]);
  const grouped = useMemo(() => {
    if (!options.some((o) => o.group)) return options;
    const groups = [];
    const byName = new Map();
    for (const o of options) {
      const g = o.group || "";
      if (!byName.has(g)) {
        const entry = { label: g, options: [] };
        byName.set(g, entry);
        groups.push(entry);
      }
      byName.get(g).options.push(o);
    }
    return groups;
  }, [options]);

  const current = value === undefined || value === null ? "" : String(value);
  const selected = current === "" ? null : options.find((o) => o.value === current) || null;
  const ph = placeholder || (emptyOpt && emptyOpt.label) || "Type to search…";

  const fire = (opt) => {
    if (!onChange) return;
    const v = opt ? opt.value : "";
    const text = opt ? opt.label : (emptyOpt ? emptyOpt.label : "");
    const target = {
      name, id, value: v, type: "select-one",
      selectedIndex: opt ? options.indexOf(opt) + (emptyOpt || placeholder ? 1 : 0) : 0,
      selectedOptions: [{ value: v, text, label: text }],
      options: options.map((o) => ({ value: o.value, text: o.label, label: o.label })),
    };
    onChange({ target, currentTarget: target, persist() {}, preventDefault() {}, stopPropagation() {} });
  };

  const controlH = pxOf(height ?? h, HEIGHT[size] || 40);
  const font = fontSize ? (typeof fontSize === "number" ? `${fontSize}px` : fontSize) : size === "sm" || size === "xs" ? "14px" : "15px";

  const wrapper = {};
  WRAPPER_PROPS.forEach((k) => { if (props[k] !== undefined) wrapper[k] = props[k]; });

  return (
    <Box position="relative" {...wrapper} data-testid={testId} minW={wrapper.minW || wrapper.minWidth || 0}>
      <ReactSelect
        ref={ref}
        inputId={id}
        name={name}
        classNamePrefix="crm-rs"
        options={grouped}
        value={selected}
        onChange={(opt) => fire(opt)}
        onBlur={onBlur}
        onFocus={onFocus}
        autoFocus={autoFocus}
        isDisabled={!!(isDisabled || disabled || locked)}
        isClearable={isClearable !== undefined ? isClearable : !!(placeholder || emptyOpt) && !isRequired}
        isOptionDisabled={(o) => o.isDisabled}
        placeholder={ph}
        noOptionsMessage={() => noOptionsText}
        filterOption={createFilter({ ignoreCase: true, ignoreAccents: true, trim: true, matchFrom: "any", stringify: (o) => `${o.label}` })}
        menuPlacement={menuPlacement}
        menuPortalTarget={typeof document !== "undefined" ? document.body : null}
        menuShouldBlockScroll={false}
        styles={{
          container: (b) => ({ ...b, width: "100%" }),
          control: (b, s) => ({
            ...b,
            minHeight: controlH,
            fontSize: font,
            borderRadius: 6,
            borderColor: isInvalid ? "#E53E3E" : s.isFocused ? "#3182ce" : b.borderColor,
            boxShadow: isInvalid ? "0 0 0 1px #E53E3E" : s.isFocused ? "0 0 0 1px #3182ce" : "none",
            "&:hover": { borderColor: isInvalid ? "#E53E3E" : "#a0aec0" },
          }),
          valueContainer: (b) => ({ ...b, padding: "0 10px" }),
          indicatorsContainer: (b) => ({ ...b, height: controlH - 2 }),
          dropdownIndicator: (b) => ({ ...b, padding: controlH < 36 ? 4 : 8 }),
          clearIndicator: (b) => ({ ...b, padding: controlH < 36 ? 4 : 8 }),
          menu: (b) => ({ ...b, fontSize: font, zIndex: 2000 }),
          menuPortal: (b) => ({ ...b, zIndex: 2000 }),
          option: (b) => ({ ...b, padding: "7px 10px" }),
          groupHeading: (b) => ({ ...b, fontWeight: 700 }),
        }}
      />
      {isRequired && (
        // keeps native "required" form validation working like the old Select
        <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={current} onChange={() => {}} required
          style={{ opacity: 0, width: 1, height: 1, position: "absolute", pointerEvents: "none" }} />
      )}
    </Box>
  );
});

export default SearchableSelect;
