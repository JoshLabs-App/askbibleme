"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "askbible:dock-map-caption:v1";
const EVT = "askbible:dock-map-caption";

function read(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

/** 地图字幕开关（默认开，D-320 / 目录抽屉 A 稿）；同页多处订阅同一个值 */
export function useDockCaptionPref(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(read());
    const sync = () => setOn(read());
    window.addEventListener(EVT, sync);
    return () => window.removeEventListener(EVT, sync);
  }, []);
  const set = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    setOn(next);
    window.dispatchEvent(new Event(EVT));
  }, []);
  return [on, set];
}
