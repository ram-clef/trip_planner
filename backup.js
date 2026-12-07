async function tripBackupPDF({title, details, categories, stops, roadmaps, activities, spending, cover, coverPhoto, palette}) {
  const pageWidth = 203.2, pageHeight = 304.8;
  const doc = new window.jspdf.jsPDF({unit:"mm", format:[pageWidth,pageHeight], compress:true});
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 1500;
  const ctx = canvas.getContext("2d");
  const margin = 75, width = canvas.width - 2 * margin;
  const bottom = canvas.height - margin;
  let y = margin, page = 0;
  const pins = [], destinations = [];
  let edgePhoto;
  if (coverPhoto) {
    const photo = new Image();
    photo.src = coverPhoto;
    try { await photo.decode(); edgePhoto = photo; } catch (_) {}
  }
  function fadedEdge(top, height, footer = false) {
    if (!edgePhoto) return;
    const sourceHeight = edgePhoto.naturalWidth * height / canvas.width;
    const sourceWidth = Math.min(edgePhoto.naturalWidth, edgePhoto.naturalHeight * canvas.width / height);
    const croppedHeight = Math.min(sourceHeight, edgePhoto.naturalHeight);
    ctx.save();
    ctx.globalAlpha = .32;
    ctx.drawImage(edgePhoto, (edgePhoto.naturalWidth-sourceWidth)/2,
      (edgePhoto.naturalHeight-croppedHeight)*(footer ? .78 : .25),
      sourceWidth,croppedHeight,0,top,canvas.width,height);
    ctx.restore();
    const fade = footer ? ctx.createLinearGradient(0,top+height,0,top) :
      ctx.createLinearGradient(0,top,0,top+height);
    fade.addColorStop(0,palette.paper+"00");
    fade.addColorStop(.30,palette.paper+"00");
    fade.addColorStop(1,palette.paper);
    ctx.fillStyle = fade;
    ctx.fillRect(0,top,canvas.width,height);
  }
  function clearPage() {
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    fadedEdge(0,220);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 0, canvas.width, 12);
    y = margin;
  }
  function appendPage() {
    if (page++) doc.addPage();
    fadedEdge(bottom + 4, canvas.height - bottom - 4, true);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(margin, bottom + 18, width, 2);
    ctx.font = "18px system-ui,sans-serif";
    ctx.fillText("TrailMate", margin, bottom + 47);
    ctx.fillText(String(page), canvas.width - margin - 24, bottom + 47);
    doc.addImage(canvas.toDataURL("image/jpeg", .86), "JPEG", 0, 0, pageWidth, pageHeight);
  }
  function reserve(height) {
    if (y + height <= bottom) return;
    appendPage();
    clearPage();
  }
  function line(value, size = 23, bold = false, ribbon = false, color) {
    const font = `${bold ? "700" : "400"} ${size}px ${size >= 40 ? "Georgia,serif" : "system-ui,sans-serif"}`;
    const height = Math.ceil(size * 1.4);
    const draw = text => {
      reserve(height);
      ctx.font = font;
      if (ribbon) {
        ctx.fillStyle = palette.soft;
        ctx.beginPath();
        ctx.roundRect(margin - 16, y - 2, width + 32, height + 3, 10);
        ctx.fill();
        ctx.fillStyle = palette.accent;
        ctx.fillRect(margin - 16, y - 2, 5, height + 3);
      }
      ctx.fillStyle = color || (bold ? palette.accent : palette.ink);
      ctx.fillText(text, margin, y + size);
      y += height;
    };
    ctx.font = font;
    for (const paragraph of value.split(/\r?\n/)) {
      let text = "";
      for (const part of paragraph.match(/\s+|\S+/g) || []) {
        if (ctx.measureText(text + part).width <= width) { text += part; continue; }
        if (text.trim()) draw(text.trimEnd());
        text = "";
        for (const char of part.trimStart()) {
          if (ctx.measureText(text + char).width > width) { draw(text); text = ""; }
          text += char;
        }
      }
      draw(text);
    }
  }
  async function image(source, maxHeight = 465) {
    const img = new Image();
    img.src = source;
    await img.decode();
    const scale = Math.min(width / img.naturalWidth, maxHeight / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    reserve(h + 18);
    const x = margin + (width - w) / 2;
    ctx.drawImage(img, x, y, w, h);
    const box = {x,y,scale,page:page + 1};
    y += h + 18;
    return box;
  }
  async function illustration(svg, maxHeight) {
    const url = URL.createObjectURL(new Blob([svg], {type:"image/svg+xml;charset=utf-8"}));
    try { return await image(url, maxHeight); }
    finally { URL.revokeObjectURL(url); }
  }
  async function drawFrame(src,x,top,w,h) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw = w/scale, sh = h/scale;
    ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,x,top,w,h);
  }
  function freshPage() { appendPage(); clearPage(); }
  async function gallery(photos, compact = false) {
    for (let i=0;i<photos.length;) {
      const count = Math.min(3,photos.length-i), h = compact ? 235 : count === 1 ? 370 : 405;
      reserve(h+22);
      const large = count === 1 ? width : Math.round(width*.65);
      const frames = [[margin,y,large,h]];
      for (let j=1;j<count;j++) {
        const smallH = count===2 ? h : (h-10)/2;
        frames.push([margin+large+10,y+(j-1)*(smallH+10),width-large-10,smallH]);
      }
      for (const frame of frames) {
        ctx.fillStyle = palette.soft;
        ctx.beginPath();
        ctx.roundRect(frame[0]-3,frame[1]-3,frame[2]+6,frame[3]+6,16);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(...frame,14);
        ctx.clip();
        try { await drawFrame(photos[i],...frame); }
        catch (_) {
          ctx.fillStyle = palette.soft; ctx.fillRect(...frame);
          ctx.fillStyle = palette.ink; ctx.font = "18px sans-serif";
          ctx.fillText("Photo unavailable",frame[0]+8,frame[1]+28);
        }
        finally { ctx.restore(); }
        i++;
      }
      y += h+22;
    }
  }
  async function brochureCover() {
    const photos = stops.flatMap(s=>s.photos);
    const banner = URL.createObjectURL(new Blob([cover],{type:"image/svg+xml;charset=utf-8"}));
    const heroH = 930;
    try {
      try { await drawFrame(coverPhoto || banner,0,0,canvas.width,heroH); }
      catch (_) { await drawFrame(banner,0,0,canvas.width,heroH); }
    } finally { URL.revokeObjectURL(banner); }
    const shade = ctx.createLinearGradient(0,0,0,heroH);
    shade.addColorStop(0,"#081e24a8"); shade.addColorStop(.5,"#10272c22"); shade.addColorStop(1,"#06191ded");
    ctx.fillStyle = shade; ctx.fillRect(0,0,canvas.width,heroH);
    if (photos.length) { y = 170; await gallery(photos.slice(0,3),true); }
    ctx.fillStyle = "#fff"; ctx.font = "bold 32px Georgia,serif";
    ctx.fillText("TrailMate",margin,95);
    ctx.fillStyle = palette.soft;
    ctx.fillRect(margin,120,70,4);
    ctx.fillStyle = "#fff";
    const words = title.trim().split(/\s+/);
    let size = 92, lines;
    do {
      ctx.font = `italic bold ${size}px Georgia,serif`;
      lines = [""];
      for (const word of words) {
        const last = lines.length - 1, next = [lines[last],word].filter(Boolean).join(" ");
        if (lines[last] && ctx.measureText(next).width>width) lines.push(word);
        else lines[last] = next;
      }
      if (lines.length*size <= 300) break;
      size -= 6;
    } while (size>38);
    lines.forEach((text,i)=>ctx.fillText(text,margin,heroH-70-(lines.length-i-1)*size,width));
    y = heroH+54;
    const endpoints = stops.filter(s=>s.kind).map(s=>s.place);
    if (endpoints.length) line(endpoints.join("  →  "),38,true);
    const date = details.find(([label])=>label === "Dates")?.[1];
    if (date) line(date,28);
    y += 22;
    {
      const highlights = (stops.length>2 ? stops.filter(s=>!s.kind) : stops).slice(0,4);
      if (highlights.length) {
        line("Along the way",31,true);
        line(highlights.map(stop=>stop.place).join("  ·  "),25);
      }
    }
    freshPage();
  }
  function chapterHeading(label, heading) {
    line(label, 24, true);
    line(heading, 53, true, false, palette.ink);
    y = Math.max(y + 20, 256);
  }
  clearPage();
  if (stops.length) await brochureCover();
  else { await illustration(cover); line(title,48,true); }
  if (stops.length) {
    chapterHeading("THE ROUTE", "Follow the journey");
    line("Tap a numbered stop to read its story.", 22);
    y += 16;
    for (const [panel, drawing] of roadmaps.entries()) {
      const box = await illustration(drawing, 550);
      for (let i = 0; i < Math.min(6,stops.length - panel * 6); i++) {
        const {x,y} = routePinPoint(i);
        pins.push({page:box.page,x:box.x + (x - 27)*box.scale,y:box.y + (y - 27)*box.scale,size:54*box.scale});
      }
    }
    freshPage();
    let previousDate = "", chapter = 0;
    for (const [i, stop] of stops.entries()) {
      const sameDay = i > 0 && (!stop.date || stop.date === previousDate ||
        (stop.kind === "end" && !stopExperiences(stop).length && !stop.photos.length));
      if (!sameDay) {
        if (i) freshPage();
        chapter++;
        const date = stop.date ? fmt(stop.date) : "";
        chapterHeading("CHAPTER " + String(chapter).padStart(2,"0") + (date ? "  ·  " + date : ""), stop.place);
        const highlights = [stop];
        for (let j = i + 1; j < stops.length && (!stops[j].date || stops[j].date === stop.date); j++) highlights.push(stops[j]);
        if (highlights.length > 1) { line(highlights.map(s=>s.place).join("  →  "), 24); y += 22; }
        if (highlights.every(s => !s.photos.length)) {
          try { await gallery(coverPhoto ? [coverPhoto] : []); }
          catch (_) { await illustration(cover,170); }
        }
      }
      previousDate = stop.date || previousDate;
      if (sameDay) { y += 22; reserve(stop.photos.length ? 525 : 125); }
      destinations.push({pageNumber:page + 1,top:sameDay ? y * pageHeight / canvas.height : 0});
      if (sameDay) line(stop.place, 35, true, true);
      const info = [stop.kind === "start" ? "Departure" : stop.kind === "end" ? "Arrival" : "", sameDay && stop.kind === "end" && stop.date ? fmt(stop.date) : "", stop.time, stop.location,
        routeCoordinates(stop) && routePoint(stop)].filter(Boolean);
      if (info.length) { line(info.join("  ·  "),21,true); y += 12; }
      await gallery(stop.photos);
      const experiences = stopExperiences(stop);
      if (experiences.length) {
        experiences.forEach((entry,index)=>{
          if (experiences.length > 1) { reserve(88); line("Experience " + (index + 1),22,true); }
          line(entry,28,false); y += 16;
        });
      }
      else if (!stop.photos.length && !stop.kind) { line("Itinerary stop",23); }
    }
    if (details.some(([,value])=>value) || categories || activities || spending) {
      if (y > 450) freshPage();
      else y += 30;
      chapterHeading("TRIP COMPANION", "The practical details");
    }
  }
  const extraDetails = details.filter(([label,value])=>value && !(stops.length && label === "Dates"));
  if (extraDetails.length) {
    y += 20; reserve(150); line("Trip details",32,true);
    for (const [label,value] of extraDetails) line(`${label}: ${value}`);
  }
  y += 24;
  if (categories) line("Packing checklist", 32, true);
  if (categories && !categories.length) line("No categories yet.");
  for (const category of categories || []) {
    y += 12;
    line(category.label, 28, true);
    if (!category.items.length) line("No items.");
    for (const item of category.items) line(`${item.done ? "Completed" : "Pending"} · ${item.name} · Qty ${item.qty}`);
  }
  if (activities) {
    y += 24;
    line("Things to do", 32, true);
    if (!activities.length) line("No activities yet.");
    for (const activity of activities) {
      y += 12;
      line(`${activity.done ? "Completed" : "To do"} · ${activity.title}`, 27, true, true);
      if (activity.place) line(activity.place, 22, true);
      if (activity.description) line(activity.description);
      for (const href of activity.links) line(href, 19);
    }
  }
  if (spending) {
    y += 24;
    line("Trip spending", 32, true);
    line(spending.summary);
    for (const [label,amount] of spending.rows) line(`${label} · ${amount}`);
  }
  appendPage();
  pins.forEach((pin,i) => {
    doc.setPage(pin.page);
    doc.link(pin.x * pageWidth / canvas.width, pin.y * pageHeight / canvas.height,
      pin.size * pageWidth / canvas.width, pin.size * pageHeight / canvas.height, destinations[i]);
  });
  return doc.output("arraybuffer");
}
