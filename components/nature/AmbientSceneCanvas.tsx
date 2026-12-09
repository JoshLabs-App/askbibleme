"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import type { SceneFxController, SceneFxPresetId } from "@/lib/scene-fx/types";
import { useEndpointBase } from "@/lib/endpoints/use-endpoint-base";

type Props = {
  stillSrc: string;
  presetId: string;
  active: boolean;
  reducedMotion?: boolean;
  className?: string;
};

type BoundaryProps = {
  fallback: ReactNode;
  children: ReactNode;
};

type BoundaryState = {
  hasError: boolean;
};

class SceneFxErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // 静默降级至静图，绝不打断主程序
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function AmbientSceneCanvasInner({
  stillSrc,
  presetId,
  active,
  reducedMotion = false,
  className = "",
}: Props) {
  const mediaBase = useEndpointBase("media");
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<SceneFxController | null>(null);
  const mountedRef = useRef(true);
  const [inViewport, setInViewport] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [imgFallbackStage, setImgFallbackStage] = useState<0 | 1 | 2>(0);

  const shouldAnimate =
    Boolean(stillSrc) && Boolean(presetId) && active && !reducedMotion && inViewport && !fallback;

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInViewport(entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    setFallback(false);
    setImgFallbackStage(0);
    if (!controllerRef.current) {
      setCanvasReady(false);
    }
  }, [stillSrc, presetId]);

  useEffect(() => {
    if (!shouldAnimate) {
      controllerRef.current?.setActive(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    if (controllerRef.current) {
      setCanvasReady(false);
      controllerRef.current.updateScene(stillSrc, presetId as SceneFxPresetId);
      controllerRef.current.setActive(true);
      return;
    }

    let cancelled = false;
    void import("@/lib/scene-fx/engine")
      .then(({ createSceneFxController }) => {
        if (cancelled || !mountedRef.current || !canvasRef.current) return;
        const ctrl = createSceneFxController(canvasRef.current, {
          stillSrc,
          presetId: presetId as SceneFxPresetId,
          onReady: () => {
            if (mountedRef.current) setCanvasReady(true);
          },
          onFallback: () => {
            if (mountedRef.current) setFallback(true);
          },
        });
        controllerRef.current = ctrl;
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) setFallback(true);
      });

    return () => {
      cancelled = true;
    };
  }, [shouldAnimate, stillSrc, presetId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
  }, []);

  const normalizedBase = mediaBase.replace(/\/+$/, "");
  const effectiveStillSrc =
    imgFallbackStage === 2 && stillSrc.startsWith("/nature/") && normalizedBase
      ? `${normalizedBase}${stillSrc}`
      : stillSrc;
  const isCrossOriginStill = /^https?:\/\//i.test(effectiveStillSrc);
  const useImgCrossOrigin = isCrossOriginStill && imgFallbackStage === 0;

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* 0ms 首屏静图兜底层 */}
      {/* eslint-disable-next-line @next/next/no-img-element -- 首页全屏背景底图，需立即原生解码 */}
      <img
        src={effectiveStillSrc}
        alt=""
        crossOrigin={useImgCrossOrigin ? "anonymous" : undefined}
        decoding="async"
        fetchPriority="high"
        onError={() => {
          if (isCrossOriginStill && imgFallbackStage === 0) {
            setImgFallbackStage(1);
          } else if (stillSrc.startsWith("/nature/") && imgFallbackStage < 2 && normalizedBase) {
            setImgFallbackStage(2);
          }
        }}
        className={[className, "z-[1]"].filter(Boolean).join(" ")}
        style={{ maxWidth: "none" }}
        aria-hidden
      />
      {!fallback && !reducedMotion ? (
        <canvas
          ref={canvasRef}
          className={[
            className,
            "z-[2] transition-opacity duration-500 ease-out motion-reduce:transition-none",
            canvasReady && shouldAnimate ? "opacity-100" : "opacity-0",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ maxWidth: "none" }}
          aria-hidden
        />
      ) : null}
    </div>
  );
}

/**
 * 独立黑盒微动效图层：
 * 底层永远先铺 <img> 保证 0ms 秒开；上方 <canvas> 仅在可见且非省电态下懒加载接管；
 * 任何异常或上下文丢失静默退回静图，绝不影响主程序。
 */
export function AmbientSceneCanvas(props: Props) {
  const mediaBase = useEndpointBase("media");
  const normalizedBase = mediaBase.replace(/\/+$/, "");
  const [fallbackRemote, setFallbackRemote] = useState(false);
  useEffect(() => {
    setFallbackRemote(false);
  }, [props.stillSrc]);
  const fallbackSrc =
    fallbackRemote && props.stillSrc.startsWith("/nature/") && normalizedBase
      ? `${normalizedBase}${props.stillSrc}`
      : props.stillSrc;
  const staticFallback = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fallbackSrc}
      alt=""
      decoding="async"
      fetchPriority="high"
      onError={() => {
        if (!fallbackRemote && props.stillSrc.startsWith("/nature/") && normalizedBase) {
          setFallbackRemote(true);
        }
      }}
      className={[props.className ?? "", "z-[1]"].filter(Boolean).join(" ")}
      style={{ maxWidth: "none" }}
      aria-hidden
    />
  );

  return (
    <SceneFxErrorBoundary fallback={staticFallback}>
      <AmbientSceneCanvasInner {...props} />
    </SceneFxErrorBoundary>
  );
}
