"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";

type Destination = { href: string; label: string };
type MenuProps = {
  primary: Destination[];
  sections: { title: string; links: Destination[] }[];
  account: React.ReactNode;
  settings: React.ReactNode;
};

export function MobileMenu({ primary, sections, account, settings }: MenuProps) {
  const { dict } = useI18n();
  const pathname = usePathname();
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    const desktop = window.matchMedia("(min-width: 80rem)");
    const close = () => { if (dialog.open) dialog.close(); };
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      close();
    };
  }, [pathname]);

  return (
    <div className="xl:hidden">
      <button
        type="button" aria-haspopup="dialog" aria-controls="mobile-nav"
        aria-label={dict.common.menu} onClick={() => panel.current?.showModal()}
        className="grid size-11 place-items-center rounded-xl text-navy-900 ring-1 ring-line hover:bg-surface"
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <dialog
        ref={panel} id="mobile-nav" aria-label={dict.nav.mainNav}
        className="fixed inset-0 m-0 ms-auto h-dvh max-h-dvh w-full max-w-md overflow-y-auto overscroll-contain bg-paper p-0 text-navy-900 backdrop:bg-black/40"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) panel.current?.close();
          if (event.target === panel.current) panel.current?.close();
        }}
      >
        <div className="min-h-full px-5 pb-10">
          <div className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-2 border-b border-line bg-paper">
            <span className="font-bold">{dict.common.menu}</span>
            {settings}
            <button type="button" aria-label={dict.common.close} onClick={() => panel.current?.close()}
              className="grid size-11 place-items-center rounded-xl bg-surface">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="my-4 flex flex-wrap items-center gap-3">{account}</div>
          <nav aria-label={dict.nav.mainNav}>
            {primary.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                className="flex min-h-12 items-center justify-between gap-2 border-b border-line py-3 text-base font-semibold aria-[current=page]:text-royal-600">
                {label}<ArrowRight className="size-4 text-subtle rtl:-scale-x-100" aria-hidden />
              </Link>
            ))}
            {sections.map(({ title, links }) => (
              <section key={title} className="mt-6">
                <h2 className="mb-2 text-sm font-bold text-muted">{title}</h2>
                <div className="grid grid-cols-2 gap-x-3">
                  {links.map(({ href, label }) => (
                    <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}
                      className="flex min-h-11 items-center py-2 text-sm font-medium aria-[current=page]:text-royal-600">{label}</Link>
                  ))}
                </div>
              </section>
            ))}
          </nav>
        </div>
      </dialog>
    </div>
  );
}
