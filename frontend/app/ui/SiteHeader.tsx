import { ChevronRight, Menu, Phone, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { useCatalog } from "~/api/queries";
import { formatPhone } from "~/lib/phone";
import { homepageOrder, serviceMeta, servicePath } from "~/services/meta";

import { ICON_STROKE } from "./icons";
import { DemoBadge } from "./Notice";

/** Text wordmark. Stand-in until the official logo SVG is supplied. */
function Wordmark() {
  // The link's accessible name comes from this visible text (WCAG 2.5.3), plus "home".
  return (
    <span className="block">
      <span className="block font-serif text-[1.875rem] leading-none tracking-[0.1em] text-olive">FIDURA</span>{" "}
      <span className="mt-1 block text-[0.5625rem] leading-none font-medium tracking-[0.2em] text-charcoal uppercase">
        Concierge and Care Group
      </span>
      <span className="sr-only">, home</span>
    </span>
  );
}

const iconButton = "grid size-11 place-items-center rounded-control text-olive hover:bg-olive-subtle";

/**
 * Mobile site header: wordmark, call link (only when a number is configured),
 * and a menu with the six services. Used on the homepage, questionnaires and
 * confirmation pages — not inside checkout.
 */
export function SiteHeader() {
  const { data: catalog } = useCatalog();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navId = useId();

  // Navigating closes the menu.
  useEffect(() => setOpen(false), [pathname]);

  // While open: focus the first link; Escape closes and returns focus.
  useEffect(() => {
    if (!open) return;
    navRef.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const phone = catalog?.contactPhone;

  return (
    <header className="relative z-20 border-b border-border bg-ivory">
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="py-1">
          <Wordmark />
        </Link>
        <div className="flex items-center gap-1">
          {catalog?.demo && <DemoBadge className="mr-1" />}
          {phone && (
            <a href={`tel:${phone}`} aria-label={`Call Fidura at ${formatPhone(phone)}`} className={iconButton}>
              <Phone aria-hidden strokeWidth={ICON_STROKE} className="size-6" />
            </a>
          )}
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={navId}
            aria-label="Menu"
            onClick={() => setOpen((o) => !o)}
            className={iconButton}
          >
            {open ? (
              <X aria-hidden strokeWidth={ICON_STROKE} className="size-7" />
            ) : (
              <Menu aria-hidden strokeWidth={ICON_STROKE} className="size-7" />
            )}
          </button>
        </div>
      </div>

      <nav
        id={navId}
        ref={navRef}
        aria-label="Main"
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-border bg-ivory shadow-[0_12px_24px_-12px_rgb(44_48_43/0.25)]"
      >
        <div className="mx-auto max-w-[480px] px-4 pt-2 pb-4">
          <Link to="/" className="flex min-h-12 items-center font-serif text-h3 font-bold">
            Home
          </Link>
          <p className="mt-2 text-caps font-semibold tracking-[0.12em] text-muted uppercase">Our Services</p>
          <ul className="mt-1 divide-y divide-border">
            {homepageOrder.map((slug) => {
              const { name, icon: Icon } = serviceMeta[slug];
              return (
                <li key={slug}>
                  <Link to={servicePath(slug)} className="flex min-h-12 items-center gap-3 py-1">
                    <Icon aria-hidden strokeWidth={ICON_STROKE} className="size-6 text-champagne" />
                    <span className="flex-1">{name}</span>
                    <ChevronRight aria-hidden className="size-5 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </header>
  );
}
