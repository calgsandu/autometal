export type CatalogLocale = "ro" | "ru";

type CatalogDictionary = {
  nav: { brands: string; categories: string; shop: string; search: string; skip: string; trail: string };
  garage: {
    title: string;
    lead: string;
    chooseCar: string;
    /** Pe mașină, lângă mâna care arată unde se apasă. */
    tap: string;
    hint: string;
    promise: string;
    start: string;
    fresh: string;
    material: string;
    progress: (done: number, total: number) => string;
    replace: (part: string) => string;
    seePart: string;
    done: string;
    next: string;
    previous: string;
  };
  /** Propoziția de sub mașină: clientul alege cuvintele și află câte piese avem. */
  say: {
    mine: string;
    /** Semnul dintre model și an. */
    comma: string;
    from: string;
    need: string;
    brand: string;
    model: string;
    year: string;
    part: string;
    anyModel: string;
    anyYear: string;
    anyPart: string;
    seeParts: (count: number) => string;
    seeModels: (count: number) => string;
  };
  story: {
    /** Întrebarea cu vârsta mașinii și răspunsul nostru. */
    question: (age: number) => string;
    answer: (age: number, models: number) => string;
    text: string;
    wallAlt: string;
    pick: string;
    all: string;
    yearLabel: string;
    yearModels: (count: number) => string;
    drag: string;
  };
  shop: {
    title: string;
    address: string;
    city: string;
    place: string;
    booth: (name: string) => string;
    parking: string;
    stadium: string;
    turnLeft: string;
    turnRight: string;
    directions: string;
    mapLabel: string;
  };
  footer: {
    question: string;
    answer: string;
    search: string;
    /** Linkurile de jos, spre paginile de informații. */
    pages: string;
    credit: string;
  };
  info: {
    contact: string;
    contactDescription: string;
    company: string;
    legalName: string;
    vat: string;
    legalAddress: string;
    phone: string;
    email: string;
    hours: string;
    faq: string;
    faqDescription: string;
    privacy: string;
    terms: string;
    updated: (date: string) => string;
  };
  categories: {
    title: string;
    description: string;
  };
  common: {
    catalog: string;
    all: string;
    allCategories: string;
    allParts: string;
    fromYear: (year: number) => string;
    present: string;
    parts: (count: number) => string;
    models: (count: number) => string;
    brands: (count: number) => string;
    local: string;
    price: (lei: number) => string;
    call: string;
    directions: string;
    back: string;
    forward: string;
  };
  /** Pagina unei mărci: parcarea cu modelele ei. */
  lot: {
    anyYear: string;
    count: (models: number) => string;
    match: (models: number) => string;
    none: string;
    reset: string;
  };
  model: {
    categories: string;
    /** Categoria aleasă n-are piese pentru anul ales. */
    none: (year: number) => string;
  };
  picker: {
    brand: string;
    model: string;
    chooseBrand: string;
    chooseModel: string;
    show: string;
  };
  home: { bodyTitle: string; brandsTitle: string };
  search: {
    title: string;
    placeholder: string;
    button: string;
    results: (count: number) => string;
    emptyQuery: string;
    emptyResults: string;
    resultsFor: (count: number, query: string) => string;
    more: (count: number) => string;
    noResultsFor: (query: string) => string;
    tryCategory: string;
    tryBrand: string;
    clear: string;
  };
  product: {
    code: string;
    availability: string;
    compatibility: string;
    category: string;
    notes: string;
    related: string;
    imageAlt: (description: string) => string;
    car: string;
    years: string;
    referenceImage: string;
    pairPrice: (price: string) => string;
    otherPartsFor: string;
    part: string;
    side: string;
    left: string;
    right: string;
    zoomIn: string;
    zoomOut: string;
    copyCode: string;
    copied: string;
    askPrice: string;
  };
  notFound: {
    title: string;
    message: string;
    home: string;
    search: string;
  };
  error: {
    title: string;
    message: string;
    retry: string;
    code: string;
  };
  metadata: {
    title: string;
    description: string;
    searchTitle: string;
    searchDescription: string;
  };
};

const dictionaries: Record<CatalogLocale, CatalogDictionary> = {
  ro: {
    nav: { brands: "Mărci", categories: "Categorii", shop: "Magazinul", search: "Caută o piesă", skip: "Sari la conținut", trail: "Drumul până aici" },
    garage: {
      title: "Ți-a ruginit mașina?",
      lead: "Avem piese noi de caroserie pentru ea.",
      chooseCar: "Alege mașina",
      tap: "Apasă aici",
      hint: "Repară mașina",
      promise: "Apasă pe tabla veche și pune în loc piesa nouă.",
      start: "Începe",
      fresh: "Piesă nouă Autometal",
      material: "tablă zincată",
      progress: (done, total) => `${done} din ${total} piese schimbate`,
      replace: (part) => `Schimbă: ${part}`,
      seePart: "Vezi piesa",
      done: "Gata de drum.",
      next: "Următoarea mașină",
      previous: "Mașina dinainte",
    },
    say: {
      mine: "Mașina mea e",
      comma: "",
      from: "din",
      need: "Îmi trebuie",
      brand: "marca",
      model: "modelul",
      year: "anul",
      part: "piesa",
      anyModel: "Toate modelele",
      anyYear: "Orice an",
      anyPart: "Orice piesă",
      seeParts: (count) => `Vezi ${roCount(count, "piesă", "piese")}`,
      seeModels: (count) => `Vezi ${roCount(count, "model", "modele")}`,
    },
    story: {
      question: (age) => (age === 0 ? "Mașina ta e de anul ăsta?" : `Mașina ta are ${roCount(age, "an", "ani")}?`),
      answer: (age, models) =>
        age === 20 ? "Și noi." : models > 0 ? "Avem piese și pentru ea." : "Pentru ea încă n-avem piese.",
      text: "De 20 de ani vindem piese de caroserie.",
      wallAlt: "Peretele cu piese din magazin: panouri, praguri și arce, cu mașina scrisă pe fiecare",
      pick: "Alege de pe raft",
      all: "Vezi toate piesele",
      yearLabel: "Anul mașinii",
      yearModels: (count) =>
        count === 1
          ? "Pentru un model din anul ăsta avem piese."
          : `Pentru ${roCount(count, "model", "modele")} din anul ăsta avem piese.`,
      drag: "Trage până la anul mașinii tale",
    },
    shop: {
      title: "Vino la magazin",
      address: "Calea Orheiului 112, buticele 110A\u00a0și\u00a0514",
      city: "Chișinău",
      place: "În piața de piese auto Autovaz, lângă Zikkurat. Parcarea e chiar la intrare.",
      booth: (name) => `Buticul ${name}`,
      parking: "Parcare",
      stadium: "Stadion",
      turnLeft: "Rotește macheta spre stânga",
      turnRight: "Rotește macheta spre dreapta",
      directions: "Pornește spre noi",
      mapLabel: "Macheta zonei: buticele 110A și 514 în piața Autovaz, între Zikkurat și Calea Orheiului",
    },
    footer: {
      question: "Nu găsești piesa?",
      answer: "Sună-ne și îți spunem dacă o avem.",
      search: "Caută în catalog",
      pages: "Informații",
      credit: "Aplicație de",
    },
    info: {
      contact: "Contacte",
      contactDescription:
        "Magazinul Autometal din Chișinău: Calea Orheiului 112, buticele 110A și 514, piața Autovaz. Telefon, hartă și datele firmei.",
      company: "Datele firmei",
      legalName: "Denumirea juridică",
      vat: "Cod TVA",
      legalAddress: "Adresa juridică",
      phone: "Telefon",
      email: "E-mail",
      hours: "Program",
      faq: "Întrebări frecvente",
      faqDescription:
        "Ce piese de caroserie vinde Autometal, pentru ce mașini, cum afli prețul și stocul, cum verifici dacă piesa se potrivește și unde e magazinul din Chișinău.",
      privacy: "Confidențialitate",
      terms: "Termeni",
      updated: (date) => `Actualizat pe ${date}`,
    },
    categories: {
      title: "Categorii de piese",
      description:
        "Toate categoriile de piese auto de la Autometal, Chișinău: praguri, panouri, arce, aripi, carenaje, stopuri, semnalizatoare și altele.",
    },
    common: {
      catalog: "Catalog",
      all: "Toate",
      allCategories: "Toate categoriile",
      allParts: "Toate piesele",
      fromYear: (year) => `din ${year}`,
      present: "prezent",
      parts: (count) => roCount(count, "piesă", "piese"),
      models: (count) => roCount(count, "model", "modele"),
      brands: (count) => roCount(count, "marcă", "mărci"),
      local: "Producție locală",
      price: (lei) => `${catalogNumberFormat("ro").format(lei)} lei`,
      call: "Sună",
      directions: "Vezi pe hartă",
      back: "Derulează la stânga",
      forward: "Derulează la dreapta",
    },
    lot: {
      anyYear: "Orice an",
      count: (models) => `${roCount(models, "model", "modele")} cu piese la noi`,
      match: (models) => (models === 1 ? "Un model din anul ăsta" : `${roCount(models, "model", "modele")} din anul ăsta`),
      none: "Niciun model din anul ăsta",
      reset: "Arată toți anii",
    },
    model: {
      categories: "Categorii de piese",
      none: (year) => `Pentru ${year} nu avem piese din categoria asta.`,
    },
    picker: {
      brand: "Marca",
      model: "Modelul",
      chooseBrand: "Alege marca",
      chooseModel: "Alege modelul",
      show: "Vezi piesele",
    },
    home: { bodyTitle: "Toată caroseria, bucată cu bucată", brandsTitle: "Alege marca mașinii" },
    search: {
      title: "Caută piesa potrivită.",
      placeholder: "ex. prag Golf 4, aripă Logan, 506584",
      button: "Caută",
      results: (count) => `${count} rezultate`,
      emptyQuery: "Introdu cel puțin două caractere pentru a începe căutarea.",
      emptyResults: "Nu am găsit piese pentru această căutare.",
      resultsFor: (count, query) => `${roCount(count, "piesă", "piese")} pentru „${query}”`,
      more: (count) => `Arată încă ${count}`,
      noResultsFor: (query) =>
        `Nimic găsit pentru „${query}”. Încearcă un cod, o categorie sau numele modelului.`,
      tryCategory: "Caută după categorie",
      tryBrand: "Sau alege mașina",
      clear: "Șterge",
    },
    product: {
      code: "Cod",
      availability: "Disponibilitate",
      compatibility: "Se potrivește la",
      category: "Categorie",
      notes: "Detalii",
      related: "Piese similare",
      imageAlt: (description) => description,
      car: "Mașina",
      years: "Ani de fabricație",
      referenceImage: "Imagine de referință a categoriei",
      pairPrice: (price) => `Perechea, stânga + dreapta: ${price}`,
      otherPartsFor: "Alte piese pentru",
      part: "piesă",
      side: "Partea mașinii",
      left: "Stânga",
      right: "Dreapta",
      zoomIn: "Mărește poza",
      zoomOut: "Micșorează poza",
      copyCode: "Copiază codul",
      copied: "Copiat",
      askPrice: "Prețul și stocul ți le spunem la telefon.",
    },
    notFound: {
      title: "Piesa nu mai e aici",
      message: "Linkul e vechi sau piesa nu mai e în catalog.",
      home: "Catalogul",
      search: "Caută piesa",
    },
    error: {
      title: "Catalogul nu răspunde",
      message: "Încearcă din nou peste câteva secunde.",
      retry: "Încearcă din nou",
      code: "Cod",
    },
    metadata: {
      title: "Piese de caroserie auto în Chișinău — Autometal",
      description:
        "Praguri, panouri, arce și aripi noi pentru Mercedes-Benz, Volkswagen, Ford, Opel și alte mărci. Caută piesa după mașină sau cod. Magazin în Chișinău, telefon 068 677 885.",
      searchTitle: "Caută piese auto — Autometal",
      searchDescription: "Caută piese de caroserie după cod, denumire, marcă sau model.",
    },
  },
  ru: {
    nav: { brands: "Марки", categories: "Категории", shop: "Магазин", search: "Найти деталь", skip: "Перейти к содержанию", trail: "Путь до этой страницы" },
    garage: {
      title: "Машина заржавела?",
      lead: "У нас есть для неё новые кузовные детали.",
      chooseCar: "Выберите автомобиль",
      tap: "Нажмите здесь",
      hint: "Почините машину",
      promise: "Нажмите на старый металл и поставьте новую деталь.",
      start: "Начать",
      fresh: "Новая деталь Autometal",
      material: "оцинкованная сталь",
      progress: (done, total) => `Заменено ${done} из ${total}`,
      replace: (part) => `Заменить: ${part}`,
      seePart: "Смотреть деталь",
      done: "Можно ехать.",
      next: "Следующая машина",
      previous: "Предыдущая машина",
    },
    say: {
      mine: "Моя машина:",
      comma: ",",
      from: "год:",
      need: "Нужна деталь:",
      brand: "марка",
      model: "модель",
      year: "любой",
      part: "любая",
      anyModel: "Все модели",
      anyYear: "Любой год",
      anyPart: "Любая деталь",
      seeParts: (count) => `Смотреть ${count} ${russianPlural(count, "деталь", "детали", "деталей")}`,
      seeModels: (count) => `Смотреть ${count} ${russianPlural(count, "модель", "модели", "моделей")}`,
    },
    story: {
      question: (age) =>
        age === 0 ? "Машина этого года?" : `Вашей машине ${age} ${russianPlural(age, "год", "года", "лет")}?`,
      answer: (age, models) =>
        age === 20 ? "Нам тоже." : models > 0 ? "Есть детали и для неё." : "Для неё деталей пока нет.",
      text: "Мы 20 лет продаём кузовные детали.",
      wallAlt: "Стена с деталями в магазине: панели, пороги и арки, на каждой написана машина",
      pick: "Выберите на стене",
      all: "Смотреть все детали",
      yearLabel: "Год автомобиля",
      yearModels: (count) =>
        `${count} ${russianPlural(count, "модель", "модели", "моделей")} этого года, и детали для них есть у нас.`,
      drag: "Двигайте до года вашей машины",
    },
    shop: {
      title: "Приезжайте в магазин",
      address: "Calea Orheiului 112, бутики 110A\u00a0и\u00a0514",
      city: "Кишинёв",
      place: "На рынке автозапчастей Autovaz, рядом с Zikkurat. Парковка прямо у входа.",
      booth: (name) => `Бутик ${name}`,
      parking: "Парковка",
      stadium: "Стадион",
      turnLeft: "Повернуть макет влево",
      turnRight: "Повернуть макет вправо",
      directions: "Построить маршрут",
      mapLabel: "Макет района: бутики 110A и 514 на рынке Autovaz, между Zikkurat и Calea Orheiului",
    },
    footer: {
      question: "Не нашли нужную деталь?",
      answer: "Позвоните, и мы подскажем.",
      search: "Поиск по каталогу",
      pages: "Информация",
      credit: "Разработано в",
    },
    info: {
      contact: "Контакты",
      contactDescription:
        "Магазин Autometal в Кишинёве: Calea Orheiului 112, бутики 110A и 514, рынок Autovaz. Телефон, карта и данные компании.",
      company: "Данные компании",
      legalName: "Юридическое название",
      vat: "Код НДС",
      legalAddress: "Юридический адрес",
      phone: "Телефон",
      email: "E-mail",
      hours: "Часы работы",
      faq: "Частые вопросы",
      faqDescription:
        "Какие кузовные детали продаёт Autometal и для каких машин, как узнать цену и наличие, как проверить, что деталь подойдёт, и где магазин в Кишинёве.",
      privacy: "Конфиденциальность",
      terms: "Условия",
      updated: (date) => `Обновлено ${date}`,
    },
    categories: {
      title: "Категории деталей",
      description:
        "Все категории автодеталей Autometal в Кишинёве: пороги, панели, арки, крылья, подкрылки, фонари, указатели поворота и другие.",
    },
    common: {
      catalog: "Каталог",
      all: "Все",
      allCategories: "Все категории",
      allParts: "Все детали",
      fromYear: (year) => `с ${year} г.`,
      present: "н.\u00a0в.",
      parts: (count) => `${count} ${russianPlural(count, "деталь", "детали", "деталей")}`,
      models: (count) => `${count} ${russianPlural(count, "модель", "модели", "моделей")}`,
      brands: (count) => `${count} ${russianPlural(count, "марка", "марки", "марок")}`,
      local: "Местное производство",
      price: (lei) => `${catalogNumberFormat("ru").format(lei)} лей`,
      call: "Позвонить",
      directions: "Показать на карте",
      back: "Прокрутить влево",
      forward: "Прокрутить вправо",
    },
    lot: {
      anyYear: "Любой год",
      count: (models) => `${models} ${russianPlural(models, "модель", "модели", "моделей")} с деталями у нас`,
      match: (models) => `${models} ${russianPlural(models, "модель", "модели", "моделей")} этого года`,
      none: "Моделей этого года нет",
      reset: "Показать все годы",
    },
    model: {
      categories: "Категории деталей",
      none: (year) => `Для ${year} года деталей этой категории нет.`,
    },
    picker: {
      brand: "Марка",
      model: "Модель",
      chooseBrand: "Выберите марку",
      chooseModel: "Выберите модель",
      show: "Показать детали",
    },
    home: { bodyTitle: "Весь кузов, деталь за деталью", brandsTitle: "Выберите марку автомобиля" },
    search: {
      title: "Найдите подходящую деталь.",
      placeholder: "например: порог Golf 4, крыло Logan, 506584",
      button: "Найти",
      results: (count) => `${count} ${russianPlural(count, "результат", "результата", "результатов")}`,
      emptyQuery: "Введите не менее двух символов, чтобы начать поиск.",
      emptyResults: "По вашему запросу детали не найдены.",
      resultsFor: (count, query) =>
        `${count} ${russianPlural(count, "деталь", "детали", "деталей")} по запросу «${query}»`,
      more: (count) => `Показать ещё ${count}`,
      noResultsFor: (query) =>
        `По запросу «${query}» ничего не найдено. Попробуйте код, категорию или модель.`,
      tryCategory: "Искать по категории",
      tryBrand: "Или выберите автомобиль",
      clear: "Очистить",
    },
    product: {
      code: "Код",
      availability: "Наличие",
      compatibility: "Подходит на",
      category: "Категория",
      notes: "Подробности",
      related: "Похожие детали",
      imageAlt: (description) => description,
      car: "Автомобиль",
      years: "Годы выпуска",
      referenceImage: "Изображение категории",
      pairPrice: (price) => `Пара, левая + правая: ${price}`,
      otherPartsFor: "Другие детали для",
      part: "деталь",
      side: "Сторона автомобиля",
      left: "Левая",
      right: "Правая",
      zoomIn: "Увеличить фото",
      zoomOut: "Уменьшить фото",
      copyCode: "Скопировать код",
      copied: "Скопировано",
      askPrice: "Цену и наличие подскажем по телефону.",
    },
    notFound: {
      title: "Этой детали здесь больше нет",
      message: "Ссылка устарела или детали больше нет в каталоге.",
      home: "Каталог",
      search: "Найти деталь",
    },
    error: {
      title: "Каталог не отвечает",
      message: "Попробуйте ещё раз через несколько секунд.",
      retry: "Попробовать снова",
      code: "Код",
    },
    metadata: {
      title: "Кузовные детали в Кишинёве — Autometal",
      description:
        "Новые пороги, панели, арки и крылья для Mercedes-Benz, Volkswagen, Ford, Opel и других марок. Поиск по автомобилю или коду. Магазин в Кишинёве, телефон 068 677 885.",
      searchTitle: "Поиск автозапчастей — Autometal",
      searchDescription: "Поиск кузовных деталей по коду, названию, марке или модели.",
    },
  },
};

export function catalogCopy(locale: CatalogLocale) {
  return dictionaries[locale];
}

export function catalogHref(locale: CatalogLocale, suffix = "") {
  const base = locale === "ru" ? "/ru/catalog" : "/catalog";
  if (!suffix) return base;
  const separator = suffix.startsWith("/") || suffix.startsWith("?") || suffix.startsWith("#") ? "" : "/";
  return `${base}${separator}${suffix}`;
}

/** Limba paginii, din segmentul `[locale]`: `/catalog` e rescris spre `/ro/catalog` în next.config. */
export async function localeOf(params: Promise<{ locale: string }>): Promise<CatalogLocale> {
  return (await params).locale === "ru" ? "ru" : "ro";
}

export function localeFromCatalogPath(pathname: string): CatalogLocale {
  return pathname === "/ru/catalog" || pathname.startsWith("/ru/catalog/")
    ? "ru"
    : "ro";
}

export function switchCatalogLocale(
  pathname: string,
  search: string,
  targetLocale: CatalogLocale,
) {
  const suffix = pathname.startsWith("/ru/catalog")
    ? pathname.slice("/ru/catalog".length)
    : pathname.startsWith("/catalog")
      ? pathname.slice("/catalog".length)
      : "";
  return `${catalogHref(targetLocale, suffix)}${search}`;
}

export function localizedValue(
  locale: CatalogLocale,
  original: string,
  russian: string | null | undefined,
) {
  const translated = russian?.trim();
  return locale === "ru" && translated ? translated : original;
}

export function catalogNumberFormat(locale: CatalogLocale) {
  return new Intl.NumberFormat(locale === "ru" ? "ru-MD" : "ro-MD");
}

/** „5 modele”, dar „97 de modele”: de la 20 în sus, româna cere „de”. */
function roCount(count: number, one: string, many: string) {
  if (count === 1) return `1 ${one}`;
  const tail = count % 100;
  return `${count} ${count === 0 || (tail > 0 && tail < 20) ? "" : "de "}${many}`;
}

function russianPlural(
  count: number,
  one: string,
  few: string,
  many: string,
) {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
