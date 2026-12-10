// components/Drafts/DraftStatusBadge.jsx — NEW (transaction drafts, Dec 2026)
import React from "react";
import { Badge } from "@chakra-ui/react";

const META = {
  DRAFT: { label: "Draft", color: "orange" },
  POSTED: { label: "Posted", color: "green" },
  DISCARDED: { label: "Deleted", color: "gray" },
};

const DraftStatusBadge = ({ status, ...rest }) => {
  const m = META[status] || META.DRAFT;
  return (
    <Badge colorScheme={m.color} fontSize="10px" px={2} borderRadius="md" {...rest}>
      {m.label}
    </Badge>
  );
};

export default DraftStatusBadge;
