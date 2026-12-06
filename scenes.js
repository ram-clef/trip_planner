// The look of each destination theme: icon, headline, hero artwork and moving details.
const tree = (x, y, s, c) => `<path fill="${c}" d="M${x} ${y - 90 * s}l${22 * s} ${34 * s}h${-10 * s}l${24 * s} ${34 * s}h${-11 * s}l${24 * s} ${32 * s}h${-98 * s}l${24 * s} ${-32 * s}h${-11 * s}l${24 * s} ${-34 * s}h${-10 * s}z"/>`;
const palm = (x, s) => `<g transform="translate(${x} 190) scale(${s})" class="palm"><path d="M-6 0Q4-70 24-122l10 4Q18-65 10 0z" fill="var(--ink)"/><g fill="var(--leaf)"><path d="M29-122q-35-35-80-8q42-6 80 8"/><path d="M29-122q-10-48-58-52q35 18 58 52"/><path d="M29-122q22-48 70-40q-42 8-70 40"/><path d="M29-122q45-20 75 18q-35-20-75-18"/><path d="M29-122q-42 0-58 40q25-30 58-40"/></g></g>`;
const ground = d => `<path fill="var(--bg)" d="${d}"/>`;
const city = (list, c) => list.map(([x, w, h]) => `<rect x="${x}" y="${220 - h}" width="${w}" height="${h}" fill="${c}"/>`).join("");
const windows = list => list.map(([x, w, h]) => { let o = ""; for (let i = x + 10; i < x + w - 10; i += 20) for (let j = 232 - h; j < 180; j += 24) if ((i + j) % 3) o += `<rect x="${i}" y="${j}" width="7" height="10"/>`; return o; }).join("");
const FRONT = [[250,70,90],[330,60,130],[400,90,75],[500,55,150],[565,80,100],[655,65,120],[730,100,70],[840,60,110],[910,80,85],[130,100,70],[0,110,95],[1000,90,120],[1100,100,80]];

const SCENES = {
  snow:{icon:"🏔️", name:"Snow", tag:"Bundle up for the peaks", fx:["❄", 22], art:
    `<path fill="var(--far)" d="M0 220V140L180 60 300 140 470 30 640 150 780 70 930 150 1060 50 1200 130V220z"/><path fill="#fff" opacity=".9" d="M470 30l-62 44 28-6 20 16 22-18 24 10 18-2zM780 70l-45 31 25-5 18 14 18-14 22 7zM180 60l-48 24 30-3 17 13 20-14 20 8z"/>${tree(330,200,.7,"var(--ink)")}${tree(385,205,.5,"var(--ink)")}${tree(850,200,.65,"var(--ink)")}${ground("M0 220V180Q200 140 420 185T820 178T1200 170V220z")}`},
  hills:{icon:"⛰️", name:"Hills", tag:"Winding roads and fresh air", fx:["☁", 4], art:
    `<path fill="var(--far)" opacity=".7" d="M0 220V130Q150 40 330 120T660 80T960 100T1200 70V220z"/><path fill="var(--leaf)" d="M0 220V160Q200 80 430 165T800 125T1200 150V220z"/><path fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="14 10" opacity=".7" d="M380 200Q520 150 600 175T760 140"/><g transform="translate(790 112)"><path fill="#fff" d="M0 16h34v22H0z"/><path fill="var(--ink)" d="M-5 18L17 0l22 18z"/></g>${ground("M0 220V185Q220 150 460 195T900 180T1200 190V220z")}`},
  beach:{icon:"🏖️", name:"Beach", tag:"Sun, sand and sea breeze", fx:["", 0], art:
    `<path class="wave" fill="var(--far)" opacity=".75" d="M-200 220V135q50-22 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V220z"/><path class="wave two" fill="var(--leaf)" opacity=".35" d="M-200 220V158q50-20 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V220z"/><path fill="#fff" d="M590 122l26-60v60z"/><path fill="var(--ink)" d="M566 126h76l-14 14h-48z"/>${ground("M0 220V178Q300 150 620 188T1200 172V220z")}${palm(800,1)}${palm(865,.7)}`},
  forest:{icon:"🌲", name:"Forest", tag:"Into the green", fx:["🍃", 9], art:
    `${Array.from({length:24},(_, i) => tree(i * 52 + 10, 190 - (i % 3) * 8, .85 + (i % 4) * .12, "var(--far)")).join("")}${[300,355,420,760,830,885].map((x,i) => tree(x, 212, 1 + (i % 3) * .2, "var(--ink)")).join("")}${ground("M0 220V188Q300 165 600 195T1200 182V220z")}`},
  desert:{icon:"🏜️", name:"Desert", tag:"Golden dunes ahead", fx:["", 0], art:
    `<path fill="var(--far)" d="M0 220V130Q180 80 360 135Q520 60 720 140Q900 75 1200 125V220z"/><path fill="var(--leaf)" opacity=".8" d="M0 220V175Q260 100 520 180Q780 120 1200 165V220z"/><path fill="none" stroke="var(--ink)" stroke-width="13" stroke-linecap="round" d="M790 185V105M790 148h-24v-25M790 135h24v-23"/><path fill="var(--ink)" d="M340 175l45-52 45 52z"/><path fill="var(--bg)" d="M385 142l-13 33h26z"/>${ground("M0 220V188Q300 160 640 196T1200 180V220z")}`},
  city:{icon:"🏙️", name:"City", tag:"Streets, sights and city lights", fx:["", 0], art:
    `${city([[290,50,160],[370,70,110],[460,45,185],[610,60,170],[700,45,135],[790,70,165],[880,50,115],[190,60,125],[60,70,150],[980,60,150],[1070,90,115]],"var(--far)")}${city(FRONT,"var(--ink)")}<g class="lights" fill="#ffd877">${windows(FRONT)}</g>${ground("M0 220V194H1200V220z")}`}
};
