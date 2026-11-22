import { useEffect, useRef } from "react";

let initialLoad = true;

/**
 * Moves focus to the returned element (a page's h1, with tabIndex={-1}) when
 * the page is reached by in-app navigation, so screen readers announce the
 * new page. The very first page load keeps the browser's default focus.
 */
export function useRouteFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (initialLoad) {
      initialLoad = false;
      return;
    }
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}
