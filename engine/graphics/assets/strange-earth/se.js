/* Strange Earth kit: explorer's field journal overlays for real-place documentaries.
   Used ONLY by the Strange Earth channel (@StrangeEarth99). Sits on top of the shot engine in ../explainer/kit.js (KIT.scene).
   Every function returns an HTML string for a KIT.scene item ({ html, x, y, w, at, anim, ... }) or a shot `over`.
   Fonts (load in the scene <head>): Bebas Neue (titles, numbers), DM Sans (text), DM Mono (coordinates, data).
   Look: dark soil, moss green, sulphur yellow, lava orange, parchment. Never DOC / Impact / Last Light / Real Vice cards.

   SE.pin(name, sub, coords, o)   location pin tag (name + country + coordinates)  → anim "left"
   SE.num(big, unit, o)           sulphur count-up number; wrap digits in <span class="num"> and pass count:{to}
   SE.note(text, o)               field-note caption (o.w, o.size, o.color = accent)
   SE.chapter(n, title)           "FIELD NOTE 03" + title, top-left
   SE.credit(text)                small photo credit, top-left (DM Mono)
   SE.recon(text)                 "AI RECONSTRUCTION" disclosure tag for AI stills (top-right)
   SE.globe(o)                    full-frame globe (shot.over): o.lon0, o.lat0, o.pins = [{lon, lat, label, big}]
   SE.zoomTo(o)                   cam pair that zooms the globe into its centre: [{scale:1},{scale:o.to}]
   SE.kivuMap(o)                  own parchment map of Lake Kivu (shot.over): o.hi = [ids], o.lava, o.dyke, o.plants
   SE.paper(o)                    plain parchment page (shot.over) for diagrams / numbers
   SE.soil(o)                     dark soil page with faint contour lines (shot.over) for big numbers
   SE.layers(o)                   parchment cut-away of the lake's layers (shot.over); o.focus = "top"|"deep"|"all"
   SE.erupt(step)                 one panel (1..4) of the "how a lake explodes" sequence (item, 420 wide)
   SE.extract(o)                  parchment cut-away of a gas extraction barge (shot.over)
   SE.returnWater(o)              two mini cut-aways: degassed water returned deep vs too high (shot.over)
   SE.core(o)                     sediment core drawing with dark bands (item, ~360 wide)
   SE.timeline(items, o)          horizontal timeline on parchment: [[label, text], ...], o.hi
   SE.badge(o)                    gold STRANGE EARTH plaque (logo / outro / thumbnails)
   SE.emblem(o)                   cracked-globe emblem from the channel avatar (outro, logo)
   SE.gradeCSS(id)                CSS for the scene root: warm grain + soft vignette
*/
(function () {
  const C = { soil: "#14110c", soil2: "#1f1a12", moss: "#2f4a2a", moss2: "#4f7444", sulphur: "#ffc928", lava: "#ff6a1a", parch: "#f3e9d2", parch2: "#e6d6b2", ink: "#3a2c1a", water: "#5f8a8b", deep: "#2c4b52" };
  const B = "font-family:'Bebas Neue',Impact,sans-serif;", S = "font-family:'DM Sans',Arial,sans-serif;", M = "font-family:'DM Mono',monospace;";
  const SE = { C };
  let uidN = 0; const uid = (p) => p + "_" + (++uidN); // unique SVG ids: several drawings can share one scene
  const pinIcon = (s = 54, c = C.sulphur) => `<svg width="${s}" height="${s * 1.3}" viewBox="0 0 40 52"><path d="M20 2 C10 2 3 9.5 3 19 C3 31 20 50 20 50 C20 50 37 31 37 19 C37 9.5 30 2 20 2Z" fill="${c}" stroke="${C.soil}" stroke-width="2.5"/><circle cx="20" cy="19" r="6.5" fill="${C.soil}"/></svg>`;
  const paperTex = (id = "pp") => `<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .35  0 0 0 0 .2  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
  const paperBg = (id0) => { const id = uid(id0); return `<defs>${paperTex(id)}<radialGradient id="${id}v" cx="50%" cy="50%" r="75%"><stop offset="70%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a4020" stop-opacity=".22"/></radialGradient></defs>
    <rect width="1920" height="1080" fill="${C.parch}"/><rect width="1920" height="1080" fill="${C.parch}" filter="url(#${id})"/><rect width="1920" height="1080" fill="url(#${id}v)"/>`; };
  const full = (svg) => `<svg style="position:absolute;inset:0" width="1920" height="1080" viewBox="0 0 1920 1080">${svg}</svg>`;
  const t = (x, y, s, txt, o = {}) => `<text x="${x}" y="${y}" font-family="${o.f || "DM Sans"}" font-size="${s}" font-weight="${o.w || 700}" fill="${o.c || C.ink}" text-anchor="${o.a || "middle"}" ${o.ls ? `letter-spacing="${o.ls}"` : ""}>${txt}</text>`;

  // ---------------------------------------------------------------- text pieces
  SE.pin = (name, sub, coords, o = {}) => `<div style="display:flex;align-items:center;gap:20px">
      <div style="filter:drop-shadow(0 6px 10px rgba(0,0,0,.6))">${pinIcon(o.icon || 66)}</div>
      <div style="background:rgba(20,17,12,.88);border-left:6px solid ${C.sulphur};padding:14px 30px 14px 24px;box-shadow:0 10px 30px rgba(0,0,0,.45)">
        <div style="${B}font-size:${o.size || 92}px;line-height:.92;color:${C.parch};letter-spacing:.02em;white-space:nowrap">${name}</div>
        <div style="${S}font-weight:700;font-size:30px;color:${C.sulphur};letter-spacing:.14em;text-transform:uppercase;margin-top:4px;white-space:nowrap">${sub}</div>
        ${coords ? `<div style="${M}font-size:28px;color:${C.parch2};opacity:.85;margin-top:6px;white-space:nowrap">${coords}</div>` : ""}
      </div></div>`;

  SE.num = (big, unit, o = {}) => `<div style="text-align:${o.align || "center"}">
      <div style="${B}font-size:${o.size || 260}px;line-height:.9;color:${o.color || C.sulphur};text-shadow:0 6px 0 rgba(0,0,0,.35),0 0 40px rgba(255,201,40,.25);white-space:nowrap">${big}</div>
      ${unit ? `<div style="display:inline-block;${S}font-weight:700;font-size:${o.unit || 46}px;letter-spacing:.08em;text-transform:uppercase;color:${C.soil};background:${C.parch};padding:6px 22px;margin-top:14px">${unit}</div>` : ""}
      ${o.note ? `<div style="${M}font-size:28px;color:${C.parch2};opacity:.85;margin-top:14px">${o.note}</div>` : ""}</div>`;

  SE.note = (text, o = {}) => `<div style="display:inline-block;background:rgba(20,17,12,.86);border-top:4px solid ${o.color || C.sulphur};padding:14px 26px;${o.w ? `width:${o.w}px;` : "white-space:nowrap;"}box-shadow:0 8px 24px rgba(0,0,0,.4)">
      <div style="${S}font-weight:700;font-size:${o.size || 42}px;line-height:1.2;color:${C.parch}">${text}</div></div>`;

  SE.chapter = (n, title, o = {}) => `<div style="display:flex;flex-direction:column;gap:2px">
      <div style="${M}font-size:30px;letter-spacing:.2em;color:${o.ink ? C.lava : C.sulphur};${o.ink ? "" : "text-shadow:0 2px 6px rgba(0,0,0,.8)"}">FIELD NOTE ${String(n).padStart(2, "0")}</div>
      <div style="${B}font-size:96px;line-height:.95;color:${o.ink ? C.ink : C.parch};${o.ink ? "" : "text-shadow:0 4px 14px rgba(0,0,0,.8);"}white-space:nowrap">${title}</div>
      <div style="width:220px;height:5px;background:${o.ink ? C.lava : C.sulphur};margin-top:6px"></div></div>`;

  SE.credit = (text) => `<div style="${M}font-size:22px;color:${C.parch};opacity:.78;text-shadow:0 1px 4px #000;white-space:nowrap">${text}</div>`;
  SE.recon = (text) => `<div style="${M}font-size:24px;letter-spacing:.12em;color:${C.soil};background:${C.parch};opacity:.92;padding:4px 14px;white-space:nowrap">${text || "AI RECONSTRUCTION"}</div>`;

  // ---------------------------------------------------------------- globe
  const ortho = (lon, lat, lon0, lat0, R, cx, cy) => {
    const r = Math.PI / 180, l = lon * r, p = lat * r, l0 = lon0 * r, p0 = lat0 * r;
    const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
    const x = R * Math.cos(p) * Math.sin(l - l0);
    const y = R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0));
    return [cx + x, cy - y, cosc];
  };
  const AFRICA = [[-5.9,35.8],[-1,35.1],[3,36.8],[10,37.2],[11,33.5],[15,32.3],[20,31],[25,31.7],[32,31.2],[34.2,31.3],[32.5,29.9],[35,24],[37.2,21],[38.5,18],[39.5,15.5],[43.2,12.5],[44,10.5],[51.2,11.8],[51,10.4],[49,6],[46,2],[42,-1],[40,-3],[39.2,-6.5],[40,-10.5],[40.6,-15],[36.5,-18.8],[35.3,-22],[32.9,-26],[30.9,-29.9],[27.9,-33],[25.6,-34],[20,-34.8],[18.4,-34],[17.9,-31],[15.2,-26.7],[14.5,-22.9],[11.8,-17.3],[13.4,-12.5],[12.2,-6],[9.3,-1],[9.6,3.8],[8.5,4.5],[6,4.3],[3.4,6.4],[1.2,6.1],[-2,4.8],[-7.5,4.4],[-11.5,6.9],[-13.3,9.5],[-15.4,11.8],[-17.4,14.7],[-16.3,19.5],[-17,21],[-15,26],[-13,28],[-9.8,30.6],[-8.5,33.3]];
  const MADAGASCAR = [[49.3,-12],[50.4,-15.5],[49.5,-17],[47.1,-24.9],[45.1,-25.4],[43.7,-23],[44,-20],[44.3,-16.2],[46.3,-15.7],[48,-13.5]];
  const EURASIA = [[-9.5,37],[-0.5,38.5],[3,42.5],[10,44],[15.7,38],[18.5,40],[13.5,45.5],[19.5,41.8],[22.5,36.5],[26.4,40.5],[36,36.8],[35.5,33.5],[34.9,31.6],[34.9,29.5],[36.5,28],[39,22],[41.5,17],[43.3,12.7],[45,13],[52,15.6],[55.5,17.8],[59.8,22.5],[56.3,26.3],[51.5,24.5],[50.1,26.6],[48,29.9],[50.5,30],[57,25.7],[61.5,25.2],[66.5,25.4],[72.8,21],[77,8.1],[80.2,13],[80,16],[87,21.5],[92,22],[95,16],[98,8],[100,4],[104,1.5],[110,20],[110,62],[-9.5,62],[-9.5,44]];
  const GREAT_LAKES = [ // Victoria, Tanganyika, Malawi (rough), Kivu
    [[31.8,-0.3],[33.9,0.1],[34.1,-1],[33.5,-2.5],[32,-2.7],[31.6,-1.5]],
    [[29.2,-3.4],[29.6,-4.6],[30.1,-6.2],[30.6,-7.6],[31.2,-8.7],[30.6,-8.6],[29.9,-7],[29.3,-5.9],[29.1,-4.4]],
    [[34.3,-9.6],[34.9,-11.5],[34.7,-13.6],[35.3,-14.4],[34.5,-13.8],[34.1,-11.5]],
    [[29.15,-1.67],[29.3,-1.75],[29.33,-2.05],[29.1,-2.4],[28.86,-2.5],[28.88,-2.2],[29,-1.85]],
  ];
  SE.globe = (o = {}) => {
    const gid = uid("g"); const lon0 = o.lon0 ?? 29.2, lat0 = o.lat0 ?? -1.9, R = o.R || 430, cx = 960, cy = 540;
    const P = (pts) => "M" + pts.map(([lo, la]) => ortho(lo, la, lon0, lat0, R, cx, cy).slice(0, 2).map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";
    let grat = "";
    for (let lo = -180; lo < 180; lo += 15) { const pts = []; for (let la = -90; la <= 90; la += 5) { const q = ortho(lo, la, lon0, lat0, R, cx, cy); if (q[2] > 0) pts.push(q); } if (pts.length > 1) grat += `<path d="M${pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L")}" fill="none" stroke="${C.parch}" stroke-opacity=".12" stroke-width="1.2"/>`; }
    for (let la = -75; la <= 75; la += 15) { const pts = []; for (let lo = -180; lo <= 180; lo += 4) { const q = ortho(lo, la, lon0, lat0, R, cx, cy); if (q[2] > 0) pts.push(q); } if (pts.length > 1) grat += `<path d="M${pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L")}" fill="none" stroke="${C.parch}" stroke-opacity=".12" stroke-width="1.2"/>`; }
    let stars = ""; let sd = 11; const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 140; i++) { const x = rnd() * 1920, y = rnd() * 1080; if (Math.hypot(x - cx, y - cy) > R + 30) stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(rnd() * 1.6 + .4).toFixed(1)}" fill="${C.parch}" opacity="${(rnd() * .6 + .2).toFixed(2)}"/>`; }
    const pins = (o.pins || []).map((p) => {
      const [x, y] = ortho(p.lon, p.lat, lon0, lat0, R, cx, cy);
      const s = p.big ? 1 : .7;
      return `<circle cx="${x}" cy="${y}" r="${26 * s}" fill="none" stroke="${C.sulphur}" stroke-width="3" opacity=".55"/><circle cx="${x}" cy="${y}" r="${44 * s}" fill="none" stroke="${C.sulphur}" stroke-width="2" opacity=".25"/>
        <circle cx="${x}" cy="${y}" r="${9 * s}" fill="${C.sulphur}" stroke="${C.soil}" stroke-width="3"/>
        ${p.label ? `<text x="${x + (p.dx ?? 34)}" y="${y + (p.dy ?? 10)}" font-family="DM Mono" font-size="${p.size || 26}" fill="${C.parch}" text-anchor="${p.anchor || "start"}" style="paint-order:stroke" stroke="${C.soil}" stroke-width="6">${p.label}</text>` : ""}`;
    }).join("");
    return full(`<defs><radialGradient id="${gid}gOcean" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#2d5a63"/><stop offset="70%" stop-color="#16323a"/><stop offset="100%" stop-color="#0b1a1f"/></radialGradient>
        <radialGradient id="${gid}gShade" cx="38%" cy="32%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".6"/></radialGradient>
        <radialGradient id="${gid}gHalo" cx="50%" cy="50%" r="50%"><stop offset="86%" stop-color="${C.sulphur}" stop-opacity=".22"/><stop offset="100%" stop-color="${C.sulphur}" stop-opacity="0"/></radialGradient>
        <clipPath id="${gid}gClip"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
      <rect width="1920" height="1080" fill="${C.soil}"/>${stars}
      <circle cx="${cx}" cy="${cy}" r="${R + 46}" fill="url(#${gid}gHalo)"/>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${gid}gOcean)"/>
      <g clip-path="url(#${gid}gClip)">${grat}
        <path d="${P(EURASIA)}" fill="${C.moss}" stroke="${C.moss2}" stroke-width="1.5"/>
        <path d="${P(AFRICA)}" fill="#3e5e35" stroke="#7d9a5c" stroke-width="2"/>
        <path d="${P(MADAGASCAR)}" fill="#3e5e35" stroke="#7d9a5c" stroke-width="1.5"/>
        ${GREAT_LAKES.map((l) => `<path d="${P(l)}" fill="#2d5a63" stroke="#8fb3ad" stroke-width="1"/>`).join("")}
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${gid}gShade)"/></g>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.sulphur}" stroke-opacity=".5" stroke-width="2"/>
      ${pins}`);
  };
  SE.zoomTo = (o = {}) => [{ scale: o.from || 1 }, { scale: o.to || 3.2 }];

  // ---------------------------------------------------------------- Lake Kivu map (own drawing)
  const KX = (lon) => 960 + (lon - 29.1) * 900, KY = (lat) => 540 - (lat + 2.0) * 900;
  const KP = (pts) => "M" + pts.map(([lo, la]) => KX(lo).toFixed(1) + " " + KY(la).toFixed(1)).join("L") + "Z";
  const KIVU = [[29.12,-1.66],[29.2,-1.665],[29.27,-1.69],[29.31,-1.75],[29.33,-1.84],[29.3,-1.93],[29.34,-2.01],[29.36,-2.08],[29.31,-2.17],[29.27,-2.27],[29.17,-2.36],[29.05,-2.43],[28.96,-2.49],[28.87,-2.5],[28.84,-2.43],[28.87,-2.33],[28.83,-2.22],[28.86,-2.1],[28.91,-1.99],[28.95,-1.88],[29.0,-1.79],[29.06,-1.72]];
  const IDJWI = [[29.08,-1.96],[29.12,-2.04],[29.11,-2.13],[29.06,-2.23],[29.01,-2.2],[28.99,-2.11],[29.03,-2.02]];
  const PLACES = {
    goma: { lon: 29.22, lat: -1.68, label: "GOMA", sub: "DR CONGO", a: "end", dx: -22, dy: -18 },
    gisenyi: { lon: 29.26, lat: -1.70, label: "GISENYI", sub: "RWANDA", a: "start", dx: 22, dy: -18 },
    bukavu: { lon: 28.86, lat: -2.5, label: "BUKAVU", sub: "DR CONGO", a: "end", dx: -22, dy: 10 },
    kibuye: { lon: 29.35, lat: -2.06, label: "KIBUYE", sub: "RWANDA", a: "start", dx: 22, dy: 10 },
    idjwi: { lon: 29.06, lat: -2.1, label: "IDJWI", sub: "ISLAND", a: "middle", dx: 0, dy: 8, noPin: true },
    nyiragongo: { lon: 29.25, lat: -1.52, label: "NYIRAGONGO", sub: "VOLCANO", a: "start", dx: 44, dy: 8, volcano: true },
  };
  SE.kivuMap = (o = {}) => {
    const hi = o.hi || Object.keys(PLACES);
    const places = Object.entries(PLACES).filter(([k]) => hi.includes(k)).map(([k, p]) => {
      const x = KX(p.lon), y = KY(p.lat);
      const mark = p.volcano ? `<path d="M${x - 34} ${y + 22} L${x} ${y - 26} L${x + 34} ${y + 22}Z" fill="${C.lava}" stroke="${C.ink}" stroke-width="3"/><path d="M${x - 9} ${y - 14} L${x} ${y - 26} L${x + 9} ${y - 14}" fill="none" stroke="${C.sulphur}" stroke-width="4"/>`
        : p.noPin ? "" : `<circle cx="${x}" cy="${y}" r="13" fill="${C.sulphur}" stroke="${C.ink}" stroke-width="4"/>`;
      return mark + t(x + p.dx, y + p.dy, 46, p.label, { a: p.a, f: "Bebas Neue", w: 400, ls: 2 }) + t(x + p.dx, y + p.dy + 30, 22, p.sub, { a: p.a, f: "DM Mono", w: 500, c: "#6b5434" });
    }).join("");
    const border = `<path d="M${KX(29.24)} ${KY(-1.4)} L${KX(29.24)} ${KY(-1.69)} L${KX(29.15)} ${KY(-1.8)} L${KX(29.15)} ${KY(-2.0)} L${KX(29.2)} ${KY(-2.2)} L${KX(29.05)} ${KY(-2.4)} L${KX(28.92)} ${KY(-2.48)} L${KX(28.9)} ${KY(-2.62)}" fill="none" stroke="${C.ink}" stroke-width="3" stroke-dasharray="14 10" opacity=".55"/>`;
    const lava = o.lava ? `<path class="drawme" pathLength="1" d="M${KX(29.25)} ${KY(-1.55)} C${KX(29.24)} ${KY(-1.6)} ${KX(29.23)} ${KY(-1.64)} ${KX(29.225)} ${KY(-1.675)}" fill="none" stroke="${C.lava}" stroke-width="16" stroke-linecap="round" opacity=".9"/><path class="drawme" pathLength="1" d="M${KX(29.24)} ${KY(-1.56)} C${KX(29.21)} ${KY(-1.6)} ${KX(29.2)} ${KY(-1.64)} ${KX(29.19)} ${KY(-1.672)}" fill="none" stroke="${C.lava}" stroke-width="12" stroke-linecap="round" opacity=".8"/>` : "";
    const dyke = o.dyke ? `<path class="drawme" pathLength="1" d="M${KX(29.25)} ${KY(-1.55)} L${KX(29.235)} ${KY(-1.63)} L${KX(29.225)} ${KY(-1.7)} L${KX(29.21)} ${KY(-1.79)}" fill="none" stroke="${C.lava}" stroke-width="9" stroke-dasharray="4 18" stroke-linecap="round"/>${t(KX(29.21) + 30, KY(-1.79) + 10, 26, "MAGMA, 2021 (UNDERGROUND)", { a: "start", f: "DM Mono", w: 500, c: "#b23d0a" })}` : "";
    const plants = o.plants ? [[29.33, -2.07, "KIVUWATT"], [29.27, -1.73, "SHEMA POWER"]].map(([lo, la, n]) => `<rect x="${KX(lo) - 56}" y="${KY(la) - 14}" width="28" height="28" fill="${C.moss}" stroke="${C.ink}" stroke-width="3" transform="rotate(45 ${KX(lo) - 42} ${KY(la)})"/>${t(KX(lo) - 42, KY(la) + 46, 24, n, { a: "middle", f: "DM Mono", w: 500, c: C.moss })}`).join("") : "";
    return full(`${paperBg("km")}
      <g opacity=".22" stroke="${C.ink}" fill="none" stroke-width="1.2">${Array.from({ length: 9 }, (_, i) => `<path d="M${-100 + i * 40} 1080 C${300 + i * 60} ${700 - i * 30} ${200 + i * 50} ${300 - i * 20} ${600 + i * 50} -20"/>`).join("")}${Array.from({ length: 9 }, (_, i) => `<path d="M${1980 - i * 40} 1080 C${1600 - i * 60} ${760 - i * 30} ${1720 - i * 50} ${300 - i * 20} ${1320 - i * 50} -20"/>`).join("")}</g>
      <path d="${KP(KIVU)}" fill="#7ea5a3" stroke="${C.ink}" stroke-width="4"/>
      <path d="${KP(KIVU)}" fill="none" stroke="#a9c7c2" stroke-width="16" opacity=".35" transform="translate(0,0)"/>
      <path d="${KP(IDJWI)}" fill="#c8b98f" stroke="${C.ink}" stroke-width="3"/>
      ${border}${t(KX(28.78), KY(-1.86), 40, "DR CONGO", { f: "DM Mono", w: 500, c: "#6b5434", ls: 8 })}${t(KX(29.48), KY(-2.3), 40, "RWANDA", { f: "DM Mono", w: 500, c: "#6b5434", ls: 8 })}
      ${t(KX(29.1), KY(-2.3), 34, "LAKE KIVU", { f: "DM Mono", w: 500, c: "#24474c", ls: 10 })}
      ${lava}${dyke}${plants}${places}
      <g transform="translate(1720 130)"><circle r="54" fill="none" stroke="${C.ink}" stroke-width="2"/><path d="M0 -70 L12 0 L0 70 L-12 0Z" fill="${C.ink}"/><path d="M0 -70 L12 0 L-12 0Z" fill="${C.lava}"/>${t(0, -82, 30, "N", { f: "Bebas Neue", w: 400 })}</g>
      <g transform="translate(130 1000)"><path d="M0 0 H180" stroke="${C.ink}" stroke-width="5"/><path d="M0 -12 V12 M90 -8 V8 M180 -12 V12" stroke="${C.ink}" stroke-width="4"/>${t(90, -22, 24, "10 MILES", { f: "DM Mono", w: 500 })}</g>`);
  };

  // ---------------------------------------------------------------- pages
  SE.paper = () => full(paperBg("pg"));
  SE.soil = (o = {}) => { const sg = uid("soilG");
    let lines = ""; for (let i = 0; i < 14; i++) lines += `<ellipse cx="${o.cx || 1500}" cy="${o.cy || 820}" rx="${120 + i * 95}" ry="${70 + i * 58}" fill="none" stroke="${C.sulphur}" stroke-opacity="${(.09 - i * .005).toFixed(3)}" stroke-width="2" transform="rotate(-12 ${o.cx || 1500} ${o.cy || 820})"/>`;
    return full(`<defs><radialGradient id="${sg}" cx="50%" cy="45%" r="75%"><stop offset="0%" stop-color="#2a2318"/><stop offset="100%" stop-color="${C.soil}"/></radialGradient></defs><rect width="1920" height="1080" fill="url(#${sg})"/>${lines}`);
  };

  // ---------------------------------------------------------------- cut-away: the lake's layers
  SE.layers = (o = {}) => {
    const top = 300, bot = 960, x0 = 160, x1 = 1460;
    const y = (ft) => top + (ft / 1575) * (bot - top);
    let bubbles = ""; let sd = 5; const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 160; i++) { const bx = x0 + 60 + rnd() * (x1 - x0 - 120), by = y(330) + rnd() * (y(1500) - y(330)); bubbles += `<circle cx="${bx.toFixed(0)}" cy="${by.toFixed(0)}" r="${(2 + rnd() * 5).toFixed(1)}" fill="none" stroke="${C.ink}" stroke-opacity=".45" stroke-width="1.6"/>`; }
    const lw = uid("lyW"); const dim = (k) => o.focus && o.focus !== "all" && o.focus !== k ? 'opacity=".35"' : "";
    return full(`${paperBg("ly")}
      <defs><linearGradient id="${lw}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9cc0bb"/><stop offset="22%" stop-color="#7ea5a3"/><stop offset="35%" stop-color="#5f8a8b"/><stop offset="100%" stop-color="#2c4b52"/></linearGradient></defs>
      ${t(960, 120, 64, "LAKE KIVU · CROSS-SECTION", { f: "Bebas Neue", w: 400, ls: 4 })}${t(960, 166, 26, "simplified, not to scale sideways", { f: "DM Mono", w: 400, c: "#6b5434" })}
      <path d="M${x0 - 120} ${top - 40} L${x0} ${top} L${x1} ${top} L${x1 + 140} ${top - 60} L${x1 + 140} 1040 L${x0 - 120} 1040Z" fill="#8a6d45"/>
      <path d="M${x0} ${top} C${x0 + 60} ${bot - 40} ${x0 + 200} ${bot} ${(x0 + x1) / 2} ${bot} C${x1 - 200} ${bot} ${x1 - 60} ${bot - 40} ${x1} ${top}Z" fill="url(#${lw})" stroke="${C.ink}" stroke-width="4"/>
      <g ${dim("top")}><path d="M${x0 + 4} ${y(200)} H${x1 - 4}" stroke="${C.parch}" stroke-width="4" stroke-dasharray="18 10"/>
        ${[0, 1, 2].map((i) => `<path d="M${420 + i * 300} ${y(90)} c40 -40 90 -40 120 0 c-30 40 -80 40 -120 0" fill="none" stroke="${C.parch}" stroke-width="3"/><path d="M${535 + i * 300} ${y(90) - 8} l14 8 l-14 8" fill="none" stroke="${C.parch}" stroke-width="3"/>`).join("")}</g>
      <g ${dim("deep")}>${bubbles}
        ${[260, 330, 420, 600].map((ft, i) => `<path d="M${x0 + 30 + i * 10} ${y(ft)} H${x1 - 30 - i * 10}" stroke="${C.parch}" stroke-opacity=".35" stroke-width="2"/>`).join("")}
        ${[560, 900, 1180].map((bx) => `<path class="drawme" pathLength="1" d="M${bx} 1040 C${bx + 20} 1000 ${bx - 20} ${bot + 10} ${bx} ${bot - 50}" fill="none" stroke="${C.lava}" stroke-width="7" stroke-linecap="round"/><path d="M${bx - 14} ${bot - 36} L${bx} ${bot - 58} L${bx + 14} ${bot - 36}" fill="none" stroke="${C.lava}" stroke-width="6"/>`).join("")}</g>
      <g font-family="DM Mono" font-size="24" fill="${C.ink}">
        <path d="M${x1 + 30} ${top} V${bot}" stroke="${C.ink}" stroke-width="3"/>
        ${[[0, "0 FT"], [200, "~200 FT"], [850, "~850 FT"], [1575, "1,575 FT"]].map(([ft, l]) => `<path d="M${x1 + 18} ${y(ft)} H${x1 + 42}" stroke="${C.ink}" stroke-width="3"/><text x="${x1 + 56}" y="${y(ft) + 8}">${l}</text>`).join("")}
      </g>`);
  };

  // ---------------------------------------------------------------- "how a lake explodes" panels
  SE.erupt = (step) => {
    const W = 420, H = 440, sY = 150;
    const water = `<path d="M30 ${sY} H390 V400 Q210 430 30 400Z" fill="#5f8a8b" stroke="${C.ink}" stroke-width="3"/><path d="M30 ${sY + 120} H390 V400 Q210 430 30 400Z" fill="#2c4b52"/>`;
    const dots = (x, y0, y1, n, s = 1) => Array.from({ length: n }, (_, i) => `<circle cx="${x + Math.sin(i * 2.3) * 40 * s}" cy="${y0 + (i / n) * (y1 - y0)}" r="${3 + (i % 3) * 2}" fill="${C.parch}" stroke="${C.ink}" stroke-width="1.4"/>`).join("");
    const art = {
      1: `${water}<path d="M372 ${sY - 18} L392 ${sY} L392 300" fill="#8a6d45" stroke="${C.ink}" stroke-width="3"/><path d="M330 ${sY + 40} l40 -26 m-40 26 l30 10" stroke="${C.lava}" stroke-width="5" fill="none"/>${t(210, 80, 30, "SOMETHING DISTURBS", { f: "DM Sans" })}${t(210, 114, 30, "THE DEEP WATER", { f: "DM Sans" })}`,
      2: `${water}<path d="M210 380 V230" stroke="${C.sulphur}" stroke-width="6"/><path d="M190 250 L210 222 L230 250" fill="none" stroke="${C.sulphur}" stroke-width="6"/>${dots(210, 230, 340, 6, .5)}${t(210, 80, 30, "IT RISES, PRESSURE", { f: "DM Sans" })}${t(210, 114, 30, "DROPS, BUBBLES FORM", { f: "DM Sans" })}`,
      3: `${water}<path d="M150 ${sY} C150 60 270 60 270 ${sY}Z" fill="${C.parch}" stroke="${C.ink}" stroke-width="3"/>${dots(210, 40, 360, 22, 1)}${t(210, 26, 30, "CHAIN REACTION", { f: "DM Sans" })}`,
      4: `${water}<path d="M20 ${sY - 4} C80 ${sY - 70} 340 ${sY - 70} 400 ${sY - 4}" fill="#c9c3a4" fill-opacity=".85" stroke="${C.ink}" stroke-width="2" stroke-dasharray="8 6"/><path d="M380 ${sY - 20} L410 ${sY - 20}" stroke="${C.ink}" stroke-width="4"/><path d="M400 ${sY - 30} L414 ${sY - 20} L400 ${sY - 10}" fill="none" stroke="${C.ink}" stroke-width="4"/>${t(210, 60, 30, "HEAVY CO₂ CLOUD", { f: "DM Sans" })}${t(210, 94, 30, "ROLLS OVER THE SHORE", { f: "DM Sans" })}`,
    }[step];
    return `<div style="position:relative;width:${W}px;height:${H + 70}px;background:${C.parch};box-shadow:0 10px 30px rgba(0,0,0,.35);border:3px solid ${C.ink}">
      <div style="position:absolute;left:14px;top:8px;${B}font-size:56px;color:${C.lava}">${step}</div>
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:60px">${art}</svg></div>`;
  };

  // ---------------------------------------------------------------- extraction barge cut-away
  SE.extract = () => {
    const sY = 330;
    return full(`${paperBg("ex")}
      ${t(960, 110, 64, "HOW THE GAS IS TAKEN OUT", { f: "Bebas Neue", w: 400, ls: 4 })}
      <path d="M0 ${sY} H1500 L1920 ${sY - 90} V1080 H0Z" fill="#8a6d45"/>
      <path d="M0 ${sY} H1500 C1380 700 900 1000 0 1000Z" fill="#5f8a8b" stroke="${C.ink}" stroke-width="4"/>
      <path d="M0 ${sY + 210} H1330 C1200 780 800 1000 0 1000Z" fill="#2c4b52"/>
      <rect x="520" y="${sY - 70}" width="320" height="70" fill="${C.moss}" stroke="${C.ink}" stroke-width="4"/><rect x="600" y="${sY - 140}" width="90" height="70" fill="${C.parch2}" stroke="${C.ink}" stroke-width="4"/>
      ${t(680, sY - 160, 30, "BARGE", { f: "DM Mono", w: 500 })}
      <path class="drawme" pathLength="1" d="M620 ${sY} V900" stroke="${C.ink}" stroke-width="22" fill="none"/>
      <path d="M620 900 V${sY}" stroke="${C.sulphur}" stroke-width="10" stroke-dasharray="16 14" fill="none"/>
      ${t(560, 910, 26, "~1,150 FT: GAS-RICH WATER IN", { a: "end", f: "DM Mono", w: 500, c: C.parch })}
      <path class="drawme" pathLength="1" d="M760 ${sY} V720" stroke="${C.ink}" stroke-width="16" fill="none"/>
      ${t(800, 730, 26, "DEGASSED WATER RETURNED DEEP", { a: "start", f: "DM Mono", w: 500, c: C.parch })}
      <path class="drawme" pathLength="1" d="M840 ${sY - 40} C1100 ${sY - 60} 1300 ${sY - 70} 1580 ${sY - 120}" stroke="${C.sulphur}" stroke-width="10" fill="none" stroke-dasharray="20 12"/>
      ${t(1200, sY - 100, 28, "METHANE", { f: "DM Mono", w: 500 })}
      <rect x="1580" y="${sY - 230}" width="190" height="130" fill="${C.parch2}" stroke="${C.ink}" stroke-width="4"/><rect x="1720" y="${sY - 320}" width="30" height="90" fill="${C.parch2}" stroke="${C.ink}" stroke-width="4"/>
      ${t(1675, sY - 250, 30, "POWER PLANT", { f: "DM Mono", w: 500 })}
      <path d="M1680 ${sY - 330} l30 -60 l-14 0 l22 -50" fill="none" stroke="${C.lava}" stroke-width="6"/>
      ${Array.from({ length: 10 }, (_, i) => `<circle cx="${620 + Math.sin(i) * 8}" cy="${860 - i * 52}" r="${4 + (i % 3) * 2}" fill="${C.parch}" stroke="${C.ink}" stroke-width="1.5"/>`).join("")}`);
  };

  SE.returnWater = () => {
    const mini = (ox, ok) => `<g transform="translate(${ox} 250)">
      <path d="M0 0 H700 V560 Q350 620 0 560Z" fill="#2c4b52" stroke="${C.ink}" stroke-width="4"/><path d="M0 0 H700 V150 H0Z" fill="#7ea5a3"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M10 ${180 + i * 70} H690" stroke="${C.parch}" stroke-opacity="${ok ? .5 : .5 - i * .12}" stroke-width="3" ${ok ? "" : 'stroke-dasharray="30 26"'}/>`).join("")}
      <path d="M350 0 V${ok ? 470 : 190}" stroke="${C.ink}" stroke-width="16"/><path d="M330 ${ok ? 450 : 170} L350 ${ok ? 490 : 210} L370 ${ok ? 450 : 170}" fill="${C.ink}"/>
      ${ok ? "" : [0, 1, 2].map((i) => `<path d="M${200 + i * 160} 330 c30 -40 70 -40 90 0 c-20 40 -60 40 -90 0" fill="none" stroke="${C.lava}" stroke-width="4"/>`).join("")}
      ${t(350, -40, 46, ok ? "RETURNED DEEP" : "RETURNED TOO HIGH", { f: "Bebas Neue", w: 400, ls: 3, c: ok ? C.moss : "#b23d0a" })}
      ${t(350, 680, 30, ok ? "layers stay sealed" : "layers slowly weaken", { f: "DM Sans", w: 700 })}</g>`;
    return full(`${paperBg("rw")}${mini(180, true)}${mini(1040, false)}`);
  };

  // ---------------------------------------------------------------- sediment core
  SE.core = (o = {}) => {
    const bands = o.bands || [80, 150, 210, 300, 360, 430, 520, 590, 660];
    return `<svg width="360" height="860" viewBox="0 0 360 860"><rect x="110" y="20" width="140" height="820" rx="20" fill="#b69a6a" stroke="${C.ink}" stroke-width="5"/>
      ${Array.from({ length: 60 }, (_, i) => `<path d="M114 ${30 + i * 13.5} H246" stroke="${C.ink}" stroke-opacity=".12" stroke-width="2"/>`).join("")}
      ${bands.map((b, i) => `<rect x="114" y="${b}" width="132" height="${10 + (i % 3) * 5}" fill="#4a3620"/>`).join("")}
      <text x="300" y="50" font-family="DM Mono" font-size="22" fill="${C.ink}" text-anchor="middle" transform="rotate(90 300 50)">TODAY</text>
      <text x="60" y="800" font-family="DM Mono" font-size="22" fill="${C.ink}" text-anchor="middle" transform="rotate(-90 60 800)">OLDER</text></svg>`;
  };

  SE.timeline = (items, o = {}) => {
    const w = o.w || 1500, n = items.length, step = w / (n - 1 || 1);
    return `<div style="position:relative;width:${w}px;height:260px">
      <div style="position:absolute;left:0;right:0;top:110px;height:6px;background:${C.ink}"></div>
      ${items.map(([l, txt], i) => `<div style="position:absolute;left:${i * step - 130}px;top:0;width:260px;text-align:center">
        <div style="${B}font-size:60px;line-height:1;color:${i === o.hi ? C.lava : C.ink}">${l}</div>
        <div style="margin:18px auto 0;width:${i === o.hi ? 34 : 24}px;height:${i === o.hi ? 34 : 24}px;border-radius:50%;background:${i === o.hi ? C.lava : C.sulphur};border:4px solid ${C.ink};${i === o.hi ? "margin-top:13px;" : ""}"></div>
        <div style="${S}font-weight:700;font-size:28px;line-height:1.2;color:${C.ink};margin-top:16px">${txt}</div></div>`).join("")}</div>`;
  };

  // ---------------------------------------------------------------- brand
  SE.badge = (o = {}) => {
    const s = o.size || 1;
    return `<div style="display:inline-block;padding:${8 * s}px;background:linear-gradient(160deg,#f7d98a,#c9952f 45%,#8a5d14 70%,#e7bb59);border-radius:${10 * s}px;box-shadow:0 ${6 * s}px ${18 * s}px rgba(0,0,0,.55)">
      <div style="background:linear-gradient(180deg,#3a2a12,#1c1408);border-radius:${6 * s}px;padding:${10 * s}px ${22 * s}px ${6 * s}px;border:${2 * s}px solid #f3cf72;text-align:center">
        <div style="font-family:'Bebas Neue',Impact,sans-serif;font-size:${64 * s}px;line-height:.9;letter-spacing:.03em;background:linear-gradient(180deg,#fff1b8,#f5c542 50%,#c98a17);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 ${2 * s}px 0 #000)">STRANGE<br/>EARTH</div></div></div>`;
  };
  SE.emblem = (o = {}) => {
    const W = o.size || 600, gr = o.text === false ? 250 : 175, gy = o.text === false ? 400 : 355, k = gr / 175, cr = (x, y) => `${(400 + (x - 400) * k).toFixed(0)} ${(gy + (y - 355) * k).toFixed(0)}`;
    const crack = `M${cr(282, 216)} L${cr(372, 296)} L${cr(330, 355)} L${cr(430, 425)} L${cr(396, 477)} L${cr(494, 520)}`;
    return `<svg width="${W}" height="${W}" viewBox="0 0 800 800"><defs><radialGradient id="emG" cx="35%" cy="30%" r="80%"><stop offset="0%" stop-color="#8fb0a2"/><stop offset="60%" stop-color="#4c6f68"/><stop offset="100%" stop-color="#14232a"/></radialGradient>
        <filter id="emGlow"><feGaussianBlur stdDeviation="6"/></filter></defs>
      ${o.bg === false ? "" : `<circle cx="400" cy="400" r="400" fill="#0b0a0c"/>`}
      <circle cx="400" cy="400" r="372" fill="none" stroke="#e2ae5a" stroke-width="${o.text === false ? 22 : 8}"/>
      <circle cx="400" cy="${gy}" r="${gr}" fill="url(#emG)"/>
      <path d="${crack}" fill="none" stroke="#ffc928" stroke-width="${16 * k}" filter="url(#emGlow)" opacity=".8"/>
      <path d="${crack}" fill="none" stroke="#ffd56a" stroke-width="${7 * k}"/>
      ${o.text === false ? "" : `<text x="400" y="655" font-family="DM Sans" font-weight="700" font-size="42" letter-spacing="11" fill="#f0c873" text-anchor="middle">STRANGE EARTH</text>`}</svg>`;
  };

  // framed archive print (for small / old photos that can't fill the frame): img = path under the video's asset base
  SE.frame = (img, cap, o = {}) => {
    const r = document.querySelector("[data-video]"), base = r ? `/assets/${r.dataset.video}/` : "/assets/";
    return `<div style="display:inline-block;background:${C.parch};padding:16px 16px ${cap ? 10 : 16}px;box-shadow:0 14px 36px rgba(0,0,0,.6);transform:rotate(${o.rot ?? -2}deg)">
      <img src="${base}${img}" style="display:block;width:${o.w || 520}px;${o.h ? `height:${o.h}px;object-fit:cover;` : ""}filter:contrast(1.05)"/>
      ${cap ? `<div style="${M}font-size:22px;color:${C.ink};margin-top:8px;text-align:center">${cap}</div>` : ""}</div>`;
  };

  SE.gradeCSS = (id) => `#${id} .photo{filter:saturate(1.08) contrast(1.05)}
    #${id} .vig{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 62%,rgba(20,17,12,.32) 100%)}`;

  window.SE = SE;
})();
