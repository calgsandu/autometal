import type { ReactNode } from "react";
import { DriveCar } from "./drive-car";
import { VEHICLES } from "./vehicles";

const golf = VEHICLES.find((vehicle) => vehicle.id === "golf")!;

/** Capetele de drum ale vitrinei (404, eroare): mașina trece pe lângă perete și iese din cadru. */
export function Lost({
  title,
  message,
  detail,
  actions,
}: {
  title: string;
  message: string;
  detail?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="flex min-h-[calc(100svh-4.25rem)] flex-col">
      <div className="v-side pt-8 md:pt-16">
        <h1 className="v-display v-h1 max-w-[11em]">{title}</h1>
        <p className="mt-3 max-w-xl text-lg text-(--c-muted) md:mt-5 md:text-2xl">{message}</p>
        <div className="mt-6 flex flex-wrap gap-3 md:mt-9">{actions}</div>
        {detail ? <p className="mt-6 text-sm text-(--c-muted)">{detail}</p> : null}
      </div>
      {/* Se oprește cu jumătate din ea ieșită din cadru. */}
      <div className="v-wall v-wall-fresh mt-auto overflow-hidden pt-12 [--floor:1.8rem] [--paint:50%] md:[--floor:2.6rem]">
        <DriveCar vehicle={golf} eager className="z-10 mb-2 -ml-[34vw] w-[96vw] [--drum:1.5] md:mb-3 md:-ml-[14vw] md:w-[56vw]" />
      </div>
    </section>
  );
}
