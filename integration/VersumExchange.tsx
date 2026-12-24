import { useRef } from "react";
import { useAppStore } from "../store/useAppStore";
import { validBook } from "../lib/local-library";
import DOMPurify from "dompurify";

export default function VersumExchange({ onClose }: { onClose: () => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const active = useAppStore((s) =>
    s.books.find((b) => b.id === s.activeBookId),
  );
  function download() {
    if (!active) return;
    const { id, title, author, chapters, updatedAt } = active;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ id, title, author, chapters, updatedAt })], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = (title || "Lumina") + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function load(file: File) {
    const state = useAppStore.getState();
    try {
      const b = JSON.parse(await file.text());
      if (
        !validBook(b) ||
        !state.authReady ||
        state.user !== useAppStore.getState().user
      )
        throw Error();
      if (
        state.user &&
        !window.confirm(
          "В Lumina выполнен вход. Книга может синхронизироваться с аккаунтом Lumina. Создать копию?",
        )
      )
        return;
      const book = {
        id: crypto.randomUUID(),
        title: b.title,
        author: b.author,
        updatedAt: Date.now(),
        chapters: b.chapters.map((c) => ({
          id: crypto.randomUUID(),
          title: c.title,
          content: DOMPurify.sanitize(c.content, {
            ALLOWED_TAGS:
              "p div br b strong i em s strike u blockquote h1 h2 h3 ol ul li sub sup hr".split(
                " ",
              ),
            ALLOWED_ATTR: [],
          }),
        })),
      };
      state.setBooks((books) => [
        book,
        ...books.filter((item) => !item.isPlaceholder),
      ]);
      state.selectBook(book.id);
      onClose();
    } catch {
      window.alert(
        "Не удалось импортировать книгу. Выберите JSON Lumina после загрузки библиотеки.",
      );
    }
  }
  return (
    <div className="flex flex-wrap gap-3 text-sm text-stone-700">
      <button
        className="rounded-lg border border-stone-300 px-3 py-2"
        onClick={() => picker.current?.click()}
      >
        Из Versum
      </button>
      <input
        hidden
        ref={picker}
        type="file"
        accept=".json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void load(f);
        }}
      />
      <button
        className="rounded-lg border border-stone-300 px-3 py-2"
        onClick={download}
        disabled={!active || active.isPlaceholder}
      >
        В Versum · {active?.title || "Текущая книга"}
      </button>
    </div>
  );
}
