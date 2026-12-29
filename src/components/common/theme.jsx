import { extendTheme } from "@chakra-ui/react";
import darkTokens from "../../theme/darkTokens"; // NEW (Dec 2026): light colour of each screen + its dark match

// NEW (Dec 2026): Light / Dark theme. Light is the default and looks exactly as before; the user's
// choice is remembered in this browser by Chakra (localStorage "chakra-ui-color-mode").
const config = { initialColorMode: "light", useSystemColorMode: false };

const isDark = (props) => props && props.colorMode === "dark";

// NEW (Package F, Dec 2026): one modern look for every Modal / AlertDialog in the CRM —
// rounded corners, soft shadow, blurred overlay, clearer title. Only defaults change: any modal
// that sets its own colours / radius / padding keeps them (props always win over the theme).
// CHANGED (Dec 2026): + dark-mode colours.
const modalLook = (props) => ({
  overlay: { bg: "blackAlpha.500", backdropFilter: "blur(2px)" },
  dialog: {
    borderRadius: "12px",
    boxShadow: isDark(props) ? "0 20px 50px rgba(0, 0, 0, 0.6)" : "0 20px 50px rgba(15, 23, 42, 0.22)",
    bg: isDark(props) ? "#1a202c" : undefined,
  },
  header: { fontSize: "17px", fontWeight: "700", color: isDark(props) ? "whiteAlpha.900" : "gray.800", pt: 5, pb: 3, borderTopRadius: "12px" },
  closeButton: { top: 3, insetEnd: 3, borderRadius: "full" },
  body: { color: isDark(props) ? "gray.200" : "gray.700" },
  footer: { pt: 3, pb: 5, borderBottomRadius: "12px" },
});

// NEW (Dec 2026): theme colour tokens. Each has the light value used until now (default) and its
// dark-mode value (_dark). Pages use them instead of fixed colours: bg="surface.card", ...
const semanticTokens = {
  colors: {
    ...darkTokens,
    surface: {
      ...(darkTokens.surface || {}),
      card: { default: "white", _dark: "#1a202c" },
      page: { default: "white", _dark: "#12161c" },
      subtle: { default: "gray.50", _dark: "#212836" },
      muted: { default: "gray.100", _dark: "#283141" },
    },
    text: {
      primary: { default: "gray.800", _dark: "whiteAlpha.900" },
      body: { default: "gray.700", _dark: "gray.200" },
      secondary: { default: "gray.600", _dark: "gray.400" },
      muted: { default: "gray.500", _dark: "gray.500" },
    },
    border: {
      subtle: { default: "gray.200", _dark: "whiteAlpha.200" },
      default: { default: "gray.300", _dark: "whiteAlpha.300" },
    },
    cancelled: {
      rowBg: { default: "red.50", _dark: "rgba(245, 101, 101, 0.10)" },
    },
    // Chakra's own body colours (Chakra 2.4+); light values are Chakra's defaults
    "chakra-body-bg": { _light: "white", _dark: "#12161c" },
    "chakra-body-text": { _light: "gray.800", _dark: "whiteAlpha.900" },
  },
};

// NEW (Dec 2026): in dark mode the very light greys and colour tints (gray.50/100/200, blue.50, ...
// used for page backgrounds, table heads, hover rows, chips) become dark tints. Inside an element
// with data-theme="light" (invoices, letters, labels: paper) they keep their light values.
const DARK_PALETTE = {
      "--chakra-colors-red-50": "#362933",
      "--chakra-colors-red-100": "#4a2f39",
      "--chakra-colors-orange-50": "#352e2d",
      "--chakra-colors-orange-100": "#48372e",
      "--chakra-colors-yellow-50": "#353630",
      "--chakra-colors-yellow-100": "#484533",
      "--chakra-colors-green-50": "#203436",
      "--chakra-colors-green-100": "#24423d",
      "--chakra-colors-teal-50": "#1e333d",
      "--chakra-colors-teal-100": "#214048",
      "--chakra-colors-blue-50": "#1f3044",
      "--chakra-colors-blue-100": "#233b54",
      "--chakra-colors-cyan-50": "#183545",
      "--chakra-colors-cyan-100": "#174456",
      "--chakra-colors-purple-50": "#2b2c45",
      "--chakra-colors-purple-100": "#373456",
      "--chakra-colors-pink-50": "#35293c",
      "--chakra-colors-pink-100": "#482f47",
      "--chakra-colors-gray-50": "#212836",
      "--chakra-colors-gray-100": "#283141",
      "--chakra-colors-gray-200": "#323c4d"
    };
const LIGHT_PALETTE = {
      "--chakra-colors-red-50": "#FFF5F5",
      "--chakra-colors-red-100": "#FED7D7",
      "--chakra-colors-orange-50": "#FFFAF0",
      "--chakra-colors-orange-100": "#FEEBC8",
      "--chakra-colors-yellow-50": "#FFFFF0",
      "--chakra-colors-yellow-100": "#FEFCBF",
      "--chakra-colors-green-50": "#F0FFF4",
      "--chakra-colors-green-100": "#C6F6D5",
      "--chakra-colors-teal-50": "#E6FFFA",
      "--chakra-colors-teal-100": "#B2F5EA",
      "--chakra-colors-blue-50": "#ebf8ff",
      "--chakra-colors-blue-100": "#bee3f8",
      "--chakra-colors-cyan-50": "#EDFDFD",
      "--chakra-colors-cyan-100": "#C4F1F9",
      "--chakra-colors-purple-50": "#FAF5FF",
      "--chakra-colors-purple-100": "#E9D8FD",
      "--chakra-colors-pink-50": "#FFF5F7",
      "--chakra-colors-pink-100": "#FED7E2",
      "--chakra-colors-gray-50": "#F7FAFC",
      "--chakra-colors-gray-100": "#EDF2F7",
      "--chakra-colors-gray-200": "#E2E8F0"
    };

const styles = {
  global: (props) => ({
    body: isDark(props) ? { bg: "#12161c", color: "whiteAlpha.900", colorScheme: "dark" } : {},
    ".chakra-ui-dark": DARK_PALETTE,
    '.chakra-ui-dark [data-theme="light"]': { ...LIGHT_PALETTE, color: "#1A202C", colorScheme: "light" },
  }),
};

const theme = extendTheme({
  config,
  semanticTokens,
  styles,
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
