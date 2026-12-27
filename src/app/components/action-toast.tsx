"use client";

import { useEffect, useRef } from "react";
import { Toaster as SonnerToaster, toast } from "sonner";

export type ActionToastState = {
  ok: boolean;
  message: string;
  /** Reușit, dar cu o rezervă (personal: cod emis care invalidează altul). */
  warning?: boolean;
};

/**
 * Notificările aplicației. Stau într-un singur loc, în layoutul rădăcină:
 * mesajele de eroare erau înainte în josul fiecărui formular, adică exact
 * unde nu se uită nimeni pe un dialog lung — trebuia derulat până jos ca să
 * afli de ce n-a mers salvarea.
 */
export function Toaster() {
  return (
    <SonnerToaster
      closeButton
      // Culorile pe tip vin de la sonner: cu clase proprii, teancul de
      // notificări suprapuse se picta ca un singur bloc colorat.
      richColors
      // Sus-dreapta: butonul de salvare al drawerelor e tot acolo, deci
      // răspunsul apare lângă acțiunea care l-a cerut.
      position="top-right"
      // Erorile nu dispar singure: operatorul trebuie să apuce să le citească,
      // chiar dacă se uita în altă parte când a apăsat „Salvează".
      toastOptions={{ duration: 5000 }}
    />
  );
}

/**
 * Transformă răspunsul unei acțiuni în notificare.
 *
 * Se declanșează la IDENTITATEA stării, nu la textul ei: două salvări la rând
 * care esuează la fel sunt două raspunsuri distincte, deci si a doua trebuie
 * sa scoata o notificare (altfel operatorul apasa din nou si nu vede nimic).
 */
export function useActionToast(
  state: ActionToastState,
  options?: {
    /** false = succesul are deja alt semnal pe ecran (panou, parolă afișată). */
    success?: boolean;
  },
) {
  const seen = useRef(state);
  const withSuccess = options?.success ?? true;

  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state.ok && !state.warning && !withSuccess) return;
    showToast(state);
  }, [state, withSuccess]);
}

/** `onRetry` = trimiterea n-a ajuns la server; notificarea primește „Reîncearcă". */
export function showToast(state: ActionToastState, onRetry?: () => void) {
  if (!state.message) return;
  if (state.warning) toast.warning(state.message);
  else if (state.ok) toast.success(state.message);
  else toast.error(state.message, { duration: Infinity, action: onRetry && { label: "Reîncearcă", onClick: onRetry } });
}

/**
 * Acțiunea unui rând: ștergere, aprobare, trecere în altă etapă. Mesajul pleacă
 * din acțiune, nu dintr-un efect al rândului: la reușită pagina vine înapoi fără
 * rândul acela, deci efectul nu mai apuca să ruleze și ștergerea nu spunea nimic.
 */
export function rowAction<S extends ActionToastState>(
  action: (previous: S, formData: FormData) => Promise<S>,
  onSuccess?: () => void,
) {
  return async (formData: FormData) => {
    try {
      const state = await action({ ok: false, message: "" } as S, formData);
      showToast(state);
      if (state.ok) onSuccess?.();
    } catch {
      showToast({ ok: false, message: "Serverul n-a răspuns. Încearcă din nou." });
    }
  };
}

export { toast };
