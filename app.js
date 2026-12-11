// Battle rhythm G5 · appli statique. Les données sont dans data.json.
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const jourCourt = (d) => `${JOURS[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dateLocale = (j, h) => new Date(`${j}T${h || "00:00"}:00`);

  let D = null;
  let filtre = localStorage.getItem("g5-filtre") || "tous";
  let jourChoisi = null;
  let vueTaches = "afaire";
  let ongletActif = localStorage.getItem("g5-onglet") || "o-jour";
  // État des tâches : { id: { fait, par, quand } }. Local, ou partagé si partage_url est renseigné.
  let etats = JSON.parse(localStorage.getItem("g5-etats") || "{}");
  let partageOk = null;

  const personne = (id) => D.personnes.find((p) => p.id === id) || { id, nom: id, couleur: "#888" };
  const concerne = (liste) => filtre === "tous" || (liste || []).includes(filtre);
  const tags = (ids) => `<span class="qui">${(ids || []).map((id) => { const p = personne(id); return `<span class="tag" style="--c:${p.couleur}">${esc(p.nom)}</span>`; }).join("")}</span>`;
  const idTache = (e) => e.id || `${e.date}-${e.titre}`;
  const estFaite = (e) => { const s = etats[idTache(e)]; return s ? !!s.fait : !!e.fait; };
  const limite = (e) => dateLocale(e.date, e.heure || "23:59");
  const triTaches = (a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99"));

  function joursExercice() {
    const out = [];
    const d = dateLocale(D.exercice.debut), fin = dateLocale(D.exercice.fin);
    while (d <= fin) { out.push(iso(d)); d.setDate(d.getDate() + 1); }
    return out;
  }

  function reunions() {
    const out = [];
    for (const j of joursExercice()) {
      for (const r of D.battle_rhythm) {
        if (!r.heure) continue;
        const debut = dateLocale(j, r.heure);
        const fin = new Date(debut.getTime() + (r.duree || 60) * 60000);
        out.push({ ...r, jour: j, debut, fin, cle: `${j}-${r.heure}-${r.titre}` });
      }
    }
    return out;
  }

  function delai(ms) {
    const min = Math.round(ms / 60000);
    if (min < 60) return `dans ${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return `dans ${h} h${m ? " " + pad(m) : ""}`;
    return `dans ${Math.round(h / 24)} j`;
  }

  function libelleDate(e) {
    if (e.libelle_date) return e.libelle_date;
    return `${jourCourt(dateLocale(e.date))}${e.heure ? " " + e.heure.replace(":", "") : ""}`;
  }

  // ---------- En-tête ----------
  function rendrePersonnes() {
    const opts = [{ id: "tous", nom: "Tous" }, ...D.personnes];
    $("#personnes").innerHTML = opts.map((p) =>
      `<button class="chip ${filtre === p.id ? "actif" : ""}" data-id="${p.id}">${p.couleur ? `<span class="pastille" style="background:${p.couleur}"></span>` : ""}${esc(p.nom)}</button>`).join("");
    $("#personnes").querySelectorAll(".chip").forEach((b) => b.onclick = () => {
      filtre = b.dataset.id; localStorage.setItem("g5-filtre", filtre); toutRendre();
    });
  }

  function horloge() { const n = new Date(); $("#horloge").textContent = `${jourCourt(n)} · ${hm(n)}`; }

  // ---------- Onglet Aujourd'hui ----------
  function rendreMaintenant() {
    const now = new Date();
    const rs = reunions();
    const pers = filtre === "tous" ? D.personnes : [personne(filtre)];
    $("#maintenant").innerHTML = pers.map((p) => {
      const siennes = rs.filter((r) => r.participants.includes(p.id));
      const enCours = siennes.find((r) => r.debut <= now && now < r.fin);
      const suivante = siennes.find((r) => r.debut > now);
      const ech = D.echeances.filter((e) => !estFaite(e) && e.qui.includes(p.id)).sort(triTaches)[0];
      let html = `<div class="carte personne" style="--c:${p.couleur}"><div class="nom">${esc(p.nom)}</div><div class="role">${esc(p.role || "")}</div>`;
      html += enCours
        ? `<div class="ligne-etat">En ce moment : <b>${esc(enCours.titre)}</b> jusqu'à ${hm(enCours.fin)}</div>`
        : `<div class="ligne-etat libre">Pas de réunion en ce moment</div>`;
      if (suivante) html += `<div class="ligne-etat">Ensuite : <b>${esc(suivante.titre)}</b> ${suivante.jour === iso(now) ? "à" : jourCourt(suivante.debut) + " à"} ${hm(suivante.debut)} (${delai(suivante.debut - now)})</div>`;
      if (ech) html += `<div class="ligne-etat">${limite(ech) < now ? '<span class="c-rouge">En retard</span>' : "À rendre"} : <b>${esc(ech.titre)}</b>, ${esc(libelleDate(ech))}</div>`;
      return html + "</div>";
    }).join("");
  }

  function rendreJours() {
    const js = joursExercice(), auj = iso(new Date());
    if (!jourChoisi) jourChoisi = js.includes(auj) ? auj : (auj < js[0] ? js[0] : js[js.length - 1]);
    $("#jours").innerHTML = js.map((j) => `<button class="chip ${j === jourChoisi ? "actif" : ""}" data-j="${j}">${j === auj ? "Auj." : jourCourt(dateLocale(j))}</button>`).join("");
    $("#jours").querySelectorAll(".chip").forEach((b) => b.onclick = () => { jourChoisi = b.dataset.j; rendreJours(); rendreJournee(); });
  }

  function rendreJournee() {
    const now = new Date();
    const rs = reunions().filter((r) => r.jour === jourChoisi && concerne(r.participants));
    $("#journee").innerHTML = rs.length ? rs.map((r) => {
      const cls = now >= r.fin ? "passe" : now >= r.debut ? "encours" : "";
      return `<div class="carte reu ${cls}"><div class="h">${r.heure.replace(":", "")}</div><div><b>${esc(r.titre)}</b> · ${esc(r.libelle)}<div class="obj">${esc(r.objet)} · pilote ${esc(r.pilote)}${r.note ? " · " + esc(r.note) : ""}</div>${tags(r.participants)}</div></div>`;
    }).join("") : `<p class="discret">Aucune réunion pour ce filtre.</p>`;
    const aCaler = D.battle_rhythm.filter((r) => !r.heure && concerne(r.participants));
    $("#a-caler").innerHTML = aCaler.map((r) => `<div class="carte"><b>${esc(r.titre)}</b> · ${esc(r.objet)} <span class="discret">(${esc(r.note || "heure à fixer")})</span>${tags(r.participants)}</div>`).join("");
  }

  // ---------- Onglet Tâches ----------
  function classeTache(e, now) {
    if (estFaite(e)) return { cls: "fait", reste: "faite" };
    const l = limite(e);
    if (l < now) return { cls: "retard", reste: "en retard" };
    if (l - now < 24 * 3600e3) return { cls: "bientot", reste: delai(l - now) };
    return { cls: "", reste: delai(l - now) };
  }

  function carteTache(e, now, avecBascule = true) {
    const { cls, reste } = classeTache(e, now);
    const f = estFaite(e), s = etats[idTache(e)];
    const par = f && s && s.par ? `<div class="par">cochée par ${esc(personne(s.par).nom)}${s.quand ? ", " + jourCourt(new Date(s.quand)) + " " + hm(new Date(s.quand)) : ""}</div>` : "";
    return `<div class="carte tache ${cls}">
      <div class="haut"><div class="intitule">${esc(e.titre)}${e.pour ? `<div class="obj">à remettre au ${esc(e.pour)}</div>` : ""}</div>
        <div><div class="quand">${esc(libelleDate(e))}</div><div class="reste">${reste}</div></div></div>
      ${tags(e.qui)}
      ${avecBascule ? `<div class="bascule" data-id="${esc(idTache(e))}">
        <button class="non ${f ? "" : "on"}" data-fait="0" aria-pressed="${!f}">Pas fait</button>
        <button class="oui ${f ? "on" : ""}" data-fait="1" aria-pressed="${f}">Fait ✓</button></div>` : ""}${par}
    </div>`;
  }

  function rendreTaches() {
    const now = new Date();
    const es = D.echeances.filter((e) => concerne(e.qui))
      .filter((e) => vueTaches === "toutes" || (vueTaches === "faites") === estFaite(e)).sort(triTaches);
    $("#taches").innerHTML = es.length ? es.map((e) => carteTache(e, now)).join("")
      : `<p class="discret">${vueTaches === "afaire" ? "Tout est fait pour ce filtre." : "Rien à afficher."}</p>`;
    $("#taches").querySelectorAll(".bascule button").forEach((b) => b.onclick = () => basculer(b.parentElement.dataset.id, b.dataset.fait === "1"));
    $("#vue-taches").querySelectorAll(".chip").forEach((c) => c.classList.toggle("actif", c.dataset.v === vueTaches));
    const nb = D.echeances.filter((e) => concerne(e.qui) && !estFaite(e) && limite(e) < now).length;
    $("#compteur").hidden = !nb; $("#compteur").textContent = nb;
    $("#etat-partage").textContent = !D.partage_url
      ? "Les coches sont enregistrées sur ce téléphone uniquement."
      : partageOk === false ? "Partage injoignable : coches gardées sur ce téléphone, renvoyées au retour du réseau."
      : "Coches partagées avec toute la cellule.";
  }

  function basculer(id, fait) {
    etats[id] = { fait, par: filtre !== "tous" ? filtre : "", quand: new Date().toISOString() };
    localStorage.setItem("g5-etats", JSON.stringify(etats));
    envoyer(id);
    toutRendre();
  }

  // ---------- Partage (facultatif, Google Apps Script) ----------
  let enAttente = JSON.parse(localStorage.getItem("g5-en-attente") || "[]");
  async function envoyer(id) {
    if (!D.partage_url) return;
    if (!enAttente.includes(id)) enAttente.push(id);
    localStorage.setItem("g5-en-attente", JSON.stringify(enAttente));
    await viderFile();
  }
  async function viderFile() {
    if (!D.partage_url) return;
    while (enAttente.length) {
      const id = enAttente[0];
      try {
        const r = await fetch(D.partage_url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ id, ...etats[id] }) });
        if (!r.ok) throw new Error(r.status);
        enAttente.shift(); localStorage.setItem("g5-en-attente", JSON.stringify(enAttente)); partageOk = true;
      } catch { partageOk = false; return; }
    }
  }
  async function recupererPartage() {
    if (!D.partage_url) return;
    await viderFile();
    try {
      const r = await fetch(D.partage_url, { cache: "no-store" });
      const j = await r.json();
      for (const [id, s] of Object.entries(j.etats || {})) if (!enAttente.includes(id)) etats[id] = s;
      localStorage.setItem("g5-etats", JSON.stringify(etats));
      partageOk = true;
    } catch { partageOk = false; }
    toutRendre();
  }

  // ---------- Synchro sans réseau par QR code ----------
  // Format : G5Q1:<hash>.<0|1>.<n° personne>.<minute base 36>;...
  const hacher = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const minute = (q) => Math.floor(new Date(q).getTime() / 60000);

  function charge() {
    const parts = Object.entries(etats).map(([id, s]) => {
      const n = D.personnes.findIndex((p) => p.id === s.par);
      return [hacher(id), s.fait ? 1 : 0, n < 0 ? "" : n, minute(s.quand).toString(36)].join(".");
    });
    return "G5Q1:" + parts.join(";");
  }

  function fusionner(txt) {
    if (!txt.startsWith("G5Q1:")) throw new Error("Ce QR ne vient pas de l'appli G5.");
    const parHash = {};
    D.echeances.forEach((e) => parHash[hacher(idTache(e))] = idTache(e));
    let changees = 0, recues = 0;
    for (const part of txt.slice(5).split(";").filter(Boolean)) {
      const [h, f, n, t] = part.split(".");
      const id = parHash[h];
      if (!id) continue;
      recues++;
      const m = parseInt(t, 36), loc = etats[id];
      if (loc && minute(loc.quand) >= m) continue; // la coche locale est aussi récente : on la garde
      const fait = f === "1";
      if ((loc ? !!loc.fait : !!(D.echeances.find((e) => idTache(e) === id) || {}).fait) !== fait) changees++;
      etats[id] = { fait, par: n === "" ? "" : (D.personnes[+n] || {}).id || "", quand: new Date(m * 60000).toISOString() };
      if (D.partage_url && !enAttente.includes(id)) enAttente.push(id);
    }
    localStorage.setItem("g5-etats", JSON.stringify(etats));
    localStorage.setItem("g5-en-attente", JSON.stringify(enAttente));
    viderFile();
    toutRendre();
    return { recues, changees };
  }

  let flux = null, boucle = null;
  function fermerFenetre() {
    if (boucle) cancelAnimationFrame(boucle), boucle = null;
    if (flux) flux.getTracks().forEach((t) => t.stop()), flux = null;
    $("#fenetre").hidden = true; $("#fenetre-corps").innerHTML = "";
  }
  function ouvrirFenetre(titre, html) {
    $("#fenetre-titre").textContent = titre; $("#fenetre-corps").innerHTML = html; $("#fenetre").hidden = false;
  }

  function montrerQr() {
    const q = qrcode(0, "M"); q.addData(charge()); q.make();
    const nb = Object.keys(etats).length;
    ouvrirFenetre("Mon QR", `<div class="qr-boite">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
      <p class="discret">${nb} coche${nb > 1 ? "s" : ""} de ce téléphone. L'autre téléphone ouvre Tâches, puis « Scanner un QR ». Monte la luminosité si la lecture traîne.</p>
      <button class="principal secondaire" id="qr-vers-scan">Puis scanner le sien</button>`);
    $("#qr-vers-scan").onclick = () => { fermerFenetre(); scannerQr(); };
  }

  async function scannerQr() {
    if (!navigator.mediaDevices?.getUserMedia) {
      ouvrirFenetre("Scanner", `<p>La caméra n'est pas disponible ici. Ouvre l'appli depuis son lien https (ou l'icône installée).</p>`); return;
    }
    ouvrirFenetre("Scanner un QR", `<div class="camera"><video id="video" playsinline muted autoplay></video><div class="viseur"></div></div><p class="discret">Vise le QR de l'autre téléphone.</p>`);
    try {
      flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    } catch (e) {
      $("#fenetre-corps").innerHTML = `<p>Accès à la caméra refusé. Autorise-le dans les réglages du navigateur, puis réessaie.</p>`; return;
    }
    const video = $("#video"); video.srcObject = flux; await video.play().catch(() => {});
    const toile = document.createElement("canvas"), ctx = toile.getContext("2d", { willReadFrequently: true });
    const lire = () => {
      if (!flux) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const k = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        toile.width = Math.round(video.videoWidth * k); toile.height = Math.round(video.videoHeight * k);
        ctx.drawImage(video, 0, 0, toile.width, toile.height);
        const img = ctx.getImageData(0, 0, toile.width, toile.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (code && code.data) return resultatScan(code.data);
      }
      boucle = requestAnimationFrame(lire);
    };
    boucle = requestAnimationFrame(lire);
  }

  function resultatScan(txt) {
    if (flux) flux.getTracks().forEach((t) => t.stop()), flux = null;
    try {
      const { recues, changees } = fusionner(txt);
      if (navigator.vibrate) navigator.vibrate(80);
      ouvrirFenetre("Synchro faite", `<p class="resultat">✓ ${recues} coche${recues > 1 ? "s" : ""} reçue${recues > 1 ? "s" : ""}, <b>${changees}</b> tâche${changees > 1 ? "s" : ""} mise${changees > 1 ? "s" : ""} à jour.</p>
        <p class="discret">Montre maintenant ton QR à l'autre téléphone pour qu'il reçoive aussi tes coches.</p>
        <button class="principal" id="qr-retour">Montrer mon QR</button>`);
      $("#qr-retour").onclick = montrerQr;
    } catch (e) {
      ouvrirFenetre("QR non reconnu", `<p>${esc(e.message)}</p><button class="principal" id="qr-reessayer">Réessayer</button>`);
      $("#qr-reessayer").onclick = () => { fermerFenetre(); scannerQr(); };
    }
  }

  // ---------- Onglet Bilan ----------
  function chiffres(liste, now) {
    const faites = liste.filter(estFaite).length;
    const retard = liste.filter((e) => !estFaite(e) && limite(e) < now).length;
    return { total: liste.length, faites, retard, afaire: liste.length - faites - retard };
  }
  const grille = (c) => `<div class="grille-chiffres"><div><b class="c-vert">${c.faites}</b><span>faites</span></div><div><b class="c-or">${c.afaire}</b><span>à venir</span></div><div><b class="c-rouge">${c.retard}</b><span>en retard</span></div></div>`;
  const pct = (c) => c.total ? Math.round(100 * c.faites / c.total) : 0;

  function rendreBilan() {
    const now = new Date();
    const liste = D.echeances.filter((e) => concerne(e.qui));
    const g = chiffres(liste, now);
    $("#bilan-global").innerHTML = `<div class="carte"><div class="gros">${pct(g)} %</div><div class="discret">${g.faites} tâches faites sur ${g.total}${filtre === "tous" ? "" : " · " + esc(personne(filtre).nom)}</div><div class="jauge"><div style="width:${pct(g)}%"></div></div>${grille(g)}</div>`;
    $("#bilan-personnes").innerHTML = D.personnes.map((p) => {
      const c = chiffres(D.echeances.filter((e) => e.qui.includes(p.id)), now);
      return `<div class="carte personne" style="--c:${p.couleur}"><div class="haut" style="display:flex;justify-content:space-between"><span class="nom">${esc(p.nom)}</span><b>${pct(c)} %</b></div><div class="jauge"><div style="width:${pct(c)}%"></div></div>${grille(c)}</div>`;
    }).join("");
    const retard = liste.filter((e) => !estFaite(e) && limite(e) < now).sort(triTaches);
    $("#bilan-retard").innerHTML = retard.length ? retard.map((e) => carteTache(e, now, false)).join("") : `<p class="discret c-vert">Aucune tâche en retard.</p>`;
    const bientot = liste.filter((e) => !estFaite(e) && limite(e) >= now && limite(e) - now < 48 * 3600e3).sort(triTaches);
    $("#bilan-48h").innerHTML = bientot.length ? bientot.map((e) => carteTache(e, now, false)).join("") : `<p class="discret">Rien d'autre dans les 48 h.</p>`;
  }

  // ---------- Onglets ----------
  function montrerOnglet(id) {
    ongletActif = id; localStorage.setItem("g5-onglet", id);
    document.querySelectorAll(".onglet").forEach((o) => o.hidden = o.id !== id);
    document.querySelectorAll(".barre-onglets button").forEach((b) => b.classList.toggle("actif", b.dataset.o === id));
    window.scrollTo(0, 0);
  }

  function toutRendre() {
    rendrePersonnes(); rendreJours(); rendreMaintenant(); rendreJournee(); rendreTaches(); rendreBilan(); horloge(); etatNotif();
  }

  // ---------- Export agenda (.ics) ----------
  const icsDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const icsTxt = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const VTZ = ["BEGIN:VTIMEZONE", "TZID:Europe/Paris",
    "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "END:STANDARD",
    "BEGIN:DAYLIGHT", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "END:DAYLIGHT",
    "END:VTIMEZONE"];

  function exporterIcs() {
    const avance = Number($("#avance").value) || 10;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//G5//Battle rhythm//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      `X-WR-CALNAME:G5 ${filtre === "tous" ? "cellule" : personne(filtre).nom}`, ...VTZ];
    for (const r of reunions().filter((r) => concerne(r.participants))) {
      L.push("BEGIN:VEVENT", `UID:${r.cle.replace(/[^a-z0-9-]/gi, "")}@g5-br`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Paris:${icsDate(r.debut)}`, `DTEND;TZID=Europe/Paris:${icsDate(r.fin)}`,
        `SUMMARY:${icsTxt(r.titre + " · " + r.libelle)}`,
        `DESCRIPTION:${icsTxt(`${r.objet}\nPilote : ${r.pilote}\nG5 : ${r.participants.map((id) => personne(id).nom).join(", ")}${r.note ? "\n" + r.note : ""}`)}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTxt(r.titre)}`, `TRIGGER:-PT${avance}M`, "END:VALARM", "END:VEVENT");
    }
    for (const e of D.echeances.filter((e) => !estFaite(e) && concerne(e.qui))) {
      const uid = `ech-${idTache(e).replace(/[^a-z0-9-]/gi, "").slice(0, 40)}@g5-br`;
      const resume = `À rendre : ${e.titre}${e.libelle_date ? " (" + e.libelle_date + ")" : ""}`;
      const desc = `${e.pour ? "À remettre au " + e.pour + "\n" : ""}Qui : ${e.qui.map((id) => personne(id).nom).join(", ")}`;
      L.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${stamp}`);
      if (e.heure) {
        const d = dateLocale(e.date, e.heure);
        L.push(`DTSTART;TZID=Europe/Paris:${icsDate(d)}`, `DTEND;TZID=Europe/Paris:${icsDate(new Date(d.getTime() + 15 * 60000))}`);
      } else {
        const d = dateLocale(e.date), f = new Date(d); f.setDate(f.getDate() + 1);
        L.push(`DTSTART;VALUE=DATE:${iso(d).replace(/-/g, "")}`, `DTEND;VALUE=DATE:${iso(f).replace(/-/g, "")}`);
      }
      L.push(`SUMMARY:${icsTxt(resume)}`, `DESCRIPTION:${icsTxt(desc)}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTxt(resume)}`, `TRIGGER:${e.heure ? "-PT12H" : "-PT6H"}`, "END:VALARM", "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    const txt = L.map((l) => l.length <= 74 ? l : l.match(/.{1,60}/g).join("\r\n ")).join("\r\n") + "\r\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
    a.download = `G5-${filtre === "tous" ? "cellule" : personne(filtre).nom}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------- Notifications locales ----------
  function etatNotif() {
    const el = $("#etat-notif");
    if (!("Notification" in window)) { el.textContent = "Ce navigateur ne permet pas les notifications. Sur iPhone : installe d'abord l'appli sur l'écran d'accueil."; $("#btn-notif").hidden = true; return; }
    el.textContent = Notification.permission === "granted"
      ? `Activées pour : ${filtre === "tous" ? "toute la cellule" : personne(filtre).nom}.`
      : Notification.permission === "denied" ? "Refusées dans les réglages du navigateur." : "";
    $("#btn-notif").hidden = Notification.permission === "granted";
  }

  async function notifier(titre, corps, tag) {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) return reg.showNotification(titre, { body: corps, tag, icon: "icon-192.png", badge: "icon-192.png" });
      new Notification(titre, { body: corps, tag, icon: "icon-192.png" });
    } catch (e) { console.warn(e); }
  }

  function verifierRappels() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const avance = Number(localStorage.getItem("g5-avance") || 10) * 60000;
    const now = Date.now();
    const deja = JSON.parse(localStorage.getItem("g5-notifies") || "[]");
    const ajouter = (k) => { deja.push(k); localStorage.setItem("g5-notifies", JSON.stringify(deja.slice(-300))); };
    for (const r of reunions()) {
      if (!concerne(r.participants)) continue;
      const t = r.debut.getTime() - now;
      if (t > 0 && t <= avance && !deja.includes(r.cle)) {
        ajouter(r.cle);
        notifier(`${r.titre} à ${hm(r.debut)}`, `${r.libelle} · ${r.participants.map((id) => personne(id).nom).join(", ")}`, r.cle);
      }
    }
    for (const e of D.echeances) {
      if (estFaite(e) || !e.heure || !concerne(e.qui)) continue;
      const k = `ech-${idTache(e)}`;
      const t = limite(e).getTime() - now;
      if (t > 0 && t <= 12 * 3600e3 && !deja.includes(k)) {
        ajouter(k);
        notifier(`À rendre ${libelleDate(e)}`, `${e.titre} · ${e.qui.map((id) => personne(id).nom).join(", ")}`, k);
      }
    }
  }

  // ---------- Démarrage ----------
  async function charger() {
    const rep = await fetch("data.json", { cache: "no-cache" });
    D = await rep.json();
    $("#nom-exercice").textContent = D.exercice.nom;
    $("#maj").textContent = `Données du ${D.maj.split("-").reverse().join("/")} · ${D.exercice.note || ""}`;
    toutRendre();
    recupererPartage();
  }

  document.querySelectorAll(".barre-onglets button").forEach((b) => b.onclick = () => montrerOnglet(b.dataset.o));
  $("#vue-taches").querySelectorAll(".chip").forEach((c) => c.onclick = () => { vueTaches = c.dataset.v; rendreTaches(); });
  $("#btn-ics").onclick = exporterIcs;
  $("#btn-montrer-qr").onclick = montrerQr;
  $("#btn-scanner-qr").onclick = scannerQr;
  $("#fenetre-fermer").onclick = fermerFenetre;
  window.__g5 = { charge: () => charge(), fusionner: (t) => fusionner(t) }; // pour les tests
  $("#avance").value = localStorage.getItem("g5-avance") || "10";
  $("#avance").onchange = (e) => localStorage.setItem("g5-avance", e.target.value);
  $("#btn-notif").onclick = async () => {
    const p = await Notification.requestPermission();
    etatNotif();
    if (p === "granted") notifier("Rappels activés", `Alerte ${$("#avance").value} min avant chaque réunion.`, "test");
  };
  let invite = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; $("#installer").hidden = false; });
  $("#installer").onclick = () => invite?.prompt();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

  montrerOnglet(ongletActif);
  charger().catch((e) => { $("#maintenant").innerHTML = `<p class="discret">Impossible de charger data.json (${esc(e.message)}).</p>`; });
  setInterval(() => { if (!D) return; horloge(); rendreMaintenant(); rendreJournee(); rendreTaches(); rendreBilan(); verifierRappels(); }, 30000);
  setInterval(() => { if (D && !document.hidden) recupererPartage(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D) charger().then(verifierRappels); });
})();
