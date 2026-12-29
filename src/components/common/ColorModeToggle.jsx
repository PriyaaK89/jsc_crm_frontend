// NEW (Dec 2026): Light / Dark theme switch for the CRM top bars.
// Chakra remembers the choice in this browser (localStorage "chakra-ui-color-mode").
import { IconButton, Tooltip, useColorMode } from "@chakra-ui/react";
import { MoonIcon, SunIcon } from "@chakra-ui/icons";

const ColorModeToggle = (props) => {
  const { colorMode, toggleColorMode } = useColorMode();
  const dark = colorMode === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <Tooltip label={label} hasArrow openDelay={300}>
      <IconButton
        aria-label={label}
        icon={dark ? <SunIcon /> : <MoonIcon />}
        onClick={toggleColorMode}
        variant="ghost"
        borderRadius="30px"
        data-testid="color-mode-toggle"
        {...props}
      />
    </Tooltip>
  );
};

export default ColorModeToggle;
