/*
 * Stands in for `next/link` and `next/navigation` in the Onyx copies under
 * onyx/. Both apps move between views through their stores, not URLs, and the
 * desktop app has no Next router at all, so a chart's link goes to whatever
 * navigator the app registers. The copies change only their import line.
 */
import type { AnchorHTMLAttributes, MouseEvent } from 'react';

type Navigate = (href: string) => void;

let navigate: Navigate = () => {};

/** Called once by each app: turns an href built by its stats page into a view change. */
export function setNavigator(fn: Navigate): void {
  navigate = fn;
}

export function useRouter() {
  return { push: (href: string) => navigate(href) };
}

export default function Link({
  href, scroll: _scroll, onClick, ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; scroll?: boolean }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={go} {...rest} />;
}
