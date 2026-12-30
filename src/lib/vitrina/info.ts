import { COMPANY } from "@/lib/company";
import { STORE } from "@/lib/store";
import { catalogCopy, catalogHref, type CatalogLocale } from "@/lib/vitrina/i18n";

/**
 * Textele lungi ale vitrinei: întrebări frecvente, confidențialitate, termeni.
 * Un paragraf e un șir, o listă e un tablou. Linkurile se scriu `[text](adresă)`.
 *
 * Politica descrie ce face site-ul acum: fără conturi, formulare de contact,
 * cookie-uri sau statistici. Dacă adaugi oricare dintre ele, schimbă textul și `UPDATED`.
 */
export type InfoSection = { title: string; body: (string | string[])[] };
export type InfoDoc = {
  title: string;
  /** Pentru Google și cardul de link. */
  description: string;
  lead: string;
  sections: InfoSection[];
};

/** Data ultimei schimbări a textelor legale. */
export const UPDATED = "2026-12-22";

const address = (locale: CatalogLocale) => {
  const { shop } = catalogCopy(locale);
  return `${shop.address}, ${shop.city}`.replace(/\u00a0/g, " ");
};
const phone = `[${STORE.phone}](${STORE.phoneHref})`;
const email = STORE.email ? `[${STORE.email}](mailto:${STORE.email})` : null;

export function privacyDoc(locale: CatalogLocale): InfoDoc {
  return locale === "ru"
    ? {
        title: "Конфиденциальность и cookie",
        description:
          "Какие данные обрабатывает магазин Autometal, зачем, сколько хранит и какие у вас права. На сайте нет cookie, статистики и рекламы.",
        lead: "Каталогом можно пользоваться без регистрации и не оставляя личных данных. На его страницах нет рекламы и статистики, и они не сохраняют cookie.",
        sections: [
          {
            title: "Кто отвечает за данные",
            body: [
              `${COMPANY.legalName}, IDNO ${COMPANY.idno}, юридический адрес: ${COMPANY.address}. Autometal — название нашего магазина.`,
              `По любому вопросу о данных звоните ${phone}${email ? `, пишите на ${email}` : ""} или приходите в магазин: ${address(locale)}. Письма можно отправлять на юридический адрес.`,
            ],
          },
          {
            title: "Какие данные мы обрабатываем и зачем",
            body: [
              [
                "Когда вы заходите на сайт: IP-адрес, тип браузера, открытая страница и время. Текст поиска входит в адрес страницы. Это технические журналы хостинга, они нужны, чтобы сайт работал и был защищён. Основание — наш законный интерес.",
                "Когда вы звоните или приходите: номер телефона, имя, машина и деталь, которую вы ищете. Так мы можем ответить вам или привезти деталь. Основание — ваш запрос перед покупкой и сама покупка.",
                "Когда вам нужна накладная или деталь под заказ: имя или название фирмы, телефон, адрес, IDNO, код НДС, банковские реквизиты и купленные товары. Основание — договор и требования бухгалтерского и налогового законодательства.",
              ],
              "Чтобы смотреть каталог, ничего сообщать не нужно. Для накладной данные требует закон: без них мы не сможем её выписать.",
            ],
          },
          {
            title: "Cookie",
            body: [
              "Страницы каталога не сохраняют cookie и не используют память браузера. Поэтому на сайте нет баннера с просьбой о согласии.",
              "Cookie есть только в служебном разделе для сотрудников. Они нужны для входа в систему и настроек интерфейса.",
            ],
          },
          {
            title: "Кому мы передаём данные",
            body: [
              [
                "Netlify — хостинг сайта.",
                "Neon — база данных, на серверах во Франкфурте, Германия.",
                "Государственная налоговая служба — данные накладных, когда этого требует закон.",
                "Другие органы власти — только если закон нас обязывает.",
              ],
              "Мы не продаём данные и не передаём их для рекламы.",
              "Netlify — американская компания, поэтому технические данные о посещениях могут обрабатываться в США. Передача происходит на условиях обработки данных этого поставщика.",
            ],
          },
          {
            title: "Сколько мы храним данные",
            body: [
              [
                "Технические журналы — столько, сколько нужно для работы и защиты сайта.",
                "Данные из звонков и заказов — пока мы не ответим вам или не передадим деталь.",
                "Накладные и бухгалтерские документы — срок, установленный законом.",
              ],
            ],
          },
          {
            title: "Ссылки на другие сайты",
            body: [
              "Кнопки маршрута открывают Google Maps, а подпись под макетом — OpenStreetMap. Там действуют их правила. Пока вы не нажали на ссылку, эти сайты ничего о вас не получают.",
            ],
          },
          {
            title: "Ваши права",
            body: [
              "По Закону № 195/2024 о защите персональных данных вы можете попросить нас:",
              [
                "показать, какие данные о вас у нас есть, и дать их копию;",
                "исправить или дополнить их;",
                "удалить их или ограничить обработку, когда закон это позволяет;",
                "передать их вам или другой компании в электронном виде;",
                "прекратить обработку, основанную на нашем законном интересе.",
              ],
              "Мы отвечаем в течение месяца, бесплатно. Решений о вас автоматически мы не принимаем.",
              "Если наш ответ вас не устроил, вы можете обратиться в Национальный центр по защите персональных данных (ул. Serghei Lazo 48, MD-2004, Кишинёв, [datepersonale.md](https://datepersonale.md)) или в суд.",
            ],
          },
          {
            title: "Изменения",
            body: ["Если мы начнём обрабатывать данные по-другому, мы обновим эту страницу и дату вверху."],
          },
        ],
      }
    : {
        title: "Confidențialitate și cookie-uri",
        description:
          "Ce date prelucrează magazinul Autometal, de ce, cât le păstrează și ce drepturi ai. Site-ul nu folosește cookie-uri, statistici sau reclame.",
        lead: "Poți folosi catalogul fără cont și fără să lași date personale. Paginile lui nu au reclame sau statistici și nu salvează cookie-uri.",
        sections: [
          {
            title: "Cine răspunde de date",
            body: [
              `${COMPANY.legalName}, IDNO ${COMPANY.idno}, adresa juridică: ${COMPANY.address}. Autometal e numele magazinului nostru.`,
              `Pentru orice întrebare despre date, sună la ${phone}${email ? `, scrie la ${email}` : ""} sau vino la magazin: ${address(locale)}. Scrisorile se trimit la adresa juridică.`,
            ],
          },
          {
            title: "Ce date prelucrăm și de ce",
            body: [
              [
                "Când intri pe site: adresa IP, tipul de browser, pagina deschisă și ora. Textul căutat face parte din adresa paginii. Sunt jurnalele tehnice ale găzduirii și ajută site-ul să funcționeze și să fie protejat. Temeiul e interesul nostru legitim.",
                "Când ne suni sau vii la magazin: numărul de telefon, numele, mașina și piesa căutată. Așa îți putem răspunde sau aduce piesa. Temeiul e cererea ta dinainte de cumpărare și cumpărarea însăși.",
                "Când ai nevoie de factură sau de o piesă la comandă: numele sau firma, telefonul, adresa, IDNO, codul TVA, datele bancare și ce ai cumpărat. Temeiul e contractul și obligațiile din legislația contabilă și fiscală.",
              ],
              "Ca să te uiți în catalog, nu trebuie să ne spui nimic. Pentru factură, datele le cere legea: fără ele nu o putem emite.",
            ],
          },
          {
            title: "Cookie-uri",
            body: [
              "Paginile catalogului nu salvează cookie-uri și nu folosesc memoria browserului. De aceea nu vezi niciun banner de acord.",
              "Cookie-uri există doar în zona de lucru a angajaților. Sunt necesare pentru autentificare și pentru setările interfeței.",
            ],
          },
          {
            title: "Cui transmitem datele",
            body: [
              [
                "Netlify, care găzduiește site-ul.",
                "Neon, care ține baza de date, pe servere din Frankfurt, Germania.",
                "Serviciul Fiscal de Stat, pentru datele din facturi, când legea o cere.",
                "Alte autorități, doar dacă legea ne obligă.",
              ],
              "Nu vindem date și nu le dăm pentru reclame.",
              "Netlify e o companie americană, deci datele tehnice despre vizite pot fi prelucrate și în SUA. Transferul se face în condițiile de prelucrare a datelor ale acestui furnizor.",
            ],
          },
          {
            title: "Cât păstrăm datele",
            body: [
              [
                "Jurnalele tehnice: cât e nevoie pentru funcționarea și protecția site-ului.",
                "Datele din apeluri și comenzi: până îți răspundem sau îți predăm piesa.",
                "Facturile și actele contabile: termenul stabilit de lege.",
              ],
            ],
          },
          {
            title: "Linkuri către alte site-uri",
            body: [
              "Butoanele de traseu deschid Google Maps, iar textul de lângă machetă duce la OpenStreetMap. Acolo se aplică regulile lor. Până nu apeși pe link, site-urile acestea nu primesc nimic despre tine.",
            ],
          },
          {
            title: "Drepturile tale",
            body: [
              "Conform Legii nr. 195/2024 privind protecția datelor cu caracter personal, ne poți cere:",
              [
                "să îți arătăm ce date avem despre tine și să îți dăm o copie;",
                "să le corectăm sau să le completăm;",
                "să le ștergem sau să le restricționăm, când legea permite;",
                "să ți le dăm în format electronic, ție sau altei firme;",
                "să nu le mai prelucrăm în baza interesului nostru legitim.",
              ],
              "Răspundem gratuit, în cel mult o lună. Nu luăm decizii automate despre tine.",
              "Dacă răspunsul nostru nu te mulțumește, poți depune o plângere la Centrul Național pentru Protecția Datelor cu Caracter Personal (str. Serghei Lazo 48, MD-2004, Chișinău, [datepersonale.md](https://datepersonale.md)) sau te poți adresa instanței.",
            ],
          },
          {
            title: "Schimbări",
            body: ["Dacă începem să prelucrăm datele altfel, actualizăm pagina aceasta și data de sus."],
          },
        ],
      };
}

export function termsDoc(locale: CatalogLocale): InfoDoc {
  return locale === "ru"
    ? {
        title: "Условия использования",
        description:
          "Как пользоваться каталогом Autometal: что означает информация о деталях, как подтвердить цену и наличие, где совершается покупка.",
        lead: "Сайт — это каталог магазина. Он помогает найти деталь, а покупка происходит в магазине.",
        sections: [
          {
            title: "Кто мы",
            body: [
              `Сайт принадлежит ${COMPANY.legalName}, IDNO ${COMPANY.idno}, код НДС ${COMPANY.vatCode}, юридический адрес: ${COMPANY.address}. Магазин Autometal: ${address(locale)}, телефон ${phone}.`,
            ],
          },
          {
            title: "Цена и наличие",
            body: [
              "Через сайт нельзя сделать заказ или оплатить. Деталь в каталоге не означает, что она сегодня есть на полке, и не является публичной офертой.",
              "Цену и наличие подтверждаем по телефону или в магазине.",
            ],
          },
          {
            title: "Подойдёт ли деталь",
            body: [
              "Мы указываем машину, годы, сторону и код детали по данным производителей и нашему опыту. У одной модели бывают разные кузова, поэтому перед покупкой сверьте код или старую деталь либо позвоните нам.",
              "Фото показывают тип детали. Оттенок, покрытие и мелкие элементы могут отличаться.",
            ],
          },
          {
            title: "Возврат и гарантия",
            body: [
              "Покупка, возврат и гарантия оформляются в магазине, по документу о покупке. Эти условия не ограничивают ваши права по законодательству Республики Молдова о защите потребителей.",
            ],
          },
          {
            title: "Марки и изображения",
            body: [
              "Названия и логотипы автомобилей принадлежат их владельцам. Мы используем их, только чтобы показать, к какой машине подходит деталь. Это не означает связи с производителями автомобилей.",
              "Ссылаться на страницы каталога можно свободно. Чтобы копировать тексты, дизайн или фотографии, нужно согласие их владельцев.",
              "Карта района построена по данным [OpenStreetMap](https://www.openstreetmap.org/copyright).",
            ],
          },
          {
            title: "Ошибки, изменения и закон",
            body: [
              "Мы исправляем каталог, когда находим ошибку. Если вы заметили неточность, позвоните нам.",
              `Как мы работаем с данными, написано на странице [«Конфиденциальность»](${catalogHref(locale, "/confidentialitate")}).`,
              "Мы можем менять эти условия; действует версия с этой страницы. Применяется право Республики Молдова.",
            ],
          },
        ],
      }
    : {
        title: "Termeni de utilizare",
        description:
          "Cum se folosește catalogul Autometal: ce înseamnă informațiile despre piese, cum confirmi prețul și stocul și unde se face cumpărarea.",
        lead: "Site-ul e catalogul magazinului. Te ajută să găsești piesa, iar cumpărarea se face la magazin.",
        sections: [
          {
            title: "Cine suntem",
            body: [
              `Site-ul aparține ${COMPANY.legalName}, IDNO ${COMPANY.idno}, cod TVA ${COMPANY.vatCode}, adresa juridică: ${COMPANY.address}. Magazinul Autometal: ${address(locale)}, telefon ${phone}.`,
            ],
          },
          {
            title: "Prețul și stocul",
            body: [
              "Pe site nu se fac comenzi și nu se plătește. O piesă din catalog nu înseamnă că e azi pe raft și nu este o ofertă publică.",
              "Prețul și stocul le confirmăm la telefon sau la magazin.",
            ],
          },
          {
            title: "Dacă piesa se potrivește",
            body: [
              "Trecem mașina, anii, partea și codul piesei după datele producătorilor și experiența noastră. Același model poate avea mai multe caroserii, așa că, înainte să cumperi, compară codul sau piesa veche ori sună-ne.",
              "Pozele arată tipul piesei. Nuanța, stratul de protecție și detaliile mici pot fi diferite.",
            ],
          },
          {
            title: "Retur și garanție",
            body: [
              "Cumpărarea, returul și garanția se rezolvă la magazin, cu documentul de cumpărare. Termenii aceștia nu îți limitează drepturile din legislația Republicii Moldova privind protecția consumatorilor.",
            ],
          },
          {
            title: "Mărci și imagini",
            body: [
              "Numele și siglele mașinilor aparțin proprietarilor lor. Le folosim doar ca să arătăm la ce mașină se potrivește piesa. Asta nu înseamnă că avem o legătură cu producătorii mașinilor.",
              "Poți pune oriunde linkuri către paginile catalogului. Pentru a copia texte, elemente de design sau fotografii e nevoie de acordul proprietarilor lor.",
              "Macheta zonei e făcută cu date [OpenStreetMap](https://www.openstreetmap.org/copyright).",
            ],
          },
          {
            title: "Greșeli, schimbări și legea aplicabilă",
            body: [
              "Corectăm catalogul când găsim o greșeală. Dacă vezi una, sună-ne.",
              `Cum lucrăm cu datele scrie pe pagina [„Confidențialitate”](${catalogHref(locale, "/confidentialitate")}).`,
              "Putem schimba acești termeni; e valabilă versiunea de pe pagina aceasta. Se aplică legea Republicii Moldova.",
            ],
          },
        ],
      };
}

export type FaqFacts = {
  products: number;
  models: number;
  /** Primele mărci, după numărul de piese. */
  brands: string[];
  /** „praguri, panouri, arce și aripi” */
  types: string;
  /** Cu prețurile afișate, întrebarea despre preț dispare. */
  pricesShown: boolean;
};

export function faqItems(locale: CatalogLocale, facts: FaqFacts) {
  const copy = catalogCopy(locale);
  const brands = new Intl.ListFormat(locale, { type: "conjunction" }).format(facts.brands);
  const parts = copy.common.parts(facts.products);
  const models = copy.common.models(facts.models);
  const hours = STORE.hours.map((row) => `${row.label[locale]}: ${row.opens}-${row.closes}.`).join(" ");
  const place = `${address(locale)}. ${copy.shop.place} ${copy.shop.parkingNote}`;
  const items =
    locale === "ru"
      ? [
          {
            question: "Какие детали вы продаёте?",
            answer: `Новые кузовные детали: ${facts.types}. Есть и фары, фонари, указатели поворота, зеркала и стеклоочистители. В каталоге ${parts}.`,
          },
          {
            question: "Для каких машин у вас есть детали?",
            answer: `В каталоге ${models}. Больше всего деталей для ${brands}. Выберите марку и модель, чтобы увидеть детали для своей машины.`,
          },
          facts.pricesShown
            ? null
            : {
                question: "Как узнать цену?",
                answer: `Цен на сайте нет. Позвоните ${phone} и назовите код детали или марку, модель и год машины.`,
              },
          {
            question: "Деталь из каталога есть в наличии?",
            answer: `Каталог показывает, что мы продаём, а не что лежит на полке сегодня. Позвоните ${phone} перед поездкой, и мы подскажем.`,
          },
          {
            question: "Как понять, что деталь подойдёт к моей машине?",
            answer:
              "На странице детали указаны машина, годы выпуска, сторона и код, а также другие машины, к которым она подходит. Сравните код со старой деталью. Если сомневаетесь, позвоните и назовите марку, модель, год и число дверей.",
          },
          {
            question: "Левая сторона — это с какой стороны?",
            answer: "Сторону определяют с места водителя, лицом вперёд. Левая сторона находится слева от вас, когда вы сидите в машине.",
          },
          {
            question: "Можно ли заказать через сайт?",
            answer: `Нет, на сайте нет корзины и оплаты. Найдите деталь в каталоге, а затем позвоните ${phone} или приезжайте в магазин.`,
          },
          { question: "Где находится магазин?", answer: place },
          hours ? { question: "Когда магазин открыт?", answer: hours } : null,
          {
            question: "Что делать, если детали нет в каталоге?",
            answer: `Позвоните ${phone}. Скажите, какая у вас машина и какая деталь нужна, и мы ответим, есть ли она у нас.`,
          },
        ]
      : [
          {
            question: "Ce piese vindeți?",
            answer: `Piese noi de caroserie: ${facts.types}. Avem și faruri, stopuri, semnalizatoare, oglinzi și ștergătoare. În catalog sunt ${parts}.`,
          },
          {
            question: "Pentru ce mașini aveți piese?",
            answer: `În catalog sunt ${models}. Cele mai multe piese sunt pentru ${brands}. Alege marca și modelul ca să vezi piesele pentru mașina ta.`,
          },
          facts.pricesShown
            ? null
            : {
                question: "Cum aflu prețul?",
                answer: `Pe site nu sunt prețuri. Sună la ${phone} și spune-ne codul piesei sau marca, modelul și anul mașinii.`,
              },
          {
            question: "Piesa din catalog e pe stoc?",
            answer: `Catalogul arată ce vindem, nu ce e azi pe raft. Sună la ${phone} înainte să vii și îți spunem.`,
          },
          {
            question: "De unde știu că piesa se potrivește la mașina mea?",
            answer:
              "Pe pagina piesei scriu mașina, anii de fabricație, partea și codul, plus celelalte mașini la care se potrivește. Compară codul cu cel de pe piesa veche. Dacă nu ești sigur, sună-ne și spune-ne marca, modelul, anul și câte uși are mașina.",
          },
          {
            question: "Partea stângă din ce poziție se socotește?",
            answer: "De pe scaunul șoferului, cu fața înainte. Stânga piesei e stânga ta când stai în mașină.",
          },
          {
            question: "Pot comanda de pe site?",
            answer: `Nu, site-ul nu are coș sau plată. Găsește piesa în catalog, apoi sună la ${phone} sau vino la magazin.`,
          },
          { question: "Unde e magazinul?", answer: place },
          hours ? { question: "Când e deschis magazinul?", answer: hours } : null,
          {
            question: "Ce fac dacă nu găsesc piesa în catalog?",
            answer: `Sună la ${phone}. Spune-ne ce mașină ai și ce piesă cauți și îți răspundem dacă o avem.`,
          },
        ];
  return items.filter((item) => item !== null);
}

/** Textul fără linkuri, pentru datele structurate. */
export function plainText(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}
