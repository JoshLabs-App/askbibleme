import { useEffect, useRef, type ReactNode } from "react";

type ScriptProps = {
  id?: string;
  src?: string;
  strategy?: string;
  children?: ReactNode;
  dangerouslySetInnerHTML?: { __html: string };
  onLoad?: () => void;
};

export default function Script({
  id,
  src,
  children,
  dangerouslySetInnerHTML,
  onLoad,
}: ScriptProps) {
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    if (src) {
      if (id && document.getElementById(id)) {
        onLoad?.();
        return;
      }
      const el = document.createElement("script");
      if (id) el.id = id;
      el.src = src;
      el.async = true;
      if (onLoad) el.onload = () => onLoad();
      document.head.appendChild(el);
      return;
    }

    const inlineCode =
      dangerouslySetInnerHTML?.__html ??
      (typeof children === "string" ? children : "");
    if (inlineCode) {
      try {
        // Boot theme / parchment class sync script
        const fn = new Function(inlineCode);
        fn();
      } catch {
        // Ignore non-critical inline script errors
      }
      onLoad?.();
    }
  }, [id, src, children, dangerouslySetInnerHTML, onLoad]);

  return null;
}
