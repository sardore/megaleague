import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { CHARACTER_ART, CHARACTER_ART_VERSION } from "../../src/ui/character-art.js";
import { SKILL_ICON_VERSION } from "../../src/presentation/skill-icons.js";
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
  const hash = createHash("sha256");
  const originals = new Set(["tumbleweed", "oasisCamel", "glassScorpion", "antlion", "lampBug", "rakeph", "item_rakeph"]);
  for (const id of CHARACTER_ART) {
    const svg = read(`assets/media/characters/${id}.svg`);
    hash.update(svg);
    assert.match(svg, /^<svg [^>]+viewBox="[^"]+"/, id);
    if (originals.has(id)) {
      assert.match(svg, /<!-- MegaLeague\. tools\/build-character-art\.js -->/, id);
      // Body details must be clipped to the silhouette, even on a two-star card.
      assert.match(svg, /<clipPath id="s"><use xlink:href="#p"\/><\/clipPath>/, id);
      assert.match(svg, /<g clip-path="url\(#s\)">[\s\S]+<\/g><\/svg>\s*$/, id);
    } else {
      assert.match(svg, /Game Icons/, id);
    }
  }
  assert.equal(CHARACTER_ART_VERSION, hash.digest("hex").slice(0, 10));
  assert.match(figureHTML("no-such-card"), /unknown\.svg/);
});

test("굴러가기는 순풍과 다른 문양을 쓰며, 기술 그림이 바뀌면 캐시 주소도 바뀐다", () => {
  const svg = readFileSync(new URL("../../assets/media/skill-icons.svg", import.meta.url), "utf8");
  const paths = new Map([...svg.matchAll(/<symbol id="([^"]+)"[^>]*><path d="([^"]+)"/g)].map(([, id, d]) => [id, d]));
  assert.ok(paths.has("rollAway") && paths.has("tailwind"));
  assert.notEqual(paths.get("rollAway"), paths.get("tailwind"));
  assert.equal(SKILL_ICON_VERSION, createHash("sha256").update(svg).digest("hex").slice(0, 10));
});
