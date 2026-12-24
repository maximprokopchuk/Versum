const test = require("node:test");
const assert = require("node:assert/strict");
const Library = require("../storage.cjs");
const book = {
  id: "a",
  title: "Книга",
  chapters: [{ title: "Глава", content: "мой текст" }],
};
test("Snapshots preserve earlier text. Archive is reversible", () => {
  const db = new Library(":memory:");
  db.save(book, false, 100);
  db.save({ ...book, title: "Вторая" }, false, 200);
  assert.deepEqual(db.version("a", db.history("a")[0].id), book);
  db.save({ ...book, archived: true });
  assert.equal(db.list().length, 0);
  assert.equal(db.list(true)[0].title, book.title);
  db.save(book);
  assert.equal(db.list().length, 1);
});
test("Keep 50 snapshots per book and reject broken updates", () => {
  const db = new Library(":memory:");
  db.save(book);
  for (let i = 0; i < 60; i++) db.save({ ...book, title: String(i) }, true);
  assert.equal(db.history("a").length, 50);
  assert.throws(() => db.save({ ...book, chapters: [] }));
  assert.equal(db.get("a").title, "59");
  assert.throws(() => db.version("b", db.history("a")[0].id));
});
