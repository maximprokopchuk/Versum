import { attachSearch } from "./search";
import "./style.css";
import "./extras.css";
import {
  createElement,
  Library,
  BookOpen,
  FilePlus2,
  FolderOpen,
  FileText,
  FileJson,
  Archive,
  Check,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  ArrowLeft,
  Camera,
  Clock3,
  FileType2,
  RefreshCw,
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
const date = (t) =>
  new Date(t).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const plurals = new Intl.PluralRules("ru");
function amount(n, one, few, many) {
  return (
    n.toLocaleString("ru") +
    " " +
    ({ one, few, many }[plurals.select(n)] || many)
  );
}
let noticeTimer;
function notice(message) {
  const toast = $("#toast");
  toast.replaceChildren(icon(Check), message);
  toast.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (toast.hidden = true), 2300);
}
const shortcut = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";
const notepad = $("#notepad"),
  notes = $("#notepad textarea");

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
    $("#status").disabled = true;
    return true;
  } catch {
    dirty = true;
    $("#status").textContent = "Ошибка записи · повторить";
    $("#status").className = "error";
    $("#status").disabled = false;
    return false;
  }
}
$("#status").onclick = () => save();
function change() {
  dirty = true;
  if (!$("#status").classList.contains("error"))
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
  $("#count").innerHTML = [
    amount(words, "слово", "слова", "слов"),
    amount(s.length, "знак", "знака", "знаков"),
    Math.ceil(words / 200) + " мин чтения",
  ]
    .map((v) => "<span>" + v + "</span>")
    .join("");
}
function nav() {
  $("#book").innerHTML =
    "<span>" + esc(book.title || "Без названия") + "</span>";
  $("#book").append(icon(Pencil));
  $("#book").title = "Изменить название и автора · " + book.title;
  const label = document.createElement("span");
  label.textContent = book.title || "Без названия";
  $("#crumb").replaceChildren(icon(BookOpen), label);
  $("#noteBook").textContent = label.textContent;
  $("nav").ariaLabel = "Главы · " + book.chapters.length;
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
    row.firstChild.title = c.title;
    if (n === book.index) row.firstChild.setAttribute("aria-current", "page");
    row.firstChild.onclick = () => {
      if (n !== book.index) open(book, n);
      editor.focus({ preventScroll: true });
    };
    row.lastChild.setAttribute("aria-label", "Действия с главой " + (n + 1));
    row.lastChild.append(icon(Ellipsis));
    row.lastChild.onclick = () => chapterMenu(n);
    $("nav").append(row);
  });
}
// Keep the reading position outside the manuscript and its exported copies.
let positionKey;
function rememberPosition() {
  if (!positionKey) return;
  const sel = getSelection();
  const pos = { top: $("#scroll").scrollTop };
  if (sel.focusNode && editor.contains(sel.focusNode)) {
    const range = new Range();
    range.setStart(editor, 0);
    range.setEnd(sel.focusNode, sel.focusOffset);
    pos.offset = range.toString().length;
  }
  localStorage.setItem(positionKey, JSON.stringify(pos));
}
window.addEventListener("pagehide", rememberPosition);
function restorePosition() {
  positionKey = "reading:" + book.id + ":" + active().id;
  const pos = JSON.parse(localStorage.getItem(positionKey) || "{}");
  if (pos.offset != null) {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.length >= pos.offset) {
        getSelection().collapse(node, pos.offset);
        break;
      }
      pos.offset -= node.length;
    }
  }
  $("#scroll").scrollTop = pos.top || 0;
}
function open(b, index = b.index) {
  if (dirty && book !== b && !save()) return;
  rememberPosition();
  book = b;
  notes.value = book.notes;
  book.index = index;
  document.title = (b.title || "Без названия") + " — Versum";
  nav();
  $(".current").scrollIntoView({ block: "nearest" });
  title.value = active().title;
  editor.innerHTML = clean(active().content);
  $(".number span").textContent = "Глава " + (index + 1);
  restorePosition();
  stats();
  save();
}
function dialog(label, html, kind = "") {
  modal.className = kind;
  modal.scrollTop = 0;
  modal.innerHTML =
    '<div class="heading"><h2 id="modalHeading">' +
    esc(label) +
    '</h2><button aria-label="Закрыть"></button></div>' +
    html;
  $(".heading button").append(icon(X));
  $(".heading button").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  modal.querySelector("[autofocus]")?.focus();
}
function action(label, fn, primary = false, glyph, hint, parent = modal) {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = primary ? "primary" : "option";
  b.onclick = fn;
  if (glyph) {
    b.classList.add("with-icon");
    const copy = document.createElement("span");
    copy.textContent = label;
    if (hint) {
      const sub = document.createElement("small");
      sub.textContent = hint;
      copy.append(sub);
    }
    b.replaceChildren(icon(glyph), copy);
    if (hint) b.append(icon(ChevronRight));
  }
  parent.append(b);
  return b;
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
    action(
      "Переместить в архив",
      () => {
        book.archived = true;
        if (!save()) {
          book.archived = false;
          return;
        }
        modal.close();
        const first = store("list")[0];
        open(first ? store("get", first.id) : create("Новая книга"));
        notice("Книга в архиве");
      },
      false,
      Archive,
    );
}
function chapterMenu(n) {
  dialog(book.chapters[n].title, "");
  action(
    "Переименовать",
    () => {
      modal.close();
      open(book, n);
      title.select();
    },
    false,
    Pencil,
  );
  for (const delta of [-1, 1])
    if (book.chapters[n + delta])
      action(
        delta < 0 ? "Переместить выше" : "Переместить ниже",
        () => {
          const c = active(),
            list = book.chapters;
          list.splice(n + delta, 0, list.splice(n, 1)[0]);
          modal.close();
          open(book, list.indexOf(c));
        },
        false,
        delta < 0 ? ArrowUp : ArrowDown,
      );
  if (book.chapters.length > 1)
    action(
      "Удалить главу…",
      () => {
        dialog(
          "Удалить главу?",
          "<p>«" +
            esc(book.chapters[n].title) +
            "» можно будет вернуть из истории версий.</p>",
        );
        action(
          "Удалить",
          () => {
            if (!save(true)) return;
            const c = active();
            book.chapters.splice(n, 1);
            modal.close();
            open(
              book,
              !book.chapters.includes(c)
                ? Math.min(n, book.chapters.length - 1)
                : book.chapters.indexOf(c),
            );
            notice("Глава удалена · снимок сохранён");
          },
          true,
          Trash2,
        ).classList.add("danger");
        action("Отмена", () => modal.close());
      },
      false,
      Trash2,
    ).classList.add("danger");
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
function library(archived = false) {
  if (dirty && !save()) return;
  const books = store("list", archived);
  dialog(
    archived ? "Архив" : "Библиотека",
    '<div class="libraryActions"></div><label class="filter"><input type="search" aria-label="Найти книгу" placeholder="Название или автор" autofocus></label><div class="shelf"></div>',
    "library",
  );
  const actions = $(".libraryActions");
  if (archived) {
    action("В библиотеку", () => library(), false, ArrowLeft, null, actions);
    actions.append("Выберите книгу для восстановления");
  } else {
    action("Новая книга", () => details(true), true, FilePlus2, null, actions);
    action("Импорт", load, false, FolderOpen, null, actions).title =
      "Versum, Lumina JSON или TXT";
    if (store("list", true).length)
      action("Архив", () => library(true), false, Archive, null, actions);
  }
  const input = $(".filter input"),
    list = $(".shelf");
  $(".filter").prepend(icon(Search));
  function render() {
    list.replaceChildren();
    const query = input.value.toLocaleLowerCase().trim();
    for (const b of books) {
      if (!(b.title + " " + b.author).toLocaleLowerCase().includes(query))
        continue;
      const row = document.createElement("button");
      row.className = "option volume";
      row.innerHTML =
        '<i class="binding"></i><span>' +
        esc(b.title || "Без названия") +
        "<small>" +
        esc(b.author ? b.author + " · " : "") +
        amount(b.chapters, "глава", "главы", "глав") +
        "</small></span><time>" +
        date(b.time) +
        "</time>";
      row.querySelector("i").append(icon(BookOpen));
      row.append(
        icon(archived ? RefreshCw : b.id === book.id ? Check : ChevronRight),
      );
      if (b.id === book.id) row.setAttribute("aria-current", "true");
      row.onclick = () => {
        modal.close();
        if (b.id !== book.id) open({ ...store("get", b.id), archived: false });
        if (archived) notice("Книга восстановлена");
        editor.focus({ preventScroll: true });
      };
      list.append(row);
    }
    if (!list.children.length) list.textContent = "Книг не найдено";
  }
  input.oninput = render;
  input.onkeydown = (e) => {
    if (e.key === "Enter") list.querySelector("button")?.click();
  };
  render();
}
function history() {
  dialog(
    "История версий",
    "<p>Сохраняются последние 50 снимков книги. Любой из них можно открыть как отдельную копию.</p>",
  );
  action(
    "Сохранить снимок",
    () => {
      if (save(true)) history();
    },
    true,
    Camera,
  );
  for (const v of store("history", book.id))
    action(
      new Date(v.time).toLocaleString("ru-RU"),
      () => {
        const old = store("version", book.id, v.id);
        dialog(
          "Просмотр версии",
          "<p>" +
            esc(old.title) +
            " · " +
            date(v.time) +
            '</p><select aria-label="Глава для просмотра"></select><div class="preview"></div>',
        );
        const select = $("dialog select");
        old.chapters.forEach((c, n) =>
          select.add(new Option(n + 1 + ". " + c.title, String(n))),
        );
        select.onchange = () => {
          const preview = $(".preview");
          preview.textContent =
            plain(old.chapters[select.selectedIndex].content) || "Пустая глава";
          preview.scrollTop = 0;
        };
        select.selectedIndex = Math.max(
          0,
          old.chapters.findIndex((c) => c.id === active().id),
        );
        select.onchange();
        action(
          "Открыть как копию",
          () => {
            const b = imported(old);
            b.title += " (копия)";
            modal.close();
            open(b, select.selectedIndex);
            notice("Создана отдельная копия");
          },
          true,
          BookOpen,
        );
        action("К истории версий", history, false, ArrowLeft);
      },
      false,
      Clock3,
    );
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
    if (await D.export(book.title || "Versum", ext, data)) {
      modal.close();
      notice("Файл сохранён · " + ext.toUpperCase());
    }
  } catch {
    dialog("Ошибка экспорта", "Проверьте расширение файла и доступ к папке.");
  } finally {
    p.replaceChildren();
  }
}
function find() {
  dialog(
    "Поиск по книге",
    '<input type="search" aria-label="Поиск по книге" autofocus placeholder="Слово или фраза"><output aria-live="polite"></output><div id="results"></div>',
  );
  attachSearch(modal, book.chapters, (n) => open(book, n));
}
btn("find", Search, find);
btn("library", Library, () => library());
$("#crumb").onclick = () => library();
$("#book").onclick = () => details(false);
btn("add", Plus, () => {
  book.chapters.push(chapter("Глава " + (book.chapters.length + 1)));
  open(book, book.chapters.length - 1);
  title.select();
});
btn("export", Download, () => {
  dialog("Экспорт книги", "");
  for (const [ext, label, hint, glyph] of [
    [
      "versum",
      "Versum",
      "Книга с заметками для переноса на другое устройство",
      BookOpen,
    ],
    [
      "json",
      "Lumina Writer · JSON",
      "Главы и данные книги для Lumina",
      FileJson,
    ],
    [
      "pdf",
      "Документ · PDF",
      "Вёрстка на листах A4 для чтения и печати",
      FileType2,
    ],
    ["txt", "Простой текст · TXT", "Только текст без форматирования", FileText],
  ])
    action(label, () => output(ext), false, glyph, hint);
});
btn("history", History, history);
function toggleNotes() {
  notepad.hidden = !notepad.hidden;
  $("#notes").setAttribute("aria-expanded", String(!notepad.hidden));
  if (notepad.hidden) editor.focus({ preventScroll: true });
  else notes.focus();
}
$("#notes").setAttribute("aria-controls", "notepad");
$("#notes").setAttribute("aria-expanded", "false");
btn("notes", NotebookPen, toggleNotes);
btn("closeNotes", X, toggleNotes);
notes.oninput = () => {
  book.notes = notes.value;
  change();
};
btn("hide", PanelLeftClose, () => root.classList.add("collapsed"));
btn("show", PanelLeftOpen, () => root.classList.remove("collapsed"));
function focus() {
  const f = root.classList.toggle("focused");
  editor.focus({ preventScroll: true });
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
  const current = $(".current button");
  current.querySelector("span").textContent = title.value || "Без названия";
  current.title = title.value;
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
  if (e.isComposing) return;
  if (e.key === "Escape" && modal.open) {
    e.preventDefault();
    modal.close();
    return;
  }
  if (e.key === "Escape" && !modal.open) {
    if (root.classList.contains("focused")) focus();
    else if (!notepad.hidden) toggleNotes();
    return;
  }
  if (
    !modal.open &&
    e.altKey &&
    !e.shiftKey &&
    !e.metaKey &&
    !e.ctrlKey &&
    ["PageUp", "PageDown"].includes(e.code)
  ) {
    e.preventDefault();
    const n = book.index + (e.code === "PageDown" ? 1 : -1);
    if (book.chapters[n]) {
      open(book, n);
      editor.focus({ preventScroll: true });
    }
    return;
  }
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.code === "KeyS") {
    e.preventDefault();
    if (save(true)) notice("Снимок книги сохранён");
  }
  if (modal.open) return;
  if (e.code === "KeyF") {
    e.preventDefault();
    find();
  }
  if (e.code === "KeyN" && e.shiftKey) {
    e.preventDefault();
    $("#add").click();
    return;
  }
  if (e.code === "KeyN") {
    e.preventDefault();
    details(true);
  }
  if (e.code === "Enter" && e.shiftKey && e.target === editor) {
    e.preventDefault();
    speech();
  }
};
$("#add").title = "Новая глава (" + shortcut + " + Shift + N)";
$("#find").title = "Поиск по книге (" + shortcut + " + F)";
$("#focus").title = "Скрыть панели, выход по Esc";
$("#library").title = "Библиотека · новая книга (" + shortcut + " + N)";
$("#count").title = "Статистика текущей главы";
$("nav").title = "Сменить главу · Alt + Page Up / Page Down";
$("#tools button:last-child").title =
  "Прямая речь (" + shortcut + " + Shift + Enter)";
const first = store("list")[0];
open(first ? store("get", first.id) : example());
