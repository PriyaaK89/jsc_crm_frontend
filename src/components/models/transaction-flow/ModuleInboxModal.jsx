// ABS (Advance Booking), Business Plan, Additional Discount and Leave notifications of the dashboard bell.
// Both modules write to beat_notifications (the table the APK bell reads); this modal lists the
// logged-in user's own rows of one category through the existing endpoint
//   GET   /beat-plan/notifications?category=ABS|BP|ADR|LEAVE&page&limit
//   PATCH /beat-plan/notifications/:id/read
//   PATCH /beat-plan/notifications/read-all?category=
// The server returns only the caller's notifications (user_id), so nobody sees another
// user's alerts. Opening a row marks it read and goes to the booking / plan / target sheet; the
// page itself checks the user's access.
import {
  Modal, ModalBody, ModalContent, ModalHeader, ModalOverlay, ModalCloseButton,
  VStack, Text, Box, Badge, Spinner, Center, Flex, Button,
} from "@chakra-ui/react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import API from "../../../services/api";
import { usePermissions } from "../../../context/PermissionContext"; // NEW (Package X): HOL links only where the user may go
import { API_ENDPOINTS } from "../../../services/endpoints";

// per category: header, empty text, label of each type, and where a row opens
export const INBOX_CATEGORIES = {
  ABS: {
    title: "Advance Booking (ABS) Notifications",
    empty: "No advance booking notifications",
    emptyHint: "Booking approvals, payments and dispatch updates appear here.",
    gradient: "linear(to-r, teal.600, teal.500)",
    accent: "teal",
    // ref_id = booking id
    route: (n) => (n.ref_id ? `/advance-booking/bookings/${n.ref_id}` : "/advance-booking/bookings"),
    actionTypes: ["ABS_SUBMITTED"],
  },
  BP: {
    title: "Business Plan Notifications",
    empty: "No business plan notifications",
    emptyHint: "Plan and target sheet approvals, revisions and decisions appear here.",
    gradient: "linear(to-r, green.700, green.500)",
    accent: "green",
    // ref_id = target sheet id (BP_SHEET_*) or business plan id (BP_PLAN_*)
    route: (n) => {
      const type = String(n.type || "");
      if (type.startsWith("BP_SHEET_")) return n.ref_id ? `/business-plan/target-sheets/${n.ref_id}` : "/business-plan/target-sheets";
      return n.ref_id ? `/business-plan/plans/${n.ref_id}` : "/business-plan/plans";
    },
    actionTypes: ["BP_SHEET_SUBMITTED", "BP_PLAN_SUBMITTED", "BP_SHEET_REVISION_REQUESTED"],
  },
  // the bell already shows an "Additional Discount" button (NotificationBtn); this is its inbox
  ADR: {
    title: "Additional Discount Notifications",
    empty: "No additional discount notifications",
    emptyHint: "Discount requests to approve, decisions, clarifications and expiry notices appear here.",
    gradient: "linear(to-r, orange.600, orange.400)",
    accent: "orange",
    // ref_id = request id; the detail page shows the decision buttons the server allows
    route: (n) => (n.ref_id ? `/additional-discount/requests/${n.ref_id}` : "/additional-discount/dashboard"),
    // the ones that ask the reader to act (adrConstants.ACTION_NOTIFY)
    actionTypes: ["ADR_SUBMITTED", "ADR_FINAL_PENDING", "ADR_CLARIFICATION_REPLIED", "ADR_CLARIFICATION"],
  },
  // leave requests: approvers get LEAVE_SUBMITTED, the employee LEAVE_APPROVED / LEAVE_REJECTED
  LEAVE: {
    title: "Leave Request Notifications",
    empty: "No leave notifications",
    emptyHint: "New leave requests to approve and leave decisions appear here.",
    gradient: "linear(to-r, purple.600, purple.400)",
    accent: "purple",
    // ref_id = leave request id; the page opens that request
    route: (n) => (n.ref_id ? `/hr-mgmt/leave-requests?id=${n.ref_id}` : "/hr-mgmt/leave-requests"),
    actionTypes: ["LEAVE_SUBMITTED"],
  },
  // NEW — distributor agreement requests: approvers get AGR_SUBMITTED,
  // the employee AGR_APPROVED / AGR_REJECTED
  AGR: {
    title: "Agreement Request Notifications",
    empty: "No agreement notifications",
    emptyHint: "Distributor agreement requests to approve and their decisions appear here.",
    gradient: "linear(to-r, teal.600, teal.400)",
    accent: "teal",
    // ref_id = agreement request id; the page opens that request
    route: (n) => (n.ref_id ? `/distributor/agreement-requests?id=${n.ref_id}` : "/distributor/agreement-requests"),
    actionTypes: ["AGR_SUBMITTED"],
  },
  // NEW (careers) — a candidate applied on the website (job or General Application);
  // sent to VIEW_JOB_APPLICATIONS holders and Admin / Super Admin
  CAREER: {
    title: "Recruitment Notifications",
    empty: "No recruitment notifications",
    emptyHint: "New job applications from the website appear here.",
    gradient: "linear(to-r, blue.700, blue.500)",
    accent: "blue",
    // ref_id = application id; the page opens that application
    route: (n) => (n.ref_id ? `/hr-mgmt/careers/applications?id=${n.ref_id}` : "/hr-mgmt/careers/applications"),
    actionTypes: ["CAREER_APPLICATION_NEW"],
  },
  // NEW (Incentive Management) — INC_SCHEME_ASSIGNED / INC_APPROVED / INC_PAID go to the employee,
  // INC_DISPUTE_RAISED to Admin, Super Admin and Resolve Incentive Disputes holders
  INC: {
    title: "Incentive Notifications",
    empty: "No incentive notifications",
    emptyHint: "Scheme assignments, approvals, payments and disputes appear here.",
    gradient: "linear(to-r, green.800, green.600)",
    accent: "green",
    // ref_id = assignment id (assigned), calculation id (approved / paid) or dispute id (dispute)
    route: (n) => (String(n.type || "") === "INC_DISPUTE_RAISED" ? "/incentives/manage?tab=disputes" : "/incentives/manage?tab=my"),
    actionTypes: ["INC_DISPUTE_RAISED"],
  },
  // NEW (Package V) — an employee created / edited / (de)activated a beat for himself, or a manager
  // changed it; sent to the employee, his managers and Admin / Super Admin. ref_id = beat id.
  EBEAT: {
    title: "Employee Beat Notifications",
    empty: "No employee beat notifications",
    emptyHint: "Beats employees create for themselves in the APK, and changes to them, appear here.",
    gradient: "linear(to-r, cyan.700, cyan.500)",
    accent: "cyan",
    route: () => "/misc/beatPlan?tab=employee-beats",
    actionTypes: [],
  },
  // NEW (Package X) — holidays: HOL_REMINDER (everyone, the day before a non-Sunday holiday),
  // HOL_ATT_SUBMITTED (approvers), HOL_ATT_INFO (reporting manager, information only),
  // HOL_ATT_APPROVED / HOL_ATT_REJECTED (the employee). ref_id = holiday id (reminder) or request id.
  HOL: {
    title: "Holiday Notifications",
    empty: "No holiday notifications",
    emptyHint: "Holiday reminders and requests to work on a holiday appear here.",
    gradient: "linear(to-r, orange.600, orange.400)",
    accent: "orange",
    // null = the user has no page for it (e.g. a manager informed without the permission): it is
    // only marked read
    route: (n, can = () => true) => {
      const t = String(n.type || "");
      if (t === "HOL_ATT_SUBMITTED" || t === "HOL_ATT_INFO") {
        if (!can(["VIEW_HOLIDAY_ATTENDANCE", "APPROVE_HOLIDAY_ATTENDANCE"])) return null;
        return n.ref_id ? `/hr-mgmt/leave-requests?tab=holiday-attendance&hid=${n.ref_id}` : "/hr-mgmt/leave-requests?tab=holiday-attendance";
      }
      return can(["VIEW_HOLIDAY", "CREATE_HOLIDAY", "UPDATE_HOLIDAY", "DELETE_HOLIDAY"]) ? "/hr-mgmt/yearly-holiday-calendar-list" : null;
    },
    actionTypes: ["HOL_ATT_SUBMITTED"],
  },
};

const PAGE_SIZE = 30;

const typeLabel = (type) =>
  String(type || "")
    .replace(/^(ABS|BP|ADR|LEAVE|AGR|CAREER|INC|EBEAT|HOL)_/, "") // CHANGED (Package X): + HOL
    .replaceAll("_", " ")
    .toLowerCase();

const ModuleInboxModal = ({ isOpen, onClose, category, onCountChange }) => {
  const cfg = INBOX_CATEGORIES[category] || null;
  const { can } = usePermissions(); // NEW (Package X)
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const load = useCallback(
    async (nextPage = 1) => {
      if (!cfg) return;
      setIsLoading(true);
      try {
        const res = await API.get(API_ENDPOINTS.beat_notifications, {
          params: { category, page: nextPage, limit: PAGE_SIZE, ...(unreadOnly ? { unread: 1 } : {}) },
        });
        const d = res.data?.data || {};
        const rows = Array.isArray(d.items) ? d.items : [];
        setItems((prev) => (nextPage === 1 ? rows : [...prev, ...rows]));
        setTotal(Number(d.total) || 0);
        setPage(nextPage);
      } catch (error) {
        console.log(error);
        if (nextPage === 1) setItems([]);
      } finally {
        setIsLoading(false);
      }
    },
    [category, cfg, unreadOnly],
  );

  useEffect(() => {
    if (isOpen) load(1);
  }, [isOpen, load]);

  const markRead = async (item) => {
    if (item.is_read) return;
    setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n)));
    try {
      await API.patch(API_ENDPOINTS.beat_notification_read(item.id));
    } catch (err) {
      console.log(err);
    }
    onCountChange?.();
  };

  const open = async (item) => {
    await markRead(item);
    onClose();
    // CHANGED (Package X): a route may need the user's permissions; null = nothing to open
    const to = cfg.route(item, can);
    if (to) navigate(to);
  };

  const markAllRead = async () => {
    try {
      // only this category: the other bell categories keep their unread state
      await API.patch(API_ENDPOINTS.beat_notifications_read_all, null, { params: { category } });
      setItems((prev) => (unreadOnly ? [] : prev.map((n) => ({ ...n, is_read: 1 }))));
      onCountChange?.();
    } catch (err) {
      console.log(err);
    }
  };

  if (!cfg) return null;
  const hasUnread = items.some((n) => !n.is_read);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside" isCentered>
      <ModalOverlay bg="blackAlpha.500" backdropFilter="blur(4px)" />
      <ModalContent borderRadius="16px" overflow="hidden" boxShadow="2xl" maxH="80vh">
        <ModalHeader
          bgGradient={cfg.gradient}
          color="white" py={4} px={6}
          fontSize="lg" fontWeight="500" letterSpacing="0.3px" lineHeight="12px !important">
          <Flex justify="space-between" align="center" pr={8}>
            <Text>{cfg.title}</Text>
            {hasUnread && (
              <Text fontSize="12px" fontWeight="400" cursor="pointer" _hover={{ textDecoration: "underline" }} onClick={markAllRead}>
                Mark all as read
              </Text>
            )}
          </Flex>
        </ModalHeader>

        <ModalCloseButton color="white" top="8px" right="8px" bg="whiteAlpha.200"
          fontSize="14px" _hover={{ bg: "whiteAlpha.300" }} transition="all 0.2s ease" />

        <ModalBody bg="gray.50" py={4} px={4}>
          <Flex gap={2} mb={3}>
            <Button size="xs" variant={unreadOnly ? "solid" : "outline"} colorScheme={cfg.accent} onClick={() => setUnreadOnly(true)}>
              Unread
            </Button>
            <Button size="xs" variant={!unreadOnly ? "solid" : "outline"} colorScheme={cfg.accent} onClick={() => setUnreadOnly(false)}>
              All
            </Button>
          </Flex>

          {isLoading && items.length === 0 ? (
            <Center py={12}>
              <Spinner size="lg" color={`${cfg.accent}.500`} thickness="3px" />
            </Center>
          ) : items.length === 0 ? (
            <Center py={14}>
              <Box textAlign="center">
                <Text fontWeight="600" color="var(--chakra-colors-tx-gray-700)">{cfg.empty}</Text>
                <Text fontSize="sm" color="gray.500" mt={1}>{cfg.emptyHint}</Text>
              </Box>
            </Center>
          ) : (
            <VStack spacing={4} align="stretch">
              {items.map((item) => {
                const isUnread = !item.is_read;
                const needsAction = cfg.actionTypes.includes(item.type);
                return (
                  <Box key={item.id} bg="surface.card"
                    borderRadius="12px" borderWidth="1px"
                    borderColor={isUnread ? `${cfg.accent}.200` : "gray.200"}
                    overflow="hidden" boxShadow={isUnread ? "md" : "sm"}
                    transition="all .25s ease" cursor="pointer"
                    _hover={{ transform: "translateY(-2px)", boxShadow: "lg" }}
                    onClick={() => open(item)}>
                    <Box h="4px" bg={needsAction ? "orange.400" : `${cfg.accent}.400`} />
                    <Box p={4}>
                      <Flex justify="space-between" align="center" mb={1} gap={2}>
                        <Flex align="center" gap={2}>
                          {isUnread && <Box w="10px" h="10px" borderRadius="full" bg={`${cfg.accent}.500`} flexShrink={0} />}
                          <Text fontSize="12px" fontWeight="700" color="var(--chakra-colors-tx-gray-800)">{item.title}</Text>
                        </Flex>
                        <Flex gap={2} flexShrink={0}>
                          {isUnread && (
                            <Badge colorScheme={cfg.accent} variant="subtle" px={3} py={0.5} borderRadius="full" fontSize="11px">NEW</Badge>
                          )}
                          <Badge colorScheme={needsAction ? "orange" : "gray"} px={3} py={0.5} borderRadius="full" fontSize="11px" textTransform="capitalize">
                            {typeLabel(item.type)}
                          </Badge>
                        </Flex>
                      </Flex>
                      {item.message && (
                        <Text fontSize="12px" color="var(--chakra-colors-tx-gray-700)" lineHeight="1.8">{item.message}</Text>
                      )}
                      <Flex justify="space-between" align="center" mt={2} pt={1} borderTop="1px solid" borderColor="gray.100">
                        <Text fontSize="xs" color={needsAction ? "orange.600" : `${cfg.accent}.600`} fontWeight="700">
                          {needsAction ? "Open to review & decide" : "Open"}
                        </Text>
                        <Flex align="center" gap={3}>
                          {isUnread && (
                            <Text
                              fontSize="xs" color="gray.500" cursor="pointer" _hover={{ textDecoration: "underline" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                markRead(item);
                              }}>
                              Mark read
                            </Text>
                          )}
                          {item.created_at && (
                            <Text fontSize="xs" color="gray.500" fontWeight="500">
                              {new Date(item.created_at).toLocaleDateString()}
                              {" • "}
                              {new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </Text>
                          )}
                        </Flex>
                      </Flex>
                    </Box>
                  </Box>
                );
              })}
              {items.length < total && (
                <Button size="sm" variant="outline" onClick={() => load(page + 1)} isLoading={isLoading}>
                  Load more ({total - items.length} more)
                </Button>
              )}
            </VStack>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default ModuleInboxModal;
