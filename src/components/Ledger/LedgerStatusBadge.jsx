// components/Ledger/LedgerStatusBadge.jsx  — NEW (stock-ledger, Dec 2026)
// Small coloured badge for a ledger status: Active / Deactivated / Deactivated (Defaulter)
import React from "react";
import { Badge, Tooltip } from "@chakra-ui/react";
import { ledgerStatusMeta } from "../../Apis/commanApi";

const LedgerStatusBadge = ({ status, remarks, size = "sm", ...rest }) => {
  const meta = ledgerStatusMeta(status);
  const badge = (
    <Badge colorScheme={meta.color} fontSize={size === "xs" ? "9px" : "10px"} px={2} borderRadius="md" {...rest}>
      {meta.label}
    </Badge>
  );
  return remarks && status && status !== "ACTIVE" ? <Tooltip label={remarks} hasArrow>{badge}</Tooltip> : badge;
};

export default LedgerStatusBadge;
