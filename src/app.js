import "./style.css";
import {
  createElement,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCheck,
  Moon,
  Sun,
  Maximize,
  Minimize,
  Download,
  NotebookPen,
  History,
  Plus,
  Minus,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Quote,
  List,
  Ellipsis,
  ChevronDown,
  X,
  Search,
  Heading2,
  MessageSquareText,
} from "lucide";
import { chapter, create, imported, example, lumina, clean } from "./book";
const $ = (q) => document.querySelector(q),
  D = window.disk,
  store = D.store;
const editor = $("#text"),
  title = $("#title"),
  modal = $("dialog"),
  root = document.body;
const icon = (i) =>
  createElement(i, { width: 17, height: 17, "stroke-width": 1.7 });
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (id, i, fn) => {
  const b = $("#" + id);
  b.prepend(icon(i));
  b.onclick = fn;
};
const plain = (html) => {
  const el = document.createElement("div");
  el.innerHTML = clean(html).replace(
    /<br\s*\/?>|<\/(p|div|li|h[123])>/gi,
    "\n",
  );
  return el.textContent.trim();
};
const date = (t) => new Date(t).toLocaleString("ru-RU");
let book,
  dirty = false,
  timer,
  zoom = Number(localStorage.zoom) || 20;
const active = () => book.chapters[book.index];
function save(snapshot = false) {
  clearTimeout(timer);
  try {
    store("save", book, snapshot);
    dirty = false;
    $("#status").textContent = "Сохранено";
    $("#status").prepend(icon(CheckCheck));
    $("#status").className = "";
    return true;
  } catch {
    dirty = true;
    $("#status").textContent = "Ошибка записи · повторить";
    $("#status").className = "error";
    return false;
  }
}
$("#status").onclick = () => save();
function change() {
  dirty = true;
  $("#status").textContent = "Сохранение…";
  clearTimeout(timer);
  timer = setTimeout(() => save(), 350);
}
window.onbeforeunload = (e) => {
  if (dirty && !save()) {
    e.preventDefault();
    e.returnValue = false;
  }
};
function stats() {
  const s = editor.innerText.trim(),
    words = s.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length || 0;
  $("#count").textContent =
    "Слов: " +
    words.toLocaleString("ru") +
    "     ·     Знаков: " +
    s.length.toLocaleString("ru") +
    "     ·     Чтение: " +
    Math.ceil(words / 200) +
    " мин";
}
function nav() {
  $("#book").innerHTML =
    "<span>" + esc(book.title || "Без названия") + "</span>";
  $("#book").append(icon(ChevronDown));
  $("nav").replaceChildren();
  book.chapters.forEach((c, n) => {
    const row = document.createElement("div");
    row.className = n === book.index ? "current" : "";
    row.innerHTML =
      "<button><small>" +
      String(n + 1).padStart(2, "0") +
      "</small><span>" +
      esc(c.title || "Без названия") +
      '</span></button><button title="Действия с главой"></button>';
    row.firstChild.onclick = () => open(book, n);
    row.lastChild.append(icon(Ellipsis));
    row.lastChild.onclick = () => chapterMenu(n);
    $("nav").append(row);
  });
}
function open(b, index = b.index) {
  if (dirty && book !== b && !save()) return;
  book = b;
  book.index = index;
  document.title = (b.title || "Без названия") + " — Versum";
  nav();
  $(".current").scrollIntoView({ block: "nearest" });
  title.value = active().title;
  editor.innerHTML = clean(active().content);
  $(".number span").textContent = "Глава " + (index + 1);
  $("#scroll").scrollTop = 0;
  stats();
  save();
}
function dialog(label, html) {
  modal.innerHTML =
    '<div class="heading"><h2>' +
    esc(label) +
    '</h2><button aria-label="Закрыть"></button></div>' +
    html;
  $(".heading button").append(icon(X));
  $(".heading button").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
}
function action(label, fn, primary = false) {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = primary ? "primary" : "option";
  b.onclick = fn;
  modal.append(b);
}
function details(fresh) {
  dialog(
    fresh ? "Новая книга" : "О книге",
    '<form><label>Название<input required maxlength="200" value="' +
      esc(fresh ? "" : book.title) +
      '" autofocus></label><label>Автор<input maxlength="200" value="' +
      esc(fresh ? "" : book.author) +
      '"></label><button class="primary">' +
      (fresh ? "Создать" : "Сохранить") +
      "</button></form>",
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let [t, a] = $("form").elements;
    if (!t.value.trim() || !save()) return;
    modal.close();
    open(
      fresh
        ? create(t.value.trim(), a.value)
        : { ...book, title: t.value.trim(), author: a.value },
    );
    editor.focus();
  };
  if (!fresh)
    action("Переместить в архив", () => {
      book.archived = true;
      if (!save()) {
        book.archived = false;
        return;
      }
      modal.close();
      const first = store("list")[0];
      open(first ? store("get", first.id) : create("Новая книга"));
    });
}
function chapterMenu(n) {
  dialog(book.chapters[n].title, "");
  action("Переименовать", () => {
    modal.close();
    open(book, n);
    title.select();
  });
  for (const delta of [-1, 1])
    if (book.chapters[n + delta])
      action(delta < 0 ? "Переместить выше" : "Переместить ниже", () => {
        const c = active(),
          list = book.chapters;
        list.splice(n + delta, 0, list.splice(n, 1)[0]);
        modal.close();
        open(book, list.indexOf(c));
      });
  if (book.chapters.length > 1)
    action("Удалить главу…", () => {
      dialog("Удалить главу?", "Перед удалением сохраним версию книги.");
      action(
        "Удалить",
        () => {
          if (!save(true)) return;
          const c = active();
          book.chapters.splice(n, 1);
          modal.close();
          open(book, Math.max(0, book.chapters.indexOf(c)));
        },
        true,
      );
    });
}
async function load() {
  try {
    if (!save()) return;
    const f = await D.open();
    if (!f) return;
    const b = f.plain
      ? create(f.title, "", [
          chapter("Глава 1", esc(f.data).replace(/\r?\n/g, "<br>")),
        ])
      : imported(JSON.parse(f.data.replace(/^\uFEFF/, "")));
    modal.close();
    open(b);
  } catch {
    dialog(
      "Не удалось открыть книгу",
      "Выберите файл .versum, TXT или JSON Lumina с полным текстом глав.",
    );
  }
}
function archive() {
  dialog("Архив", "<p>Выберите книгу, чтобы вернуть её в библиотеку.</p>");
  for (const row of store("list", true))
    action(row.title || "Без названия", () => {
      modal.close();
      open({ ...store("get", row.id), archived: false });
    });
  action("Назад", library);
}
function library() {
  if (!save()) return;
  dialog("Библиотека", "");
  action("＋   Новая книга", () => details(true), true);
  action("Импортировать Versum, Lumina или TXT", load);
  if (store("list", true).length) action("Архив", archive);
  for (const b of store("list"))
    action(
      (b.id === book.id ? "✓  " : "") +
        (b.title || "Без названия") +
        "   ·   " +
        date(b.time),
      () => {
        modal.close();
        open(store("get", b.id));
      },
    );
}
function history() {
  dialog(
    "История версий",
    "<p>Последние 50 снимков книги. Восстановление создаёт отдельную копию.</p>",
  );
  action(
    "Сохранить снимок",
    () => {
      if (save(true)) history();
    },
    true,
  );
  for (const v of store("history", book.id))
    action(date(v.time), () => {
      const old = store("version", book.id, v.id);
      dialog(
        date(v.time),
        "<p>" + esc(old.title) + " · Глав: " + old.chapters.length + "</p>",
      );
      action(
        "Открыть как копию",
        () => {
          const b = imported(old);
          b.title += " (копия)";
          modal.close();
          open(b);
        },
        true,
      );
    });
}
async function output(ext) {
  const p = $("#print");
  try {
    let data = "";
    if (ext === "pdf") {
      p.innerHTML =
        "<h1>" +
        esc(book.title) +
        "</h1>" +
        esc(book.author) +
        book.chapters
          .map(
            (c) =>
              "<section><h2>" +
              esc(c.title) +
              "</h2>" +
              clean(c.content) +
              "</section>",
          )
          .join("");
    } else if (ext === "txt")
      data = [
        book.title,
        book.author,
        ...book.chapters.map((c) => c.title + "\n\n" + plain(c.content)),
      ].join("\n\n");
    else
      data = JSON.stringify(
        ext === "json"
          ? lumina(book)
          : { ...book, format: "versum", version: 1 },
        null,
        2,
      );
    if (await D.export(book.title || "Versum", ext, data)) modal.close();
  } catch {
    dialog("Ошибка экспорта", "Проверьте расширение файла и доступ к папке.");
  } finally {
    p.replaceChildren();
  }
}
function find() {
  dialog(
    "Поиск по книге",
    '<input autofocus type="search" placeholder="Слово или фраза"><div id="results"></div>',
  );
  const input = $("dialog input"),
    results = $("#results");
  const texts = book.chapters.map((c) => c.title + " " + plain(c.content));
  input.oninput = () => {
    results.replaceChildren();
    const q = input.value.trim().toLowerCase();
    if (!q) return;
    texts.forEach((s, n) => {
      const i = s.toLowerCase().indexOf(q);
      if (i < 0) return;
      const b = document.createElement("button");
      b.className = "option";
      b.textContent =
        n + 1 + " · " + s.slice(Math.max(0, i - 24), i + q.length + 48);
      b.onclick = () => {
        modal.close();
        open(book, n);
        editor.focus();
        const sel = getSelection();
        sel.collapse(editor, 0);
        window.find(q, false, false, false, false, false, false);
      };
      results.append(b);
    });
    if (!results.children.length) results.textContent = "Совпадений нет";
  };
}
btn("find", Search, find);
btn("library", Library, library);
$("#book").onclick = () => details(false);
btn("add", Plus, () => {
  book.chapters.push(chapter("Глава " + (book.chapters.length + 1)));
  open(book, book.chapters.length - 1);
  title.select();
});
btn("export", Download, () => {
  dialog("Экспорт книги", "");
  for (const [e, label] of Object.entries({
    versum: "Versum · книга с заметками",
    json: "Lumina Writer · JSON",
    txt: "Простой текст · TXT",
    pdf: "Документ · PDF",
  }))
    action(label, () => output(e));
});
btn("history", History, history);
btn("notes", NotebookPen, () => {
  dialog(
    "Заметки к книге",
    '<textarea autofocus placeholder="Идеи, герои, детали сюжета…"></textarea>',
  );
  $("textarea").value = book.notes;
  $("textarea").oninput = (e) => {
    book.notes = e.target.value;
    change();
  };
});
btn("hide", PanelLeftClose, () => root.classList.add("collapsed"));
btn("show", PanelLeftOpen, () => root.classList.remove("collapsed"));
function focus() {
  const f = root.classList.toggle("focused");
  $("#focus").replaceChildren(
    icon(f ? Minimize : Maximize),
    f ? "Выйти из фокуса" : "Фокус",
  );
}
btn("focus", Maximize, focus);
function theme() {
  const dark = root.classList.toggle("dark", localStorage.theme === "dark");
  $("#theme").replaceChildren(icon(dark ? Sun : Moon));
}
$("#theme").onclick = () => {
  localStorage.theme = root.classList.contains("dark") ? "light" : "dark";
  theme();
};
theme();
function size(d) {
  zoom = Math.max(14, Math.min(34, zoom + d));
  editor.style.fontSize = zoom + "px";
  $("#zoom").textContent = zoom * 5 + "%";
  localStorage.zoom = zoom;
}
btn("minus", Minus, () => size(-1));
btn("plus", Plus, () => size(1));
size(0);
title.oninput = () => {
  active().title = title.value;
  nav();
  change();
};
title.onkeydown = (e) => {
  if (e.key === "Enter") editor.focus();
};
editor.oninput = () => {
  active().content = editor.innerHTML;
  stats();
  change();
};
editor.onpaste = (e) => {
  e.preventDefault();
  document.execCommand(
    "insertText",
    false,
    e.clipboardData.getData("text/plain"),
  );
};
editor.ondrop = (e) => e.preventDefault();
function command(cmd, arg) {
  editor.focus();
  document.execCommand(cmd, false, arg);
}
function speech() {
  command("insertText", "— ");
}
const commands = [
  ["Отменить", Undo2, "undo"],
  ["Повторить", Redo2, "redo"],
  null,
  ["Жирный", Bold, "bold"],
  ["Курсив", Italic, "italic"],
  ["Подчёркнутый", Underline, "underline"],
  ["Зачёркнутый", Strikethrough, "strikeThrough"],
  null,
  ["Подзаголовок", Heading2, "formatBlock", "h2"],
  ["Цитата", Quote, "formatBlock", "blockquote"],
  ["Список", List, "insertUnorderedList"],
  ["Прямая речь", MessageSquareText, "insertText", "— "],
];
for (const item of commands) {
  if (!item) {
    $("#tools").append(document.createElement("i"));
    continue;
  }
  const [label, i, cmd, arg] = item,
    b = document.createElement("button");
  b.title = label;
  b.append(icon(i));
  b.onmousedown = (e) => e.preventDefault();
  b.onclick = () =>
    command(
      cmd,
      cmd === "formatBlock" && document.queryCommandValue(cmd) === arg
        ? "p"
        : arg,
    );
  if (
    [
      "bold",
      "italic",
      "underline",
      "strikeThrough",
      "insertUnorderedList",
    ].includes(cmd)
  )
    document.addEventListener("selectionchange", () =>
      b.classList.toggle("on", document.queryCommandState(cmd)),
    );
  $("#tools").append(b);
}
document.execCommand("defaultParagraphSeparator", false, "p");
document.onkeydown = (e) => {
  if (e.key === "Escape" && !modal.open && root.classList.contains("focused"))
    focus();
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.code === "KeyS") {
    e.preventDefault();
    save(true);
  }
  if (modal.open) return;
  if (e.code === "KeyF") {
    e.preventDefault();
    find();
  }
  if (e.code === "KeyN") {
    e.preventDefault();
    details(true);
  }
  if (e.code === "Enter" && e.shiftKey) {
    e.preventDefault();
    speech();
  }
};
const first = store("list")[0];
open(first ? store("get", first.id) : example());
