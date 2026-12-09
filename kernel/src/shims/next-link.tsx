import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { navigateSpa, resolveKernelLinkHref } from "./next-navigation";

type HrefObject = {
  pathname?: string | null;
  query?: Record<string, string | number | boolean | undefined | null>;
  hash?: string | null;
};

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | HrefObject;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
};

function formatHref(href: string | HrefObject): string {
  if (typeof href === "string") return href;
  const pathname = href.pathname || "/";
  const qs = new URLSearchParams();
  if (href.query) {
    for (const [k, v] of Object.entries(href.query)) {
      if (v !== undefined && v !== null) qs.set(k, String(v));
    }
  }
  const search = qs.toString();
  const hash = href.hash ? (href.hash.startsWith("#") ? href.hash : `#${href.hash}`) : "";
  return `${pathname}${search ? `?${search}` : ""}${hash}`;
}

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function KernelLink(
  { href, replace, scroll, prefetch: _prefetch, onClick, target, ...rest },
  ref,
) {
  const resolved = formatHref(href);
  const domHref = resolveKernelLinkHref(resolved);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (target && target !== "_self") return;
    if (rest.download !== undefined) return;
    if (/^(https?:|mailto:|tel:|tingdao:|chadao:|askbible:)/i.test(resolved)) return;
    e.preventDefault();
    navigateSpa(resolved, { replace, scroll });
  };

  return <a ref={ref} href={domHref} target={target} onClick={handleClick} {...rest} />;
});

export default Link;
