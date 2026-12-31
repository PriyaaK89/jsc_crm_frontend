// pages/Reports/reportKit.jsx — NEW (31 Dec 2026, Package 9)
// Shared look for the Aging Report, Team Ledgers and Distributor Credit Report pages:
// a green "seed company" banner, KPI tiles, a filter panel, a utilisation bar, status chips,
// a simple pager and the employee / location filters (with type-to-search).
// Colours come from Chakra tokens, so the pages also work in dark mode.
import React, { useEffect, useMemo, useState } from "react";
import {
  Box, Button, Checkbox, Flex, FormControl, FormLabel, HStack, Icon, SimpleGrid, Skeleton, Text, Tooltip,
} from "@chakra-ui/react";
import API from "../../services/api";
import SearchableSelect from "../../components/common/SearchableSelect";

// ------------------------------------------------------------------ numbers
export const inr = (v, digits = 2) =>
  Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const money = (v) => (v === null || v === undefined || v === "" ? "—" : `₹${inr(v)}`);
// ₹12.4 L / ₹1.2 Cr for tiles
export const moneyShort = (v) => {
  const n = Number(v || 0);
  const a = Math.abs(n);
  if (a >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${inr(n, 0)}`;
};
export const dmy = (s) => {
  const t = String(s || "");
  if (t.length < 10) return t || "—";
  const [y, m, d] = t.slice(0, 10).split("-");
  return `${d}-${m}-${y}`;
};
export const todayYmd = () => {
  const d = new Date(Date.now() + 330 * 60000);
  return d.toISOString().slice(0, 10);
};
export const fyStartYmd = () => {
  const d = new Date(Date.now() + 330 * 60000);
  const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${y}-04-01`;
};

// ------------------------------------------------------------------ tones
export const TONES = {
  green: { fg: "green.600", soft: "green.50", softDark: "rgba(72,187,120,0.12)", bar: "#2F855A" },
  teal: { fg: "teal.600", soft: "teal.50", softDark: "rgba(56,178,172,0.12)", bar: "#319795" },
  gold: { fg: "yellow.700", soft: "yellow.50", softDark: "rgba(236,201,75,0.14)", bar: "#D69E2E" },
  orange: { fg: "orange.600", soft: "orange.50", softDark: "rgba(237,137,54,0.14)", bar: "#DD6B20" },
  red: { fg: "red.600", soft: "red.50", softDark: "rgba(245,101,101,0.14)", bar: "#C53030" },
  blue: { fg: "blue.600", soft: "blue.50", softDark: "rgba(66,153,225,0.14)", bar: "#2B6CB0" },
  purple: { fg: "purple.600", soft: "purple.50", softDark: "rgba(159,122,234,0.14)", bar: "#6B46C1" },
  gray: { fg: "gray.600", soft: "gray.50", softDark: "rgba(160,174,192,0.12)", bar: "#718096" },
};

// ------------------------------------------------------------------ banner
export const ReportHero = ({ title, subtitle, icon, right, children }) => (
  <Box
    borderRadius="xl"
    px={{ base: 4, md: 6 }}
    py={{ base: 4, md: 5 }}
    mb={4}
    color="white"
    bgGradient="linear(120deg, #0E2F21 0%, #186B45 55%, #2F855A 100%)"
    position="relative"
    overflow="hidden"
    boxShadow="md"
  >
    {/* soft seed-leaf shapes */}
    <Box position="absolute" right="-40px" top="-50px" w="180px" h="180px" borderRadius="full" bg="whiteAlpha.100" />
    <Box position="absolute" right="90px" bottom="-70px" w="140px" h="140px" borderRadius="full" bg="whiteAlpha.100" />
    <Flex justify="space-between" align={{ base: "flex-start", md: "center" }} gap={3} direction={{ base: "column", md: "row" }} position="relative">
      <HStack spacing={3} align="center">
        {icon && (
          <Flex w="44px" h="44px" borderRadius="lg" bg="whiteAlpha.200" align="center" justify="center" flexShrink={0}>
            <Icon as={icon} boxSize="24px" color="#EFB431" />
          </Flex>
        )}
        <Box>
          <Text fontSize={{ base: "18px", md: "21px" }} fontWeight="800" letterSpacing="0.2px">{title}</Text>
          {subtitle && <Text fontSize="13px" color="whiteAlpha.800">{subtitle}</Text>}
        </Box>
      </HStack>
      {right && <HStack spacing={2} flexWrap="wrap">{right}</HStack>}
    </Flex>
    {children}
  </Box>
);

// ------------------------------------------------------------------ KPI tile
export const KpiTile = ({ label, value, sub, icon, tone = "green", onClick, active, loading, testId }) => {
  const t = TONES[tone] || TONES.green;
  return (
    <Box
      as={onClick ? "button" : "div"}
      type={onClick ? "button" : undefined}
      onClick={onClick}
      textAlign="left"
      w="100%"
      bg="surface.card"
      borderRadius="lg"
      border="1px solid"
      borderColor={active ? t.bar : "var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)"}
      boxShadow={active ? `0 0 0 2px ${t.bar}33` : "sm"}
      px={4}
      py={3}
      position="relative"
      overflow="hidden"
      transition="all .15s"
      _hover={onClick ? { transform: "translateY(-1px)", boxShadow: "md" } : undefined}
      data-testid={testId}
    >
      <Box position="absolute" left={0} top={0} bottom={0} w="4px" bg={t.bar} />
      <Flex justify="space-between" align="flex-start" gap={2}>
        <Box minW={0}>
          <Text fontSize="11px" textTransform="uppercase" letterSpacing="0.6px" color="var(--chakra-colors-tx-gray-600)" fontWeight="700" noOfLines={1}>
            {label}
          </Text>
          {loading ? <Skeleton h="22px" mt={1} w="90px" /> : (
            <Text fontSize="20px" fontWeight="800" color={t.fg} lineHeight="1.25" mt={0.5} noOfLines={1}>{value}</Text>
          )}
          {sub && <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" mt={0.5} noOfLines={2}>{sub}</Text>}
        </Box>
        {icon && (
          <Flex w="34px" h="34px" borderRadius="md" bg={t.soft} _dark={{ bg: t.softDark }} align="center" justify="center" flexShrink={0}>
            <Icon as={icon} boxSize="18px" color={t.fg} />
          </Flex>
        )}
      </Flex>
    </Box>
  );
};

// ------------------------------------------------------------------ panels
export const Panel = ({ title, right, children, p = 4, mb = 4, testId }) => (
  <Box bg="surface.card" borderRadius="lg" border="1px solid var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" boxShadow="sm" p={p} mb={mb} data-testid={testId}>
    {(title || right) && (
      <Flex justify="space-between" align="center" mb={3} gap={2} flexWrap="wrap">
        {title && <Text fontWeight="700" fontSize="15px" color="var(--chakra-colors-tx-gray-800)">{title}</Text>}
        {right}
      </Flex>
    )}
    {children}
  </Box>
);

export const FilterPanel = ({ children, onApply, onReset, busy, applyLabel = "Apply filters", columns = { base: 1, sm: 2, lg: 4 }, extra }) => (
  <Panel p={4}>
    <SimpleGrid columns={columns} spacing={3}>{children}</SimpleGrid>
    <Flex mt={3} justify="space-between" align="center" gap={2} flexWrap="wrap">
      <Box>{extra}</Box>
      <HStack spacing={2}>
        {onReset && <Button size="sm" variant="ghost" onClick={onReset} isDisabled={busy}>Reset</Button>}
        {onApply && <Button size="sm" colorScheme="green" onClick={onApply} isLoading={busy}>{applyLabel}</Button>}
      </HStack>
    </Flex>
  </Panel>
);

export const Field = ({ label, children, help }) => (
  <FormControl>
    <FormLabel fontSize="12px" fontWeight="700" color="var(--chakra-colors-tx-gray-600)" mb={1}>{label}</FormLabel>
    {children}
    {help && <Text fontSize="10px" color="var(--chakra-colors-tx-gray-600)" mt={0.5}>{help}</Text>}
  </FormControl>
);

// ------------------------------------------------------------------ bars / chips
export const UtilBar = ({ pct, w = "110px" }) => {
  if (pct === null || pct === undefined) return <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">No limit</Text>;
  const p = Math.max(0, Number(pct));
  const color = p > 100 ? "#C53030" : p >= 80 ? "#DD6B20" : "#2F855A";
  return (
    <Tooltip label={`${p.toFixed(1)}% of the credit limit used`} hasArrow>
      <Box w={w}>
        <Flex justify="space-between" fontSize="11px" mb={0.5}>
          <Text color={color} fontWeight="700">{p.toFixed(0)}%</Text>
        </Flex>
        <Box h="6px" bg="var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" borderRadius="full" overflow="hidden">
          <Box h="100%" w={`${Math.min(p, 100)}%`} bg={color} borderRadius="full" />
        </Box>
      </Box>
    </Tooltip>
  );
};

export const Chip = ({ tone = "gray", children, title }) => {
  const t = TONES[tone] || TONES.gray;
  return (
    <Box as="span" title={title} display="inline-flex" alignItems="center" px={2} py="1px" borderRadius="full" fontSize="11px" fontWeight="700"
      bg={t.soft} _dark={{ bg: t.softDark }} color={t.fg} whiteSpace="nowrap">
      {children}
    </Box>
  );
};

// share of each part in one bar (aging buckets)
export const SplitBar = ({ parts, h = "12px" }) => {
  const total = parts.reduce((s, p) => s + Math.max(Number(p.value) || 0, 0), 0);
  if (!total) return <Box h={h} borderRadius="full" bg="var(--chakra-colors-dkbd-hdbdbdb, #e2e8f0)" />;
  return (
    <Flex h={h} borderRadius="full" overflow="hidden" gap="2px" bg="transparent">
      {parts.filter((p) => Number(p.value) > 0).map((p) => (
        <Tooltip key={p.key} label={`${p.label}: ${money(p.value)} (${((p.value / total) * 100).toFixed(1)}%)`} hasArrow>
          <Box h="100%" w={`${(p.value / total) * 100}%`} bg={(TONES[p.tone] || TONES.gray).bar} />
        </Tooltip>
      ))}
    </Flex>
  );
};

// ------------------------------------------------------------------ pager
export const Pager = ({ page, totalPages, total, onPage, label = "records" }) => {
  if (!totalPages || totalPages <= 1) {
    return total !== undefined ? <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)" mt={2}>{total} {label}</Text> : null;
  }
  return (
    <Flex justify="space-between" align="center" mt={3} gap={2} flexWrap="wrap">
      <Text fontSize="12px" color="var(--chakra-colors-tx-gray-600)">Page {page} of {totalPages}{total !== undefined ? ` · ${total} ${label}` : ""}</Text>
      <HStack spacing={2}>
        <Button size="xs" variant="outline" onClick={() => onPage(page - 1)} isDisabled={page <= 1}>Previous</Button>
        <Button size="xs" variant="outline" onClick={() => onPage(page + 1)} isDisabled={page >= totalPages}>Next</Button>
      </HStack>
    </Flex>
  );
};

export const EmptyState = ({ title, text, icon }) => (
  <Flex direction="column" align="center" justify="center" py={10} gap={2} color="var(--chakra-colors-tx-gray-600)">
    {icon && <Icon as={icon} boxSize="34px" color="green.400" />}
    <Text fontWeight="700">{title}</Text>
    {text && <Text fontSize="13px" textAlign="center" maxW="420px">{text}</Text>}
  </Flex>
);

// ------------------------------------------------------------------ employees (role / reporting team)
// GET /team-ledgers/employees: everybody the user may pick, with designation, role and manager.
export const useTeamEmployees = () => {
  const [state, setState] = useState({ loading: true, data: [], options: { job_roles: [], roles: [], managers: [] }, scope: "TEAM", hasTeam: false, error: null });
  useEffect(() => {
    let live = true;
    API.get("team-ledgers/employees")
      .then((res) => {
        if (!live) return;
        const b = res.data || {};
        setState({ loading: false, data: b.data || [], options: b.options || { job_roles: [], roles: [], managers: [] }, scope: b.scope || "TEAM", hasTeam: !!b.has_team, error: null });
      })
      .catch((e) => live && setState((s) => ({ ...s, loading: false, error: e?.response?.data?.message || "Could not load the employees" })));
    return () => { live = false; };
  }, []);
  return state;
};

// everybody below a manager (by manager_id links of the loaded list)
export const descendantsOf = (employees, managerId) => {
  const kids = new Map();
  employees.forEach((e) => {
    if (!e.manager_id) return;
    if (!kids.has(e.manager_id)) kids.set(e.manager_id, []);
    kids.get(e.manager_id).push(e.id);
  });
  const out = new Set([Number(managerId)]);
  const stack = [Number(managerId)];
  while (stack.length) {
    const id = stack.pop();
    (kids.get(id) || []).forEach((k) => { if (!out.has(k)) { out.add(k); stack.push(k); } });
  }
  return out;
};

// Designation · Reporting manager · Employee (+ include his team). value = { job_role_id, manager_id, employee_id, include_team }
export const EmployeeFilter = ({ team, value, onChange, showRole = true }) => {
  const { data, options, loading } = team;
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const list = useMemo(() => {
    let l = data;
    if (value.job_role_id) l = l.filter((e) => String(e.job_role_id) === String(value.job_role_id));
    if (value.manager_id) {
      const ids = descendantsOf(data, value.manager_id);
      l = l.filter((e) => ids.has(e.id));
    }
    return l;
  }, [data, value.job_role_id, value.manager_id]);
  return (
    <>
      {showRole && (
        <Field label="Designation / role">
          <SearchableSelect size="sm" placeholder={loading ? "Loading…" : "All designations"} value={value.job_role_id || ""} onChange={set("job_role_id")} data-testid="flt-job-role">
            {options.job_roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </SearchableSelect>
        </Field>
      )}
      <Field label="Reporting team of">
        <SearchableSelect size="sm" placeholder="Any manager" value={value.manager_id || ""} onChange={set("manager_id")} data-testid="flt-manager">
          {options.managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </SearchableSelect>
      </Field>
      <Field label="Employee" help={value.employee_id ? undefined : "Empty = everybody you may see"}>
        <SearchableSelect size="sm" placeholder={loading ? "Loading…" : "All employees"} value={value.employee_id || ""} onChange={set("employee_id")} data-testid="flt-employee">
          {list.map((e) => (
            <option key={e.id} value={e.id}>{e.name}{e.job_role ? ` · ${e.job_role}` : ""}{e.is_me ? " (me)" : ""}</option>
          ))}
        </SearchableSelect>
        {value.employee_id ? (
          <Checkbox mt={1} size="sm" colorScheme="green" isChecked={!!value.include_team}
            onChange={(e) => onChange({ ...value, include_team: e.target.checked })} data-testid="flt-include-team">
            <Text fontSize="12px">Include his reporting team</Text>
          </Checkbox>
        ) : null}
      </Field>
    </>
  );
};

// State · District (GET /team-ledgers/location-filters)
export const LocationFilter = ({ value, onChange }) => {
  const [opts, setOpts] = useState({ states: [], districts: [] });
  useEffect(() => {
    let live = true;
    API.get("team-ledgers/location-filters", { params: value.state_id ? { state_id: value.state_id } : {} })
      .then((res) => live && setOpts(res.data?.data || { states: [], districts: [] }))
      .catch(() => live && setOpts({ states: [], districts: [] }));
    return () => { live = false; };
  }, [value.state_id]);
  return (
    <>
      <Field label="State">
        <SearchableSelect size="sm" placeholder="All states" value={value.state_id || ""} data-testid="flt-state"
          onChange={(e) => onChange({ ...value, state_id: e.target.value, district_id: "" })}>
          {opts.states.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.count})</option>)}
        </SearchableSelect>
      </Field>
      <Field label="District">
        <SearchableSelect size="sm" placeholder="All districts" value={value.district_id || ""} data-testid="flt-district"
          onChange={(e) => onChange({ ...value, district_id: e.target.value })}>
          {opts.districts.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.count})</option>)}
        </SearchableSelect>
      </Field>
    </>
  );
};

// query params without empty values
export const cleanParams = (o) => {
  const p = {};
  Object.entries(o || {}).forEach(([k, v]) => {
    if (v === "" || v === null || v === undefined || v === false) return;
    p[k] = v === true ? 1 : v;
  });
  return p;
};
