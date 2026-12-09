import API from "../services/api";
import { API_ENDPOINTS } from "../services/endpoints";

export const fetchStockItemDropdown = async () => {
  try {
    const response = await API.get(API_ENDPOINTS.GET_STOCK_ITEM_DROPDOWN);
    return response?.data?.data || [];
  } catch (error) {
    console.log("Error fetching stock items", error);
    return [];
  }
};

// ================= NEXT VOUCHER NO =================

export const fetchNextVoucherNo = async (voucherType) => {
    if (!voucherType ) {
    return null;
  }

  try {
    const response = await API.get(
      `${API_ENDPOINTS.GET_NEXTVOUCHER_NO}?voucher_type=${voucherType}`,
    );

    return {
      voucher_no: response?.data?.voucher_no,
      voucher_type_id: response?.data?.voucher_type_id,
      nextSequence: response?.data?.nextSequence,
    };
  } catch (err) {
   throw err;
}
};


export const fetchGodownList = async () => {
  try {
    const response = await API.get(API_ENDPOINTS.godown_list);

    return response?.data?.data || [];
  } catch (error) {
    console.log("Error fetching godowns", error);
    return [];
  }
};

// ================= LEDGER =================

export const fetchLedgerDropdown = async () => {
  try {
    const response = await API.get(API_ENDPOINTS.GET_LEDGER_DROPDOWN);

    return response?.data?.data || [];
  } catch (error) {
    console.log("Error fetching ledger", error);
    return [];
  }
};

export const fetchAssignedLedgerDropdown = async () => {
    try {
      const response = await API.get(API_ENDPOINTS.GET_ASSIGNED_LEDGERS_LIST);
      return response?.data?.data || [];
      // if (res.status === 200) setLedger(res.data.data);
    } catch (err) {
      console.error("Error fetching assigned ledgers", err);
      return [];
    }
  };

// ================= AVAILABLE STOCK =================

export const fetchAvailableStock = async ({ itemId, godownId }) => {
  if (!itemId || !godownId) return 0;

  try {
    const response = await API.get(
      `${API_ENDPOINTS.GET_AVAILABLE_QTY_OF_STOCK}?item_id=${itemId}&godown_id=${godownId}`,
    );

    return response?.data?.data?.available_stock || 0;
  } catch (error) {
    console.log("Error fetching stock", error);
    return 0;
  }
};

// ================= BATCHES =================

// CHANGED (stock-ledger): optional { includeNegative } — the sale forms also list batches
// whose stock is below zero; every other screen keeps the existing list (above zero only)
export const fetchBatches = async (itemId, godownId, { includeNegative = false } = {}) => {
  if (!itemId || !godownId) return [];

  try {
    const response = await API.get(
      `${API_ENDPOINTS.GET_BATCH_BY_STOCK_ITEM_ID}?item_id=${itemId}&godown_id=${godownId}${includeNegative ? "&include_negative=1" : ""}`,
    );

    return response?.data?.data || [];
  } catch (error) {
    console.log("Batch fetch error", error);
    return [];
  }
};

// ================= PURCHASE LEDGER =================

export const fetchPurchaseLedgerDropdown = async () => {
  try {
    const response = await API.get(API_ENDPOINTS.GET_PURCHASE_LEDGER_DROPDOWN);

    return response?.data?.data || [];
  } catch (error) {
    console.log("Error fetching purchase ledger", error);

    return [];
  }
};

// ================= SUPPLIER DROPDOWN =================

export const fetchSupplierDropdown = async () => {
  try {
    const response = await API.get(API_ENDPOINTS.GET_SUPPLIER_DROPDOWN);

    return response?.data?.data || [];
  } catch (error) {
    console.log("Error fetching supplier dropdown", error);

    return [];
  }
};

// export const fetchStockItemDetailsByID = async (itemId) => {
//   if (!itemId) return null;
//   try {
//     const res = await API.get(`${API_ENDPOINTS.getStockItemById}/${itemId}`);
//     if (res?.status === 200) {
//       const d = res?.data?.data;
//       return {
//         unit_name: d?.base_unit_name || "",
//         unit_id: d?.unit_id || "",
//         rate: Number(d?.opening_stock?.rate || 0),
//         available_qty: Number(d?.opening_stock?.quantity || 0),

//          base_unit_value: Number(d?.base_unit_value || 1),
//         alt_unit_id: d?.alt_unit_id || "",
//         alt_unit_value: Number(d?.alternative_unit_value || 0),
//         alt_unit_name: d?.alternative_unit_name || "",

//         bulk_unit_id: d?.bulk_unit_id || "",
//         bulk_unit_value: Number(d?.bulk_unit_value || 0),   // e.g. 1
//         bulk_base_value: Number(d?.bulk_base_value || 0),   // e.g. 20 — the missing piece
//         bulk_unit_name: d?.bulk_unit_name || "",

//         supercash_price: Number(d?.opening_stock?.supercash_price || 0),
//         gst_applicable: Number(d?.gst_applicable || 0),
//         rate_of_duty: Number(d?.rate_of_duty || 0),
//       };
//     }
//   } catch (err) {
//     console.error("Stock item details fetch error", err);
//   }
//   return null;
// };

export const fetchStockItemDetailsByID = async (itemId) => {
  if (!itemId) return null;
  try {
    const res = await API.get(`${API_ENDPOINTS.getStockItemById}/${itemId}`);
    if (res?.status === 200) {
      const d = res?.data?.data;
      const gst = d?.gst_details;

      // Prefer gst_details.integrated_tax (source of truth); fall back to rate_of_duty
      const rateOfDuty = Number(
        gst?.integrated_tax ?? d?.rate_of_duty ?? 0
      );

      return {
        unit_name: d?.base_unit_name || "",
        unit_id: d?.unit_id || "",
        rate: Number(d?.opening_stock?.rate || 0),
        // unchanged for the screens that already use it (purchase, notes ...)
        available_qty: Number(d?.opening_stock?.quantity || 0),
        // NEW (stock-ledger): current stock from the stock movements (base unit);
        // the sale forms show this as "Total Quantity"
        current_qty: Number(d?.current_stock?.total_qty ?? d?.opening_stock?.quantity ?? 0),
        current_stock_by_godown: Array.isArray(d?.current_stock?.by_godown) ? d.current_stock.by_godown : [],

        base_unit_value: Number(d?.base_unit_value || 1),
        alt_unit_id: d?.alternative_unit_id || "",
        alt_unit_value: Number(d?.alternative_unit_value || 0),
        alt_unit_name: d?.alternative_unit_name || "",

        bulk_unit_id: d?.bulk_unit_id || "",
        bulk_unit_value: Number(d?.bulk_unit_value || 0),
        bulk_base_value: Number(d?.bulk_base_value || 0),
        bulk_unit_name: d?.bulk_unit_name || "",

        supercash_price: Number(d?.opening_stock?.supercash_price || 0),
        gst_applicable: Number(d?.gst_applicable || 0),
        rate_of_duty: rateOfDuty,

        // optional: keep the split values available directly too,
        // useful if integrated_tax and (central+state) ever diverge
        cgst_rate: Number(gst?.central_tax || rateOfDuty / 2),
        sgst_rate: Number(gst?.state_tax || rateOfDuty / 2),
      };
    }
  } catch (err) {
    console.error("Stock item details fetch error", err);
  }
  return null;
};

export const fetchLedgerDetailsByID = async (ledgerId) => {
  if (!ledgerId) return null;
  try {
    const res = await API.get(`${API_ENDPOINTS.get_ledger_by_id}/${ledgerId}`);
    if (res?.status === 200) {
      const d = res?.data?.data;
      return {
        current_balance: d?.current_balance || "0.00",
        balance_type: d?.balance_type || "Dr",
        security_amount: d?.interest_configs?.[0]?.security_amount || "0.00",
        credit_limit: d?.credit_limit || "0.00",
        ledger_name: d?.ledger_name,
         employee_under: d.employee_under,
    employee_under_name: d.employee_under_name,
      };
    }
  } catch (err) {
    console.error("Ledger details fetch error", err);
  }
  return null;
};

// ================= CREATE PURCHASE =================

export const createPurchase = async (payload) => {
  try {
    const response = await API.post(API_ENDPOINTS.CREATE_PURCHASE, payload,   {
            headers: {
                "Content-Type":
                    "multipart/form-data",
            },
        });
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const fetchPendingBills = async (
  ledgerId
) => {

  if (!ledgerId) return [];
  try {
    const response = await API.get( `${API_ENDPOINTS.GET_PENDING_BILLS}/${ledgerId}` );
    return response?.data?.data || [];
  } catch (error) {
    console.log(error);
    return [];
  }
};

export const createReceipt = async (
  payload
) => {

  try {

    const response = await API.post(
      API_ENDPOINTS.CREATE_RECEIPT,
      payload
    );

    return response.data;

  } catch (error) {

    throw error;
  }
};
// NEW (stock-ledger) — random key per form, so a double click / retry is saved only once
export const newRequestKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  (typeof crypto !== "undefined" ? crypto : window.crypto).getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// NEW (stock-ledger) — ledger status labels and colours (Chakra colour schemes)
export const LEDGER_STATUS_META = {
  ACTIVE: { label: "Active", color: "green" },
  DEACTIVATED: { label: "Deactivated", color: "orange" },
  DEFAULTER: { label: "Deactivated (Defaulter)", color: "red" },
};
export const ledgerStatusMeta = (status) => LEDGER_STATUS_META[status || "ACTIVE"] || LEDGER_STATUS_META.ACTIVE;
