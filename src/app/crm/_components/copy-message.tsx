"use client";

import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { viberPhone } from "@/lib/phone";
import { smallButtonCls } from "./ui";

/**
 * Mesaj gata scris (memento de plată, comandă la furnizor): îl copiază și,
 * dacă avem telefonul, deschide chatul Viber, ca operatorul doar să lipească
 * și să trimită.
 */
export function CopyMessage({
  text,
  phone,
  label,
  className = "",
}: {
  text: string;
  phone: string | null;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const viberNumber = phone ? viberPhone(phone) : null;

  const remind = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fără acces la clipboard: arătăm textul, să-l copieze de mână.
      window.prompt("Copiază mesajul:", text);
    }
    if (viberNumber) window.location.href = `viber://chat?number=${encodeURIComponent(viberNumber)}`;
  };

  return (
    <button
      type="button"
      onClick={remind}
      title={viberNumber ? "Copiază mesajul și deschide Viber" : "Copiază mesajul"}
      className={`${className} ${smallButtonCls}`}
    >
      {copied ? <Check className="size-3.5 text-(--c-green)" aria-hidden="true" /> : <MessageCircle className="size-3.5" aria-hidden="true" />}
      {copied ? "Copiat" : label}
    </button>
  );
}
