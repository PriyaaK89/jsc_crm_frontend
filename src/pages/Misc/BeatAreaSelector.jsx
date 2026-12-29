// pages/Misc/BeatAreaSelector.jsx — NEW (Package U, 24 Dec 2026)
// The area part of Create / Edit Beat (a part of Misc → Beat page → Manage Beats, not a page).
//
// 1. Loads the ASSIGNED employee's area sources: his named territories and his "Unnamed
//    assigned areas" (GET /beat-plan/areas/sources?employee_id=).
// 2. Opening a source shows District → Tehsil → Village with ONLY what he is authorised for
//    (GET /areas/tree, villages per tehsil with search: GET /areas/villages).
// 3. The user picks whole districts, tehsils and / or villages, mixed, from one or several sources.
//    Picking a parent removes its picked children (they are inside it); a child inside a picked
//    parent cannot be picked. A district / tehsil held only in part covers only its authorised
//    parts - the server stores exactly those (models/beatAuthorization.model.js).
// 4. A coverage summary is shown before saving. Legacy rows (saved before SQL U1) are listed
//    separately: they are kept as they are unless the user removes them.
// The server checks everything again; this part only follows what the server reports.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  HStack,
  Input,
  Spinner,
  Tag,
  TagCloseButton,
  TagLabel,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";

const errMsg = (e, fallback) => e?.response?.data?.message || fallback;

// one selected area: { territory_id|null, source_name, level, district_id, district_name,
//                      tehsil_id, tehsil_name, village_id, village_name, status? }
export const areaKey = (a) => `${a.level}:${a.level === "district" ? a.district_id : a.level === "tehsil" ? a.tehsil_id : a.village_id}`;
const srcKey = (id) => (id ? String(id) : "unnamed");

export const areaLabel = (a) =>
  a.level === "district"
    ? `${a.district_name} (whole district)`
    : a.level === "tehsil"
      ? `${a.district_name} / ${a.tehsil_name}`
      : `${a.district_name} / ${a.tehsil_name} / ${a.village_name}`;

// "Jaipur (whole district); Ajmer: Kishangarh, Beawar; Tonk / Malpura: 2 villages"
export const coverageText = (areas) => {
  const byD = new Map();
  for (const a of areas) {
    const k = a.district_name || String(a.district_id);
    if (!byD.has(k)) byD.set(k, { whole: false, tehsils: [], villages: new Map() });
    const d = byD.get(k);
    if (a.level === "district") d.whole = true;
    else if (a.level === "tehsil") d.tehsils.push(a.tehsil_name);
    else d.villages.set(a.tehsil_name, (d.villages.get(a.tehsil_name) || 0) + 1);
  }
  return [...byD.entries()]
    .map(([n, d]) => {
      if (d.whole) return `${n} (whole district)`;
      const parts = [...d.tehsils];
      for (const [t, c] of d.villages) parts.push(`${t}: ${c} village${c === 1 ? "" : "s"}`);
      return `${n}: ${parts.join(", ")}`;
    })
    .join("; ");
};

// is `a` inside (or equal to) `b`?
const inside = (a, b) => {
  if (b.level === "district") return a.district_id === b.district_id;
  if (b.level === "tehsil") return a.level !== "district" && a.tehsil_id === b.tehsil_id;
  return a.level === "village" && a.village_id === b.village_id;
};

const VillageList = ({ employeeId, source, district, tehsil, selected, onToggle, isCovered }) => {
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const limit = 100;

  useEffect(() => {
    let ignore = false;
    const t = setTimeout(() => {
      API.get(API_ENDPOINTS.beat_area_villages, {
        params: { employee_id: employeeId, territory_id: srcKey(source.territory_id), tehsil_id: tehsil.id, search, limit, offset },
      })
        .then((r) => !ignore && setData(r?.data?.data || { items: [], total: 0 }))
        .catch(() => !ignore && setData({ items: [], total: 0 }));
    }, 250);
    return () => {
      ignore = true;
      clearTimeout(t);
    };
  }, [employeeId, source.territory_id, tehsil.id, search, offset]);

  return (
    <Box pl={6} py={2} data-testid={`villages-${tehsil.id}`}>
      <Input size="xs" maxW="240px" mb={2} placeholder="Search village" value={search}
        onChange={(e) => { setOffset(0); setSearch(e.target.value); }} />
      {!data ? (
        <Spinner size="xs" />
      ) : (
        <>
          <Wrap spacing={2}>
            {data.items.map((v) => {
              const item = {
                territory_id: source.territory_id || null,
                source_name: source.name,
                level: "village",
                district_id: district.id,
                district_name: district.name,
                tehsil_id: tehsil.id,
                tehsil_name: tehsil.name,
                village_id: v.id,
                village_name: v.name,
              };
              const covered = isCovered(item);
              return (
                <WrapItem key={v.id}>
                  <Checkbox size="sm" isChecked={covered || !!selected[areaKey(item)]} isDisabled={covered}
                    onChange={() => onToggle(item)} data-testid={`village-${v.id}`}>
                    {v.name}
                  </Checkbox>
                </WrapItem>
              );
            })}
          </Wrap>
          {data.total > limit && (
            <HStack mt={2} spacing={2}>
              <Button size="xs" isDisabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</Button>
              <Text fontSize="xs">{offset + 1}-{Math.min(offset + limit, data.total)} of {data.total}</Text>
              <Button size="xs" isDisabled={offset + limit >= data.total} onClick={() => setOffset(offset + limit)}>Next</Button>
            </HStack>
          )}
        </>
      )}
    </Box>
  );
};

const SourceTree = ({ employeeId, source, selected, onToggle, isCovered }) => {
  const [tree, setTree] = useState(null);
  const [error, setError] = useState("");
  const [openD, setOpenD] = useState({});
  const [openT, setOpenT] = useState({});

  useEffect(() => {
    let ignore = false;
    setTree(null);
    API.get(API_ENDPOINTS.beat_area_tree, { params: { employee_id: employeeId, territory_id: srcKey(source.territory_id) } })
      .then((r) => !ignore && setTree(r?.data?.data || { districts: [] }))
      .catch((e) => {
        if (!ignore) {
          setError(errMsg(e, "Could not load the areas"));
          setTree({ districts: [] });
        }
      });
    return () => {
      ignore = true;
    };
  }, [employeeId, source.territory_id]);

  if (!tree) return <Spinner size="sm" />;
  if (error) return <Text fontSize="sm" color="var(--chakra-colors-tx-red-600)">{error}</Text>;

  return (
    <Box data-testid={`tree-${srcKey(source.territory_id)}`}>
      {tree.districts.map((d) => {
        const dItem = {
          territory_id: source.territory_id || null,
          source_name: source.name,
          level: "district",
          district_id: d.id,
          district_name: d.name,
          tehsil_id: null,
          tehsil_name: "",
          village_id: null,
          village_name: "",
        };
        return (
          <Box key={d.id} borderBottom="1px solid" borderColor="gray.100" py={1}>
            <HStack spacing={2}>
              <Button size="xs" variant="ghost" onClick={() => setOpenD((o) => ({ ...o, [d.id]: !o[d.id] }))}
                data-testid={`open-district-${d.id}`}>
                {openD[d.id] ? "−" : "+"}
              </Button>
              <Checkbox size="sm" isChecked={!!selected[areaKey(dItem)]} onChange={() => onToggle(dItem)}
                data-testid={`district-${d.id}`}>
                <Text as="span" fontWeight="600">{d.name}</Text>
                <Text as="span" fontSize="xs" color="gray.500">
                  {d.whole ? "  whole district" : "  only the assigned parts"}
                </Text>
              </Checkbox>
            </HStack>
            {openD[d.id] && (
              <Box pl={8}>
                {d.tehsils.map((t) => {
                  const tItem = {
                    ...dItem,
                    level: "tehsil",
                    tehsil_id: t.id,
                    tehsil_name: t.name,
                  };
                  const covered = isCovered(tItem);
                  return (
                    <Box key={t.id}>
                      <HStack spacing={2}>
                        <Checkbox size="sm" isChecked={covered || !!selected[areaKey(tItem)]} isDisabled={covered}
                          onChange={() => onToggle(tItem)} data-testid={`tehsil-${t.id}`}>
                          {t.name}
                          <Text as="span" fontSize="xs" color="gray.500">
                            {t.whole ? "  whole tehsil" : `  ${t.village_count} assigned village${t.village_count === 1 ? "" : "s"}`}
                          </Text>
                        </Checkbox>
                        {t.village_count > 0 && (
                          <Button size="xs" variant="link" onClick={() => setOpenT((o) => ({ ...o, [t.id]: !o[t.id] }))}
                            data-testid={`open-villages-${t.id}`}>
                            {openT[t.id] ? "Hide villages" : "Villages"}
                          </Button>
                        )}
                      </HStack>
                      {openT[t.id] && (
                        <VillageList employeeId={employeeId} source={source} district={d} tehsil={t}
                          selected={selected} onToggle={onToggle} isCovered={isCovered} />
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

const STATUS_TEXT = {
  NO_LONGER_ASSIGNED: "no longer assigned - remove it",
  OUTSIDE_ASSIGNED: "outside the employee's assigned areas",
};

const BeatAreaSelector = ({ employeeId, value, onChange, legacyAreas = [], onLegacyChange = () => {} }) => {
  const [sources, setSources] = useState(null);
  const [error, setError] = useState("");
  const [openSources, setOpenSources] = useState({});

  useEffect(() => {
    if (!employeeId) {
      setSources(null);
      return undefined;
    }
    let ignore = false;
    setSources(null);
    setError("");
    API.get(API_ENDPOINTS.beat_area_sources, { params: { employee_id: employeeId } })
      .then((r) => {
        if (ignore) return;
        const d = r?.data?.data || {};
        const list = [...(d.sources || []), ...(d.unnamed ? [d.unnamed] : [])];
        setSources(list);
      })
      .catch((e) => {
        if (!ignore) {
          setError(errMsg(e, "Could not load the employee's areas"));
          setSources([]);
        }
      });
    return () => {
      ignore = true;
    };
  }, [employeeId]);

  // the selected sources open automatically when editing
  useEffect(() => {
    if (!value.length) return;
    setOpenSources((o) => {
      const n = { ...o };
      for (const a of value) n[srcKey(a.territory_id)] = true;
      return n;
    });
  }, [value]);

  const selected = useMemo(() => Object.fromEntries(value.map((a) => [areaKey(a), a])), [value]);
  const isCovered = useCallback(
    (item) => value.some((a) => areaKey(a) !== areaKey(item) && inside(item, a)),
    [value],
  );

  const toggle = (item) => {
    const k = areaKey(item);
    if (selected[k]) {
      onChange(value.filter((a) => areaKey(a) !== k));
      return;
    }
    // picking a parent drops its picked children
    onChange([...value.filter((a) => !inside(a, item)), item]);
  };

  if (!employeeId) return <Text fontSize="sm" color="gray.500">Select the employee first.</Text>;
  if (sources === null) return <Spinner size="sm" />;

  return (
    <Box borderWidth="1px" borderColor="gray.200" borderRadius="lg" p={3} data-testid="beat-area-selector">
      {error && (
        <Alert status="warning" fontSize="sm" mb={2} borderRadius="md">
          <AlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Text fontSize="sm" fontWeight="600" mb={2}>Areas of the beat (from the employee's assigned areas)</Text>
      {!sources.length && !error && (
        <Text fontSize="sm" color="var(--chakra-colors-tx-gray-600)" mb={2} data-testid="no-sources">
          This employee has no assigned areas. The beat can still be made of parties only.
        </Text>
      )}
      {sources.map((s) => {
        const key = srcKey(s.territory_id);
        return (
          <Box key={key} mb={2} borderWidth="1px" borderColor="gray.100" borderRadius="md" p={2}>
            <HStack justify="space-between">
              <Checkbox size="sm" isChecked={!!openSources[key]}
                onChange={(e) => setOpenSources((o) => ({ ...o, [key]: e.target.checked }))} data-testid={`source-${key}`}>
                <Text as="span" fontWeight="600">{s.name}</Text>
                <Text as="span" fontSize="xs" color="gray.500">
                  {`  ${s.area_count} area${s.area_count === 1 ? "" : "s"}${s.level ? ` · ${s.level}` : ""}${s.districts && s.districts.length ? ` · ${s.districts.join(", ")}` : ""}`}
                </Text>
              </Checkbox>
              {!s.territory_id && <Badge>Unnamed</Badge>}
            </HStack>
            {openSources[key] && (
              <Box mt={2}>
                <SourceTree employeeId={employeeId} source={s} selected={selected} onToggle={toggle} isCovered={isCovered} />
              </Box>
            )}
          </Box>
        );
      })}

      {legacyAreas.length > 0 && (
        <Box mt={3} data-testid="legacy-areas">
          <Text fontSize="sm" fontWeight="600">
            Legacy areas <Badge colorScheme="orange">LEGACY</Badge>
          </Text>
          <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)" mb={1}>
            Saved before the new rules; kept exactly as they are (old tehsil rule) unless you remove them. Use
            "Legacy Beats → Convert" to move them to the new rules with a preview.
          </Text>
          <Wrap spacing={1}>
            {legacyAreas.map((a) => (
              <WrapItem key={`l-${a.id}`}>
                <Tag size="sm" colorScheme="orange" borderRadius="full">
                  <TagLabel>
                    {a.district_name} / {a.tehsil_name}
                    {a.status && STATUS_TEXT[a.status] ? ` (${STATUS_TEXT[a.status]})` : ""}
                  </TagLabel>
                  <TagCloseButton onClick={() => onLegacyChange(legacyAreas.filter((x) => x.id !== a.id))} />
                </Tag>
              </WrapItem>
            ))}
          </Wrap>
        </Box>
      )}

      <Box mt={3} bg="gray.50" borderRadius="md" p={2} data-testid="coverage-summary">
        <Text fontSize="sm" fontWeight="600">Coverage ({value.length + legacyAreas.length})</Text>
        {!value.length && !legacyAreas.length ? (
          <Text fontSize="xs" color="gray.500">No areas: a party-only beat.</Text>
        ) : (
          <>
            {value.length > 0 && <Text fontSize="sm">{coverageText(value)}</Text>}
            <Wrap spacing={1} mt={1}>
              {value.map((a) => (
                <WrapItem key={areaKey(a)}>
                  <Tag size="sm" colorScheme={a.status && a.status !== "OK" ? "red" : "teal"} borderRadius="full">
                    <TagLabel>
                      {a.source_name ? `${a.source_name}: ` : ""}{areaLabel(a)}
                      {a.status && STATUS_TEXT[a.status] ? ` (${STATUS_TEXT[a.status]})` : ""}
                    </TagLabel>
                    <TagCloseButton onClick={() => onChange(value.filter((x) => areaKey(x) !== areaKey(a)))} />
                  </Tag>
                </WrapItem>
              ))}
            </Wrap>
          </>
        )}
      </Box>
      <Flex mt={1}>
        <Text fontSize="xs" color="gray.500">
          A district or tehsil held only in part covers only its assigned parts. The server checks every area again.
        </Text>
      </Flex>
    </Box>
  );
};

export default BeatAreaSelector;
