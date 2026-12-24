const { DatabaseSync } = require("node:sqlite");
class Library {
  constructor(path) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY, title TEXT, time INTEGER, body TEXT);
 CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, book TEXT, time INTEGER, body TEXT);
 CREATE INDEX IF NOT EXISTS versions ON history(book,time);`);
  }
  list(archived = false) {
    return this.db
      .prepare(
        "select id,title,time,json_extract(body,'$.author') as author,json_array_length(body,'$.chapters') as chapters from books where coalesce(json_extract(body,'$.archived'),0)=? order by time desc,rowid desc",
      )
      .all(Number(archived));
  }
  get(id) {
    return JSON.parse(
      this.db.prepare("select body from books where id=?").get(id).body,
    );
  }
  history(id) {
    return this.db
      .prepare("select id,time from history where book=? order by id desc")
      .all(id);
  }
  version(id, n) {
    return JSON.parse(
      this.db
        .prepare("select body from history where book=? and id=?")
        .get(id, n).body,
    );
  }
  save(book, force = false, now = Date.now()) {
    if (
      !book.id ||
      typeof book.title !== "string" ||
      !book.chapters?.length ||
      !book.chapters.every(
        (c) => typeof c.content === "string" && typeof c.title === "string",
      )
    )
      throw Error("Неверная структура книги");
    const data = JSON.stringify(book),
      id = book.id,
      d = this.db;
    d.exec("BEGIN IMMEDIATE");
    try {
      const prev = d.prepare("select time,body from books where id=?").get(id);
      const last = d
        .prepare(
          "select time from history where book=? order by id desc limit 1",
        )
        .get(id);
      if (
        prev &&
        (force || (prev.body !== data && (!last || now - last.time >= 300000)))
      ) {
        d.prepare("insert into history(book,time,body) values(?,?,?)").run(
          id,
          force ? now : prev.time,
          force ? data : prev.body,
        );
        d.prepare(
          "delete from history where book=? and id not in (select id from history where book=? order by id desc limit 50)",
        ).run(id, id);
      }
      d.prepare("insert or replace into books values(?,?,?,?)").run(
        id,
        book.title,
        now,
        data,
      );
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  }
}
module.exports = Library;
