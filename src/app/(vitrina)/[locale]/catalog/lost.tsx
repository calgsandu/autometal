import type { ReactNode } from "react";
import { DriveCar } from "./drive-car";
import { VEHICLES } from "./vehicles";

const golf = VEHICLES.find((vehicle) => vehicle.id === "golf")!;

export const lostPrimary =
  "v-press rounded-lg bg-white px-5 py-3.5 text-lg font-semibold text-(--c-deep) hover:bg-[#dbe3f5]";
export const lostSecondary =
  "v-press rounded-lg bg-white/12 px-5 py-3.5 text-lg font-semibold text-white hover:bg-white/20";

/** Capetele de drum ale vitrinei (404, eroare): mașina pleacă din studio cu tot cu piesă. */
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
    <section className="v-blue v-studio relative flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden text-white">
      <div className="mx-auto w-full max-w-7xl px-5 pt-24 sm:px-8 md:pt-40">
        <h1 className="v-display max-w-4xl text-[clamp(2.6rem,8vw,6.75rem)] leading-[0.94]">{title}</h1>
        <p className="mt-3 max-w-xl text-lg text-white/85 md:mt-6 md:text-2xl">{message}</p>
        <div className="mt-6 flex flex-wrap gap-2.5 md:mt-9">{actions}</div>
        {detail ? <p className="mt-6 text-sm text-white/70">{detail}</p> : null}
      </div>
      {/* Se oprește cu jumătate din ea ieșită din cadru. */}
      <div className="mt-auto pt-10">
        <div className="v-ground">
          <DriveCar vehicle={golf} eager className="-ml-[34vw] w-[96vw] [--drum:1.5] md:-ml-[16vw] md:w-[54vw]" />
        </div>
      </div>
    </section>
  );
}
