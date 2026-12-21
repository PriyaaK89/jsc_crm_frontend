import { extendTheme } from "@chakra-ui/react";

// NEW (Package F, Dec 2026): one modern look for every Modal / AlertDialog in the CRM —
// rounded corners, soft shadow, blurred overlay, clearer title. Only defaults change: any modal
// that sets its own colours / radius / padding keeps them (props always win over the theme).
const modalLook = {
  overlay: { bg: "blackAlpha.500", backdropFilter: "blur(2px)" },
  dialog: { borderRadius: "12px", boxShadow: "0 20px 50px rgba(15, 23, 42, 0.22)" },
  header: { fontSize: "17px", fontWeight: "700", color: "gray.800", pt: 5, pb: 3, borderTopRadius: "12px" },
  closeButton: { top: 3, insetEnd: 3, borderRadius: "full" },
  body: { color: "gray.700" },
  footer: { pt: 3, pb: 5, borderBottomRadius: "12px" },
};

const theme = extendTheme({
  components: {
    Modal: { baseStyle: modalLook },
    AlertDialog: { baseStyle: modalLook },
    Input: {
      baseStyle: {
        field: {
          _placeholder: {
            fontSize: "13px",
            color: "gray.400",
          },
        },
      },
    },
    Select: {
      baseStyle: {
        field: {
          _placeholder: {
            fontSize: "13px",
            color: "gray.400",
          },
        },
      },
    },
  },
});

export default theme;
