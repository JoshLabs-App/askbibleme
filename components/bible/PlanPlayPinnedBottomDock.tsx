"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function PlanPlayPinnedBottomDock({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const [slotEl, setSlotEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setSlotEl(document.getElementById("askbible-shell-dock-slot"));
  }, [active]);

  useEffect(() => {
    const root = document.documentElement;
    if (active) {
      root.setAttribute("data-plan-play-dock", "1");
    } else {
      root.removeAttribute("data-plan-play-dock");
    }
    window.dispatchEvent(new Event("askbible:plan-dock-change"));
    return () => {
      root.removeAttribute("data-plan-play-dock");
      window.dispatchEvent(new Event("askbible:plan-dock-change"));
    };
  }, [active]);

  if (!active || !slotEl) return null;

  return createPortal(
    <div className="read-plan-play-screen__dock read-plan-play-screen__dock--active flex w-full justify-center">
      {children}
    </div>,
    slotEl,
  );
}
