import React, { useEffect, useState } from "react";
import { Box, Button } from "@chakra-ui/react";
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import NotificationModal from "../models/transaction-flow/NotificationModal";
import AlertTabModal from "../models/transaction-flow/AlertModal";
import DemoNotificationModal from "../models/transaction-flow/DemoNotificationModal";
import ModuleInboxModal from "../models/transaction-flow/ModuleInboxModal";
import { usePermissions } from "../../context/PermissionContext";
import { getRoutePermissions, HOL_TEAM_APPROVER } from "../../routes/routePermission";

// Central config: add a new module here and it "just works" everywhere
const NOTIFICATION_MODULES = {
  SALES: {
    label: "Sale Order",
    moduleType: "SALES",
    headerTitle: "Sales Order Notifications",
    emptyTitle: "No sales order notifications",
    routeBase: "sales",
    reviewLabel: "sales order",
  },
  RECEIPT: {
    label: "Receipt",
    moduleType: "RECEIPT",
    headerTitle: "Receipt Notifications",
    emptyTitle: "No receipt notifications",
    routeBase: "receipt",
    reviewLabel: "receipt voucher",
  },
  CREDIT_NOTE: {
    label: "Credit Note",
    moduleType: "CREDIT_NOTE",
    headerTitle: "Credit Note Notifications",
    emptyTitle: "No credit note notifications",
    routeBase: "credit-note",
    reviewLabel: "credit note",
  },
  PURCHASE: {
    label: "Purchase Order",
    moduleType: "PURCHASE",
    headerTitle: "Purchase Order Notifications",
    emptyTitle: "No purchase order notifications",
    routeBase: "purchase",
    reviewLabel: "purchase order",
  },
  DEBIT_NOTE: {
    label: "Debit Note",
    moduleType: "DEBIT_NOTE",
    headerTitle: "Debit Note Notifications",
    emptyTitle: "No debit note notifications",
    routeBase: "debit-note",
    reviewLabel: "debit note",
  },
  PAYMENT: {
    label: "Payment",
    moduleType: "PAYMENT",
    headerTitle: "Payment Notifications",
    emptyTitle: "No payment notifications",
    routeBase: "payment",
    reviewLabel: "payment voucher",
  },
};

const NotificationBtn = () => {
  const [counts, setCounts] = useState({
    sales: 0, purchase: 0, payment: 0, receipt: 0,
    credit_note: 0, debit_note: 0, alert: 0,  demo: 0,
    abs: 0, bp: 0, adr: 0, leave: 0,
  });
  const { can, adr } = usePermissions();
  // ABS / Business Plan / Additional Discount inbox (beat_notifications): "ABS" | "BP" | "ADR" | null
  const [inboxCategory, setInboxCategory] = useState(null);

  // Single piece of state instead of one boolean per modal
  const [activeModal, setActiveModal] = useState(null); // e.g. "SALES" | "RECEIPT" | null
  const [alertModalOpen, setAlertModalOpen] = useState(false);
    const [demoModalOpen, setDemoModalOpen] = useState(false);

  useEffect(() => {
    fetchCounts();
    fetchDemoCount();
    fetchModuleCounts();

    // const refresh = () => fetchDemoCount();
    // const timer = setInterval(refresh, 60000);            // poll every minute
    // window.addEventListener("focus", refresh);            // refresh on returning to the tab
    // window.addEventListener("demo-count-refresh", refresh); // refresh right after approve/reject

    // return () => {
    //   clearInterval(timer);
    //   window.removeEventListener("focus", refresh);
    //   window.removeEventListener("demo-count-refresh", refresh);
    // };
  }, []);



  const fetchDemoCount = async () => {
  try {
    const res = await API.get(API_ENDPOINTS.pending_approval_count);
    const d = res.data || {};
    // tolerant of the response shape, see note below
    const n = Number(d.pending_count ?? d.count ?? d.data ?? 0) || 0;
    setCounts((prev) => ({ ...prev, demo: n }));
  } catch (err) {
    console.log(err);
  }
};

  // unread ABS / Business Plan notifications of the logged-in user (GET /beat-plan/notifications/unread-count)
  const fetchModuleCounts = async () => {
    try {
      const res = await API.get(API_ENDPOINTS.beat_notifications_unread_count);
      const by = res.data?.data?.by_category || {};
      setCounts((prev) => ({
        ...prev,
        abs: Number(by.ABS) || 0,
        bp: Number(by.BP) || 0,
        adr: Number(by.ADR) || 0,
        leave: Number(by.LEAVE) || 0,
        agr: Number(by.AGR) || 0, // NEW — distributor agreement requests
        career: Number(by.CAREER) || 0, // NEW (careers) — new job applications
        inc: Number(by.INC) || 0, // NEW (Incentive Management) — scheme assigned / approved / paid / disputes
        ebeat: Number(by.EBEAT) || 0, // NEW (Package V) — employees' own beats
        hol: Number(by.HOL) || 0, // NEW (Package X) — holiday reminders / holiday attendance requests
      }));
    } catch (err) {
      console.log(err);
    }
  };

  const fetchCounts = async () => {
    try {
      const res = await API.get(API_ENDPOINTS.GET_ORDER_NOTIFICATION_COUNT);

      const result = {
        sales: 0, purchase: 0, payment: 0, receipt: 0,
        credit_note: 0, debit_note: 0, alert: 0,
      };

      res.data.data.forEach((item) => {
        if (item.module_type === "SALES" && item.notification_category === "APPROVAL") result.sales = item.total;
        if (item.notification_category === "STATUS") result.alert += item.total;
        if (item.module_type === "PURCHASE" && item.notification_category === "APPROVAL") result.purchase = item.total;
        if (item.module_type === "PAYMENT" && item.notification_category === "APPROVAL") result.payment = item.total;
        if (item.module_type === "RECEIPT" && item.notification_category === "APPROVAL") result.receipt = item.total;
        if (item.module_type === "CREDIT_NOTE" && item.notification_category === "APPROVAL") result.credit_note = item.total;
        if (item.module_type === "DEBIT_NOTE" && item.notification_category === "APPROVAL") result.debit_note = item.total;
      });

      // setCounts(result);
      setCounts((prev) => ({ ...prev, ...result }));
    } catch (err) {
      console.log(err);
    }
  };



  const buttons = [
    { label: "Open MailBox" },
    { label: "Receipt", count: counts.receipt, moduleKey: "RECEIPT" },
    { label: "Payment", count: counts.payment, moduleKey: "PAYMENT" },
    { label: "Debit Note", count: counts.debit_note, moduleKey: "DEBIT_NOTE" },
    { label: "Credit Note", count: counts.credit_note, moduleKey: "CREDIT_NOTE" },
    { label: "Sale Order", count: counts.sales, moduleKey: "SALES" },
    { label: "Purchase Order", count: counts.purchase, moduleKey: "PURCHASE" },
    { label: "Alert", count: counts.alert },
    { label: "Demo Request", count: counts.demo },
    // shown to users who can open the module, or who have an unread notification of it
    ...(counts.abs > 0 || can(getRoutePermissions("/advance-booking/bookings") || [])
      ? [{ label: "ABS", count: counts.abs, inbox: "ABS" }]
      : []),
    ...(counts.bp > 0 || can(getRoutePermissions("/business-plan/plans") || [])
      ? [{ label: "Business Plan", count: counts.bp, inbox: "BP" }]
      : []),
    // Additional Discount: an RSM has no permission code, so /additional-discount/me decides
    ...(counts.adr > 0 || adr?.can_open_module
      ? [{ label: "Additional Discount", count: counts.adr, inbox: "ADR" }]
      : []),
    // Leave requests: approvers, or anybody with an unread leave notification (e.g. a decision)
    ...(counts.leave > 0 || can(["VIEW_LEAVE_REQUEST", "APPROVE_LEAVE_REQUEST"])
      ? [{ label: "Leave Requests", count: counts.leave, inbox: "LEAVE" }]
      : []),
    // NEW — distributor agreement requests: approvers, or anybody with an unread one
    ...(counts.agr > 0 || can(["APPROVE_DISTRIBUTOR_AGREEMENT"])
      ? [{ label: "Agreement Requests", count: counts.agr || 0, inbox: "AGR" }]
      : []),
    // NEW (careers) — new job applications: VIEW_JOB_APPLICATIONS holders (admins pass can()), or anybody with an unread one
    ...(counts.career > 0 || can(["VIEW_JOB_APPLICATIONS"])
      ? [{ label: "Recruitment", count: counts.career || 0, inbox: "CAREER" }]
      : []),
    // NEW (Incentive Management) — separate "Incentives" category (decision 39): anybody with an unread
    // incentive notification, plus dispute resolvers
    ...(counts.inc > 0 || can(["RESOLVE_INCENTIVE_DISPUTES"])
      ? [{ label: "Incentives", count: counts.inc || 0, inbox: "INC" }]
      : []),
    // NEW (Package V) — employees' own beats: anybody with an unread one, plus beat viewers
    ...(counts.ebeat > 0 || can(["VIEW_BEATS", "MANAGE_BEATS"])
      ? [{ label: "Employee Beats", count: counts.ebeat || 0, inbox: "EBEAT" }]
      : []),
    // NEW (Package X) — holidays: anybody with an unread one, plus holiday attendance approvers / viewers
    ...(counts.hol > 0 || can(["VIEW_HOLIDAY_ATTENDANCE", "APPROVE_HOLIDAY_ATTENDANCE", HOL_TEAM_APPROVER]) // + reporting managers (Dec 2026)
      ? [{ label: "Holidays", count: counts.hol || 0, inbox: "HOL" }]
      : []),
    { label: "E-Way Bill" },
    { label: "Whatsapp" },
  ];

  const activeConfig = activeModal ? NOTIFICATION_MODULES[activeModal] : null;

  return (
    <Box
      display="flex"
      justifyContent={{ base: "end", md: "flex-end" }}
      gap={{ base: 1, md: 2 }}
      flexWrap="wrap"
      width="100%"
      maxW="100%"
      mt={5} mb={5}
      p={{ base: 1, md: 3 }}>

      {/* One modal instance, reused for every module */}
      <NotificationModal
        isOpen={!!activeModal}
        onClose={() => setActiveModal(null)}
        moduleType={activeConfig?.moduleType}
        headerTitle={activeConfig?.headerTitle}
        emptyTitle={activeConfig?.emptyTitle}
        routeBase={activeConfig?.routeBase}
        reviewLabel={activeConfig?.reviewLabel}
      />

      <AlertTabModal isOpen={alertModalOpen} onClose={() => setAlertModalOpen(false)} />

 

       <DemoNotificationModal
        isOpen={demoModalOpen}
        onClose={() => { setDemoModalOpen(false); }}
        onCountChange={fetchDemoCount}
      />

      <ModuleInboxModal
        isOpen={!!inboxCategory}
        category={inboxCategory}
        onClose={() => { setInboxCategory(null); fetchModuleCounts(); }}
        onCountChange={fetchModuleCounts}
      />

      {buttons.map((btn, i) => (
        <Box key={i} position="relative">
          <Button
            color="white" height={{ base: "34px", sm: "34px", md: "38px" }}
            px={{ base: "6px", sm: "8px", md: "11px" }}
            bgGradient="linear(45deg, #325180, #8993b3)"
            transition="transform 0.6s ease-in-out"
            _hover={{
              bgGradient: "linear(45deg, #8993b3, #325180)",
              transform: "translateX(2px)",
              color: "white",
            }}
            variant="outline"
            borderRadius="lg"
            fontSize={{ sm: "10px", base: "9px", md: "11px" }}
            onClick={() => {
              if (btn.moduleKey) { setActiveModal(btn.moduleKey); return; }
              if (btn.inbox) { setInboxCategory(btn.inbox); return; }
              if (btn.label === "Alert") { setAlertModalOpen(true); }
                if (btn.label === "Demo Request") { setDemoModalOpen(true); return; } 
              if (btn.label === "E-Way Bill") { window.open("https://ewaybillgst.gov.in/", "_blank"); }
              if (btn.label === "Open MailBox") { window.open("http://jamidaraseeds.com/webmail", "_blank"); }
              if (btn.label === "Whatsapp") { window.open("https://web.whatsapp.com/send", "_blank"); }
            }}
            fontWeight="500">
            {btn.label}
          </Button>

          {btn.count !== undefined && (
            <Box
              position="absolute"
              top={{ base: "-4px", md: "-6px" }}
              right={{ base: "-2px", md: "-6px" }}
              bg="#db336b"
              color="white"
              borderRadius="full"
              fontSize={{ base: "8px", sm: "10px", md: "10px" }}
              fontWeight="bold"
              minW={{ base: "16px", md: "18px" }}
              h={{ base: "16px", md: "18px" }}
              display="flex"
              alignItems="center"
              justifyContent="center">
              {btn.count}
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
};

export default NotificationBtn;