import type { CSSProperties } from "react";
import Image from "next/image";
import type { Vehicle } from "./vehicles";

/**
 * O mașină din profil care merge pe roțile ei. Janta e un strat separat, deci se
 * învârte exact cât drumul parcurs: cauciucul e de vreo 1,6 ori mai mare decât janta.
 */
export function DriveCar({
  vehicle,
  body = vehicle.id,
  className = "",
  eager = false,
  sizes = "(min-width: 768px) 54vw, 96vw",
}: {
  vehicle: Pick<Vehicle, "id" | "height" | "rims">;
  /** Altă caroserie pe aceleași roți, de pildă cea reparată. */
  body?: string;
  className?: string;
  /** Mașina din primul ecran; cea din subsol se încarcă abia când ajungi la ea. */
  eager?: boolean;
  /** Cât de lată apare; duba mică din CRM n-are nevoie de poza mare. */
  sizes?: string;
}) {
  const loading = eager ? "eager" : "lazy";
  const turn = (360 * 1000) / (2 * Math.PI * vehicle.rims[0].r * 1.6);
  return (
    <div
      aria-hidden
      className={`v-drive relative ${className}`}
      style={{ aspectRatio: `1000 / ${vehicle.height}`, "--tura": `${turn.toFixed(0)}deg` } as CSSProperties}
    >
      <div className="v-shadow" />
      <Image src={`/vitrina/masini/${body}.webp`} alt="" fill sizes={sizes} loading={loading} />
      {vehicle.rims.map((rim, index) => (
        <span
          key={rim.x}
          className="v-rim absolute"
          style={{
            left: `${(rim.x - rim.r) / 10}%`,
            top: `${((rim.y - rim.r) / vehicle.height) * 100}%`,
            width: `${rim.r / 5}%`,
            height: `${((rim.r * 2) / vehicle.height) * 100}%`,
          }}
        >
          <Image src={`/vitrina/masini/${vehicle.id}-janta-${index + 1}.webp`} alt="" fill sizes="80px" loading={loading} />
        </span>
      ))}
    </div>
  );
}
