// pages/Chat/EmojiPanel.jsx — NEW (Package D, Dec 2026)
// WhatsApp-style emoji panel for the CRM chat composer: "Recent" + 8 categories (the same emoji
// list as the APK, see emojiData.js). Clicking an emoji calls onPick(emoji); the page inserts it
// at the cursor. No extra npm package.
import React, { useMemo, useState } from "react";
import { Box, Flex, Grid, Text, Tooltip } from "@chakra-ui/react";
import { EMOJI_CATEGORIES } from "./emojiData";

const RECENT_KEY = "chat_recent_emoji";
const MAX_RECENT = 32;

const readRecent = () => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX_RECENT) : [];
  } catch (_) {
    return [];
  }
};
const saveRecent = (list) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch (_) { /* private mode: recents just are not kept */ }
};

const EmojiPanel = ({ onPick }) => {
  const [recent, setRecent] = useState(readRecent);
  const [tab, setTab] = useState(() => (readRecent().length ? "recent" : EMOJI_CATEGORIES[0].key));

  const tabs = useMemo(
    () => [{ key: "recent", label: "Recent", icon: "🕘", emoji: recent }, ...EMOJI_CATEGORIES],
    [recent],
  );
  const current = tabs.find((t) => t.key === tab) || tabs[1];

  const pick = (e) => {
    onPick(e);
    const next = [e, ...recent.filter((x) => x !== e)].slice(0, MAX_RECENT);
    saveRecent(next);
    if (tab !== "recent") setRecent(next); // the grid being clicked must not jump
  };

  return (
    <Box
      bg="surface.card"
      border="1px solid var(--chakra-colors-dkbd-he5e5e5)"
      borderRadius="lg"
      boxShadow="0 8px 24px rgba(0,0,0,0.12)"
      w={{ base: "100%", md: "360px" }}
      overflow="hidden"
      data-testid="emoji-panel"
    >
      <Flex borderBottom="1px solid var(--chakra-colors-dkbd-hf0f0f0)" px={1} overflowX="auto">
        {tabs.map((t) => (
          <Tooltip key={t.key} label={t.label} openDelay={400}>
            <Box
              as="button"
              type="button"
              aria-label={t.label}
              onClick={() => setTab(t.key)}
              px="8px"
              py="6px"
              fontSize="18px"
              lineHeight="1"
              borderBottom="2px solid"
              borderColor={t.key === tab ? "green.500" : "transparent"}
              opacity={t.key === tab ? 1 : 0.6}
              _hover={{ opacity: 1 }}
              flexShrink={0}
            >
              {t.icon}
            </Box>
          </Tooltip>
        ))}
      </Flex>
      <Text px={3} pt={2} pb={1} fontSize="10px" fontWeight="700" letterSpacing="0.06em" color="gray.500" textTransform="uppercase">
        {current.label}
      </Text>
      <Box h="220px" overflowY="auto" px={2} pb={2}>
        {current.emoji.length ? (
          <Grid templateColumns="repeat(auto-fill, minmax(36px, 1fr))" gap="2px">
            {current.emoji.map((e) => (
              <Box
                key={e}
                as="button"
                type="button"
                onClick={() => pick(e)}
                fontSize="24px"
                lineHeight="36px"
                h="36px"
                borderRadius="md"
                _hover={{ bg: "gray.100" }}
                data-testid="emoji-item"
                aria-label={e}
              >
                {e}
              </Box>
            ))}
          </Grid>
        ) : (
          <Text fontSize="12px" color="gray.500" textAlign="center" pt={10}>
            Emoji you use will show here
          </Text>
        )}
      </Box>
    </Box>
  );
};

// 1–3 emoji and nothing else -> shown bigger in the bubble (like WhatsApp). 0 = normal text.
const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const ONLY = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200D|\uFE0F|\u20E3|\s)+$/u;
export const emojiOnlyCount = (body) => {
  const s = String(body || "").trim();
  if (!s || s.length > 40 || !PICTO.test(s) || !ONLY.test(s)) return 0;
  let n = 0;
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    n = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s.replace(/\s/g, ""))].length;
  } else {
    // older browsers: count code points (a joined emoji like 👨‍🌾 then just shows at normal size)
    n = [...s.replace(/\s|\uFE0F|\u200D|\p{Emoji_Modifier}/gu, "")].length;
  }
  return n <= 3 ? n : 0;
};

// inserts text at the textarea cursor; returns { value, caret }
export const insertAt = (value, el, text) => {
  const v = String(value || "");
  const start = el && typeof el.selectionStart === "number" ? el.selectionStart : v.length;
  const end = el && typeof el.selectionEnd === "number" ? el.selectionEnd : v.length;
  return { value: v.slice(0, start) + text + v.slice(end), caret: start + text.length };
};

export default EmojiPanel;
