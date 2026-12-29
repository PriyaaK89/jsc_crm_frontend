import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ChakraProvider, ColorModeScript } from "@chakra-ui/react"; // CHANGED (Dec 2026): + ColorModeScript (dark theme)
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { PermissionProvider } from "./context/PermissionContext.jsx";
import theme from "./components/common/theme.jsx";


createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* NEW (Dec 2026): applies the saved Light / Dark choice before the first paint */}
    <ColorModeScript initialColorMode={theme.config.initialColorMode} />
    <ChakraProvider theme={theme}>
      <AuthProvider>
        <PermissionProvider>
          <App />
        </PermissionProvider>
      </AuthProvider>
    </ChakraProvider>
  </StrictMode>
);
