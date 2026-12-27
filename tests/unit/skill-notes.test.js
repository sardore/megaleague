import { test } from "node:test";
import assert from "node:assert/strict";
import { SKILL_NOTES } from "../../src/catalog/skill-notes.js";
import { TERMS, draw, hasNote, noteHTML } from "../../src/ui/skill-notes.js";

const plain = html => html.replace(/<[^>]+>/g, "");
test("a known text becomes a picture note and keeps the original wording", () => {
  const text = "대상이 화상이면 70D, 아니면 30D.";
  assert.ok(hasNote(text));
  assert.match(noteHTML(text), /n-fork/);
  assert.ok(plain(noteHTML(text)).endsWith(text));
});
test("a changed text falls back to the original wording", () => {
  assert.equal(plain(noteHTML("대상이 화상이면 75D, 아니면 30D.")), "대상이 화상이면 75D, 아니면 30D.");
});
test("every note draws without leftover markup", () => {
  for (const note of Object.values(SKILL_NOTES)) assert.doesNotMatch(draw(note), /undefined|[{}\[\]]/, note);
});
test("status words open a one-line rule on cards but not on battle buttons", () => {
  const text = "대상이 화상이면 70D, 아니면 30D.";
  assert.match(noteHTML(text), /data-k="burn"/);
  assert.doesNotMatch(noteHTML(text, { tile: true }), /data-k/);
  for (const [word, line] of Object.values(TERMS)) assert.ok(word && line);
  assert.doesNotMatch(noteHTML("실드멜트: 시험."), /data-k/);
});
