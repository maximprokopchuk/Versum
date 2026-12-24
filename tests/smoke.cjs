const { _electron } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "versum-"));
let app;
async function start() {
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + temp,
      process.env.VERSUM_ASAR || ".",
      ...(process.env.CI_SANDBOX_DISABLED ? ["--no-sandbox"] : []),
    ],
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(4000);
  page.on("pageerror", console.error);
  await page.waitForSelector(".current");
  return page;
}
(async () => {
  let p = await start();
  await p.screenshot({ path: temp + "/app.png" });
  console.log(temp);
  await p.click("#library");
  await p.click(".primary");
  await p.fill("form label:first-child input", "Проверка");
  await p.click("form button");
  await p.fill("#text", "Проверка записи");
  await p.click("#add");
  await p.fill("#title", "Вторая");
  await p.fill("#text", "Утро");
  await p.click("#history");
  await p.click(".primary");
  await p.keyboard.press("Escape");
  await app.evaluate(({ dialog }, dir) => {
    dialog.showSaveDialog = async (_, opt) => ({
      filePath: dir + "/" + opt.defaultPath,
    });
    dialog.showOpenDialog = async () => ({
      filePaths: [dir + "/Проверка.json"],
    });
  }, temp);
  for (const ext of ["versum", "JSON", "TXT", "PDF"]) {
    await p.click("#export");
    await p.locator(".option").filter({ hasText: ext }).click();
    await p.waitForSelector("dialog", { state: "hidden" });
  }
  assert.equal(
    JSON.parse(fs.readFileSync(temp + "/Проверка.json")).chapters[0].content,
    "Проверка записи",
  );
  await p.click("#library");
  await p.locator("dialog .option").first().click();
  await p.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await p.evaluate(() => disk.store("list").length), 3);
  await p.fill("#text", "Изменено");
  await app.close();
  p = await start();
  assert.equal(await p.innerText("#text"), "Изменено");
  await p.click("#find");
  await p.fill("dialog input", "утро");
  await p.click("#results button");
  assert.equal(await p.inputValue("#title"), "Вторая");
  await p.click("#notes");
  await p.fill("textarea", "Запись");
  await p.keyboard.press("Escape");
  await p.click("#history");
  await p.click(".primary");
  await p.locator("dialog .option").first().click();
  await p.click("dialog .primary");
  await p.click("#notes");
  assert.equal(await p.inputValue("textarea"), "Запись");
  await p.keyboard.press("Escape");
  await p.click("#book");
  await p.click("dialog .option");
  assert.equal(await p.evaluate(() => disk.store("list", true).length), 1);
  await p.click("#library");
  await p.getByText("Архив", { exact: true }).click();
  await p.locator(".shelf .volume").first().click();
  assert.equal(await p.evaluate(() => disk.store("list", true).length), 0);
  await p.keyboard.press("Alt+PageDown");
  await p.fill("#text", "Утро и ещё утро");
  await p.click("#find");
  await p.fill("dialog input", "утро");
  assert.equal(await p.locator("#results mark").count(), 2);
  await p.locator("#results button").last().click();
  assert.equal(await p.evaluate(() => getSelection().toString()), "утро");
  await p.click("#notes");
  assert.equal(await p.isVisible("#text"), true);
  await p.click("#focus");
  assert.equal(await p.isVisible("#notepad"), false);
  await p.keyboard.press("Escape");
  assert.equal(await p.isVisible("#notepad"), true);
  await p.keyboard.press("Escape");
  await p.click("#library");
  await p.fill(".filter input", "Северный");
  assert.equal(await p.locator(".volume").count(), 1);
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue("#title"), "Дом у маяка");
  console.log("Pass");
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => app?.close());
