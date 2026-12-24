import { clean } from "./book";

// Match across inline styles, but keep block boundaries between paragraphs.
function index(root) {
  let text = "";
  const spans = [];
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      spans.push({ start: text.length, node });
      text += node.data;
      return;
    }
    const block = /^(P|DIV|H[1-3]|BR|BLOCKQUOTE|LI|HR)$/.test(node.tagName);
    if (block && text && !text.endsWith("\n")) text += "\n";
    for (const child of node.childNodes) visit(child);
    if (block && !text.endsWith("\n")) text += "\n";
  }
  visit(root);
  return { text, spans };
}
function selectText(root, start, length) {
  const { spans } = index(root);
  const end = start + length;
  const a = spans.find((s) => s.start + s.node.length > start),
    b = spans.find((s) => s.start + s.node.length >= end);
  if (!a || !b) return;
  const range = new Range();
  range.setStart(a.node, start - a.start);
  range.setEnd(b.node, end - b.start);
  root.focus({ preventScroll: true });
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  const pane = root.closest("#scroll");
  pane.scrollTop +=
    range.getBoundingClientRect().top -
    pane.getBoundingClientRect().top -
    pane.clientHeight / 3;
}
export function attachSearch(modal, chapters, navigate) {
  const input = modal.querySelector("input"),
    results = modal.querySelector("#results"),
    summary = modal.querySelector("output");
  const parts = chapters.flatMap((c, n) => {
    const div = document.createElement("div");
    div.innerHTML = clean(c.content);
    return [
      { n, text: c.title, isTitle: true },
      { n, text: index(div).text },
    ];
  });
  let matches = [],
    shown = 0;
  function renderMore() {
    results.querySelector(".more")?.remove();
    for (const {
      part: { n, text, isTitle },
      start,
      length,
    } of matches.slice(shown, shown + 40)) {
      const row = document.createElement("button"),
        label = document.createElement("strong"),
        mark = document.createElement("mark");
      label.textContent =
        n +
        1 +
        " · " +
        (chapters[n].title || "Без названия") +
        (isTitle ? " · Название" : "");
      mark.textContent = text.slice(start, start + length);
      row.className = "option";
      row.append(
        label,
        start > 35 ? "…" : "",
        text.slice(Math.max(start - 35, 0), start),
        mark,
        text.slice(start + length, start + length + 58),
        text.length > start + length + 58 ? "…" : "",
      );
      row.onclick = () => {
        modal.close();
        navigate(n);
        if (isTitle) {
          const t = document.querySelector("#title");
          t.focus();
          t.setSelectionRange(start, start + length);
        } else selectText(document.querySelector("#text"), start, length);
      };
      results.append(row);
      shown++;
    }
    if (matches.length > shown) {
      const b = document.createElement("button");
      b.className = "more";
      b.textContent = "Показать ещё";
      b.onclick = renderMore;
      results.append(b);
    }
  }
  input.oninput = () => {
    results.replaceChildren();
    results.scrollTop = 0;
    matches = [];
    shown = 0;
    summary.textContent = "";
    const query = input.value.trim();
    if (!query) return;
    const pattern = new RegExp(RegExp.escape(query), "giu");
    for (const part of parts) {
      for (const hit of part.text.matchAll(pattern))
        matches.push({ part, start: hit.index, length: hit[0].length });
    }
    summary.textContent = matches.length
      ? "Совпадений: " + matches.length
      : "Совпадений нет";
    renderMore();
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter") results.querySelector("button")?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      results.querySelector("button")?.focus();
    }
  };
  results.onkeydown = (e) => {
    if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const b =
      e.key === "ArrowUp"
        ? e.target.previousElementSibling || input
        : e.target.nextElementSibling;
    b?.focus();
  };
}
