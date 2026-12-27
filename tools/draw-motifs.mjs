// Draws the repeating zari masks (white = gold thread). Original artwork. Run: node tools/draw-motifs.mjs public/textures
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const feather = (a, len) => `<g transform="rotate(${a})"><path d="M0 0V${-len + 26}" stroke-width="4"/><ellipse cx="0" cy="${-len}" rx="15" ry="24" stroke-width="5"/><ellipse cx="0" cy="${-len + 4}" rx="6" ry="11" fill="#fff" stroke="none"/></g>`;
const tail = Array.from({ length: 9 }, (_, i) => feather(-104 + i * 18, i % 2 ? 128 : 112)).join("");
const peacock = `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
<g transform="translate(-14 34)">${tail}</g>
<path fill="#fff" stroke="none" d="M-34 44C-56 14-30-18 4-14C22-12 26-34 20-52C15-70 34-86 50-74C60-66 58-54 52-46C62-10 54 40 6 54C-10 58-26 54-34 44Z"/>
<path fill="#fff" stroke="none" d="M55-68L78-60L56-55Z"/>
<path stroke-width="4" d="M40-80L36-102M46-80L50-104M52-76L64-96"/>
<g fill="#fff" stroke="none"><circle cx="36" cy="-106" r="5"/><circle cx="51" cy="-109" r="5"/><circle cx="67" cy="-100" r="5"/></g>
<path stroke="#000" stroke-width="4" d="M-20 34C-26 12-6 0 14 6M-8 40C-10 24 6 16 22 20M6 44C8 34 18 30 30 32"/>
<path stroke-width="5" d="M2 54V74M18 50V72M-8 74H12M10 72H30"/></g>`;
const bud = (x, y) => `<g transform="translate(${x} ${y})" fill="#fff"><path d="M0-15C9-6 9 6 0 15C-9 6-9-6 0-15Z"/><circle cx="-17" r="4"/><circle cx="17" r="4"/></g>`;
const at = (x, y, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip * 0.8} .8)">${peacock}</g>`;
// Half-drop repeat: one motif centred, its mirror split over the four corners.
writeFileSync(`${out}/butta.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 640 640"><rect width="640" height="640" fill="#000"/>${at(320, 330)}${[[0, 10], [640, 10], [0, 650], [640, 650]].map(([x, y]) => at(x, y, -1)).join("")}${bud(160, 165)}${bud(480, 165)}${bud(160, 485)}${bud(480, 485)}</svg>\n`);

// Border: x runs from the cloth edge inwards, y repeats along the edge.
const paisley = (y, f) => `<g transform="translate(262 ${y}) scale(1 ${f})"><path fill="#fff" d="M-52 34C-72-6-34-52 12-44C40-39 58-20 78-34C80 4 52 46 4 52C-22 55-42 50-52 34Z"/><path fill="none" stroke="#000" stroke-width="5" d="M-34 26C-46-2-18-30 12-25C32-21 42-10 54-12C48 14 28 32 2 35C-14 37-28 35-34 26Z"/><circle cx="2" cy="6" r="11" fill="#000"/><circle cx="2" cy="6" r="5" fill="#fff"/></g>`;
const temple = Array.from({ length: 4 }, (_, i) => { const y = i * 128; return `<path fill="#fff" d="M400 ${y}L414 ${y}L424 ${y + 22}L444 ${y + 34}L462 ${y + 50}L500 ${y + 64}L462 ${y + 78}L444 ${y + 94}L424 ${y + 106}L414 ${y + 128}L400 ${y + 128}Z"/><circle cx="430" cy="${y + 64}" r="8" fill="#000"/>`; }).join("");
const checks = Array.from({ length: 16 }, (_, i) => `<path fill="#fff" d="M70 ${i * 32 + 2}L98 ${i * 32 + 16}L70 ${i * 32 + 30}Z"/><path fill="#fff" d="M134 ${i * 32 - 14}L106 ${i * 32}L134 ${i * 32 + 14}Z"/>`).join("") + `<path fill="#fff" d="M134 498L106 512L134 526Z"/>`;
const bar = (x, w) => `<rect x="${x}" width="${w}" height="512" fill="#fff"/>`;
writeFileSync(`${out}/border.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512"><rect width="512" height="512" fill="#000"/>${bar(0, 40)}${bar(50, 8)}${checks}${bar(146, 8)}${bar(162, 18)}${paisley(128, 1)}${paisley(384, -1)}${bar(358, 18)}${bar(384, 8)}${temple}</svg>\n`);

const tile = (centre, corner, extra = "") => {
  const place = (art, x, y, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip} 1)">${art}</g>`;
  const corners = [[0, 0], [640, 0], [0, 640], [640, 640]].map(([x, y]) => place(corner, x, y, -1)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 640 640"><rect width="640" height="640" fill="#000"/>${place(centre, 320, 320)}${corners}${extra}</svg>\n`;
};

// Banarasi: an upright kalga (floral paisley) with a flower inside and leaves at its foot.
const petals = (n, r, w, h) => Array.from({ length: n }, (_, i) => `<ellipse cx="0" cy="${-r}" rx="${w}" ry="${h}" transform="rotate(${(360 / n) * i})"/>`).join("");
const leaf = (x, y, a, s = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0C14-12 16-34 0-52C-16-34-14-12 0 0Z"/>`;
const kalga = `<g fill="#fff"><path fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" d="M-4 104C-72 92-84 16-40-30C-10-62 14-74 10-112C52-92 78-34 70 22C64 74 40 104-4 104Z"/><path fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" d="M-4 86C-54 76-64 18-28-20C0-48 24-62 26-82C52-58 60-16 54 22C48 64 30 86-4 86Z"/><g transform="translate(-2 34)">${petals(8, 21, 7, 13)}<circle r="6"/></g>${leaf(14, -8, 14, 0.62)}${leaf(30, 4, 40, 0.5)}${leaf(-4, -2, -22, 0.5)}<path fill="none" stroke="#fff" stroke-width="5" d="M-4 104V138"/>${leaf(-6, 138, -62, 0.8)}${leaf(-2, 138, 62, 0.8)}${leaf(-4, 142, -100, 0.55)}${leaf(-4, 142, 100, 0.55)}</g>`;
const sprig = (x, y) => `<g fill="#fff" transform="translate(${x} ${y})">${petals(6, 13, 5, 9)}<circle r="4"/></g>`;
const sprigs = [[160, 160], [480, 160], [160, 480], [480, 480]].map(([x, y]) => sprig(x, y)).join("");
writeFileSync(`${out}/kalga.svg`, tile(kalga, kalga, sprigs));

// Paithani: an open lotus on its stem.
const petal = (a, s) => `<path transform="rotate(${a}) scale(${s})" d="M0 0C30-26 30-80 0-116C-30-80-30-26 0 0Z" fill="#fff" stroke="#000" stroke-width="6"/>`;
const lotus = `<g transform="translate(0 28)">${[-78, 78, -54, 54, -28, 28, 0].map((a, i) => petal(a, i < 2 ? 0.78 : i < 4 ? 0.9 : 1)).join("")}<path d="M-40 6C-22 26 22 26 40 6C22 14-22 14-40 6Z" fill="#fff"/><path fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" d="M0 22C4 52-6 72 0 100"/><path fill="#fff" d="M0 78C24 50 54 52 70 62C52 86 24 92 0 78ZM0 90C-24 62-54 64-70 74C-52 98-24 104 0 90Z"/></g>`;
writeFileSync(`${out}/lotus.svg`, tile(lotus, lotus, sprigs));

// Chanderi: small round coins (ashrafi).
const coin = `<g fill="#fff"><circle r="52"/><circle r="42" fill="#000"/>${petals(8, 22, 7, 14)}<circle r="7"/></g>`;
const coins = [[160, 160], [480, 160], [160, 480], [480, 480]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#fff"/>`).join("");
writeFileSync(`${out}/ashrafi.svg`, tile(coin, coin, coins));
