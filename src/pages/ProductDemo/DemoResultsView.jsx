import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Box, Grid, Text, Badge, Button, Spinner, Center, Flex, HStack,
  Tabs, TabList, Tab, TabPanels, TabPanel, useToast,
} from "@chakra-ui/react";
import { CheckIcon } from "@chakra-ui/icons";
import { useNavigate, useParams } from "react-router-dom";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import ResultStagePanel from "./ResultStagePanel";
import FieldRouteMap from "./FieldRouteMap";
import ResultEntryForm from "./ResultEntryForm"; // NEW (22 Dec 2026)

const STATUS_COLOR = { APPROVED: "blue", IN_PROGRESS: "orange", COMPLETED: "green" };
const STAGES = [
  { no: 1, title: "Sowing" },
  { no: 2, title: "Crop Growth" },
  { no: 3, title: "Final Evaluation" },
];
const RESULT_OPEN_STATUSES = ["APPROVED", "IN_PROGRESS"];

const pretty = (v) =>
  v ? String(v).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "";

const InfoItem = ({ label, value }) => (
  <Box>
    <Text fontSize="10px" color="gray.500" textTransform="uppercase">{label}</Text>
    <Text fontSize="13px" fontWeight="600" color="var(--chakra-colors-tx-gray-800)">{value || "-"}</Text>
  </Box>
);

// CHANGED (22 Dec 2026, product-wise results): each customer's results are shown and entered
// PER PRODUCT. A result / track saved before the change (no product) belongs to the first product.
const DemoResultsView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const panelRef = useRef(null);

  const [demo, setDemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [tabIndex, setTabIndex] = useState(0);

  const [tracks, setTracks] = useState([]);

  const firstItemId = demo?.items?.[0]?.id ?? null;
  const itemOf = (row) => (row.demo_item_id === null || row.demo_item_id === undefined ? firstItemId : Number(row.demo_item_id));

  // results grouped by "customer:product" -> { 1: r, 2: r, 3: r }
  const byCustomerItem = useMemo(() => {
    const map = new Map();
    const first = demo?.items?.[0]?.id ?? null;
    (demo?.results || []).forEach((r) => {
      const item = r.demo_item_id === null || r.demo_item_id === undefined ? first : Number(r.demo_item_id);
      const key = `${r.demo_request_customer_id}:${item}`;
      if (!map.has(key)) map.set(key, {});
      map.get(key)[r.result_no] = r;
    });
    return map;
  }, [demo]);

  // products that need results for a customer (backend: customers[].product_progress)
  const productsOf = (c) => {
    const list = (c?.product_progress || []).filter((p) => p.applicable);
    if (list.length) return list;
    const first = demo?.items?.[0];
    return first ? [{ demo_item_id: first.id, item_name: first.item_name, crop_name: first.result_crop_name, results_count: Number(c?.results_count) || 0, next_result_no: (Number(c?.results_count) || 0) + 1, result_status: c?.result_status }] : [];
  };

  const latestTab = (customerId, itemId, grouped = byCustomerItem) => {
    const got = grouped.get(`${customerId}:${itemId}`) || {};
    const nos = Object.keys(got).map(Number);
    if (!nos.length) return 0;
    return Math.min(Math.max(...nos), 2); // the next stage, or the last one when all are done
  };

  // one track per (customer, product, stage): prefer the one linked to the submitted result
  const trackFor = (customerId, itemId, stageNo) => {
    const list = tracks.filter(
      (t) =>
        Number(t.demo_request_customer_id) === Number(customerId) &&
        itemOf(t) === Number(itemId) &&
        Number(t.result_no) === stageNo
    );
    return list.find((t) => t.linked) || list[list.length - 1] || null;
  };

  const load = async ({ keep = false } = {}) => {
    if (!keep) setLoading(true);
    try {
      const res = await API.get(API_ENDPOINTS.get_demo_request_details(id));
      const d = res?.data?.data;
      setDemo(d);

      try {
        const tr = await API.get(API_ENDPOINTS.demo_tracks(id));
        setTracks(tr?.data?.data || []);
      } catch {
        setTracks([]);
      }

      if (!keep) {
        const customers = d?.customers || [];
        const first = customers.find((c) => Number(c.results_count) > 0 || (c.product_progress || []).some((p) => p.results_count > 0)) || customers[0];
        if (first) {
          const prods = (first.product_progress || []).filter((p) => p.applicable);
          const item = (prods.find((p) => p.result_status !== "COMPLETED") || prods[0] || { demo_item_id: d?.items?.[0]?.id }).demo_item_id;
          setSelectedId(first.id);
          setSelectedItemId(item ?? null);
          const grouped = new Map();
          const fi = d?.items?.[0]?.id ?? null;
          (d?.results || []).forEach((r) => {
            const key = `${r.demo_request_customer_id}:${r.demo_item_id ?? fi}`;
            if (!grouped.has(key)) grouped.set(key, {});
            grouped.get(key)[r.result_no] = r;
          });
          setTabIndex(latestTab(first.id, item, grouped));
        }
      }
    } catch (e) {
      toast({
        title: e?.response?.data?.message || "Failed to load demo",
        status: "error", duration: 3000, isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const selectCustomer = (c) => {
    const prods = productsOf(c);
    const item = (prods.find((p) => p.result_status !== "COMPLETED") || prods[0] || {}).demo_item_id ?? null;
    setSelectedId(c.id);
    setSelectedItemId(item);
    setTabIndex(latestTab(c.id, item));
    if (window.innerWidth < 768) {
      setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  };

  const selectProduct = (p) => {
    setSelectedItemId(p.demo_item_id);
    setTabIndex(latestTab(selectedId, p.demo_item_id));
  };

  const onSaved = async (saved) => {
    await load({ keep: true });
    if (saved && saved.result_no) setTabIndex(Math.min(saved.result_no, 2));
  };

  if (loading) return <Center py={20}><Spinner size="xl" color="var(--chakra-colors-dktx-h4f9190)" /></Center>;
  if (!demo) return <Center py={20}><Text color="gray.500">Demo not found</Text></Center>;

  const customers = demo.customers || [];
  const selected = customers.find((c) => c.id === selectedId);
  const selectedProducts = selected ? productsOf(selected) : [];
  const selectedProduct = selectedProducts.find((p) => Number(p.demo_item_id) === Number(selectedItemId)) || selectedProducts[0] || null;
  const itemKey = selectedProduct ? selectedProduct.demo_item_id : null;
  const selectedResults = byCustomerItem.get(`${selectedId}:${itemKey}`) || {};
  const doneCount = customers.filter((c) => c.result_status === "COMPLETED").length;
  const items = demo.items || [];
  const productText = items.map((i) => `${i.item_name || ""}${i.qty ? ` (${Number(i.qty)} ${i.unit || ""})` : ""}`.trim()).filter(Boolean).join(", ");
  const cropText = [...new Set(items.map((i) => i.result_crop_name).filter(Boolean))].join(", ") || demo.crop_name;
  const canEnter = RESULT_OPEN_STATUSES.includes(demo.status);

  return (
    <>
      <Flex justify="space-between" align="center" mb={3} wrap="wrap" gap={2}>
        <Text className="action_heading">Demo Results – {demo.demo_no}</Text>
        <HStack>
          <Button size="sm" variant="outline" onClick={() => navigate("/product-demo/demo-results")}>
            Back to list
          </Button>
          <Button size="sm" variant="outline" colorScheme="teal"
            onClick={() => navigate(`/product-demo/view-demo-request/${demo.id}`)}>
            View request details
          </Button>
        </HStack>
      </Flex>

      {/* Summary */}
      <Box border="1px solid var(--chakra-colors-dkbd-hd0d7de)" borderRadius="6px" p={4} mb={4} bg="dkbg.hfafcfb">
        <Grid templateColumns={{ base: "1fr 1fr", md: "repeat(5, 1fr)" }} gap={4}>
          <InfoItem label={items.length > 1 ? "Products" : "Product"} value={productText || null} />
          <InfoItem label={items.length > 1 ? "Crops (per product)" : "Crop"} value={cropText} />
          <InfoItem label="Raised by" value={demo.created_by_name} />
          <InfoItem label="Field officer" value={demo.field_officer_name} />
          <Box>
            <Text fontSize="10px" color="gray.500" textTransform="uppercase">Status</Text>
            <Badge colorScheme={STATUS_COLOR[demo.status] || "gray"} fontSize="11px" mt="2px">
              {pretty(demo.status)}
            </Badge>
            <Text fontSize="11px" color="var(--chakra-colors-tx-gray-600)" mt={1}>
              {doneCount} of {customers.length} customers completed
            </Text>
          </Box>
        </Grid>
      </Box>

      {customers.length === 0 ? (
        <Center py={10}><Text color="gray.500" fontSize="13px">No customers on this demo</Text></Center>
      ) : (
        <Grid templateColumns={{ base: "1fr", md: "300px 1fr" }} gap={4} alignItems="start">
          {/* Customers */}
          <Box border="1px solid var(--chakra-colors-dkbd-hd0d7de)" borderRadius="6px" overflow="hidden">
            <Box bg="#4f9190" color="white" px={4} py={2}>
              <Text fontSize="sm" fontWeight="500">Customers ({customers.length})</Text>
            </Box>
            <Box maxH={{ base: "none", md: "560px" }} overflowY="auto">
              {customers.map((c) => {
                const active = c.id === selectedId;
                const prods = productsOf(c);
                return (
                  <Box key={c.id} px={3} py={3} cursor="pointer"
                    borderBottom="1px solid var(--chakra-colors-dkbd-heef2ef)"
                    bg={active ? "var(--chakra-colors-dkbg-he6f2f1)" : "var(--chakra-colors-surface-card)"}
                    borderLeft={active ? "4px solid #237086" : "4px solid transparent"}
                    _hover={{ bg: active ? "var(--chakra-colors-dkbg-he6f2f1)" : "var(--chakra-colors-dkbg-hf4f9f8)" }}
                    onClick={() => selectCustomer(c)} data-testid={`customer-${c.id}`}>
                    <Flex justify="space-between" align="start" gap={2}>
                      <Box>
                        <Text fontSize="13px" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">{c.party_name}</Text>
                        {c.party_firm_name && (
                          <Text fontSize="11px" color="gray.500">{c.party_firm_name}</Text>
                        )}
                      </Box>
                      <Badge colorScheme="purple" fontSize="9px">{c.party_type}</Badge>
                    </Flex>
                    {c.parent_name && (
                      <Text fontSize="10px" color="gray.500" mt={1}>Under {c.parent_name}</Text>
                    )}
                    {prods.map((p) => {
                      const got = byCustomerItem.get(`${c.id}:${p.demo_item_id}`) || {};
                      return (
                        <Flex key={p.demo_item_id} justify="space-between" align="center" mt={2} gap={2}>
                          <Text fontSize="11px" color="var(--chakra-colors-tx-gray-700)" noOfLines={1} title={p.item_name}>
                            {prods.length > 1 || items.length > 1 ? p.item_name : ""}
                          </Text>
                          <HStack spacing={1}>
                            {STAGES.map((s) => (
                              <Box key={s.no} w="20px" h="20px" borderRadius="full"
                                display="flex" alignItems="center" justifyContent="center"
                                bg={got[s.no] ? "green.500" : "gray.200"}
                                color={got[s.no] ? "white" : "gray.500"}
                                fontSize="10px" fontWeight="700" title={`${p.item_name}: Result ${s.no}`}>
                                {got[s.no] ? <CheckIcon boxSize="8px" /> : s.no}
                              </Box>
                            ))}
                          </HStack>
                        </Flex>
                      );
                    })}
                    <Flex justify="flex-end" mt={2}>
                      <Badge colorScheme={c.result_status === "COMPLETED" ? "green" : c.result_status === "IN_PROGRESS" ? "orange" : "gray"}
                        fontSize="9px">
                        {pretty(c.result_status)}
                      </Badge>
                    </Flex>
                  </Box>
                );
              })}
            </Box>
          </Box>

          {/* Results of the selected customer and product */}
          <Box ref={panelRef} border="1px solid var(--chakra-colors-dkbd-hd0d7de)" borderRadius="6px" overflow="hidden" scrollMarginTop="80px">
            <Box bg="#4f9190" color="white" px={4} py={2}>
              <Text fontSize="sm" fontWeight="500">
                {selected ? `Results – ${selected.party_name}` : "Select a customer"}
              </Text>
            </Box>
            {selected && (
              <Box p={{ base: 2, md: 4 }}>
                {/* NEW (22 Dec 2026): one product at a time — its own results, crop and tracking */}
                <Flex gap={2} wrap="wrap" mb={3} data-testid="product-pills">
                  {selectedProducts.map((p) => {
                    const on = selectedProduct && Number(p.demo_item_id) === Number(selectedProduct.demo_item_id);
                    return (
                      <Button key={p.demo_item_id} size="xs" variant={on ? "solid" : "outline"} colorScheme="teal"
                        onClick={() => selectProduct(p)} data-testid={`product-pill-${p.demo_item_id}`}>
                        {p.item_name}{p.crop_name ? ` · ${p.crop_name}` : " · no crop"} · {p.results_count}/3
                        {p.allocated_qty !== null && p.allocated_qty !== undefined ? ` · Qty ${p.allocated_qty}` : ""}
                      </Button>
                    );
                  })}
                </Flex>
                <Tabs isLazy index={tabIndex} onChange={setTabIndex} colorScheme="teal" variant="enclosed" isFitted>
                  <TabList>
                    {STAGES.map((s) => {
                      const done = !!selectedResults[s.no];
                      return (
                        <Tab key={s.no} fontSize={{ base: "11px", md: "13px" }} px={2}>
                          <Flex align="center" gap={2} direction={{ base: "column", md: "row" }}>
                            <Box w="18px" h="18px" borderRadius="full"
                              display="flex" alignItems="center" justifyContent="center"
                              bg={done ? "green.500" : "gray.300"} color="white" fontSize="10px" fontWeight="700">
                              {done ? <CheckIcon boxSize="8px" /> : s.no}
                            </Box>
                            <Text>{s.title}</Text>
                          </Flex>
                        </Tab>
                      );
                    })}
                  </TabList>
                  <TabPanels>
                    {STAGES.map((s) => {
                      const result = selectedResults[s.no];
                      const isNext = selectedProduct && Number(selectedProduct.results_count) + 1 === s.no;
                      return (
                        <TabPanel key={s.no} px={{ base: 1, md: 3 }} pt={4}>
                          {!result && isNext && canEnter ? (
                            <ResultEntryForm
                              key={`${selectedId}-${itemKey}-${s.no}`}
                              demoId={demo.id}
                              customerId={selectedId}
                              demoItemId={itemKey}
                              resultNo={s.no}
                              onSaved={onSaved}
                            />
                          ) : (
                            <ResultStagePanel stage={s.no} result={result} />
                          )}
                          <Box mt={4}>
                            <FieldRouteMap
                              key={`${selectedId}-${itemKey}-${s.no}-${trackFor(selectedId, itemKey, s.no)?.id || "none"}`}
                              track={trackFor(selectedId, itemKey, s.no)}
                            />
                          </Box>
                        </TabPanel>
                      );
                    })}
                  </TabPanels>
                </Tabs>
              </Box>
            )}
          </Box>
        </Grid>
      )}
    </>
  );
};

export default DemoResultsView;