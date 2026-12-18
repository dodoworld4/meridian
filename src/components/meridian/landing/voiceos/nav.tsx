"use client";

import { Logo } from "./ui";

const links = [
  { label: "Product", href: "#product" },
  { label: "Workflow", href: "#workflow" },
<<<<<<< HEAD
  { label: "Research", href: "#live-research" },
];

export default function Nav({ signedIn, onNavigate }: {
=======
  { label: "Intelligence", href: "#intelligence" },
];

export default function Nav({
  signedIn,
  onNavigate,
}: {
>>>>>>> origin/main
  signedIn: boolean;
  onNavigate: (view: "pricing" | "login" | "signup" | "app") => void;
}) {
  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
<<<<<<< HEAD
      <nav aria-label="Main navigation" className="vos-glass-pill flex min-h-14 w-full max-w-3xl items-center justify-between rounded-[28px] pl-5 pr-2">
        <Logo />
        <div className="hidden items-center gap-5 md:flex">
          {links.map(l => <a key={l.href} href={l.href} className="text-sm font-medium text-[#374151] hover:text-[#175bb8]">{l.label}</a>)}
          <button onClick={() => onNavigate("pricing")} className="text-sm font-medium text-[#374151] hover:text-[#175bb8]">Pricing</button>
        </div>
        <div className="flex items-center gap-2">
          {!signedIn && <button onClick={() => onNavigate("login")} className="hidden px-2 text-sm font-medium sm:block">Log in</button>}
          <button onClick={() => onNavigate(signedIn ? "app" : "signup")} className="h-10 rounded-full bg-[#0a0a0a] px-4 text-sm font-medium text-white">
            {signedIn ? "Workspace" : "Start free trial"}
          </button>
          <details className="relative md:hidden">
            <summary className="cursor-pointer list-none rounded-full border border-[#d9e1eb] px-3 py-2 text-sm">Menu</summary>
            <div className="absolute right-0 top-12 grid w-44 gap-1 rounded-2xl border border-[#d9e1eb] bg-white p-2 shadow-lg">
              {links.map(l => <a key={l.href} href={l.href} onClick={e => e.currentTarget.closest("details")?.removeAttribute("open")} className="rounded-lg px-3 py-2 text-sm hover:bg-[#eaf2ff]">{l.label}</a>)}
              <button onClick={() => onNavigate("pricing")} className="px-3 py-2 text-left text-sm">Pricing</button>
              {!signedIn && <button onClick={() => onNavigate("login")} className="px-3 py-2 text-left text-sm">Log in</button>}
            </div>
          </details>
=======
      <nav className="vos-glass-pill flex h-14 w-full max-w-3xl items-center justify-between rounded-full pl-6 pr-2">
        <Logo />

        <div className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a]"
            >
              {l.label}
            </a>
          ))}
          <button
            onClick={() => onNavigate("pricing")}
            className="cursor-pointer text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a]"
          >
            Pricing
          </button>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => onNavigate("login")}
            className="hidden cursor-pointer text-[14px] font-medium text-[#374151] transition-colors hover:text-[#0a0a0a] sm:block"
          >
            Log in
          </button>
          <button
            onClick={() => onNavigate(signedIn ? "app" : "signup")}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)]"
          >
            Start free trial
          </button>
>>>>>>> origin/main
        </div>
      </nav>
    </header>
  );
}
