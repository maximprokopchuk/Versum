import DOMPurify from "dompurify";
export const clean = (html) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS:
      "p div br b strong i em s strike u blockquote h1 h2 h3 ol ul li sub sup hr".split(
        " ",
      ),
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
export const uid = () => crypto.randomUUID();
export function chapter(title, content = "") {
  return { id: uid(), title, content };
}
export function create(title, author = "", chapters = [chapter("Глава 1")]) {
  return { id: uid(), title, author, chapters, notes: "", index: 0 };
}
export function imported(value) {
  const b = value.book ?? value;
  if (
    typeof b.title !== "string" ||
    !Array.isArray(b.chapters) ||
    !b.chapters.length ||
    value.contentKeys
  )
    throw Error();
  const result = create(
    b.title,
    typeof b.author === "string" ? b.author : "",
    b.chapters.map((c) => {
      if (typeof c.title !== "string" || typeof c.content !== "string")
        throw Error();
      return chapter(c.title, clean(c.content));
    }),
  );
  if (typeof b.notes === "string") result.notes = b.notes;
  return result;
}
export function lumina({ id, title, author, chapters }) {
  return { id, title, author, chapters, updatedAt: Date.now() };
}
export const example = () =>
  create("Северный ветер", "", [
    chapter(
      "Дом у маяка",
      `<p>В тот год осень пришла с моря. Ещё вчера в саду за домом пахло тёплыми яблоками, а сегодня ветер гнал по дороге сухие листья и где-то внизу, за каменной оградой, тяжело вздыхала вода.</p><p>Андрей поставил чемодан на крыльцо и прислушался. За дверью тикали часы. Он помнил этот звук с детства, но никак не мог понять, кто заводил их все эти годы.</p><p>— Вы всё-таки приехали.</p><p>На тропинке стояла девочка в жёлтом дождевике. В одной руке она держала велосипед, в другой — конверт из плотной синей бумаги.</p><p>— Это вам. Дедушка просил передать, когда в доме снова зажжётся свет.</p><p>Он хотел спросить, откуда она его знает, но девочка уже катила вниз по склону. Ветер надувал её дождевик, словно маленький парус.</p>`,
    ),
    chapter(
      "Синий конверт",
      "<p>Внутри лежала карта побережья. Тонкой красной линией кто-то провёл путь от маяка до самого края бумаги.</p>",
    ),
    chapter("Линия берега"),
    chapter("Открытая вода"),
    chapter("Возвращение"),
  ]);
