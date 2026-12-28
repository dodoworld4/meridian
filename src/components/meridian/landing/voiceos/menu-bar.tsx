"use client";

import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MeridianMark, MeridianWordmark } from "../logo";
import { useCompactNav } from "./use-compact-nav";
import { marketingProducts, marketingSolutions } from "@/lib/marketing-catalog";

/*
 * Top menubar modelled on bondapp.io: a transparent bar over the hero
 * that shrinks into a centred glass capsule once the page scrolls.
 * Logo and nav sit on the left, the actions on the right, and the
 * Product / Resources triggers open white panels under the bar.
 */

type NavView = "pricing" | "login" | "signup" | "app";

type MenuItem = { label: string; href: string; description: string };
type MenuGroup = { id: "platform" | "products" | "solutions" | "resources"; label: string; items: MenuItem[] };

const menuGroups: MenuGroup[] = [
  {
    id: "platform",
    label: "Platform",
    items: [
      {
        label: "Platform overview",
        href: "/research/product",
        description: "Decide who to contact next",
      },
      {
        label: "How it works",
        href: "/research/method",
        description: "From a buyer brief to a contact list",
      },
    ],
  },
  {
    id: "products", label: "Products",
    items: marketingProducts.map(item => ({ label: item.title, href: `/products/${item.slug}`, description: item.short })),
  },
  {
    id: "solutions", label: "Solutions",
    items: marketingSolutions.map(item => ({ label: item.title, href: `/solutions/${item.slug}`, description: item.short })),
  },
  {
    id: "resources",
    label: "Resources",
    items: [
      { label: "Managed research", href: "/research/managed", description: "Request a reviewed prospect sample" },
      {
        label: "FAQ",
        href: "/research/faq",
        description: "What to expect from the workspace",
      },
      {
        label: "Connect ChatGPT",
        href: "/connect/chatgpt",
        description: "Link ChatGPT to your Meridian account",
      },
      {
        label: "Sample workspace",
        href: "/#/app/prospects",
        description: "Open the demo workspace",
      },
    ],
  },
];

const pricingLink = { label: "Pricing", href: "/research/pricing" };
const demoHref = "/contact";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#126FF6] focus-visible:ring-offset-2 focus-visible:ring-offset-white";

export function MeridianMenuBar({
  tone = "light",
  signedIn = false,
  active,
  onNavigate,
}: {
  tone?: "dark" | "light";
  signedIn?: boolean;
  active?: string;
  onNavigate?: (view: NavView) => void;
}) {
  const [openMenu, setOpenMenu] = useState<MenuGroup["id"] | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMobileSection, setOpenMobileSection] = useState<MenuGroup["id"] | null>(null);
  const scrolled = useCompactNav();
  const compact = scrolled && !mobileOpen;
  const desktopNavRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const ctaLabel = signedIn ? "Open workspace" : "Start free trial";

  /* Close the mobile sheet if the viewport grows past its breakpoint. */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const apply = () => mq.matches && setMobileOpen(false);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  /* Lock body scroll while the mobile sheet is open. */
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  /* Dismiss the desktop dropdown on outside click or Escape. */
  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const panelHadFocus = document
        .getElementById(`vos-mb-panel-${openMenu}`)
        ?.contains(document.activeElement);
      setOpenMenu(null);
      if (panelHadFocus) {
        document.getElementById(`vos-mb-trigger-${openMenu}`)?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!desktopNavRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openMenu]);

  /* Close the mobile sheet on Escape. */
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const closeMobile = () => {
    setMobileOpen(false);
    setOpenMobileSection(null);
  };

  const primaryClass = `vos-mb-cta inline-flex h-9 items-center justify-center text-[14px] ${focusRing}`;

  const primaryAction = onNavigate ? (
    <button
      type="button"
      onClick={() => {
        closeMobile();
        onNavigate(signedIn ? "app" : "signup");
      }}
      className={`${primaryClass} cursor-pointer`}
    >
      {ctaLabel}
    </button>
  ) : (
    <Link
      href={signedIn ? "/#/app/prospects" : "/#/signup"}
      onClick={closeMobile}
      className={primaryClass}
    >
      {ctaLabel}
    </Link>
  );

  const loginAction = (className: string) =>
    onNavigate ? (
      <button
        type="button"
        onClick={() => {
          closeMobile();
          onNavigate("login");
        }}
        className={`${className} cursor-pointer`}
      >
        Log in
      </button>
    ) : (
      <Link href="/#/login" onClick={closeMobile} className={className}>
        Log in
      </Link>
    );

  return (
    <header
      className="vos-menubar fixed inset-x-0 top-0 z-50"
      data-tone={tone}
      data-compact={compact}
      data-open={mobileOpen ? "true" : undefined}
    >
      <div className="vos-mb-frame relative z-10">
        <div
          className={`vos-menubar-inner ${
            compact ? "backdrop-blur-md backdrop-saturate-150" : ""
          }`}
        >
          <div className="vos-mb-row">
            <div className="flex min-w-0 items-center gap-6 lg:gap-10">
              <Link
                href="/"
                aria-label="Meridian home"
                onClick={closeMobile}
                className={`flex shrink-0 items-center gap-2.5 rounded-md ${focusRing}`}
              >
                <MeridianMark size={26} />
                <MeridianWordmark className="vos-mb-wordmark text-[19px]" />
              </Link>

              <nav
                ref={desktopNavRef}
                aria-label="Main"
                className="hidden items-center gap-7 text-[14.5px] lg:flex"
              >
                {menuGroups.map((group) => {
                  const open = openMenu === group.id;
                  const groupActive = group.items.some((item) => item.href === active);
                  return (
                    <div key={group.id} className="relative">
                      <button
                        type="button"
                        id={`vos-mb-trigger-${group.id}`}
                        aria-expanded={open}
                        aria-controls={`vos-mb-panel-${group.id}`}
                        data-active={groupActive ? "true" : undefined}
                        onClick={() => setOpenMenu(open ? null : group.id)}
                        className={`vos-mb-trigger cursor-pointer rounded-md ${focusRing}`}
                      >
                        {group.label}
                        <ChevronDown
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                          className={`shrink-0 transition-transform duration-200 ${
                            open ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      <div
                        id={`vos-mb-panel-${group.id}`}
                        data-open={open}
                        className="vos-mb-menu"
                        onBlur={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                            setOpenMenu((current) => (current === group.id ? null : current));
                          }
                        }}
                      >
                        <ul className="vos-mb-menu-card">
                          {group.items.map((item) => (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                onClick={() => setOpenMenu(null)}
                                aria-current={active === item.href ? "page" : undefined}
                                className={`vos-mb-menu-link ${focusRing}`}
                              >
                                <span className="vos-mb-menu-title">{item.label}</span>
                                <span className="vos-mb-menu-desc">{item.description}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
                <Link
                  href={pricingLink.href}
                  aria-current={active === pricingLink.href ? "page" : undefined}
                  onClick={() => setOpenMenu(null)}
                  className={`vos-mb-link rounded-md ${focusRing}`}
                >
                  {pricingLink.label}
                </Link>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!compact &&
                !mobileOpen &&
                loginAction(`vos-mb-link hidden rounded-md sm:inline-flex ${focusRing}`)}

              {!mobileOpen && (
                <Link
                  href={demoHref}
                  className={`vos-mb-ghost vos-mb-cta hidden items-center justify-center text-[14px] sm:inline-flex ${focusRing}`}
                >
                  Book a demo
                </Link>
              )}

              {primaryAction}

              <button
                ref={toggleRef}
                type="button"
                onClick={() => {
                  setMobileOpen((value) => !value);
                  setOpenMobileSection(null);
                }}
                aria-expanded={mobileOpen}
                aria-controls="vos-mobile-menu"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                className={`vos-mb-toggle grid size-9 cursor-pointer place-items-center rounded-full lg:hidden ${focusRing}`}
              >
                {mobileOpen ? (
                  <X size={18} aria-hidden="true" />
                ) : (
                  <Menu size={18} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Rendered after the bar so Tab moves from the toggle straight into the sheet. */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={closeMobile}
            className="fixed inset-0 z-0 cursor-default bg-[#0a0a0a]/30 lg:hidden"
          />
          <div id="vos-mobile-menu" className="vos-mobile-sheet lg:hidden">
            <nav aria-label="Mobile" className="vos-mobile-nav">
              {menuGroups.map((group) => {
                const expanded = openMobileSection === group.id;
                return (
                  <div key={group.id}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={`vos-mobile-${group.id}`}
                      onClick={() =>
                        setOpenMobileSection(expanded ? null : group.id)
                      }
                      className={`vos-mobile-item cursor-pointer ${focusRing}`}
                    >
                      {group.label}
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 transition-transform duration-200 ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {expanded && (
                      <div id={`vos-mobile-${group.id}`} className="vos-mobile-sub">
                        {group.items.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={closeMobile}
                            aria-current={active === item.href ? "page" : undefined}
                            className={`vos-mobile-sub-link ${focusRing}`}
                          >
                            <span className="vos-mobile-sub-title">{item.label}</span>
                            <span className="vos-mobile-sub-desc">{item.description}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <Link
                href={pricingLink.href}
                onClick={closeMobile}
                aria-current={active === pricingLink.href ? "page" : undefined}
                className={`vos-mobile-item ${focusRing}`}
              >
                {pricingLink.label}
              </Link>
              {loginAction(`vos-mobile-item ${focusRing}`)}
              <div className="vos-mobile-actions">
                {primaryAction}
                <Link
                  href={demoHref}
                  onClick={closeMobile}
                  className={`vos-mb-ghost vos-mb-cta flex w-full items-center justify-center ${focusRing}`}
                >
                  Book a demo
                </Link>
              </div>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
