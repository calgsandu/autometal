/** Numele unei mărci într-un titlu: „Mercedes-Benz” nu se rupe la cratimă. */
export function Name({ children }: { children: string }) {
  return <span className="whitespace-nowrap">{children}</span>;
}
