// components/common/AsyncButton.jsx — NEW (Package F, Dec 2026)
// Drop-in replacements for Chakra's Button / IconButton on actions that call the server
// (Save, Update, Delete, Approve, Reject, Download, …):
//   * if onClick returns a Promise (an async handler), the button shows its spinner until the
//     promise settles, and
//   * further clicks are ignored while it runs (no duplicate submissions).
// Everything else is exactly Chakra's Button: same props, same look. The caller's own
// isLoading / isDisabled still work (they are combined with the automatic state).
// The handler itself is not changed: its result, errors and toasts stay as they are.
import React, { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@chakra-ui/react";

export const useAsyncClick = (onClick) => {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const handle = useCallback(
    (event) => {
      if (running.current) {
        if (event && typeof event.preventDefault === "function") event.preventDefault();
        return undefined;
      }
      const result = onClick ? onClick(event) : undefined;
      if (result && typeof result.then === "function") {
        running.current = true;
        setBusy(true);
        const done = () => {
          running.current = false;
          if (mounted.current) setBusy(false);
        };
        result.then(done, done);
      }
      return result;
    },
    [onClick],
  );

  return [busy, handle];
};

export const AsyncButton = forwardRef(({ onClick, isLoading, ...rest }, ref) => {
  const [busy, handle] = useAsyncClick(onClick);
  return <Button ref={ref} {...rest} onClick={handle} isLoading={!!isLoading || busy} />;
});
AsyncButton.displayName = "AsyncButton";

export const AsyncIconButton = forwardRef(({ onClick, isLoading, ...rest }, ref) => {
  const [busy, handle] = useAsyncClick(onClick);
  return <IconButton ref={ref} {...rest} onClick={handle} isLoading={!!isLoading || busy} />;
});
AsyncIconButton.displayName = "AsyncIconButton";

export default AsyncButton;
