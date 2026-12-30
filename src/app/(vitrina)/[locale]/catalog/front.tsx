"use client";

import { useState } from "react";
import type { PartIndex } from "@/lib/vitrina/fits";
import type { CatalogLocale } from "@/lib/vitrina/i18n";
import { Garage, type GarageVehicle } from "./garage";
import { VehicleFinder, type Choice } from "./vehicle-finder";

const choiceOf = (vehicle: GarageVehicle | undefined): Choice => {
  const [brand = "", model = ""] = vehicle?.path.slice(1).split("/") ?? [];
  return { brand, model, year: null, type: "" };
};

/**
 * Primul ecran: mașina ruginită și propoziția de sub ea vorbesc despre același lucru.
 * Mașina adusă de săgeți și piesa apăsată pe ea completează singure cuvintele.
 */
export function Front({ locale, vehicles, index }: { locale: CatalogLocale; vehicles: GarageVehicle[]; index: PartIndex }) {
  const [choice, setChoice] = useState(() => choiceOf(vehicles[0]));
  const [lit, setLit] = useState<string | null>(null);
  return (
    <>
      {vehicles.length > 0 ? (
        <Garage
          locale={locale}
          vehicles={vehicles}
          onCar={(vehicle) => {
            setChoice(choiceOf(vehicle));
            setLit(null);
          }}
          onPart={(vehicle, part) => {
            setChoice((old) => {
              const next = choiceOf(vehicle);
              // Anul ales de client rămâne cât timp vorbește de aceeași mașină.
              return { ...next, type: part.type, year: old.brand === next.brand && old.model === next.model ? old.year : null };
            });
            setLit(part.code);
          }}
        />
      ) : null}
      {index.brands.length > 0 ? (
        <div className="v-side pb-12 pt-5 md:pb-16 lg:pt-7">
          <VehicleFinder
            locale={locale}
            index={index}
            choice={choice}
            lit={lit}
            onChange={(next) => {
              setChoice(next);
              setLit(null);
            }}
          />
        </div>
      ) : null}
    </>
  );
}
