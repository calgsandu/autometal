# Imagini produse

Pune aici pozele reale ale pieselor, numite după codul piesei trecut prin
slugify (litere mici, orice alt caracter devine `-`):

- `131501` → `131501.jpg`
- `P11323 1` → `p11323-1.jpg`
- `T0014011` → `t0014011.webp`
- piesă fără cod → id-ul din adresa paginii (`/catalog/piesa/<id>`), ex. `<id>.jpg`
- două coduri care dau același nume (`P74011-1M` și `P74011 1M`) → una dintre
  piese folosește id-ul; poza numită după id are prioritate

Formate acceptate: `.webp`, `.jpg`, `.png` (în ordinea asta de preferință).
Site-ul le preia automat pe pagina piesei și pe cardurile din model
(`src/lib/vitrina/images.ts`). După ce adaugi poze noi: restart dev / redeploy.

Codurile P sunt Potrykus: poze scoase din catalogul lor PDF, ediția 2022/08.

Pentru celelalte: pachetul foto oficial Polcar pentru parteneri B2B —
catalogul lor public nu se scrape-uiește (Cloudflare Turnstile + copyright).
