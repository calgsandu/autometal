"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DrawerPortal } from "@/app/components/drawer-portal";
import { CloseIconButton } from "@/app/components/icon-buttons";
import { drawerBoundaryProps, drawerPanelClassName } from "@/app/components/operation-drawer";

export function PartnerProfileDrawer({
  title,
  subtitle,
  closeHref,
  actions,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  closeHref: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const close = () => router.push(closeHref, { scroll: false });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeHref]);

  return (
    <DrawerPortal locked>
      <div
        className="motion-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/30"
        {...drawerBoundaryProps}
      >
        <button
          type="button"
          aria-label={`Închide profilul ${title}`}
          className="absolute inset-0 cursor-default"
          onClick={close}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label={`Profil ${title}`}
          className={`${drawerPanelClassName} lg:max-w-4xl`}
        >
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-(--c-line) bg-(--c-surface-2) px-5 py-3">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold tracking-tight text-(--c-ink)">
                {title}
              </h2>
              {subtitle ? (
                <div className="mt-0.5 text-xs text-(--c-muted)">{subtitle}</div>
              ) : null}
            </div>
            {actions ? <div className="flex flex-wrap items-center gap-2 max-sm:order-1 max-sm:w-full">{actions}</div> : null}
            <CloseIconButton onClick={close} />
          </div>
          <div className="grid gap-4 px-5 py-4">{children}</div>
        </aside>
      </div>
    </DrawerPortal>
  );
}

/** Datele fiscale și de contact ale partenerului: se văd doar cele completate. */
export function PartnerFacts({ facts }: { facts: [label: string, value: ReactNode][] }) {
  const known = facts.filter(([, value]) => value);
  if (known.length === 0) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-(--c-line-2) pt-3 text-xs sm:grid-cols-3">
      {known.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-(--c-muted)">{label}</dt>
          <dd className="mt-0.5 break-words font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
