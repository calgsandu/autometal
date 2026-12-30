/** Numele unei mărci într-un titlu: „Mercedes-Benz” nu se rupe la cratimă. */
export function Name({ children }: { children: string }) {
  return <span className="whitespace-nowrap">{children}</span>;
}

/** „Стеклоочистители” nu încape pe un rând de telefon: are voie să se rupă după „стекло”. */
export const breakable = (text: string) => text.replace(/(стекло)(?=очист)/gi, "$1\u00AD");
