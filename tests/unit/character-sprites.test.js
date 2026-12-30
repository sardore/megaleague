import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHARACTER_ART } from "../../src/ui/character-art.js";
import { figureHTML } from "../../src/ui/character-figures.js";
import { CHARACTER_SPRITES, characterSpriteHTML } from "../../src/ui/character-sprites.js";

const drawn = { sweetna: { src: "./assets/media/sweetna.webp", focusX: 52, focusY: 42, portraitScale: 1.32 } };
test("a registered illustration displays an upper-body face-focused portrait on composition tiles", () => {
  const html = characterSpriteHTML("sweetna", "portrait", drawn);
  assert.match(html, /character-sprite--portrait/);
  assert.match(html, /sweetna\.webp/);
  assert.match(html, /sprite-focus-x:52%/);
  assert.match(html, /sprite-focus-y:42%/);
  assert.match(html, /sprite-portrait-scale:1\.32/);
});

test("every character shares the placeholder art until all illustrations are ready", () => {
  assert.deepEqual(Object.keys(CHARACTER_SPRITES), []);
  assert.equal(characterSpriteHTML("sweetna", "portrait"), "");
  assert.equal(characterSpriteHTML("master"), "");
  assert.match(figureHTML("sweetna"), /characters\/sweetna\.svg/);
});

test("other surfaces render full-body sprites and bench cards use compact sprites", () => {
  assert.match(characterSpriteHTML("sweetna", "full", drawn), /character-sprite--full/);
  assert.match(characterSpriteHTML("sweetna", undefined, drawn), /character-sprite--full/);
  assert.match(characterSpriteHTML("sweetna", "small", drawn), /character-sprite--small/);
});

test("unregistered characters fall back to placeholder art", () => {
  assert.equal(characterSpriteHTML("not-registered", "portrait"), "");
  assert.ok(Object.isFrozen(CHARACTER_SPRITES));
});

test("Sweetna image asset is high-resolution with transparent pixels", async () => {
  const { readFile } = await import("node:fs/promises");
  const bytes = await readFile(new URL("../../assets/media/sweetna.webp", import.meta.url));
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  assert.equal(bytes.toString("ascii", 12, 16), "VP8X");
  const width = bytes.readUIntLE(24, 3) + 1;
  const height = bytes.readUIntLE(27, 3) + 1;
  assert.equal(width, 1254);
  assert.equal(height, 1254);
  assert.ok((bytes[20] & 0x10) !== 0, "Alpha channel must be present");
  assert.ok(bytes.byteLength > 40000, "Small preview sprites must not replace the master asset");
});

test("every character, summon and zombie has a placeholder art file", () => {
  const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  const ids = [...["catalog/cards", "features/weller", "features/timeora", "features/foxious", "features/elixian", "features/genocider", "features/boss-raid"]
    .flatMap(f => [...read(`src/${f}.js`).matchAll(/state_catalog_cards\.C\("(\w+)"/g)].map(m => m[1])),
  ...[...read("src/features/zombie-cave.js").matchAll(/zombie\('(zc_\w+)'/g)].map(m => m[1]),
  ...[...read("src/features/summons.js").matchAll(/id: "(summon\w+)"/g)].map(m => m[1]), "weller"];
  assert.ok(ids.length > 80, String(ids.length));
  assert.deepEqual(ids.filter(id => !CHARACTER_ART.has(id)), []);
  for (const id of CHARACTER_ART) assert.match(read(`assets/media/characters/${id}.svg`), /^<svg [\s\S]*Game Icons/);
  assert.match(figureHTML("no-such-card"), /unknown\.svg/);
});
