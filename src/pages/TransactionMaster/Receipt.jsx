import React, { useContext, useEffect, useState } from "react";
import {
    Box, Text, Grid, GridItem, FormControl, FormLabel, Input, Select, Textarea, Table, Thead, Tbody, Tr, Th, Td, Button, Flex,
    Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, ModalFooter, Badge, Spinner, useToast, HStack,
    useDisclosure,
} from "@chakra-ui/react";
import { AsyncButton } from "../../components/common/AsyncButton"; // NEW (Package F): spinner + no double click
import API from "../../services/api";
import { API_ENDPOINTS } from "../../services/endpoints";
import useUsersapi from "../../Apis/GetUsersapi";
import { AuthContext } from "../../context/AuthContext";
import WhatsappMessageModal from "../../components/models/whatsappnotification/WhatsappMessageModal";
// NEW (transaction drafts)
import useTransactionDraft from "../../hook/useTransactionDraft";
import DraftActions from "../../components/Drafts/DraftActions";
import DraftBanner from "../../components/Drafts/DraftBanner";
import SearchableSelect from "../../components/common/SearchableSelect"; // NEW (31 Dec 2026, Package 9): type-to-search party / stock item lists
// NEW (1 Jan 2027, Package 12): bill-wise amount allocated automatically (first bill, next bills, then On Account)
// CHANGED (Package 14): step-by-step bill-wise flow. Previous: import { autoAllocateBills, allocatedTotal } ...
import { allocatedTotal, openFirstRows, selectBillStep, openNextRow, reallocateRows } from "../../utils/billWiseAutoAllocate";

// ─── helpers ──────────────────────────────────────────────────────────────────

const emptyEntry = () => ({
    ledger_id: "",
    current_balance: 0,
    amount: "",
    transaction_type: "",
    transaction_no: "",
    bank_name: "",
    bill_references: [],
    maintain_bill_by_bill: 0,
});
const getTodayDate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`; // format required by <input type="date">
};
const emptyForm = () => ({
    voucher_no: "",
    receipt_date: getTodayDate(),
    account_ledger_id: "",
    employee_under_id: "",
    current_balance: 0,
    total_amount: 0,
    narration: "",
    attachment: null,
    entries: [emptyEntry()],
});



// ─── component ────────────────────────────────────────────────────────────────

const Receipt = () => {
    const { users } = useUsersapi();
    const toast = useToast();

    const [ledger, setLedger] = useState([]);
    const [account, setAccount] = useState([]);
    const [formData, setFormData] = useState(emptyForm());
    const [voucherTypeId, setVoucherTypeId] = useState(null);

    // bill modal state
    const [billModal, setBillModal] = useState(false);
    const [billLoading, setBillLoading] = useState(false);
    const [selectedEntryIndex, setSelectedEntryIndex] = useState(null);
    const [billReferenceData, setBillReferenceData] = useState([]);

    const { isOpen: isWhatsappModalOpen, onOpen: onWhatsappModalOpen, onClose: onWhatsappModalClose, } = useDisclosure();
    const [sendingWhatsapp, setSendingWhatsapp] = useState(false);
    const [createdReceiptId, setCreatedReceiptId] = useState(null);
    const [ledgerBalance, setLedgerBalance] = useState(null);

    const [submitting, setSubmitting] = useState(false);
    const [pendingBills, setPendingBills] = useState([]);

    // NEW (transaction drafts): restore a saved draft (entries, bill allocations, narration ...);
    // the voucher number stays the live preview; a saved file is shown in the draft banner
    const [fileInputKey, setFileInputKey] = useState(0);
    const draft = useTransactionDraft("RECEIPT", {
        onLoad: (saved) => {
            const f = saved.formData || {};
            setFormData((prev) => ({
                ...emptyForm(),
                ...f,
                entries: Array.isArray(f.entries) && f.entries.length ? f.entries : [emptyEntry()],
                attachment: null,
                voucher_no: prev.voucher_no,
            }));
            setFileInputKey((k) => k + 1);
        },
    });
    const { auth } = useContext(AuthContext)
    console.log("userID: ", auth?.user?.id)
    const userID = auth?.user?.id

    // ── boot ────────────────────────────────────────────────────────────────────

    useEffect(() => {
        fetchLedgerDropdownList();
        fetchBankGroupLedger();
        loadVoucherNo();
    }, []);

    // keep total in sync whenever entries change
    useEffect(() => {
        const total = formData.entries.reduce(
            (sum, e) => sum + Number(e.amount || 0),
            0
        );
        setFormData((prev) => ({ ...prev, total_amount: total }));
    }, [formData.entries]);

    // ── data loaders ────────────────────────────────────────────────────────────

    const loadVoucherNo = async () => {
        try {
            const res = await API.get(
                `${API_ENDPOINTS.GET_NEXTVOUCHER_NO}?voucher_type=RECEIPT`
            );
            setVoucherTypeId(res.data.voucher_type_id);
            setFormData((prev) => ({ ...prev, voucher_no: res.data.voucher_no }));
        } catch (err) {
            console.log(err);
            console.log(err.response);

            toast({
                title: "Error",
                description: err.response?.data?.message || err.message,
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        }
    };

    const fetchBankGroupLedger = async () => {
        try {
            const res = await API.get(API_ENDPOINTS.GET_BANK_ACCOUNT_LEDGER_DROPDOWN);
            if (res.status === 200) setAccount(res.data.data);
        } catch (err) {
            console.error("Error fetching account ledgers", err);
        }
    };

    const fetchLedgerDropdownList = async () => {
        try {
            const res = await API.get(API_ENDPOINTS.GET_LEDGER_DROPDOWN);
            if (res.status === 200) setLedger(res.data.data);
        } catch (err) {
            console.error("Error fetching ledgers", err);
        }
    };

    // ── form field helpers ───────────────────────────────────────────────────────

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        setFormData((prev) => ({ ...prev, attachment: e.target.files[0] || null }));
    };

    const handleEntryChange = (index, field, value) => {
        setFormData((prev) => {
            const entries = [...prev.entries];
            entries[index] = {
                ...entries[index],
                [field]: value,
            };

            return { ...prev, entries };
        });

        // Sync amount to bill modal
        // if (
        //     field === "amount" &&
        //     selectedEntryIndex === index &&
        //     billReferenceData.length > 0
        // ) {
        //     setBillReferenceData((prev) => {
        //         const updated = [...prev];

        //         updated[0] = {
        //             ...updated[0],
        //             reference_amount: value,
        //         };

        //         return updated;
        //     });
        // }
    };

    // ── account ledger select → fetch balance ────────────────────────────────────

    const handleAccountSelect = async (e) => {
        const ledgerId = e.target.value;
        setFormData((prev) => ({ ...prev, account_ledger_id: ledgerId, current_balance: 0 }));
        if (!ledgerId) return;
        try {
            const res = await API.get(`${API_ENDPOINTS.get_ledger_by_id}/${ledgerId}`);
            if (res.status === 200) {
                const { current_balance, balance_type } = res.data.data;
                const balance =
                    balance_type === "Cr"
                        ? -Math.abs(Number(current_balance))
                        : Math.abs(Number(current_balance));
                setFormData((prev) => ({ ...prev, current_balance: balance }));
            }
        } catch (err) {
            console.error("Error fetching account balance", err);
        }
    };

    // ── particulars ledger select → fetch details + maintain_bill_by_bill ────────

    const handleLedgerSelect = async (index, ledgerId) => {
        // reset this entry first
        setFormData((prev) => {
            const entries = [...prev.entries];
            entries[index] = {
                ...entries[index],
                ledger_id: ledgerId,
                current_balance: 0,
                bill_references: [],
                maintain_bill_by_bill: 0,
                transaction_type: "",
            };
            return { ...prev, entries };
        });

        if (!ledgerId) return;

        try {
            const res = await API.get(`${API_ENDPOINTS.get_ledger_by_id}/${ledgerId}`);
            if (res.status === 200) {
                const { current_balance, balance_type, maintain_bill_by_bill } = res.data.data;
                const balance =
                    balance_type === "Cr"
                        ? -Math.abs(Number(current_balance))
                        : Math.abs(Number(current_balance));

                setFormData((prev) => {
                    const entries = [...prev.entries];
                    entries[index] = {
                        ...entries[index],
                        current_balance: balance,
                        maintain_bill_by_bill: Number(maintain_bill_by_bill ?? 0),
                    };
                    return { ...prev, entries };
                });
            }
        } catch (err) {
            console.error("Error fetching ledger details", err);
        }
    };

    // ── transaction type change → open bill modal only if maintain_bill_by_bill=1 ─

    const handleTransactionTypeChange = (index, value) => {
        setFormData((prev) => {
            const entries = [...prev.entries];
            entries[index] = { ...entries[index], transaction_type: value };
            return { ...prev, entries };
        });

        if (value && formData.entries[index].maintain_bill_by_bill === 1) {
            openBillModal(index, formData.entries[index].ledger_id);
        }
    };

    // NEW (Package 12): amount changed after the bills were allocated -> open Bill-wise details again
    // (it allocates the new amount at once). Only for bill-by-bill ledgers with a transaction type.
    const handleAmountBlur = (index) => {
        const entry = formData.entries[index];
        if (!entry || entry.maintain_bill_by_bill !== 1 || !entry.transaction_type || !entry.ledger_id) return;
        if (!(entry.bill_references || []).length) return;
        if (Math.abs(allocatedTotal(entry.bill_references) - Number(entry.amount || 0)) <= 0.01) return;
        openBillModal(index, entry.ledger_id);
    };

    // ── entry row add / remove ───────────────────────────────────────────────────

    const addEntryRow = () => {
        setFormData((prev) => ({
            ...prev,
            entries: [...prev.entries, emptyEntry()],
        }));
    };

    const removeEntryRow = (index) => {
        setFormData((prev) => {
            const entries = [...prev.entries];
            entries.splice(index, 1);
            return { ...prev, entries };
        });
    };

    // ── bill modal ───────────────────────────────────────────────────────────────
    const openBillModal = async (index, ledgerId) => {
        setBillLoading(true);
        setSelectedEntryIndex(index);
        setBillModal(true);

        try {
            const res = await API.get(`${API_ENDPOINTS.GET_PENDING_BILLS}/${ledgerId}`);
            if (res.status === 200) {
                const serverBills = res.data.data.bills;
                const balance = res.data.ledger_balance;
                setPendingBills(serverBills);
                setLedgerBalance(balance);

                const savedRefs = formData.entries[index]?.bill_references ?? [];
                const entryAmount = Number(formData.entries[index]?.amount || 0);

                if (savedRefs.length > 0) {
                    const rehydrated = savedRefs.map((ref) => {
                        if (ref.reference_type === "AGST REF" && !ref.sales_bill_reference_id) {
                            // Fallback only — reference_no may not be unique, so this can
                            // mismatch. Prefer sales_bill_reference_id whenever it's already saved.
                            const matched = serverBills.find((b) => b.reference_no === ref.reference_no);
                            return matched
                                ? { ...ref, sales_bill_reference_id: matched.id, due_date: String(matched.due_date || "").slice(0, 10) }
                                : ref;
                        }
                        return ref;
                    });
                    // setBillReferenceData(autoFillRemainingBills(rehydrated, entryAmount, serverBills));
                    // setBillReferenceData(autoCascadeBills(rehydrated, rehydrated.length - 1, entryAmount, serverBills));
                    // CHANGED (Package 12): the whole amount is allocated again (bills, then On Account). Previous:
                    // setBillReferenceData(addNextRowIfNeeded(rehydrated, rehydrated.length - 1, entryAmount, serverBills));
                    // CHANGED (Package 14): saved rows re-allocated; if money is left, ONE next row opens. Previous:
                    // setBillReferenceData(entryAmount > 0
                    //     ? autoAllocateBills({ rows: rehydrated, amount: entryAmount, bills: serverBills, idKey: "sales_bill_reference_id", drCr: "Cr" })
                    //     : rehydrated);
                    setBillReferenceData(openFirstRows({ savedRows: rehydrated, amount: entryAmount, bills: serverBills, idKey: "sales_bill_reference_id", drCr: "Cr" }));
                } else if (serverBills.length > 0) {
                    // CHANGED (Package 12): with an amount, the first bill is selected and allocated, then the next
                    // bills, then On Account for what is left. Without an amount: one empty Agst Ref row (as before).
                    // setBillReferenceData([
                    //     { reference_type: "AGST REF", reference_no: "", sales_bill_reference_id: null, reference_amount: 0, due_date: "", dr_cr: "Cr" },
                    // ]);
                    // CHANGED (Package 14): one empty Agst Ref row — the user picks the first bill himself. Previous:
                    // setBillReferenceData(autoAllocateBills({ rows: [], amount: entryAmount, bills: serverBills, idKey: "sales_bill_reference_id", drCr: "Cr" }));
                    setBillReferenceData(openFirstRows({ savedRows: [], amount: entryAmount, bills: serverBills, idKey: "sales_bill_reference_id", drCr: "Cr" }));
                } else {
                    // No bill-wise references — fall back to ON ACCOUNT,
                    // pre-filled with the ledger's current balance.
                    setBillReferenceData([
                        {
                            reference_type: "ON ACCOUNT",
                            reference_no: "",
                            sales_bill_reference_id: null,
                            reference_amount: entryAmount || balance?.amount || 0,
                            due_date: "",
                            dr_cr: balance?.balance_type || "Cr",
                        },
                    ]);
                }
            }
        } catch (err) {
            console.error("Error fetching pending bills", err);
            toast({ title: "Error", description: "Failed to load pending bills.", status: "error", duration: 3000, isClosable: true });
            setBillReferenceData([]);
        } finally {
            setBillLoading(false);
        }
    };
    // Recomputes reference_amount for every row, top to bottom, using the
    // entry's OUTSIDE amount as the source of truth (never overwritten).
    const applyWaterfallAllocation = (rows, outsideAmount, billsList = pendingBills) => {
        let remaining = Number(outsideAmount || 0);

        return rows.map((row) => {
            if (row.reference_type === "AGST REF" && row.sales_bill_reference_id) {
                const bill = billsList.find((b) => b.id === row.sales_bill_reference_id);
                const pendingAmt = bill ? Number(bill.pending_amount) : 0;
                const allocated = Math.max(0, Math.min(remaining, pendingAmt));
                remaining -= allocated;
                return { ...row, reference_amount: allocated };
            }
            // ON ACCOUNT / ADVANCE rows: keep the user-typed amount,
            // but still deduct it from the pool so later AGST rows get the right remainder.
            remaining -= Number(row.reference_amount || 0);
            return row;
        });
    };

    // After a bill is picked in a row, if money is still left over,
    // auto-append the next unused bill (from pendingBills, already due-date sorted)
    // and keep going until the amount is used up or bills run out.
// After a row's bill/amount changes, recompute allocation. If money is
// still left over, add exactly ONE new empty AGST REF row for the user
// to pick from — never auto-select a bill for them.
const addNextRowIfNeeded = (rows, rowIndexJustChanged, outsideAmount, billsList = pendingBills) => {
    // Drop any rows after the one just changed — they belonged to a
    // previous state and need to be rebuilt from here.
    let result = rows.slice(0, rowIndexJustChanged + 1);

    // Recalculate allocated amounts for the rows we're keeping
    result = applyWaterfallAllocation(result, outsideAmount, billsList);

    const allocatedSoFar = result.reduce((sum, r) => sum + Number(r.reference_amount || 0), 0);
    const remaining = Number(outsideAmount || 0) - allocatedSoFar;

    const usedBillIds = new Set(
        result.filter((r) => r.sales_bill_reference_id).map((r) => r.sales_bill_reference_id)
    );
    const hasUnusedBillsLeft = billsList.some((b) => !usedBillIds.has(b.id));

    // Only add a new row if there's money left AND there's still an
    // unused bill available to pick — otherwise there's nothing to add.
    if (remaining > 0.01 && hasUnusedBillsLeft) {
        result = [
            ...result,
            {
                reference_type: "AGST REF",
                reference_no: "",
                sales_bill_reference_id: null,
                reference_amount: 0,
                due_date: "",
                dr_cr: "Cr",
            },
        ];
    }

    return result;
};

    // Cascades forward from the row the user just touched — adds bills one
    // after another until the outside amount is fully covered, or bills run out.
    // Never reuses a bill that's already picked in another row.
    const autoCascadeBills = (rows, rowIndexJustChanged, outsideAmount, billsList = pendingBills) => {
        // Drop any rows after the one just changed — they were built for a
        // previous state and are now stale.
        let result = rows.slice(0, rowIndexJustChanged + 1);

        // Recompute allocated amounts for the rows we're keeping
        result = applyWaterfallAllocation(result, outsideAmount, billsList);

        const usedBillIds = new Set(
            result.filter((r) => r.sales_bill_reference_id).map((r) => r.sales_bill_reference_id)
        );

        const allocatedSoFar = result.reduce((sum, r) => sum + Number(r.reference_amount || 0), 0);
        let remaining = Number(outsideAmount || 0) - allocatedSoFar;

        // Safety cap — never loop more times than there are bills, so a bad
        // amount value can't spin through every single bill unexpectedly.
        let guard = billsList.length;

        while (remaining > 0.01 && guard-- > 0) {
            const nextBill = billsList.find((b) => !usedBillIds.has(b.id));
            if (!nextBill) break; // no unused bills left — nothing more to auto-add

            usedBillIds.add(nextBill.id);

            const allocated = Math.min(remaining, Number(nextBill.pending_amount));

            result = [
                ...result,
                {
                    reference_type: "AGST REF",
                    reference_no: nextBill.reference_no,
                    sales_bill_reference_id: nextBill.id,
                    reference_amount: allocated,
                    due_date: nextBill.due_date ? String(nextBill.due_date).slice(0, 10) : "",
                    dr_cr: "Cr",
                },
            ];

            remaining -= allocated;
        }

        return result;
    };

    // ── When AGST REF dropdown changes, auto-fill amount + store sales_bill_reference_id ──

    // const handleAgstRefSelect = (rowIndex, selectedReferenceNo) => {
    //     const matchedBill = pendingBills.find((b) => b.reference_no === selectedReferenceNo);

    //     setBillReferenceData((prev) => {
    //         const updated = [...prev];
    //         updated[rowIndex] = {
    //             ...updated[rowIndex],
    //             reference_no: selectedReferenceNo,
    //             sales_bill_reference_id: matchedBill ? matchedBill.id : null,
    //             due_date: matchedBill?.due_date ?? updated[rowIndex].due_date,
    //         };

    //         // Sync total back to entry amount
    //         const total = updated.reduce((sum, row) => sum + Number(row.reference_amount || 0), 0);
    //         setFormData((prevForm) => {
    //             const entries = [...prevForm.entries];
    //             entries[selectedEntryIndex] = {
    //                 ...entries[selectedEntryIndex],
    //                 amount: total,
    //             };
    //             return { ...prevForm, entries };
    //         });

    //         return updated;
    //     });
    // };

const handleAgstRefSelect = (rowIndex, selectedBillId) => {
    const matchedBill = pendingBills.find((b) => b.id === Number(selectedBillId));
    const outsideAmount = Number(formData.entries[selectedEntryIndex]?.amount || 0);

    if (!outsideAmount) {
        toast({
            title: "Enter an amount first",
            description: "Type the amount in the entry row before picking bills.",
            status: "warning",
            duration: 2500,
        });
    }

    // CHANGED (Package 14): this row gets the bill; if money is left, ONE next row opens with the next
    // bill selected (or On Account when no bill is left). Previous (Package 12):
    // setBillReferenceData((prev) => {
    //     const updated = [...prev];
    //     updated[rowIndex] = { ...updated[rowIndex], reference_no: matchedBill?.reference_no ?? "",
    //         sales_bill_reference_id: matchedBill ? matchedBill.id : null,
    //         due_date: matchedBill?.due_date ? String(matchedBill.due_date).slice(0, 10) : updated[rowIndex].due_date };
    //     return autoAllocateBills({ rows: updated, amount: outsideAmount, bills: pendingBills, idKey: "sales_bill_reference_id", drCr: "Cr", fromIndex: rowIndex });
    // });
    setBillReferenceData((prev) =>
        selectBillStep({ rows: prev, rowIndex, bill: matchedBill || null, amount: outsideAmount, bills: pendingBills, idKey: "sales_bill_reference_id", drCr: "Cr" })
    );
};

    // const handleBillReferenceChange = (rowIndex, field, value) => {
    //     setBillReferenceData((prev) => {
    //         const updated = [...prev];
    //         updated[rowIndex] = { ...updated[rowIndex], [field]: value };

    //         // If amount changed, keep entry amount in sync
    //         if (field === "reference_amount") {
    //             const total = updated.reduce(
    //                 (sum, row) => sum + Number(row.reference_amount || 0),
    //                 0
    //             );
    //             setFormData((prevForm) => {
    //                 const entries = [...prevForm.entries];
    //                 entries[selectedEntryIndex] = {
    //                     ...entries[selectedEntryIndex],
    //                     amount: total,
    //                 };
    //                 return { ...prevForm, entries };
    //             });
    //         }

    //         return updated;
    //     });
    // };

    const handleBillReferenceChange = (rowIndex, field, value) => {
        const outsideAmount = formData.entries[selectedEntryIndex]?.amount || 0;

        setBillReferenceData((prev) => {
            let updated = [...prev];
            updated[rowIndex] = { ...updated[rowIndex], [field]: value };
            // NEW (Package 12): a typed amount / type makes an automatic On Account row the user's own
            if (field === "reference_amount" || field === "reference_type") updated[rowIndex]._auto = false;
            if (field === "reference_type" || field === "reference_amount") {
                // CHANGED (Package 14): same allocation, and an automatic On Account row takes the rest.
                // Previous: updated = applyWaterfallAllocation(updated, outsideAmount);
                updated = reallocateRows({ rows: updated, amount: outsideAmount, bills: pendingBills, idKey: "sales_bill_reference_id" });
            }
            return updated;
        });
    };
    const addBillRow = () => {
        const outsideAmount = formData.entries[selectedEntryIndex]?.amount || 0;
        // NEW (Package 14): money left -> + opens the next row with the next bill selected (or On Account)
        const remainingNow = Number(outsideAmount || 0) - allocatedTotal(billReferenceData);
        const blankRowOpen = billReferenceData.some((r) => r.reference_type === "AGST REF" && !r.sales_bill_reference_id);
        if (remainingNow > 0.005 && !blankRowOpen) {
            setBillReferenceData((prev) =>
                openNextRow({ rows: prev, amount: outsideAmount, bills: pendingBills, idKey: "sales_bill_reference_id", drCr: "Cr" })
            );
            return;
        }
        // nothing left to allocate: an empty Agst Ref row, as before
        setBillReferenceData((prev) =>
            applyWaterfallAllocation(
                [...prev, { reference_type: "AGST REF", reference_no: "", sales_bill_reference_id: null, reference_amount: 0, due_date: "", dr_cr: "Cr" }],
                outsideAmount
            )
        );
    };

    // const removeBillRow = (rowIndex) => {
    //     setBillReferenceData((prev) => {
    //         const updated = prev.filter((_, i) => i !== rowIndex);

    //         // Re-sync amount after removal
    //         const total = updated.reduce((sum, row) => sum + Number(row.reference_amount || 0), 0);
    //         setFormData((prevForm) => {
    //             const entries = [...prevForm.entries];
    //             entries[selectedEntryIndex] = { ...entries[selectedEntryIndex], amount: total, };
    //             return { ...prevForm, entries };
    //         });

    //         return updated;
    //     });
    // };
    const removeBillRow = (rowIndex) => {
        const outsideAmount = formData.entries[selectedEntryIndex]?.amount || 0;
        setBillReferenceData((prev) =>
            // CHANGED (Package 14): same allocation; an automatic On Account row takes the rest.
            // Previous: applyWaterfallAllocation(prev.filter((_, i) => i !== rowIndex), outsideAmount)
            reallocateRows({ rows: prev.filter((_, i) => i !== rowIndex), amount: outsideAmount, bills: pendingBills, idKey: "sales_bill_reference_id" })
        );
    };
    // const saveBillAllocation = () => {
    //     // Strip internal-only helper keys before saving
    //     const cleaned = billReferenceData.map( ({ _pending_amount, _bill_date, ...rest }) => rest );
    //     const totalAllocated = cleaned.reduce( (sum, row) => sum + Number(row.reference_amount || 0), 0 );

    //     setFormData((prev) => {
    //         const entries = [...prev.entries];
    //         entries[selectedEntryIndex] = {
    //             ...entries[selectedEntryIndex],
    //             amount: totalAllocated,
    //             bill_references: cleaned,
    //         };
    //         return { ...prev, entries };
    //     });

    //     setBillModal(false);
    // };

    const saveBillAllocation = () => {
        const cleaned = billReferenceData.map(({ _pending_amount, _bill_date, ...rest }) => rest);

        setFormData((prev) => {
            const entries = [...prev.entries];
            entries[selectedEntryIndex] = {
                ...entries[selectedEntryIndex],
                bill_references: cleaned,
                // amount is left untouched — it's the outside figure you typed
            };
            return { ...prev, entries };
        });

        setBillModal(false);
    };

    // ── submission ───────────────────────────────────────────────────────────────

    // NEW (transaction drafts): Save as Draft — no final checks, nothing posted
    const handleSaveDraft = async () => {
        const { voucher_no, attachment, ...rest } = formData; // eslint-disable-line no-unused-vars
        const acc = account.find((a) => String(a.id) === String(formData.account_ledger_id));
        const firstParty = ledger.find((l) => String(l.id) === String(formData.entries[0]?.ledger_id));
        const saved = await draft.saveDraft({
            formState: { formData: rest },
            files: { attachment: formData.attachment },
            summary: {
                party_ledger_id: formData.entries[0]?.ledger_id || null,
                party_name: firstParty?.ledger_name || null,
                voucher_date: formData.receipt_date || null,
                total_amount: formData.total_amount,
                summary: acc ? `Into ${acc.ledger_name}` : null,
            },
        });
        // the chosen file is now stored with the draft; clear it here so it is not uploaded twice
        if (saved && formData.attachment) {
            setFormData((prev) => ({ ...prev, attachment: null }));
            setFileInputKey((k) => k + 1);
        }
    };

    const handleSave = async () => {
        if (!formData.receipt_date) {
            toast({ title: "Date is required", status: "warning", duration: 2500 });
            return;
        }
        if (!formData.account_ledger_id) {
            toast({ title: "Account is required", status: "warning", duration: 2500 });
            return;
        }
        if (formData.entries.some((e) => !e.ledger_id || !e.amount || !e.transaction_type)) {
            toast({
                title: "Each entry must have a ledger, amount and transaction type",
                status: "warning",
                duration: 3000,
            });
            return;
        }

        try {
            setSubmitting(true);

            // ── Build FormData so the attachment file is sent correctly ──
            const fd = new FormData();

            fd.append("voucher_type_id", voucherTypeId);
            fd.append("voucher_no", formData.voucher_no);
            fd.append("receipt_date", formData.receipt_date);
            fd.append("account_ledger_id", formData.account_ledger_id);
            fd.append("employee_under_id", formData.employee_under_id || "");
            fd.append("total_amount", formData.total_amount);
            fd.append("narration", formData.narration || "");

            // created_by — pulled from localStorage / your auth store; adjust as needed
            // const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
            fd.append("created_by", userID || "");

            // Entries — serialise to JSON string (backend does JSON.parse)
            // Ensure sales_bill_reference_id is included for AGST REF rows so the
            // controller can call updateSalesBillPendingAmount correctly.
            fd.append(
                "entries",
                JSON.stringify(
                    formData.entries.map((e) => ({
                        ledger_id: e.ledger_id,
                        amount: Number(e.amount),
                        transaction_type: e.transaction_type,
                        transaction_no: e.transaction_no || null,
                        bank_name: e.bank_name || null,
                        bill_references: (e.bill_references || []).map((br) => ({
                            reference_type: br.reference_type,
                            reference_no: br.reference_no || null,
                            reference_amount: Number(br.reference_amount || 0),
                            due_date: br.due_date || null,
                            dr_cr: br.dr_cr || "Cr",
                            // Critical: backend needs this to deduct pending_amount
                            sales_bill_reference_id: br.sales_bill_reference_id || null,
                        })),
                    }))
                )
            );

            // Attachment — only append when a file was actually chosen
            if (formData.attachment) {
                fd.append("attachment", formData.attachment);
            }
            draft.appendPostFields(fd, { attachment: formData.attachment }); // NEW (transaction drafts)

            const res = await API.post(API_ENDPOINTS.CREATE_RECEIPT, fd, {
                headers: { "Content-Type": "multipart/form-data" },
            });

            if (res.status === 201) {
                toast({
                    title: "Receipt Created Successfully",
                    description: `Voucher No: ${res.data.voucher_no || formData.voucher_no}`,
                    status: "success",
                    duration: 4000,
                    isClosable: true,
                });

                draft.handlePosted(); // NEW (transaction drafts)
                setCreatedReceiptId(res.data.receipt_id); // <-- capture id
                onWhatsappModalOpen();
                setFormData(emptyForm());
                await loadVoucherNo();
            }
        } catch (err) {
            if (draft.handlePostError(err)) return; // NEW (transaction drafts)
            console.log("FULL ERROR =>", err);
            console.log("RESPONSE =>", err.response);
            console.log("DATA =>", err.response?.data);

            toast({
                title: "Error",
                description:
                    err.response?.data?.message ||
                    err.message ||
                    "Something went wrong",
                status: "error",
                duration: 4000,
                isClosable: true,
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleSendReceiptWhatsapp = async () => {
        if (!createdReceiptId) return;
        try {
            setSendingWhatsapp(true);
            await API.post(API_ENDPOINTS.send_receipt_whatsapp(createdReceiptId));
            toast({
                title: "WhatsApp message sent",
                status: "success",
                duration: 3000,
                isClosable: true,
            });
        } catch (error) {
            console.error("Send WhatsApp error:", error);
            toast({
                title: error?.response?.data?.message || "Failed to send WhatsApp message",
                status: "error",
                duration: 3000,
                isClosable: true,
            });
        } finally {
            setSendingWhatsapp(false);
            onWhatsappModalClose();
            setCreatedReceiptId(null);
        }
    };

    // ── derived ──────────────────────────────────────────────────────────────────

    const billModalTotal = billReferenceData.reduce(
        (sum, b) => sum + Number(b.reference_amount || 0),
        0
    );
    const entryAmount =
        selectedEntryIndex !== null
            ? Number(formData.entries[selectedEntryIndex]?.amount || 0)
            : 0;
    const billDiff = entryAmount - billModalTotal;

    // ── render ───────────────────────────────────────────────────────────────────

    const inputStyle = {
        size: "sm",
        borderRadius: "6px",
        borderColor: "var(--chakra-colors-dkbd-hc8d0d8)",
        bg: "var(--chakra-colors-surface-card)",
        fontSize: "12px",
        height: "40px",
        _focus: { borderColor: "#3d7a52", boxShadow: "0 0 0 1px #3d7a52" },
    };

    const readonlyInputStyle = { ...inputStyle, bg: "var(--chakra-colors-dkbg-hf0f4f0)", color: "var(--chakra-colors-dktx-h555555)" };

    const thStyle = {
        borderColor: "var(--chakra-colors-dkbd-hc8d8cc)",
        p: "6px 4px",
        fontWeight: "700",
        letterSpacing: "0.3px",
        whiteSpace: "nowrap",
    };

    const hasBlankAgstRef = billReferenceData.some(
        (row) => row.reference_type === "AGST REF" && !row.sales_bill_reference_id
    );
    const isAmountMismatched = Math.abs(billDiff) > 0.01;
    // CHANGED (Package 14): clearer messages. Previous: "Please select a bill for all Agst Ref rows." /
    // "Allocated amount doesn't match entry amount."
    const billModalError = hasBlankAgstRef
        ? "Please select a bill for all Agst Ref rows."
        : isAmountMismatched
            ? (billDiff > 0
                ? `₹${billDiff.toFixed(2)} is still to allocate — press + to open the next bill / On Account.`
                : `Allocated amount is ₹${Math.abs(billDiff).toFixed(2)} more than the entry amount.`)
            : null;
    const isSaveDisabled = billModalError !== null || billReferenceData.length === 0;

    return (
        <>
            <WhatsappMessageModal
                isWhatsappModalOpen={isWhatsappModalOpen}
                onWhatsappModalClose={() => {
                    onWhatsappModalClose();
                    setCreatedReceiptId(null);
                }}
                onConfirm={handleSendReceiptWhatsapp}
                isSending={sendingWhatsapp}
            />
            <Box p={5}>
                <DraftBanner draft={draft} />{/* NEW (transaction drafts) */}

                {/* ── TOP FORM ── */}
                <Grid templateColumns="repeat(2, 1fr)" gap={5} mb={6}>
                    <GridItem>
                        <FormControl>
                            <FormLabel>Receipt No.</FormLabel>
                            <Input {...readonlyInputStyle}
                                value={formData.voucher_no || ""}
                                readOnly
                                bg="gray.50"
                                fontWeight="semibold"
                            />
                        </FormControl>
                    </GridItem>

                    <GridItem>
                        <FormControl isRequired>
                            <FormLabel>Date</FormLabel>
                            <Input {...inputStyle}
                                type="date"
                                name="receipt_date"
                                value={formData.receipt_date}
                                onChange={handleChange}
                            />
                        </FormControl>
                    </GridItem>

                    <GridItem>
                        <FormControl isRequired>
                            <FormLabel>Account</FormLabel>
                            <SearchableSelect {...inputStyle}
                                name="account_ledger_id"
                                value={formData.account_ledger_id}
                                onChange={handleAccountSelect}
                                placeholder="Select Account"
                            >
                                {account.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.ledger_name}
                                    </option>
                                ))}
                            </SearchableSelect>
                        </FormControl>
                    </GridItem>

                    <GridItem>
                        <FormControl>
                            <FormLabel>Employee Under</FormLabel>
                            <Select {...inputStyle}
                                name="employee_under_id"
                                value={formData.employee_under_id}
                                onChange={handleChange}
                                placeholder="--Please Select--"
                            >
                                {users?.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.name}
                                    </option>
                                ))}
                            </Select>
                        </FormControl>
                    </GridItem>

                    <GridItem>
                        <FormControl>
                            <FormLabel>Current Balance</FormLabel>
                            <Input {...readonlyInputStyle}
                                value={Number(formData.current_balance || 0).toFixed(2)}
                                readOnly
                                bg="gray.50"
                                fontWeight="semibold"
                            />
                        </FormControl>
                    </GridItem>
                </Grid>

                {/* ── ENTRIES TABLE ── */}
                <Box borderWidth="1px" borderRadius="md" overflowX="auto" mb={5}>
                    <Table
                        variant="simple"
                        size="sm"
                        style={{ borderCollapse: "separate", borderSpacing: 0 }}
                        className="material_mfg"
                    >
                        <Thead bg="gray.100">
                            <Tr>
                                <Th>Particulars (Ledger)</Th>
                                <Th isNumeric>Current Balance</Th>
                                <Th isNumeric>Amount</Th>
                                <Th>Transaction Type</Th>
                                <Th>Txn/Cheque No.</Th>
                                <Th>Bank Name</Th>
                                <Th>Bill Refs</Th>
                                <Th>Action</Th>
                            </Tr>
                        </Thead>
                        <Tbody>
                            {formData.entries.map((entry, index) => (
                                <Tr key={index}>
                                    {/* PARTICULARS LEDGER */}
                                    <Td minW="170px">
                                        <SearchableSelect {...inputStyle}
                                            size="sm"
                                            value={entry.ledger_id}
                                            onChange={(e) => handleLedgerSelect(index, e.target.value)}
                                            placeholder="End Of List"
                                        >
                                            {ledger.map((item) => (
                                                <option key={item.id} value={item.id}>
                                                    {item.ledger_name}
                                                </option>
                                            ))}
                                        </SearchableSelect>
                                    </Td>

                                    {/* CURRENT BALANCE */}
                                    <Td isNumeric>
                                        <Input
                                            size="sm" {...readonlyInputStyle}
                                            value={Number(entry.current_balance).toFixed(2)}
                                            readOnly
                                            bg="gray.50"
                                            w="90px"
                                            textAlign="right"
                                        />
                                    </Td>

                                    {/* AMOUNT */}
                                    <Td>
                                        <Input {...inputStyle}
                                            size="sm"
                                            type="number"
                                            min={0}
                                            value={entry.amount}
                                            onChange={(e) => handleEntryChange(index, "amount", e.target.value)}
                                            onBlur={() => handleAmountBlur(index)} // NEW (Package 12)
                                            w="90px"
                                        />
                                    </Td>

                                    {/* TRANSACTION TYPE */}
                                    <Td minW="150px">
                                        <Select {...inputStyle}
                                            size="sm"
                                            value={entry.transaction_type}
                                            onChange={(e) => handleTransactionTypeChange(index, e.target.value)}
                                            minW="120px"
                                            isDisabled={!entry.ledger_id}
                                            placeholder="Please select" >
                                            <option value="Cash">Cash</option>
                                            <option value="Cheque/DD">Cheque/DD</option>
                                            <option value="E-Fund Transfer">E-Fund Transfer</option>
                                             <option value="UPI">UPI</option>
                                            <option value="Others">Others</option>
                                        </Select>
                                    </Td>

                                    {/* TXN / CHEQUE NO */}
                                    <Td>
                                        <Input {...inputStyle} size="sm" value={entry.transaction_no}
                                            onChange={(e) => handleEntryChange(index, "transaction_no", e.target.value)}
                                            w="120px" />
                                    </Td>

                                    {/* BANK NAME */}
                                    <Td>
                                        <SearchableSelect {...inputStyle} size="sm" value={entry.bank_name}
                                            onChange={(e) => handleEntryChange(index, "bank_name", e.target.value)}
                                            placeholder="Select Bank"
                                            w="180px" >
                                            {account.map((item) => (
                                                <option key={item.id} value={item.ledger_name}> {item.ledger_name} </option>
                                            ))}
                                        </SearchableSelect>
                                    </Td>

                                    {/* BILL REFS INDICATOR */}
                                    <Td textAlign="center">
                                        {entry.bill_references.length > 0 ? (
                                            <Badge
                                                colorScheme="green"
                                                cursor="pointer"
                                                onClick={() => entry.ledger_id && openBillModal(index, entry.ledger_id)}>
                                                {entry.bill_references.length} ref
                                                {entry.bill_references.length > 1 ? "s" : ""}
                                            </Badge>
                                        ) : (
                                            <AsyncButton
                                                size="xs"
                                                variant="outline"
                                                isDisabled={!entry.ledger_id || entry.maintain_bill_by_bill !== 1}
                                                onClick={() => entry.ledger_id && openBillModal(index, entry.ledger_id)} >
                                                Bill
                                            </AsyncButton>
                                        )}
                                    </Td>

                                    {/* ADD / REMOVE */}
                                    <Td>
                                        <Flex gap={2}>
                                            <Button size="sm" padding="0px" colorScheme="green" onClick={addEntryRow}> + </Button>
                                            {formData.entries.length > 1 && (
                                                <Button padding={0} size="sm" colorScheme="red" onClick={() => removeEntryRow(index)} > − </Button>
                                            )}
                                        </Flex>
                                    </Td>
                                </Tr>
                            ))}
                        </Tbody>
                    </Table>
                </Box>

                {/* ── UPLOAD ── */}
                <Box mb={5}>
                    <FormControl>
                        <FormLabel>Upload Document</FormLabel>
                        <Input key={fileInputKey} {...inputStyle} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} p={1} />
                    </FormControl>
                </Box>

                {/* ── TOTAL AMOUNT ── */}
                <FormControl mb={3}>
                    <FormLabel>Total Amount</FormLabel>
                    <Input {...readonlyInputStyle} value={formData.total_amount.toFixed(2)} readOnly bg="gray.50" fontWeight="semibold" />
                </FormControl>

                {/* ── NARRATION ── */}
                <Box mb={5}>
                    <FormControl>
                        <FormLabel>Narration</FormLabel>
                        <Textarea name="narration" value={formData.narration} onChange={handleChange} />
                    </FormControl>
                </Box>

                {/* ── SAVE ── */}
                <Flex justify="flex-end" mt={6} gap={3}>
                    {/* NEW (transaction drafts) */}
                    <DraftActions draft={draft} onSaveDraft={handleSaveDraft} isDisabled={submitting} />
                    <Button
                        bg="#237086"
                        fontWeight="500"
                        fontSize="14px"
                        color="white"
                        _hover={{ bg: "#1B5A6B" }}
                        px={8}
                        borderRadius="12px"
                        onClick={handleSave}
                        isLoading={submitting}
                        isDisabled={draft.saving || draft.loading || draft.readOnly}
                        loadingText="Saving…" >
                        Save Receipt
                    </Button>
                </Flex>

                {/* ── BILL WISE MODAL ── */}
                <Modal isOpen={billModal}
                    onClose={() => setBillModal(false)}
                    size="5xl" scrollBehavior="inside" >
                    <ModalOverlay />
                    <ModalContent borderRadius="12px">
                        <ModalHeader bg="dkbg.hb0d1cf" borderRadius="12px 12px 0px 0px" padding="21px" >
                            <HStack gap={0}>
                                <Text fontSize="16px">Bill Wise Details</Text>
                                {selectedEntryIndex !== null &&
                                    formData.entries[selectedEntryIndex]?.ledger_id && (
                                        <Text as="span" fontWeight="normal" fontSize="13px" ml={2} color="var(--chakra-colors-tx-gray-600)" >
                                            —{" "}
                                            {
                                                ledger.find(
                                                    (l) => String(l.id) ===
                                                        String(formData.entries[selectedEntryIndex].ledger_id)
                                                )?.ledger_name
                                            }
                                        </Text>
                                    )}
                            </HStack>
                            <ModalCloseButton />
                        </ModalHeader>

                        <ModalBody>
                            {billLoading ? (
                                <Flex justify="center" py={8}>
                                    <Spinner size="lg" />
                                </Flex>
                            ) : (
                                <>
                                    {/* Summary bar */}
                                    <Flex gap={6} mb={4} p={3} bg="gray.50" borderRadius="md" fontSize="sm" >
                                        <Box>
                                            <Text color="gray.500">Entry Amount</Text>
                                            <Text fontWeight="semibold">{entryAmount.toFixed(2)}</Text>
                                        </Box>
                                        <Box>
                                            <Text color="gray.500">Allocated</Text>
                                            <Text fontWeight="semibold">
                                                {billModalTotal.toFixed(2)}
                                            </Text>
                                        </Box>
                                        <Box>
                                            <Text color="gray.500">Difference</Text>
                                            <Text fontWeight="semibold"
                                                color={billDiff === 0 ? "var(--chakra-colors-tx-green-600)" : billDiff < 0 ? "var(--chakra-colors-tx-red-600)" : "var(--chakra-colors-tx-orange-600)"} >
                                                {billDiff.toFixed(2)}
                                            </Text>
                                        </Box>
                                    </Flex>

                                    <Box overflowX="auto">
                                        <Table size="sm" variant="simple">
                                            <Thead bg="gray.100">
                                                <Tr>
                                                    <Th>Type of Ref</Th>
                                                    <Th>Name / Reference No</Th>
                                                    <Th>Due Date (limit)</Th>
                                                    <Th isNumeric>Amount</Th>
                                                    <Th>Dr/Cr</Th>
                                                    <Th>Delete</Th>
                                                    <Th>Add</Th>
                                                </Tr>
                                            </Thead>
                                            <Tbody>
                                                {billReferenceData.map((bill, rowIndex) => (
                                                    <Tr key={rowIndex}>
                                                        {/* TYPE OF REF */}
                                                        <Td minW="130px">
                                                            <Select size="sm" value={bill.reference_type}
                                                                onChange={(e) => handleBillReferenceChange(rowIndex, "reference_type", e.target.value)}>
                                                                <option value="AGST REF">Agst Ref</option>
                                                                <option value="ADVANCE">Advance</option>
                                                                <option value="NEW REF">New Ref</option>
                                                                <option value="ON ACCOUNT">On Account</option>
                                                            </Select>
                                                        </Td>

                                                        {/* REFERENCE NO / NAME */}
                                                        {/* REFERENCE NO / NAME */}
                                                        <Td minW="260px">
                                                            {bill.reference_type === "ON ACCOUNT" || bill.reference_type === "ADVANCE" ? (
                                                                <Input size="sm"
                                                                    placeholder={bill.reference_type === "ON ACCOUNT" ? "On Account ref…" : "Advance ref…"}
                                                                    value={bill.reference_no}
                                                                    onChange={(e) => handleBillReferenceChange(rowIndex, "reference_no", e.target.value)} />
                                                            ) : bill.reference_type === "NEW REF" ? (
                                                                <Input size="sm" placeholder="New reference no…" value={bill.reference_no}
                                                                    onChange={(e) => handleBillReferenceChange(rowIndex, "reference_no", e.target.value)} />
                                                            ) : pendingBills.length > 0 ? (
                                                                <Select size="sm" value={bill.sales_bill_reference_id || ""}
    onChange={(e) => handleAgstRefSelect(rowIndex, e.target.value)}>
    <option value="">-- Select Bill --</option>
    {pendingBills
        .filter((pb) =>
            pb.id === bill.sales_bill_reference_id ||
            !billReferenceData.some((r) => r.sales_bill_reference_id === pb.id)
        )
        .map((pb) => (
            <option key={pb.id} value={pb.id}>
                {pb.voucher_no || pb.reference_no}
                {pb.bill_date ? ` — ${new Date(pb.bill_date).toLocaleDateString("en-GB")}` : ""}
                {` — Bill: ₹${Number(pb.bill_amount).toFixed(2)}`}
                {` — Pending: ₹${Number(pb.pending_amount).toFixed(2)}`}
            </option>
        ))}
</Select>
                                                            ) : (
                                                                <Text fontSize="xs" color="var(--chakra-colors-tx-gray-600)">
                                                                    {(() => {
                                                                        const ledgerName = ledger.find(
                                                                            (l) => String(l.id) === String(formData.entries[selectedEntryIndex]?.ledger_id)
                                                                        )?.ledger_name;
                                                                        return ledgerBalance
                                                                            ? `${ledgerName || "Ledger"} — Balance: ₹${ledgerBalance.amount.toFixed(2)} ${ledgerBalance.balance_type}`
                                                                            : `${ledgerName || "Ledger"} — No pending bills / balance`;
                                                                    })()}
                                                                </Text>
                                                            )}
                                                        </Td>

                                                        {/* DUE DATE */}
                                                        <Td minW="140px">
                                                            <Input size="sm" type="date" value={bill.due_date || ""}
                                                                onChange={(e) => handleBillReferenceChange(rowIndex, "due_date", e.target.value)} />
                                                        </Td>

                                                        {/* AMOUNT */}
                                                        <Td>

                                                            <Input size="sm" type="number" min={0} value={bill.reference_amount} isReadOnly={bill.reference_type === "AGST REF"}
                                                                bg={bill.reference_type === "AGST REF" ? "gray.50" : "var(--chakra-colors-surface-card)"}
                                                                onChange={(e) => handleBillReferenceChange(rowIndex, "reference_amount", e.target.value)}
                                                                w="100px" textAlign="right" />
                                                        </Td>

                                                        {/* DR/CR — always Cr for receipts */}
                                                        <Td>
                                                            <Input size="sm" {...readonlyInputStyle} value={bill.dr_cr || "Cr"} readOnly w="50px" bg="gray.50" />
                                                        </Td>

                                                        {/* DELETE */}
                                                        <Td textAlign="center">
                                                            <Button size="xs" colorScheme="red" variant="outline" onClick={() => removeBillRow(rowIndex)} > ✕ </Button>
                                                        </Td>

                                                        {/* ADD — only on last row */}
                                                        <Td textAlign="center">
                                                            {rowIndex === billReferenceData.length - 1 && (
                                                                <Button size="xs" colorScheme="green" onClick={addBillRow}> + </Button>
                                                            )}
                                                        </Td>
                                                    </Tr>
                                                ))}

                                                {billReferenceData.length === 0 && (
                                                    <Tr>
                                                        <Td colSpan={7} textAlign="center" color="gray.400" py={6}>
                                                            No pending bills found.{" "}
                                                            <Button size="xs" onClick={addBillRow} ml={2}> Add row </Button>
                                                        </Td>
                                                    </Tr>
                                                )}
                                            </Tbody>
                                        </Table>
                                    </Box>
                                </>
                            )}
                        </ModalBody>


                        <ModalFooter gap={3} flexDirection="column" alignItems="stretch">
                            {billModalError && (<Text color="red.500" fontSize="sm" mb={2} textAlign="right"> {billModalError} </Text>)}
                            <Flex justify="flex-end" gap={3}>
                                <Button variant="outline" onClick={() => setBillModal(false)}> Cancel </Button>
                                <Button colorScheme="blue" onClick={saveBillAllocation} isDisabled={isSaveDisabled} > Save </Button>
                            </Flex>
                        </ModalFooter>
                    </ModalContent>
                </Modal>
            </Box>
        </>
    );
};

export default Receipt;