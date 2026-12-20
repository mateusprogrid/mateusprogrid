#!/usr/bin/env node
// Adds the author of a "guestbook" issue to data/guestbook.json.
// Called by .github/workflows/guestbook.yml with LOGIN, USER_ID and USER_TYPE.
// Writes status=added|already|rejected to GITHUB_OUTPUT.

import { appendFile, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const file = join(dirname(fileURLToPath(import.meta.url)), "data", "guestbook.json");
const keep = 60;

const login = process.env.LOGIN ?? "";
const id = Number(process.env.USER_ID);
const isBot = process.env.USER_TYPE === "Bot";
const validLogin = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(login);

let status = "rejected";
if (!isBot && validLogin && Number.isInteger(id) && id > 0) {
  const book = JSON.parse(await readFile(file, "utf8"));
  if (book.entries.some((entry) => entry.id === id)) {
    status = "already";
  } else {
    book.entries.unshift({ login, id, date: new Date().toISOString().slice(0, 10) });
    book.entries = book.entries.slice(0, keep);
    book.total += 1;
    await writeFile(file, `${JSON.stringify(book, null, 2)}\n`);
    status = "added";
  }
}

if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `status=${status}\n`);
console.log(`Guestbook: ${status}`);
