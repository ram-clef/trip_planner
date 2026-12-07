function routeCoordinates(stop) {
  if (!stop.latitude?.trim() || !stop.longitude?.trim()) return null;
  const lat = Number(stop.latitude), lon = Number(stop.longitude);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lon, lat] : null;
}

function geographicRoute(stops) {
  const features = stops.filter(stop => stop.routeStop !== false).flatMap(stop => {
    const coordinates = routeCoordinates(stop);
    return coordinates ? [{
      type:"Feature", geometry:{type:"Point", coordinates},
      properties:{name:stop.place, date:stop.date || "", time:stop.time || ""}
    }] : [];
  });
  if (features.length > 1) features.push({
    type:"Feature", geometry:{type:"LineString", coordinates:features.map(f => f.geometry.coordinates)},
    properties:{name:"Saved coordinates · straight-line connections"}
  });
  return {type:"FeatureCollection", features};
}

function routePoint(stop) {
  const coords = routeCoordinates(stop);
  return Array.from(coords ? coords.slice().reverse().join(",") :
    [...new Set([stop.place, stop.location].filter(Boolean))].join(", ")).slice(0, 140).join("");
}

function routeDirections(stops) {
  const points = stops.map(routePoint).filter(Boolean);
  const links = [];
  // Mobile browser links support up to three waypoints. Adjacent legs share an endpoint.
  for (let i = 0; i < points.length - 1; i += 4) {
    const leg = points.slice(i, i + 5);
    const params = new URLSearchParams({api:"1", origin:leg[0], destination:leg.at(-1), travelmode:"driving"});
    if (leg.length > 2) params.set("waypoints", leg.slice(1, -1).join("|"));
    links.push("https://www.google.com/maps/dir/?" + params);
  }
  return links;
}

function mapSearch(stop) {
  const query = new URLSearchParams({api:"1", query:routePoint(stop)});
  return "https://www.google.com/maps/search/?" + query;
}

const TRIP_PALETTES = {
  lake:{ink:"#123843",accent:"#08798b",soft:"#d3eceb",paper:"#f2faf9"},
  canyon:{ink:"#492840",accent:"#95415a",soft:"#f7e1d8",paper:"#fff6ef"},
  city:{ink:"#17203b", accent:"#5146bd", soft:"#edeafd", paper:"#f8f7fe"},
  snow:{ink:"#102d48", accent:"#245f93", soft:"#e3f2ff", paper:"#f4faff"},
  hills:{ink:"#1d352c", accent:"#40754c", soft:"#e6efdf", paper:"#f7faf2"},
  beach:{ink:"#10393b", accent:"#04777b", soft:"#dff3ed", paper:"#f3fbf8"},
  forest:{ink:"#163626", accent:"#327353", soft:"#e2f2e6", paper:"#f5faf5"},
  desert:{ink:"#442817", accent:"#a14f27", soft:"#f6e8db", paper:"#fdf8f1"}
};
const tripPalette = theme => TRIP_PALETTES[theme] || TRIP_PALETTES.city;
function tripCover(theme) {
  const {ink,accent,soft,paper} = tripPalette(theme);
  const colors = {ink,leaf:accent,far:soft,bg:paper};
  const art = SCENES[theme].art.replace(/var\(--(ink|leaf|far|bg)\)/g, (_,key) => colors[key]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 220" width="1200" height="220" aria-hidden="true"><defs><linearGradient id="cover-sky"><stop stop-color="${ink}"/><stop offset="1" stop-color="${accent}"/></linearGradient></defs><rect width="1200" height="220" fill="url(#cover-sky)"/>${art}</svg>`;
}
// The same event handlers run in the app and in the standalone HTML file.
function bindRoadmap(root) {
  const tip = document.createElement("div");
  tip.className = "pin-memory";
  tip.hidden = true;
  document.body.append(tip);
  function target(event) {
    const pin = event.target.closest(".route-pin");
    return pin && document.getElementById(pin.getAttribute("href").slice(1));
  }
  function reveal(event) {
    const entry = target(event);
    if (!entry) return;
    const title = document.createElement("strong");
    title.textContent = entry.querySelector("summary").textContent.trim();
    tip.replaceChildren(title);
    for (const node of entry.querySelectorAll(".muted,.note-description")) {
      tip.append(node.cloneNode(true));
    }
    const cover = entry.querySelector(".note-photos img");
    if (cover) tip.append(cover.cloneNode(true));
    tip.hidden = false;
    const pin = event.target.closest(".route-pin").getBoundingClientRect();
    tip.style.left = Math.max(8,Math.min(innerWidth - tip.offsetWidth - 8, pin.right + 8)) + "px";
    tip.style.top = Math.max(8,Math.min(innerHeight - tip.offsetHeight - 8,pin.top)) + "px";
  }
  root.addEventListener("pointerover", e => { if (e.pointerType !== "touch") reveal(e); });
  root.addEventListener("focusin", reveal);
  for (const name of ["pointerout","focusout"]) root.addEventListener(name, () => tip.hidden = true);
  window.addEventListener("scroll", () => tip.hidden = true, {passive:true});
  root.addEventListener("keydown", e => { if (e.key === "Escape") tip.hidden = true; });
  root.addEventListener("click", event => {
    const entry = target(event);
    if (!entry) return;
    event.preventDefault();
    tip.hidden = true;
    entry.open = true;
    entry.querySelector("summary").focus({preventScroll:true});
    entry.scrollIntoView({block:"nearest"});
  });
}

function geographicMap(stops, offset = 0, pan = {x:0,y:0}) {
  const points = stops.flatMap((stop,i) => {
    const coords = routeCoordinates(stop);
    if (!coords) return [];
    const [lon,lat] = coords, sin = Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);
    return [{stop,i,x:(lon+180)/360,y:.5-Math.log((1+sin)/(1-sin))/(4*Math.PI)}];
  });
  if (!points.length) return "";
  const width=680,height=390;
  const bounds = key => [Math.min(...points.map(p=>p[key])),Math.max(...points.map(p=>p[key]))];
  const [left,right]=bounds("x"), [top,bottom]=bounds("y");
  const fit = Math.max(0,Math.min(points.length===1 ? 12 : 15,Math.floor(Math.log2(Math.min(
    (width-100)/256/(right-left || .000001),(height-100)/256/(bottom-top || .000001))))));
  const zoom = Math.max(0,Math.min(17,fit + offset));
  const tiles=2**zoom, size=tiles*256;
  const originX=((left+right)/2+pan.x)*size-width/2;
  const originY=Math.max(0,Math.min(1,(top+bottom)/2+pan.y))*size-height/2;
  const images=[];
  for(let x=Math.floor(originX/256);x<(originX+width)/256;x++){
    for(let y=Math.max(0,Math.floor(originY/256));y<Math.min(tiles,(originY+height)/256);y++){
      images.push(`<image href="https://tile.openstreetmap.org/${zoom}/${(x%tiles+tiles)%tiles}/${y}.png" x="${x*256-originX}" y="${y*256-originY}" width="256" height="256"/>`);
    }
  }
  const xy=p=>[p.x*size-originX,p.y*size-originY];
  const pins=points.map(p=>{
    const [x,y]=xy(p);
    return `<a class="route-pin" href="#route-stop-${p.i+1}" aria-label="${esc(p.stop.place)}"><title>${esc(p.stop.place)}</title><circle cx="${x}" cy="${y}" r="15" fill="#164b68" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y+5}" fill="#fff" text-anchor="middle" font-size="14" font-weight="700">${p.i+1}</text></a>`;
  });
  return `<div class="geo-map"><div class="row map-controls">
    <button type="button" class="btn" data-map-zoom="-1" aria-label="Zoom out" ${zoom === 0 ? "disabled" : ""}>−</button>
    <button type="button" class="btn" data-map-zoom="1" aria-label="Zoom in" ${zoom === 17 ? "disabled" : ""}>+</button>
    <button type="button" class="btn" data-map-zoom="reset">Fit route</button>
  </div><svg data-map-size="${size}" viewBox="0 0 ${width} ${height}" aria-label="Map of saved trip locations. Drag to pan.">
    <rect width="${width}" height="${height}" fill="#d9e6e8"/><g>${images.join("")}
    <polyline points="${points.map(p=>xy(p).join(",")).join(" ")}" fill="none" stroke="#174d77" stroke-width="4" stroke-dasharray="8 5"/>${pins.join("")}
    </g></svg><p>Dashed lines connect saved locations. Use Google Maps for driving directions.${points.length<stops.length ? " Some stops are missing coordinates." : ""} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p></div>`;
}

const routePinPoint = i => ({x:i % 2 ? 195 : 470, y:55 + i * 61});
function routeDrawing(stops, interactive = false, startAt = 0, count = stops.length, theme = "city") {
  const rows = stops.slice(startAt, startAt + count);
  const {ink, accent, soft, paper} = tripPalette(theme);
  const width = 690, height = rows.length * 61 + 55;
  const points = rows.map((_, i) => { const {x,y} = routePinPoint(i); return [x,y]; });
  let path = points.length ? `M ${points[0].join(" ")}` : "";
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i], [px,py] = points[i - 1], mid = (y + py) / 2;
    path += ` C ${px} ${mid} ${x} ${mid} ${x} ${y}`;
  }
  const markers = rows.map((stop, i) => {
    const [x,y] = points[i], number = startAt + i + 1, left = i % 2 === 1;
    const textX = left ? 15 : 503, lineX = left ? 173 : 495;
    const label = Array.from(stop.place);
    const lines = [];
    for (let j = 0; j < Math.min(label.length, 40); j += 20) lines.push(label.slice(j,j + 20).join(""));
    if (label.length > 40) lines[1] = lines[1].slice(0,-1) + "…";
    const caption = stop.kind === "start" ? "Departure" : stop.kind === "end" ? "Destination" : stop.time || "";
    const item = `<title>${esc(stop.place)}</title><path d="M ${x} ${y} H ${lineX}" stroke="${accent}" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="${x}" cy="${y}" r="16" fill="${paper}" stroke="${accent}" stroke-width="3"/>
      <text x="${x}" y="${y + 6}" fill="${ink}" font-weight="800" font-size="17" text-anchor="middle">${number}</text>
      <text x="${textX}" y="${y - (caption ? 6 : 0)}" fill="${ink}" font-size="16" font-weight="750">${lines.map((line,j) => `<tspan x="${textX}" dy="${j ? 20 : 0}">${esc(line)}</tspan>`).join("")}</text>
      ${caption ? `<text x="${textX}" y="${y + lines.length * 20 - 5}" fill="${accent}" font-size="14">${esc(caption)}</text>` : ""}`;
    const hitArea = `<rect x="${left ? 5 : x - 20}" y="${y - 22}" width="${left ? x + 20 : width - x + 18}" height="48" fill="transparent"/>`;
    return interactive ? `<a class="route-pin" href="#route-stop-${number}" aria-label="${esc(stop.place)}">${hitArea}${item}</a>` : `<g>${item}</g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui,sans-serif" aria-label="Journey roadmap">
    <rect width="${width}" height="${height}" rx="28" fill="${paper}"/>
    <path d="${path}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-dasharray="7 6" stroke-linecap="round"/>
    ${markers}</svg>`;
}
const ROUTE_STYLES = `
  .pin-memory{position:fixed;z-index:90;pointer-events:none;width:min(275px,84vw);max-height:70vh;overflow:hidden;background:var(--card,#fff);color:var(--text,#162439);border:1px solid var(--line,#ccd5de);border-radius:16px;padding:.9rem;box-shadow:0 12px 40px #11233436}
  .pin-memory[hidden]{display:none}.pin-memory p{margin:.4rem 0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pin-memory img{width:100%;height:115px;object-fit:cover;border-radius:9px}
  .route-list details[open]{border-left:4px solid var(--p1,var(--p,#437258));background:var(--card,#fff)}
  .roadmap{overflow:auto;margin:1rem 0}
  .roadmap svg{width:100%;height:auto;display:block}
  .roadmap svg + svg{margin-top:.65rem}
  .route-pin{cursor:pointer}
  .route-pin:focus circle,.route-pin:hover circle{stroke:#fff;stroke-width:5}
  .route-actions{display:flex;flex-wrap:wrap;gap:.55rem;margin:.8rem 0 1rem}
  .route-list{list-style:none;padding:0;margin:0}
  .route-list li{margin:.55rem 0}
  .route-list details{border:1px solid var(--line,#c7d0d8);border-radius:12px;padding:.7rem 1rem;scroll-margin-top:5rem}
  .route-list summary{cursor:pointer;font-weight:700}
  .route-list summary::marker{color:#47856e}
  .route-list .stop-number{font-size:.85em;color:var(--p1,#286658);margin-right:.45rem}
  .route-list .route-location{margin:.65rem 0}
  @media print{
    .pin-memory{display:none!important}
    .roadmap{overflow:visible}
    .roadmap svg{max-height:245mm;break-inside:avoid}
    .route-list details{break-inside:auto}
    .route-list details::details-content{content-visibility:visible;display:block}
  }
`;
