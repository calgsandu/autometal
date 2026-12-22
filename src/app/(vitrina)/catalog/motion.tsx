"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Cardurile se descoperă de sus în jos când ajung pe ecran, ca o tablă derulată.
 * Rămân vizibile tot timpul: dacă animația nu pornește, nu lipsește nimic.
 */
export function StaggerGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Doar primele rânduri: pe listele cu sute de piese restul stau pe loc.
      const items = gsap.utils.toArray<HTMLElement>(":scope > *", ref.current).slice(0, 12);
      if (!items.length) return;
      gsap.fromTo(
        items,
        { clipPath: "inset(0% 0% 100% 0%)" },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.05,
          clearProps: "clipPath",
          scrollTrigger: { trigger: ref.current, start: "top 88%", once: true },
        },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
