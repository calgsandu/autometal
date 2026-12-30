import type { ReactNode } from "react";
import { DriveCar } from "./drive-car";
import { VEHICLES } from "./vehicles";

const golf = VEHICLES.find((vehicle) => vehicle.id === "golf")!;

/** Capetele de drum ale vitrinei (404, eroare): scrie pe zid ce s-a întâmplat, iar mașina iese din cadru. */
export function Lost({
  title,
  message,
  detail,
  actions,
}: {
  title: string;
  message: string;
  detail?: ReactNode;
  /** Butoanele stau pe zid: cel alb, apoi `v-button-wall`. */
  actions: ReactNode;
}) {
  return (
    // Banda „Nu găsești piesa?” din subsol lipsește aici: ar fi al doilea zid, lipit de ăsta.
    <section data-capat className="v-painted v-wall-fresh v-blue flex min-h-[calc(100svh-5.2rem)] flex-col overflow-x-clip">
      <div className="v-side relative z-10 pt-9 md:pt-16">
        <h1 className="v-display v-h1 max-w-[11em]">{title}</h1>
        <p className="mt-3 max-w-xl text-lg md:mt-5 md:text-2xl">{message}</p>
        <div className="mt-6 flex flex-wrap gap-3 md:mt-9">{actions}</div>
        {detail ? <p className="mt-6 text-sm">{detail}</p> : null}
      </div>
      {/* Se oprește cu o parte din ea ieșită din cadru. */}
      <DriveCar
        vehicle={golf}
        eager
        className="mb-1.5 mt-auto -ml-[30vw] w-[104vw] pt-10 [--drum:1.5] md:mb-2 md:-ml-[9vw] md:w-[min(56vw,88svh)]"
      />
    </section>
  );
}
