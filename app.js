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

  const personne = (id) => D.personnes.find((p) => p.id === id) || { id, nom: id, couleur: "#888" };
  const concerne = (liste) => filtre === "tous" || (liste || []).includes(filtre);
  const tags = (ids) => `<span class="qui">${(ids || []).map((id) => { const p = personne(id); return `<span class="tag" style="--c:${p.couleur}">${esc(p.nom)}</span>`; }).join("")}</span>`;

  function joursExercice() {
    const out = [];
    const d = dateLocale(D.exercice.debut), fin = dateLocale(D.exercice.fin);
    while (d <= fin) { out.push(iso(d)); d.setDate(d.getDate() + 1); }
    return out;
  }

  // Toutes les réunions datées (battle rhythm × jours d'exercice)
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

  function rendrePersonnes() {
    const opts = [{ id: "tous", nom: "Tous" }, ...D.personnes];
    $("#personnes").innerHTML = opts.map((p) =>
      `<button class="chip ${filtre === p.id ? "actif" : ""}" data-id="${p.id}">${p.couleur ? `<span class="pastille" style="background:${p.couleur}"></span>` : ""}${esc(p.nom)}</button>`).join("");
    $("#personnes").querySelectorAll(".chip").forEach((b) => b.onclick = () => {
      filtre = b.dataset.id; localStorage.setItem("g5-filtre", filtre); toutRendre();
    });
  }

  function rendreMaintenant() {
    const now = new Date();
    const rs = reunions();
    const pers = filtre === "tous" ? D.personnes : [personne(filtre)];
    $("#maintenant").innerHTML = pers.map((p) => {
      const siennes = rs.filter((r) => r.participants.includes(p.id));
      const enCours = siennes.find((r) => r.debut <= now && now < r.fin);
      const suivante = siennes.find((r) => r.debut > now);
      const ech = D.echeances.filter((e) => !e.fait && e.qui.includes(p.id) && dateLocale(e.date, e.heure || "23:59") >= now)
        .sort((a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99")))[0];
      let html = `<div class="carte personne" style="--c:${p.couleur}"><div class="nom">${esc(p.nom)}</div><div class="role">${esc(p.role || "")}</div>`;
      html += enCours
        ? `<div class="ligne-etat">En ce moment : <b>${esc(enCours.titre)}</b> jusqu'à ${hm(enCours.fin)}</div>`
        : `<div class="ligne-etat libre">Pas de réunion en ce moment</div>`;
      if (suivante) html += `<div class="ligne-etat">Ensuite : <b>${esc(suivante.titre)}</b> ${suivante.jour === iso(now) ? "à" : jourCourt(suivante.debut) + " à"} ${hm(suivante.debut)} (${delai(suivante.debut - now)})</div>`;
      if (ech) html += `<div class="ligne-etat">À rendre : <b>${esc(ech.titre)}</b>, ${esc(libelleDate(ech))}</div>`;
      return html + "</div>";
    }).join("");
  }

  function delai(ms) {
    const min = Math.round(ms / 60000);
    if (min < 60) return `dans ${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return `dans ${h} h${m ? " " + pad(m) : ""}`;
    return `dans ${Math.round(h / 24)} j`;
  }

  function rendreJours() {
    const js = joursExercice();
    const auj = iso(new Date());
    if (!jourChoisi) jourChoisi = js.includes(auj) ? auj : (auj < js[0] ? js[0] : js[js.length - 1]);
    $("#jours").innerHTML = js.map((j) => {
      const d = dateLocale(j);
      return `<button class="chip ${j === jourChoisi ? "actif" : ""}" data-j="${j}">${j === auj ? "Auj." : jourCourt(d)}</button>`;
    }).join("");
    $("#jours").querySelectorAll(".chip").forEach((b) => b.onclick = () => { jourChoisi = b.dataset.j; toutRendre(); });
  }

  function rendreJournee() {
    const now = new Date();
    const rs = reunions().filter((r) => r.jour === jourChoisi && concerne(r.participants));
    if (!rs.length) { $("#journee").innerHTML = `<p class="discret">Aucune réunion pour ce filtre.</p>`; }
    else $("#journee").innerHTML = `<table><thead><tr><th>Heure</th><th>Réunion</th><th class="col-pilote">Pilote</th><th>Qui</th></tr></thead><tbody>${
      rs.map((r) => {
        const cls = now >= r.fin ? "passe" : now >= r.debut ? "encours" : "";
        return `<tr class="${cls}"><td class="h">${r.heure.replace(":", "")}</td><td><b>${esc(r.titre)}</b> · ${esc(r.libelle)}<div class="obj">${esc(r.objet)}${r.note ? " · " + esc(r.note) : ""}</div></td><td class="col-pilote">${esc(r.pilote)}</td><td>${tags(r.participants)}</td></tr>`;
      }).join("")}</tbody></table>`;
    const aCaler = D.battle_rhythm.filter((r) => !r.heure && concerne(r.participants));
    $("#a-caler").innerHTML = aCaler.map((r) => `<div class="carte"><b>${esc(r.titre)}</b> · ${esc(r.objet)} <span class="discret">(${esc(r.note || "heure à fixer")})</span> ${tags(r.participants)}</div>`).join("");
  }

  function libelleDate(e) {
    if (e.libelle_date) return e.libelle_date;
    const d = dateLocale(e.date);
    return `${jourCourt(d)}${e.heure ? " " + e.heure.replace(":", "") : ""}`;
  }

  function rendreEcheances() {
    const now = new Date(), auj = iso(now);
    const voirFaites = $("#voir-faites").checked;
    const es = D.echeances.filter((e) => concerne(e.qui) && (voirFaites || !e.fait))
      .sort((a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99")));
    if (!es.length) { $("#echeances").innerHTML = `<p class="discret">Rien à rendre pour ce filtre.</p>`; return; }
    $("#echeances").innerHTML = `<table class="ech-jour"><thead><tr><th>Quand</th><th>Quoi</th><th>Qui</th></tr></thead><tbody>${
      es.map((e) => {
        const limite = dateLocale(e.date, e.heure || "23:59");
        let cls = "", reste = "";
        if (e.fait) { cls = "fait"; reste = "fait"; }
        else if (limite < now) { cls = "retard"; reste = "dépassée"; }
        else if (e.date === auj || limite - now < 24 * 3600e3) { cls = "bientot"; reste = delai(limite - now); }
        else reste = delai(limite - now);
        return `<tr class="${cls}"><td class="d">${esc(libelleDate(e))}<div class="reste">${reste}</div></td><td>${esc(e.titre)}${e.pour ? `<div class="obj">à remettre au ${esc(e.pour)}</div>` : ""}</td><td>${tags(e.qui)}</td></tr>`;
      }).join("")}</tbody></table>`;
  }

  function horloge() {
    const n = new Date();
    $("#horloge").textContent = `${jourCourt(n)} · ${hm(n)}`;
  }

  function toutRendre() {
    rendrePersonnes(); rendreJours(); rendreMaintenant(); rendreJournee(); rendreEcheances(); horloge();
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
    for (const e of D.echeances.filter((e) => !e.fait && concerne(e.qui))) {
      const uid = `ech-${e.date}-${e.titre.replace(/[^a-z0-9]/gi, "").slice(0, 30)}@g5-br`;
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
    // Lignes pliées à 75 octets environ (RFC 5545)
    const txt = L.map((l) => l.length <= 74 ? l : l.match(/.{1,73}/g).join("\r\n ")).join("\r\n") + "\r\n";
    const blob = new Blob([txt], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `G5-${filtre === "tous" ? "cellule" : personne(filtre).nom}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------- Notifications locales ----------
  function etatNotif() {
    const el = $("#etat-notif");
    if (!("Notification" in window)) { el.textContent = "Navigateur sans notifications. Sur iPhone : ajoute l'appli à l'écran d'accueil d'abord (Partager > Sur l'écran d'accueil)."; return; }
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
      if (e.fait || !e.heure || !concerne(e.qui)) continue;
      const k = `ech-${e.date}-${e.titre}`;
      const t = dateLocale(e.date, e.heure).getTime() - now;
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
    $("#maj").textContent = `Données mises à jour le ${D.maj.split("-").reverse().join("/")} · ${D.exercice.note || ""}`;
    toutRendre(); etatNotif();
  }

  $("#voir-faites").onchange = rendreEcheances;
  $("#btn-ics").onclick = exporterIcs;
  $("#avance").value = localStorage.getItem("g5-avance") || "10";
  $("#avance").onchange = (e) => localStorage.setItem("g5-avance", e.target.value);
  $("#btn-notif").onclick = async () => {
    if (!("Notification" in window)) return etatNotif();
    const p = await Notification.requestPermission();
    etatNotif();
    if (p === "granted") notifier("Rappels activés", `Alerte ${$("#avance").value} min avant chaque réunion.`, "test");
  };

  let invite = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; $("#installer").hidden = false; });
  $("#installer").onclick = (ev) => { ev.preventDefault(); invite?.prompt(); };

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

  charger().catch((e) => { $("#maintenant").innerHTML = `<p class="discret">Impossible de charger data.json (${esc(e.message)}).</p>`; });
  setInterval(() => { if (!D) return; horloge(); rendreMaintenant(); rendreJournee(); rendreEcheances(); verifierRappels(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D) charger().then(verifierRappels); });
})();
