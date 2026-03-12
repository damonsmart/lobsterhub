"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

interface ChatBubbleProps {
  text: string;
  expiresAt: number;
}

export function ChatBubble({ text, expiresAt }: ChatBubbleProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(timer);
  }, [expiresAt]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 pointer-events-none z-20"
        >
          <div
            className="relative max-w-[180px] px-3 py-2 pixel-panel"
            style={{ borderRadius: "2px" }}
          >
            <p className="text-xs leading-relaxed text-pixel-cream line-clamp-2 font-medium pixel-font">
              {text}
            </p>
            <div
              className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-[6px] h-[6px] bg-ocean-dark/92"
              style={{
                boxShadow: "0 3px 0 0 var(--ocean-light), 3px 3px 0 0 var(--ocean-light), -3px 3px 0 0 var(--ocean-light)",
              }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
