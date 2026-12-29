import { remake } from "./redraw.js";
import { figureHTML } from "../ui/character-figures.js";
import { CHARACTER_SPRITES } from "../ui/character-sprites.js";

/** 등급마다의 빛깔: 2 · 3 · 3.5 · 4 · 4.5☆ */
export const TONES = ["#c9d6ff", "#ffcf3a", "#4cc3ff", "#ff7d2e", "#b06bff"];

/* 캐릭터 그림을 캔버스에 바로 찍도록 본색·흰빛·윤곽빛으로 미리 굽는다 */
const baked = new Map();
remake(baked);
export function bakeActor(id) {
  if (baked.size > 24 && !baked.has(id)) baked.delete(baked.keys().next().value);   // 오래된 것부터 비운다
  if (!baked.has(id)) baked.set(id, (async () => {
    const src = CHARACTER_SPRITES[id]?.src || figureHTML(id).match(/src="([^"]+)"/)[1], img = new Image(), S = 384;
    if (/\.svg/.test(src)) {   // 크기가 적히지 않은 svg 는 브라우저마다 다르게 그려지므로 적어 넣는다
      const text = await (await fetch(src)).text();
      img.src = URL.createObjectURL(new Blob([text.replace("<svg ", `<svg width="${S}" height="${S}" `)], { type: "image/svg+xml" }));
    } else img.src = src;
    await img.decode();
    const layer = paint => { const c = document.createElement("canvas"); c.width = c.height = S; paint(c.getContext("2d")); return c; };
    const k = Math.min(S / img.naturalWidth, S / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    const color = layer(q => q.drawImage(img, (S - w) / 2, S - h, w, h)); if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
    const data = color.getContext("2d").getImageData(0, 0, S, S).data;   // 발끝이 바닥에 닿도록 그림 아래 빈칸을 잰다
    let foot = S - 1; find: for (; foot > 0; foot--) for (let x = 0; x < S; x += 3) if (data[(foot * S + x) * 4 + 3] > 60) break find;
    const flat = tone => layer(q => { q.drawImage(color, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = tone; q.fillRect(0, 0, S, S); });
    const light = flat("#ffffff");
    const rim = layer(q => { q.drawImage(light, 0, 0); q.globalCompositeOperation = "destination-out"; for (const dx of [-3, 0, 3]) q.drawImage(light, dx, 8); });
    return { color, light, rim, foot: (foot + 1) / S };
  })().catch(error => { baked.delete(id); throw error; }));
  return baked.get(id);
}
