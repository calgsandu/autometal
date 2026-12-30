import type { CSSProperties } from "react";
import { Photo } from "./photo";
import { turnOf, type Vehicle } from "./vehicles";

/** O mașină din profil care merge pe roțile ei. Janta e un strat separat, deci se învârte exact cât drumul parcurs. */
export function DriveCar({
  vehicle,
  body = vehicle.id,
  className = "",
  sizes = "(min-width: 768px) 54vw, 96vw",
}: {
  vehicle: Pick<Vehicle, "id" | "height" | "rims">;
  /** Altă caroserie pe aceleași roți, de pildă cea reparată. */
  body?: string;
  className?: string;
  /** Cât de lată apare; duba mică din CRM n-are nevoie de poza mare. */
  sizes?: string;
}) {
  return (
    <div
      aria-hidden
      className={`v-drive relative ${className}`}
      style={{ aspectRatio: `1000 / ${vehicle.height}`, "--tura": turnOf(vehicle) } as CSSProperties}
    >
      <div className="v-shadow" />
      <Photo src={`/vitrina/masini/${body}.webp`} alt="" fill sizes={sizes} />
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
          <Photo src={`/vitrina/masini/${vehicle.id}-janta-${index + 1}.webp`} alt="" fill sizes="80px" />
        </span>
      ))}
    </div>
  );
}
