// G5 · ACHILLE 2 · appli statique. Toutes les données sont dans data.json.
(() => {
  "use strict";
  const VERSION = "2026-12-12 v14";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const jourCourt = (d) => `${JOURS[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  const jj = (j) => { const d = dateLocale(j); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dateLocale = (j, h) => new Date(`${j}T${h || "00:00"}:00`);
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

  let D = null;
  // Plus de filtre global à l'écran : on affiche toute la cellule. « moi » sert à signer les coches et à ses propres rappels.
  const filtre = "tous";
  let moi = localStorage.getItem("g5-moi") ?? ((f) => f && f !== "tous" ? f : "")(localStorage.getItem("g5-filtre"));
  let medotQui = null;
  let jourChoisi = null;
  let vue = "accueil";
  let etats = JSON.parse(localStorage.getItem("g5-etats") || "{}");
  let enAttente = JSON.parse(localStorage.getItem("g5-en-attente") || "[]");
  let partageOk = null;
  // Répartition (qui va en réunion, qui fait quoi) : { clé: { qui:[ids], par, quand } }
  let affect = JSON.parse(localStorage.getItem("g5-affect") || "{}");
  // Tâches ajoutées depuis l'appli : [{ id, date, heure, titre, mode, qui, quand, suppr }]
  let perso = JSON.parse(localStorage.getItem("g5-perso") || "[]");
  const sauverAffect = () => localStorage.setItem("g5-affect", JSON.stringify(affect));
  const sauverPerso = () => localStorage.setItem("g5-perso", JSON.stringify(perso));

  const VUES = {
    accueil: { titre: "Aujourd'hui" },
    medot: { titre: "MEDOT 2 DIV", couleur: "var(--medot)" },
    ato: { titre: "ATO · CONOPS", couleur: "var(--ato)" },
    assessment: { titre: "Assessment", couleur: "var(--assessment)" },
    agenda: { titre: "Battle rhythm" },
    taches: { titre: "Toutes les tâches" },
    bilan: { titre: "Bilan" },
    rappels: { titre: "Réglages" },
    revue: { titre: "Revue de mes tâches" },
    demain: { titre: "Planifier", couleur: "var(--plan)" },
  };

  const personne = (id) => D.personnes.find((p) => p.id === id) || { id, nom: id || "?", couleur: "#888" };
  const concerne = (liste) => filtre === "tous" || (liste || []).includes(filtre);
  const concerneMoi = (liste) => !moi || (liste || []).includes(moi);
  const tags = (ids) => `<span class="qui">${(ids || []).map((id) => { const p = personne(id); return `<span class="tag" style="--c:${p.couleur}">${esc(p.nom)}</span>`; }).join("")}</span>`;
  const idTache = (e) => e.id || `${e.date}-${e.titre}`;
  const tacheParId = (id) => D.echeances.find((e) => idTache(e) === id);
  // Une tâche échue depuis plus de 2 h sans aucune réponse (ni « fait » ni « pas fait ») est acquittée automatiquement.
  const GRACE = 2 * 3600e3;
  const autoAcquittee = (e) => !etats[idTache(e)] && !e.fait && Date.now() - limite(e) > GRACE;
  const estFaite = (e) => { const s = etats[idTache(e)]; return s ? !!s.fait : !!e.fait || autoAcquittee(e); };
  const limite = (e) => dateLocale(e.date, e.heure || "23:59");
  const triTaches = (a, b) => (a.date + (a.heure || "99")).localeCompare(b.date + (b.heure || "99"));
  const auj = () => iso(new Date());
  const demainDe = (now) => { const d = new Date(now); d.setDate(d.getDate() + 1); return iso(d); };
  const reglages = () => ({ actif_pret: true, actif_reunion: true, actif_echeance: true, ...(D.rappels_defaut || {}), ...JSON.parse(localStorage.getItem("g5-rappels") || "{}") });
  const MODES_LIB = { medot: "MEDOT", ato: "ATO", assessment: "Assessment", general: "Divers" };

  function delai(ms) {
    const min = Math.round(ms / 60000);
    if (min < 0) return "passé";
    if (min < 60) return `dans ${min} min`;
    const h = Math.floor(min / 60), m = min % 60;
    if (h < 24) return `dans ${h} h${m ? " " + pad(m) : ""}`;
    const j = Math.round(h / 24);
    return j === 1 ? "demain" : `dans ${j} j`;
  }
  function libelleDate(e) {
    if (e.libelle_date) return e.libelle_date;
    return `${jourCourt(dateLocale(e.date))}${e.heure ? " " + e.heure.replace(":", "") : ""}`;
  }

  function joursExercice() {
    const out = [], d = dateLocale(D.exercice.debut), fin = dateLocale(D.exercice.fin);
    while (d <= fin) { out.push(iso(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  function reunions() {
    const out = [];
    for (const j of joursExercice()) for (const r of D.battle_rhythm) {
      const x = (D.battle_rhythm_dates?.[j] || {})[r.titre] || {};
      const rr = { ...r, ...x };
      if (!rr.heure) continue;
      const debut = dateLocale(j, rr.heure), fin = new Date(debut.getTime() + (rr.duree || 60) * 60000);
      const k = `reu:${j}:${r.titre}`;
      out.push({ ...rr, participants: affect[k]?.qui || rr.participants, jour: j, debut, fin, cle: `${j}-${r.heure}-${r.titre}`, cleAffect: k });
    }
    return out;
  }

  // Tâches quotidiennes d'assessment, générées à partir des jours d'exercice
  function appliquer() {
    D.echeances = D.echeances.filter((e) => !e.perso);
    for (const t of perso) if (!t.suppr) D.echeances.push({ ...t, perso: true });
    for (const e of D.echeances) {
      if (!e.qui0) e.qui0 = e.qui;
      e.qui = affect[`tache:${idTache(e)}`]?.qui || e.qui0;
    }
    for (const r of D.medot.reunions) { if (!r.qui0) r.qui0 = r.qui; r.qui = affect[`med:${r.date}:${r.titre}`]?.qui || r.qui0; }
  }
  function preparerDonnees() {
    for (const mode of ["ato", "assessment"]) {
      (D[mode]?.preparations || []).forEach((p, k) => {
        for (const j of joursExercice()) {
          const id = `prep-${mode}-${k}-${j}`;
          if (!D.echeances.some((e) => e.id === id)) D.echeances.push({ id, date: j, heure: p.heure, titre: p.titre, qui: p.qui, mode });
        }
      });
    }
    if (D.assessment?.quotidien) {
      for (const j of joursExercice()) {
        const id = `ass-${j}`;
        if (!D.echeances.some((e) => e.id === id))
          D.echeances.push({ id, date: j, heure: "08:00", titre: "Point 8.2 G5 Assessment au BUB", qui: [D.assessment.presente], mode: "assessment" });
      }
    }
  }

  // ---------- Composants ----------
  function carteTache(e, now, avecBascule = true) {
    const f = estFaite(e), s = etats[idTache(e)], l = limite(e);
    let cls = "", reste = "";
    if (f) { cls = "fait"; reste = "faite"; }
    else if (l < now) { cls = "retard"; reste = "en retard"; }
    else { reste = delai(l - now); if (l - now < 24 * 3600e3) cls = "bientot"; }
    const par = autoAcquittee(e) ? `<div class="par">Acquittée automatiquement (échue sans réponse)</div>` : s && s.par ? `<div class="par">${f ? "Fait" : "Pas fait"}, signalé par ${esc(personne(s.par).nom)}${s.quand ? ", " + jourCourt(new Date(s.quand)) + " " + hm(new Date(s.quand)) : ""}</div>` : "";
    return `<div class="carte tache ${cls} ${avecBascule ? "swipable" : ""}" data-id="${esc(idTache(e))}"><div class="tampon oui">FAIT</div><div class="tampon non">PAS FAIT</div>
      <div class="haut"><div class="intitule">${esc(e.titre)}${e.pour ? `<div class="obj">à remettre au ${esc(e.pour)}</div>` : ""}</div>
        <div><div class="quand">${esc(libelleDate(e))}</div><div class="reste">${reste}</div></div></div>
      ${tags(e.qui)}
      ${avecBascule ? `<div class="bascule" data-id="${esc(idTache(e))}">
        <button class="non ${f ? "" : "on"}" data-fait="0" aria-pressed="${!f}">Pas fait</button>
        <button class="oui ${f ? "on" : ""}" data-fait="1" aria-pressed="${f}">Fait ✓</button></div>` : ""}${par}
    </div>`;
  }
  function listeTaches(es, now, vide = "Rien pour ce filtre.") {
    return es.length ? `<div class="liste">${es.sort(triTaches).map((e) => carteTache(e, now)).join("")}</div>` : `<p class="discret">${vide}</p>`;
  }
  function carteReunion(r, now, avecJour = false) {
    const cls = r.fin && now >= r.fin ? "passe" : r.debut && now >= r.debut ? "encours" : "";
    const h = r.heure ? r.heure.replace(":", "") : "à fixer";
    return `<div class="carte reu ${cls}"><div class="h">${h}${avecJour ? `<small>${jj(r.jour || r.date)}</small>` : ""}</div>
      <div><b>${esc(r.titre)}</b>${r.libelle ? " · " + esc(r.libelle) : ""}
      ${r.objet || r.pilote ? `<div class="obj">${esc(r.objet || "")}${r.pilote ? " · pilote " + esc(r.pilote) : ""}${r.note ? " · " + esc(r.note) : ""}</div>` : ""}${tags(r.qui || r.participants)}</div></div>`;
  }
  const boutonQr = `<button class="bouton-qr" data-action="qr">QR ⇄</button>`;
  function bandeau(mode, grand, petit, compte) {
    return `<div class="bandeau" style="--m:var(--${mode})"><div class="ligne1"><div><div class="petit">${petit[0] || ""}</div><div class="grand">${grand}</div></div>${boutonQr}</div>
      ${petit[1] ? `<div class="petit" style="margin-top:6px">${petit[1]}</div>` : ""}${compte ? `<span class="compte">${compte}</span>` : ""}</div>`;
  }

  // ---------- Prêt pour demain ? ----------
  function pretDemain(modes, now, tous = false) {
    const dm = demainDe(now);
    const es = D.echeances.filter((e) => modes.includes(e.mode) && e.date === dm && (tous || concerne(e.qui))).sort(triTaches);
    return { dm, es, prets: es.filter(estFaite).length };
  }
  // ---------- Cartes à glisser (façon Tinder) ----------
  // Glisser à droite = fait, à gauche = pas fait. La carte suit le doigt, s'incline, affiche un tampon, puis s'envole.
  const vus = new Set();            // tâches déjà glissées dans cette session (ne reviennent pas dans la pile)
  const compteur = { faites: 0, pasFaites: 0 };
  const finDemain = (now) => dateLocale(demainDe(now), "23:59");
  function aTraiter(modes, now, pour) {
    return D.echeances.filter((e) => (!modes || modes.includes(e.mode)) && (pour ? e.qui.includes(pour) : concerne(e.qui))
      && !estFaite(e) && limite(e) <= finDemain(now) && !vus.has(idTache(e))).sort(triTaches);
  }
  function carteSwipe(e, now) {
    const l = limite(e), retard = l < now;
    return `<div class="swipe-carte swipable" data-id="${esc(idTache(e))}" style="--m:var(--${e.mode === "general" ? "or" : e.mode || "or"})">
      <div class="tampon oui">FAIT</div><div class="tampon non">PAS FAIT</div>
      <div class="mode-tag">${MODES_LIB[e.mode] || ""}</div>
      <div class="swipe-titre">${esc(e.titre)}</div>
      ${e.pour ? `<div class="obj">à remettre au ${esc(e.pour)}</div>` : ""}
      <div class="swipe-quand ${retard ? "c-rouge" : ""}">${esc(libelleDate(e))}<br><small>${retard ? "en retard" : delai(l - now)}</small></div>
      ${tags(e.qui)}</div>`;
  }
  function pile(es, now, titre, vide) {
    if (!es.length) return `<section><h2>${titre}</h2><div class="carte pile-vide"><b class="c-vert">✓ ${vide}</b>${compteur.faites + compteur.pasFaites ? `<div class="discret">Cette session : ${pluriel(compteur.faites, "fait")}, ${compteur.pasFaites} pas fait${compteur.pasFaites > 1 ? "s" : ""}.</div>` : ""}</div></section>`;
    const fonds = es.slice(1, 3).map((_, k) => `<div class="carte-fond" style="--k:${k + 1}"></div>`).reverse().join("");
    const e = es[0];
    return `<section class="section-pile"><div class="entete-section"><h2>${titre}</h2><span class="discret">${es.length} à traiter</span></div>
      <div class="consigne"><span class="c-rouge">← pas fait</span><span>glisse la carte</span><span class="c-vert">fait →</span></div>
      <div class="pile">${fonds}${carteSwipe(e, now)}</div>
      <div class="boutons-swipe"><button class="rond non" data-action="swipe" data-id="${esc(idTache(e))}" data-fait="0" aria-label="Pas fait">✕</button><button class="rond oui" data-action="swipe" data-id="${esc(idTache(e))}" data-fait="1" aria-label="Fait">✓</button></div></section>`;
  }
  function pileMode(mode, now) {
    return pile(aTraiter([mode], now), now, `À traiter · ${MODES_LIB[mode]}`, "Rien à traiter d'ici demain soir");
  }

  function blocPret(mode, now) {
    const { dm, es, prets } = pretDemain([mode], now);
    if (!es.length) return `<section><h2>Prêt pour demain ?</h2><p class="discret">Rien d'attendu ${jourCourt(dateLocale(dm))}${filtre === "tous" ? "" : " pour " + esc(personne(filtre).nom)}.</p></section>`;
    const ok = prets === es.length;
    return `<section><div class="pret ${ok ? "ok" : "ko"}"><div><div class="petit">Prêt pour demain, ${jourCourt(dateLocale(dm))} ?</div>
      <div class="grand">${ok ? "✓ Tout est prêt" : `${es.length - prets} sur ${es.length} pas encore prêt${es.length - prets > 1 ? "s" : ""}`}</div></div></div>${listeTaches(es, now)}</section>`;
  }

  function vueRevue(now) {
    if (!moi) {
      return `<section><div class="carte"><h3>Qui es-tu ?</h3><p class="discret">Tes tâches d'aujourd'hui et de demain passent en cartes : glisse à droite si c'est fait, à gauche sinon. Choisis ton prénom.</p>
        <div class="chips">${D.personnes.map((p) => `<button class="chip" data-filtre="${p.id}"><span class="pastille" style="background:${p.couleur}"></span>${esc(p.nom)}</button>`).join("")}</div></div></section>`;
    }
    return pile(aTraiter(null, now, moi), now, `Tâches de ${esc(personne(moi).nom)}`, "Tout est traité jusqu'à demain soir") +
      `<section><div class="deux-boutons"><button class="principal" data-action="revue-recommencer">Revoir les « pas fait »</button><a class="lien-bouton" href="#accueil">Accueil</a></div></section>`;
  }

  function envoler(c, fait, id) {
    const fin = () => { vus.add(id); fait ? compteur.faites++ : compteur.pasFaites++; if (navigator.vibrate) navigator.vibrate(30); basculer(id, fait); };
    if (!c) return fin();
    c.style.transition = "transform .25s ease-in, opacity .25s";
    c.style.setProperty(fait ? "--oui" : "--non", 1);
    c.style.transform = `translateX(${fait ? 150 : -150}%) rotate(${fait ? 22 : -22}deg)`;
    c.style.opacity = "0.2";
    setTimeout(fin, 230);
  }
  let glisse = null;
  document.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest("button,a,input,select")) return;
    const c = ev.target.closest(".swipable"); if (!c) return;
    glisse = { x: ev.clientX, y: ev.clientY, c, dx: 0, actif: false, pid: ev.pointerId };
  });
  document.addEventListener("pointermove", (ev) => {
    if (!glisse) return;
    const dx = ev.clientX - glisse.x, dy = ev.clientY - glisse.y;
    if (!glisse.actif) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { glisse = null; return; } // c'est un défilement
      if (Math.abs(dx) < 8) return;
      glisse.actif = true; glisse.c.style.transition = "none"; glisse.c.setPointerCapture?.(glisse.pid); glisse.c.classList.add("tenue");
    }
    glisse.dx = dx;
    glisse.c.style.transform = `translate(${dx}px,${dy * 0.15}px) rotate(${dx / 16}deg)`;
    glisse.c.style.setProperty("--oui", Math.max(0, Math.min(1, dx / 90)));
    glisse.c.style.setProperty("--non", Math.max(0, Math.min(1, -dx / 90)));
  });
  const finGlisse = () => {
    if (!glisse) return;
    const { dx, c, actif } = glisse; glisse = null;
    if (!actif) return;
    c.classList.remove("tenue");
    if (Math.abs(dx) > 90) return envoler(c, dx > 0, c.dataset.id);
    c.style.transition = "transform .25s cubic-bezier(.2,1.4,.4,1)"; c.style.transform = ""; c.style.setProperty("--oui", 0); c.style.setProperty("--non", 0);
  };
  document.addEventListener("pointerup", finGlisse);
  document.addEventListener("pointercancel", finGlisse);

  // ---------- État de chaque mode (sert à l'accueil et aux vues) ----------
  const dt = (x) => new Date(x.length > 10 ? x + ":00" : x + "T00:00:00");
  function etatMedot(now) {
    const ph = D.medot.phases, j = iso(now);
    let i = ph.findIndex((p) => now >= dt(p.debut) && now <= dt(p.fin));
    const avant = now < dt(ph[0].debut), apres = now > dt(ph[ph.length - 1].fin);
    if (i < 0) i = avant ? -1 : apres ? ph.length : ph.findIndex((p) => dt(p.debut) > now);
    const prochaine = D.medot.reunions.map((r) => ({ ...r, quand: dateLocale(r.date, r.heure || "23:59") })).filter((r) => r.quand >= now || (!r.heure && r.date >= j)).sort((a, b) => a.quand - b.quand)[0];
    return { i, avant, apres, prochaine };
  }
  function etatAto(now) {
    const liste = D.ato.liste.map((a) => {
      const t = a.tache && tacheParId(a.tache);
      const l = dateLocale(a.remis, "08:00");
      const statut = a.non_joue ? "nj" : t && estFaite(t) ? "remis" : l < now ? "retard" : "attente";
      return { ...a, t, l, statut };
    });
    const prochain = liste.find((a) => a.statut === "attente");
    if (prochain) prochain.statut = "prochain";
    const joues = liste.filter((a) => !a.non_joue);
    return { liste, prochain, remis: joues.filter((a) => a.statut === "remis").length, total: joues.length, retard: joues.filter((a) => a.statut === "retard").length };
  }
  function etatAssessment(now) {
    const es = D.echeances.filter((e) => e.mode === "assessment" && String(e.id).startsWith("ass-")).sort(triTaches);
    const prochain = es.find((e) => !estFaite(e) && limite(e) >= now);
    return { es, prochain, faits: es.filter(estFaite).length, total: es.length };
  }

  // ---------- Planifier demain ----------
  let planJour = null;
  function jourPlan(now) {
    const js = joursExercice(), dm = demainDe(now), j = iso(now);
    if (js.includes(dm)) return dm;
    if (j < js[0]) return js[0];
    return null;
  }
  function reunionsDuJour(jour) {
    const br = reunions().filter((r) => r.jour === jour).map((r) => ({ cle: r.cleAffect, titre: r.titre, libelle: r.libelle, heure: r.heure, qui: r.participants, objet: r.objet }));
    const med = D.medot.reunions.filter((r) => r.date === jour).map((r) => ({ cle: `med:${r.date}:${r.titre}`, titre: r.titre, libelle: "MEDOT", heure: r.heure, qui: r.qui }));
    return [...br, ...med].sort((a, b) => (a.heure || "99").localeCompare(b.heure || "99"));
  }
  function etatPlan(now) {
    const jour = jourPlan(now);
    if (!jour) return { jour: null };
    const rs = reunionsDuJour(jour);
    return { jour, nbReu: rs.length, nbTaches: D.echeances.filter((e) => e.date === jour).length,
      trous: rs.filter((r) => !r.qui.length).length, modifs: Object.keys(affect).filter((k) => k.includes(jour) || (k.startsWith("tache:") && (tacheParId(k.slice(6)) || {}).date === jour)).length };
  }
  function pilules(cle, qui) {
    return `<div class="pilules">${D.personnes.map((p) => `<button class="pilule ${qui.includes(p.id) ? "on" : ""}" style="--c:${p.couleur}" data-aff="${esc(cle)}" data-p="${p.id}">${qui.includes(p.id) ? "✓ " : ""}${esc(p.nom)}</button>`).join("")}</div>`;
  }
  function marqueModif(cle) {
    const a = affect[cle];
    return a ? `<div class="par">Modifié${a.par ? " par " + esc(personne(a.par).nom) : ""}, ${jourCourt(new Date(a.quand))} ${hm(new Date(a.quand))}</div>` : "";
  }
  function vueDemain(now) {
    const js = joursExercice().filter((j) => j >= auj());
    if (!js.length) return `<section><p class="discret">L'exercice est terminé.</p></section>`;
    if (!planJour || !js.includes(planJour)) planJour = jourPlan(now) || js[0];
    const chips = js.map((j) => `<button class="chip ${j === planJour ? "actif" : ""}" data-planjour="${j}">${j === auj() ? "Auj." : j === demainDe(now) ? "Demain" : jourCourt(dateLocale(j))}</button>`).join("");
    const rs = reunionsDuJour(planJour);
    const ts = D.echeances.filter((e) => e.date === planJour).sort(triTaches);
    const trous = rs.filter((r) => !r.qui.length).length, sansQui = ts.filter((e) => !e.qui.length).length;
    const charge = D.personnes.map((p) => `<div><b style="color:${p.couleur}">${esc(p.nom)}</b><span>${pluriel(rs.filter((r) => r.qui.includes(p.id)).length, "réunion")}<br>${pluriel(ts.filter((e) => e.qui.includes(p.id)).length, "tâche")}</span></div>`).join("");
    return `<section><div class="chips defile">${chips}</div></section>
      <div class="bandeau" style="--m:var(--plan)"><div class="ligne1"><div><div class="petit">Répartition du</div><div class="grand">${jourCourt(dateLocale(planJour))}</div></div>${boutonQr}</div>
        <div class="petit" style="margin-top:6px">${trous || sansQui ? `<span class="c-rouge">${trous ? pluriel(trous, "réunion") + " sans personne" : ""}${trous && sansQui ? " · " : ""}${sansQui ? pluriel(sansQui, "tâche") + " sans responsable" : ""}</span>` : "Tout est couvert."} Touchez un prénom pour l'ajouter ou le retirer, puis partagez par QR.</div></div>
      <section><h2>Charge de chacun</h2><div class="grille-charge">${charge}</div></section>
      <section><h2>Qui va en réunion ?</h2><div class="liste">${rs.map((r) => `<div class="carte plan-carte ${r.qui.length ? "" : "trou"}">
        <div class="haut"><div><b>${esc(r.titre)}</b> <span class="obj">${esc(r.libelle || "")}</span></div><div class="quand">${r.heure ? r.heure.replace(":", "") : "à fixer"}</div></div>
        ${pilules(r.cle, r.qui)}${marqueModif(r.cle)}</div>`).join("") || '<p class="discret">Aucune réunion ce jour.</p>'}</div></section>
      <section><h2>Qui fait quoi ?</h2><div class="liste">${ts.map((e) => { const k = `tache:${idTache(e)}`; return `<div class="carte plan-carte ${e.qui.length ? "" : "trou"}">
        <div class="haut"><div><b>${esc(e.titre)}</b> <span class="obj">${MODES_LIB[e.mode] || ""}</span></div><div class="quand">${e.heure ? e.heure.replace(":", "") : ""}</div></div>
        ${pilules(k, e.qui)}${marqueModif(k)}${e.perso ? `<button class="lien-suppr" data-suppr="${esc(e.id)}">Supprimer cette tâche</button>` : ""}</div>`; }).join("") || '<p class="discret">Aucune tâche ce jour.</p>'}</div></section>
      <section><h2>Ajouter une tâche</h2><div class="carte ajout">
        <input id="aj-titre" type="text" maxlength="80" placeholder="Ex. : préparer la carte d'effets pour le BUB">
        <div class="ajout-ligne"><input id="aj-heure" type="time" value="08:00"><select id="aj-mode">${["ato", "assessment", "medot", "general"].map((m) => `<option value="${m}">${MODES_LIB[m]}</option>`).join("")}</select></div>
        <button class="principal" data-action="ajouter">Ajouter pour le ${jj(planJour)}</button>
        <p class="discret">Elle est attribuée au prénom choisi en haut ; tu peux la réattribuer ensuite.</p></div></section>
      <section><div class="deux-boutons"><button class="principal" data-action="qr-montrer">Montrer mon QR</button><button class="principal secondaire" data-action="qr-scanner">Scanner un QR</button></div></section>`;
  }
  function quiActuel(cle) {
    if (affect[cle]) return affect[cle].qui;
    if (cle.startsWith("tache:")) return (tacheParId(cle.slice(6)) || {}).qui0 || [];
    if (cle.startsWith("med:")) return (D.medot.reunions.find((r) => `med:${r.date}:${r.titre}` === cle) || {}).qui0 || [];
    const titre = cle.split(":").slice(2).join(":");
    return (D.battle_rhythm.find((r) => r.titre === titre) || {}).participants || [];
  }
  function basculerAffect(cle, pid) {
    const q = new Set(quiActuel(cle));
    q.has(pid) ? q.delete(pid) : q.add(pid);
    affect[cle] = { qui: D.personnes.map((p) => p.id).filter((id) => q.has(id)), par: moi || "", quand: new Date().toISOString() };
    sauverAffect(); appliquer(); rendre();
  }
  function ajouterTache() {
    const titre = $("#aj-titre").value.trim();
    if (!titre) { $("#aj-titre").focus(); return; }
    perso.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: planJour, heure: $("#aj-heure").value || "", titre, mode: $("#aj-mode").value, qui: moi ? [moi] : [], quand: new Date().toISOString() });
    sauverPerso(); appliquer(); rendre();
  }
  function supprimerTache(id) {
    const t = perso.find((x) => x.id === id); if (!t) return;
    t.suppr = true; t.quand = new Date().toISOString();
    sauverPerso(); appliquer(); rendre();
  }

  // ---------- Battle rhythm en cercle ----------
  // Cadran de 12 h comme une montre : 8 h en bas à gauche, 14 h en haut à droite. Couvre 07:00 → 19:00.
  function itemsReunions(jour) {
    return reunions().filter((r) => r.jour === jour).map((r) => ({ debut: r.debut, fin: r.fin, titre: r.titre, court: r.titre.replace(/^Point /, ""), coul: `var(--${(r.modes || [])[0] || "or"})`, qui: r.participants }));
  }
  const PHASE_COUL = { "Préalable": "var(--ph-pre)", "Phase 1": "var(--ph-1)", "Phase 2": "var(--ph-2)", "DB": "var(--ph-db)" };
  function itemsMedot(jour) {
    return (D.medot.plan?.activites || []).filter((a) => a.date === jour).map((a) => ({ debut: dateLocale(a.date, a.debut), fin: dateLocale(a.date, a.fin), titre: a.court, court: a.court.replace(/^Phase 1 \(GPPO\)$/, "GPPO").replace(/^Préalable$/, "Préalable"), coul: PHASE_COUL[a.phase] || "var(--medot)", qui: [...a.qui, ...(a.preside && !a.qui.includes(a.preside) ? [a.preside] : [])], sem: a.sem }));
  }
  function itemsAto(jour) {
    const trav = (D.ato.travail || []).filter((a) => a.date === jour).map((a) => ({ debut: dateLocale(a.date, a.debut), fin: dateLocale(a.date, a.fin), titre: a.titre, court: "ATO", coul: "var(--ato)", qui: a.qui }));
    const reu = reunions().filter((r) => r.jour === jour && (r.modes || []).includes("ato")).map((r) => ({ debut: r.debut, fin: r.fin, titre: r.titre, court: r.titre.replace(/^Point /, ""), coul: "var(--ato-reu)", qui: r.participants }));
    const rem = D.ato.liste.filter((x) => x.remis === jour && !x.non_joue).map((x) => { const d = dateLocale(jour, "08:00"); return { debut: new Date(d - 10 * 60000), fin: d, titre: `Remise CONOPS ${x.num}`, court: `▲ ${x.num}`, coul: "var(--or)", qui: [x.pilote] }; });
    return [...trav, ...reu, ...rem].sort((a, b) => a.debut - b.debut);
  }
  // Journée d'une personne : ses réunions, ses créneaux MEDOT, son travail ATO et ses remises
  function itemsPersonne(pid, jour) {
    const it = [
      ...itemsReunions(jour).filter((r) => (r.qui || []).includes(pid)),
      ...itemsMedot(jour).filter((r) => (r.qui || []).includes(pid)),
      ...itemsAto(jour).filter((r) => (r.qui || []).includes(pid)),
    ];
    const vus = new Set();
    return it.filter((r) => { const k = r.debut.getTime() + "|" + r.court; if (vus.has(k)) return false; vus.add(k); return true; })
      .sort((a, b) => a.debut - b.debut || (b.fin - b.debut) - (a.fin - a.debut));
  }
  function cadranItems(items, now, live, titre, sousTitre, jour, accent = "var(--or)") {
    // Deux couloirs quand deux créneaux se chevauchent (extérieur / intérieur)
    const fins = [0, 0];
    items.forEach((r) => { r.couloir = r.debut >= fins[0] ? 0 : 1; fins[r.couloir] = Math.max(fins[r.couloir], r.fin); });
    items.forEach((r) => { r.partage = r.couloir === 1 || items.some((x) => x !== r && x.couloir === 1 && x.debut < r.fin && x.fin > r.debut); });
    const C = 180, R = 112, L = 20;
    const ang = (d) => (((d.getHours() % 12) + d.getMinutes() / 60) / 12) * 2 * Math.PI - Math.PI / 2;
    const pt = (a, r) => [C + r * Math.cos(a), C + r * Math.sin(a)];
    const arc = (a1, a2, r) => { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); const grand = (a2 - a1 + 4 * Math.PI) % (2 * Math.PI) > Math.PI ? 1 : 0; return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${grand} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
    let svg = `<svg viewBox="-50 0 460 360" class="cadran" role="img" aria-label="${esc(titre)}">
      <defs><filter id="lueur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <linearGradient id="halo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0"><animate attributeName="stop-color" values="#7c5cff;#28c8ff;#ff5ea8;#7c5cff" dur="14s" repeatCount="indefinite"/></stop>
          <stop offset=".5" stop-color="transparent"/>
          <stop offset="1"><animate attributeName="stop-color" values="#28c8ff;#ff5ea8;#7c5cff;#28c8ff" dur="14s" repeatCount="indefinite"/></stop>
          <animateTransform attributeName="gradientTransform" type="rotate" values="0 .5 .5;360 .5 .5" dur="22s" repeatCount="indefinite"/></linearGradient>
        <radialGradient id="verre"><stop offset="0" stop-color="rgba(60,64,110,.55)"/><stop offset="1" stop-color="rgba(14,16,34,.75)"/></radialGradient></defs>
      <circle cx="${C}" cy="${C}" r="${R + L / 2 + 9}" fill="none" stroke="url(#halo)" stroke-width="2.5" class="c-halo"/>
      <circle cx="${C}" cy="${C}" r="${R + L / 2 + 3}" class="c-fond"/>
      <circle cx="${C}" cy="${C}" r="${R}" fill="none" class="c-piste" stroke-width="${L}"/>`;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI - Math.PI / 2, h = k < 7 ? k + 12 : k;
      const [x1, y1] = pt(a, R - L / 2 - 2), [x2, y2] = pt(a, R - L / 2 - 8), [tx, ty] = pt(a, R - L / 2 - 20);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="c-tic ${k % 3 ? "" : "fort"}"/>${k % 3 ? "" : `<text x="${tx}" y="${ty}" class="c-heure">${pad(h)}</text>`}`;
    }
    let enCours = null, suivante = null;
    items.forEach((r, idx) => {
      const a1 = ang(r.debut), a2 = ang(r.fin);
      const moi = concerne(r.qui);
      let op = 0.9, cls = "";
      if (live) {
        const t = (r.debut - now) / 60000;
        if (now >= r.fin) op = 0.22;
        else if (now >= r.debut) { op = 1; cls = "actif"; if (moi || !enCours) enCours = r; }
        else { op = 0.3 + 0.7 * Math.max(0, 1 - t / 240); if (t <= 30) cls = "bientot"; if (!suivante && moi) suivante = r; }
      }
      if (!moi) op *= 0.3;
      const ecart = idx % 2 ? 30 : 16;
      const [lx, ly] = pt((a1 + a2) / 2 + (a2 < a1 ? Math.PI : 0), R + L / 2 + ecart);
      if (r.sem) svg += `<path d="${arc(a1 + 0.01, a2 - 0.01, R + L / 2 + 4)}" class="c-sem" opacity="${Math.max(op, .4).toFixed(2)}"/>`;
      const rr = r.partage ? (r.couloir ? R - L / 4 - 1 : R + L / 4 + 1) : R, ep = r.partage ? L / 2 - 1 : L - 2;
      svg += `<path d="${arc(a1 + 0.012, a2 - 0.012, rr)}" class="c-arc ${cls}" stroke="${r.coul}" stroke-width="${cls === "actif" ? ep + (r.partage ? 3 : 6) : ep}" opacity="${op.toFixed(2)}" ${cls ? 'filter="url(#lueur)"' : ""}/>
        <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${lx > C + 25 ? "start" : lx < C - 25 ? "end" : "middle"}" class="c-lib ${cls}" opacity="${Math.max(op, 0.5).toFixed(2)}" fill="${r.coul}">${esc(r.court)}</text>`;
    });
    const h = now.getHours();
    if (live && h >= 7 && h < 19) {
      const a = ang(now), [x, y] = pt(a, R + L / 2 + 4), [xb, yb] = pt(a, 64);
      svg += `<line x1="${xb}" y1="${yb}" x2="${x}" y2="${y}" class="c-aiguille"/><circle cx="${x}" cy="${y}" r="5" class="c-point"/>`;
    }
    let etat = "", etat2 = "";
    if (live && enCours) { etat = enCours.titre; etat2 = `jusqu'à ${hm(enCours.fin)}`; }
    else if (live && suivante) { etat = `Puis ${suivante.titre}`; etat2 = delai(suivante.debut - now); }
    else if (live) { etat = items.length ? "Journée terminée" : "Rien ce jour"; }
    else { etat = `${items.length} créneau${items.length > 1 ? "x" : ""}`; }
    etat = etat.length > 17 ? etat.slice(0, 16) + "…" : etat;
    const d = dateLocale(jour || iso(now));
    svg += `<circle cx="${C}" cy="${C}" r="60" class="c-coeur"/>
      <text x="${C}" y="${C - 30}" class="c-titre" fill="${accent}">${esc(titre)}</text>
      ${live ? `<text x="${C}" y="${C + 3}" class="c-jour c-heure-live">${hm(now)}</text>
      <text x="${C}" y="${C + 19}" class="c-mois">${JOURS_L[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}</text>`
      : `<text x="${C}" y="${C + 4}" class="c-jour">${d.getDate()}</text>
      <text x="${C}" y="${C + 19}" class="c-mois">${JOURS_L[d.getDay()]} · ${MOIS[d.getMonth()]}</text>`}
      <text x="${C}" y="${C + 37}" class="c-etat">${esc(etat)}</text>
      <text x="${C}" y="${C + 50}" class="c-etat2">${esc(etat2)}</text></svg>`;
    return svg;
  }
  function cadran(jour, now, live) { return cadranItems(itemsReunions(jour), now, live, "RÉUNIONS", "", jour); }

  // ---------- Ambiance jour / nuit ----------
  // Le ciel suit l'heure : nuit étoilée, aube, ciel de jour, coucher de soleil. Clins d'œil au repas et à l'apéro.
  const CIEL = [ // heure, haut, milieu, bas, étoiles, aurore
    [0, "#000000", "#04040c", "#07061a", 1, 0.9], [5, "#000000", "#04040c", "#07061a", 1, 0.9],
    [6.5, "#06040f", "#1a0f2c", "#3a1d33", 0.5, 1], [8.5, "#030812", "#0a1a33", "#12305a", 0.15, 0.8],
    [12, "#030914", "#0b2140", "#173f6e", 0.08, 0.75], [16, "#05081a", "#14204a", "#2c2f66", 0.12, 0.8],
    [18, "#07040f", "#211232", "#4a2338", 0.3, 1], [19.5, "#030208", "#0e0a22", "#1c1036", 0.7, 0.95],
    [21, "#000000", "#04040c", "#07061a", 1, 0.9], [24, "#000000", "#04040c", "#07061a", 1, 0.9]];
  const mix = (a, b, t) => { const x = (h) => parseInt(h.slice(1), 16); const A = x(a), B = x(b); const c = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return `rgb(${c(16)},${c(8)},${c(0)})`; };
  function heureAmbiance(n) {
    const force = new URLSearchParams(location.search).get("ambiance"); // ex. ?ambiance=18:10 pour prévisualiser
    if (force && /^\d{1,2}:\d{2}$/.test(force)) { const [h, m] = force.split(":").map(Number); return h + m / 60; }
    return n.getHours() + n.getMinutes() / 60;
  }
  function ambiance(n) {
    const h = heureAmbiance(n);
    let i = CIEL.findIndex((k, j) => h >= k[0] && h < CIEL[j + 1][0]); if (i < 0) i = 0;
    const [h1, a1, b1, c1, e1, n1] = CIEL[i], [h2, a2, b2, c2, e2, n2] = CIEL[i + 1], t = (h - h1) / (h2 - h1);
    const r = document.documentElement.style;
    r.setProperty("--ciel1", mix(a1, a2, t)); r.setProperty("--ciel2", mix(b1, b2, t)); r.setProperty("--ciel3", mix(c1, c2, t));
    r.setProperty("--neb", (n1 + (n2 - n1) * t).toFixed(2));
    window.__etoiles = e1 + (e2 - e1) * t;
  }


  // Carrousel de trois cadrans : la journée de Simon, de Flo et d'Alex
  let carIndex = Number(sessionStorage.getItem("g5-car") || 0), cadJour = null;
  function blocCadran(now) {
    const js = joursExercice(), j = iso(now);
    const live = js.includes(j);
    const jour = live ? j : (j < js[0] ? js[0] : js[js.length - 1]);
    const cj = cadJour && js.includes(cadJour) ? cadJour : jour, cjLive = live && cj === j;
    const ordre = ["simon", "florian", "alexandre"].map(personne).filter(Boolean);
    const slides = ordre.map((p) => ({ nom: p.nom, html: cadranItems(itemsPersonne(p.id, cj), now, cjLive, p.nom.toUpperCase(), "", cj, p.couleur) }));
    return `<section class="carrousel"><div class="car-piste" id="piste">${slides.map((sl, k) => `<div class="car-slide" data-k="${k}">${sl.html}</div>`).join("")}</div>
      <div class="car-points">${slides.map((sl, k) => `<button class="car-point ${k === carIndex ? "on" : ""}" data-car="${k}">${sl.nom}</button>`).join("")}</div>
      <div class="seg mini">${js.map((x) => `<button class="seg-b ${x === cj ? "on" : ""}" data-cadjour="${x}">${jourCourt(dateLocale(x)).replace(/\/\d+$/, "")}</button>`).join("")}</div>
      ${live ? "" : `<div class="discret centre-txt">Exercice du ${jj(js[0])} au ${jj(js[js.length - 1])} · <a href="#agenda">Agenda</a></div>`}</section>`;
  }
  function majCarrousel() {
    const piste = $("#piste"); if (!piste) return;
    const c = piste.scrollLeft + piste.clientWidth / 2, base = piste.getBoundingClientRect().left - piste.scrollLeft;
    let best = 0, bestD = 1e9;
    piste.querySelectorAll(".car-slide").forEach((sl, k) => {
      const rc = sl.getBoundingClientRect(), m = rc.left - base + rc.width / 2, d = Math.min(1, Math.abs(m - c) / sl.offsetWidth);
      sl.style.transform = `scale(${(1 - 0.2 * d).toFixed(3)})`;
      sl.style.opacity = (1 - 0.7 * d).toFixed(2);
      sl.style.filter = d > 0.05 ? `blur(${(d * 2).toFixed(1)}px)` : "none";
      if (Math.abs(m - c) < bestD) { bestD = Math.abs(m - c); best = k; }
    });
    if (best !== carIndex) { carIndex = best; sessionStorage.setItem("g5-car", best); }
    document.querySelectorAll(".car-point").forEach((p, k) => p.classList.toggle("on", k === carIndex));
  }
  function allerSlide(k, doux = true) {
    const piste = $("#piste"); if (!piste) return;
    const sl = piste.querySelectorAll(".car-slide")[k]; if (!sl) return;
    const rc = sl.getBoundingClientRect(), g = rc.left + rc.width / 2 - piste.getBoundingClientRect().left + piste.scrollLeft;
    piste.scrollTo({ left: g - piste.clientWidth / 2, behavior: doux ? "smooth" : "instant" });
  }
  function brancherCarrousel() {
    const piste = $("#piste"); if (!piste) return;
    allerSlide(carIndex, false); majCarrousel();
    piste.addEventListener("scroll", () => requestAnimationFrame(majCarrousel), { passive: true });
  }

  // ---------- Vues ----------
  function vueAccueil(now) {
    const m = etatMedot(now), a = etatAto(now), s = etatAssessment(now);
    const ph = D.medot.phases;
    const phaseTxt = m.avant ? `Démarre le ${jj(ph[0].debut.slice(0, 10))}` : m.apres ? "Terminée" : `<b>${esc(ph[m.i].nom)}</b>`;
    const jaugeM = ph.map((p, k) => `<i class="${k < m.i ? "ok" : k === m.i ? "cours" : ""}"></i>`).join("");
    const jaugeA = a.liste.filter((x) => !x.non_joue).map((x) => `<i class="${x.statut === "remis" ? "ok" : x.statut === "prochain" ? "cours" : ""}"></i>`).join("");
    const jaugeS = s.es.map((e) => `<i class="${estFaite(e) ? "ok" : e === s.prochain ? "cours" : ""}"></i>`).join("");
    const retards = D.echeances.filter((e) => concerne(e.qui) && !estFaite(e) && limite(e) < now).length;
    const pl = etatPlan(now);
    return blocCadran(now) + `<div class="acc-grille">
      <div class="modes">
        <a class="mode" href="#medot" style="--m:var(--medot)"><div class="nom-mode">MEDOT</div><div class="sous">${esc(D.medot.but)}</div>
          <div class="etat">Phase : ${phaseTxt}</div>
          ${m.prochaine ? `<div class="etat discret">Ensuite : ${esc(m.prochaine.titre)}, ${jj(m.prochaine.date)}${m.prochaine.heure ? " " + m.prochaine.heure.replace(":", "") : ""}</div>` : ""}
          <div class="mini-jauge">${jaugeM}</div></a>
        <a class="mode" href="#ato" style="--m:var(--ato)"><div class="nom-mode">ATO</div><div class="sous">Un CONOPS par jour pour J+5, remis au G35 à 0800</div>
          <div class="etat">${a.prochain ? `Prochain : <b>CONOPS ${a.prochain.num}</b>, ${jj(a.prochain.remis)} 0800 (${delai(a.prochain.l - now)})` : "Tous les CONOPS sont remis"}</div>
          <div class="etat discret">${a.remis}/${a.total} remis${a.retard ? ` · <span class="c-rouge">${a.retard} en retard</span>` : ""}</div>
          <div class="mini-jauge">${jaugeA}</div></a>
        <a class="mode" href="#assessment" style="--m:var(--assessment)"><div class="nom-mode">ASSESSMENT</div><div class="sous">Point 8.2 au BUB chaque matin</div>
          <div class="etat">${s.prochain ? `Prochain : <b>BUB ${jourCourt(dateLocale(s.prochain.date))} 0800</b> (${delai(limite(s.prochain) - now)})` : "Tous les points 8.2 sont faits"}</div>
          <div class="etat discret">${s.faits}/${s.total} points faits · présente ${esc(personne(D.assessment.presente).nom)}</div>
          <div class="mini-jauge">${jaugeS}</div></a>
        <a class="mode" href="#demain" style="--m:var(--plan)"><div class="nom-mode">PLANIFIER DEMAIN</div><div class="sous">Qui va en réunion, qui fait quoi</div>
          <div class="etat">${pl.jour ? `<b>${jourCourt(dateLocale(pl.jour))}</b> : ${pluriel(pl.nbReu, "réunion")}, ${pluriel(pl.nbTaches, "tâche")}` : "Exercice terminé"}</div>
          <div class="etat discret">${pl.trous ? `<span class="c-rouge">${pluriel(pl.trous, "réunion")} sans personne</span>` : "Toutes les réunions sont couvertes"}${pl.modifs ? ` · ${pluriel(pl.modifs, "changement")}` : ""}</div></a>
      </div>
      ${(() => { const p = pretDemain(["ato", "assessment"], now); if (!p.es.length) return "";
        const ok = p.prets === p.es.length;
        return `<section class="zone-pret"><a class="pret ${ok ? "ok" : "ko"} lien-pret" href="#revue"><div><div class="petit">Prêt pour demain, ${jourCourt(dateLocale(p.dm))} ? ATO et assessment</div>
          <div class="grand">${ok ? "✓ Tout est prêt" : `${p.es.length - p.prets} sur ${p.es.length} pas encore prêt${p.es.length - p.prets > 1 ? "s" : ""}`}</div></div><span class="bouton-revue">Revue ⇆</span></a></section>`; })()}
      <div class="zone-pile">${pile(moi ? aTraiter(null, now, moi) : aTraiter(null, now), now, moi ? `Mes tâches à traiter · ${esc(personne(moi).nom)}` : "À traiter · toute la cellule", "Rien à traiter d'ici demain soir")}</div>
      <section class="zone-maint"><h2>Maintenant</h2><div class="grille-cartes">${cartesMaintenant(now)}</div></section>
      <section class="zone-outils"><h2>Outils</h2><div class="groupe-ios">
        <a class="ligne-ios" href="#agenda"><span class="ic" style="background:#ff9f0a"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg></span><span class="lib">Battle rhythm</span><span class="chev" aria-hidden="true"></span></a>
        <a class="ligne-ios" href="#taches"><span class="ic" style="background:#ff453a"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4 10-10"/></svg></span><span class="lib">Toutes les tâches</span>${retards ? `<span class="badge-ios">${retards}</span>` : ""}<span class="chev" aria-hidden="true"></span></a>
        <a class="ligne-ios" href="#bilan"><span class="ic" style="background:#30d158"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg></span><span class="lib">Bilan</span><span class="chev" aria-hidden="true"></span></a>
        <a class="ligne-ios" href="#" data-action="qr"><span class="ic" style="background:#0a84ff"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg></span><span class="lib">Partager par QR code</span><span class="chev" aria-hidden="true"></span></a>
        <a class="ligne-ios" href="#rappels"><span class="ic" style="background:#8e8e93"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/></svg></span><span class="lib">Réglages et rappels</span><span class="chev" aria-hidden="true"></span></a>
      </div></section></div>
      <p class="discret" style="text-align:center;margin-top:18px">Données du ${D.maj.split("-").reverse().join("/")} · ${esc(D.exercice.note || "")}<br>Version de l'appli : ${VERSION}</p>`;
  }

  function cartesMaintenant(now) {
    const rs = reunions();
    const pers = filtre === "tous" ? D.personnes : [personne(filtre)];
    return pers.map((p) => {
      const siennes = rs.filter((r) => r.participants.includes(p.id));
      const enCours = siennes.find((r) => r.debut <= now && now < r.fin);
      const suivante = siennes.find((r) => r.debut > now);
      const ech = D.echeances.filter((e) => !estFaite(e) && e.qui.includes(p.id)).sort(triTaches)[0];
      let h = `<div class="carte personne" style="--c:${p.couleur}"><div class="nom">${esc(p.nom)}</div><div class="role">${esc(p.role || "")}</div>`;
      h += enCours ? `<div class="ligne-etat">En ce moment : <b>${esc(enCours.titre)}</b> jusqu'à ${hm(enCours.fin)}</div>` : `<div class="ligne-etat libre">Pas de réunion en ce moment</div>`;
      if (suivante) h += `<div class="ligne-etat">Ensuite : <b>${esc(suivante.titre)}</b> ${suivante.jour === iso(now) ? "à" : jourCourt(suivante.debut) + " à"} ${hm(suivante.debut)}</div>`;
      if (ech) h += `<div class="ligne-etat">${limite(ech) < now ? '<span class="c-rouge">En retard</span>' : "À rendre"} : <b>${esc(ech.titre)}</b>, ${esc(libelleDate(ech))}</div>`;
      return h + "</div>";
    }).join("");
  }

  function rythmeMode(mode, now) {
    const j = joursExercice().includes(iso(now)) ? iso(now) : null;
    const lignes = D.battle_rhythm.filter((r) => (r.modes || []).includes(mode) && concerne(r.participants)).map((r) => {
      if (!j || !r.heure) return { ...r };
      const debut = dateLocale(j, r.heure); return { ...r, debut, fin: new Date(debut.getTime() + (r.duree || 60) * 60000) };
    });
    return `<div class="liste">${lignes.map((r) => carteReunion(r, now)).join("")}</div>`;
  }

  // Planning détaillé (plan retenu), jour par jour
  let medotJour = null;
  const PHASE_CLS = { "Préalable": "ph-pre", "Phase 1": "ph-1", "Phase 2": "ph-2", "DB": "ph-db" };
  function joursPlan() { return [...new Set((D.medot.plan?.activites || []).map((a) => a.date))].sort(); }
  function jourMedotDefaut(now) {
    const js = joursPlan(), j = iso(now);
    return js.includes(j) ? j : js.find((x) => x > j) || js[js.length - 1];
  }
  function blocPlan(now) {
    const P = D.medot.plan; if (!P) return "";
    const js = joursPlan();
    if (!medotJour || !js.includes(medotJour)) medotJour = jourMedotDefaut(now);
    const chips = js.map((j) => `<button class="seg-b ${j === medotJour ? "on" : ""}" data-medotjour="${j}">${j === iso(now) ? "Auj." : jourCourt(dateLocale(j))}</button>`).join("");
    const mq = medotQui ?? (moi || "tous");
    const acts = P.activites.filter((a) => a.date === medotJour && (mq === "tous" || a.qui.includes(mq) || a.preside === mq)).sort((a, b) => a.debut.localeCompare(b.debut));
    const lignes = acts.map((a) => {
      const d = dateLocale(a.date, a.debut), f = dateLocale(a.date, a.fin);
      const etat = now >= f ? "passe" : now >= d ? "encours" : "";
      const preside = a.preside === "sem" ? "CEM" : a.preside === "colonel" ? "Colonel" : personne(a.preside).nom;
      return `<div class="act ${PHASE_CLS[a.phase] || ""} ${etat} ${a.sem ? "sem" : ""}">
        <div class="act-h">${a.debut.replace(":", "")}<small>${a.fin.replace(":", "")}</small></div>
        <div class="act-c"><div class="act-t">${esc(a.titre)}</div>
          <div class="obj">${a.sem ? '<span class="badge-sem">CEM</span> ' : ""}Préside : ${esc(preside)}${a.gppo ? " · avec les correspondants" : ""}</div>
          <div class="act-l">→ ${esc(a.livrable)}</div>${tags(a.qui)}</div></div>`;
    }).join("");
    const rep = P.repartition.map((r) => `<div class="rep"><span class="tag" style="--c:${personne(r.qui).couleur}">${esc(personne(r.qui).nom)}</span><span>${esc(r.role)}</span></div>`).join("");
    return `<section><h2>${esc(P.nom)}</h2><div class="carte plan-c">
        <div class="objectif">${esc(P.objectif)}</div><div class="obj">${esc(P.principe)}</div>
        <div class="reps">${rep}</div></div></section>
      <section><h2>Programme${mq === "tous" ? "" : " de " + esc(personne(mq).nom)}</h2>
        <div class="seg">${[{ id: "tous", nom: "Tous" }, ...D.personnes].map((p) => `<button class="seg-b ${mq === p.id ? "on" : ""}" data-medotqui="${p.id}">${esc(p.nom)}</button>`).join("")}</div>
        <div class="seg">${chips}</div>
        <div class="legende"><span class="ph-pre">Préalable</span><span class="ph-1">Phase 1</span><span class="ph-2">Phase 2</span><span class="ph-db">DB</span><span class="sem-l">Devant le CEM</span></div>
        <div class="liste">${lignes || '<p class="discret">Rien ce jour pour ce filtre.</p>'}</div>
        <p class="discret">Correspondants ${esc(P.correspondants)}</p></section>`;
  }

  function vueMedot(now) {
    const m = etatMedot(now), ph = D.medot.phases;
    const cours = ph[m.i];
    const grand = m.avant ? `Démarre le ${jj(ph[0].debut.slice(0, 10))}` : m.apres ? "MEDOT terminée" : esc(cours.nom);
    const petit = [m.avant || m.apres ? "MEDOT 2 DIV" : `Phase en cours · ${m.i + 1}/${ph.length}`, cours ? esc(cours.objet) : esc(D.medot.but)];
    const prochaine = m.prochaine ? `${m.prochaine.titre} · ${jourCourt(dateLocale(m.prochaine.date))}${m.prochaine.heure ? " " + m.prochaine.heure.replace(":", "") : ", heure à fixer"}` : "";
    const frise = ph.map((p, k) => {
      const cls = k < m.i ? "faite" : k === m.i ? "cours" : "";
      const d1 = p.debut.slice(0, 10), d2 = p.fin.slice(0, 10), h1 = p.debut.slice(11).replace(":", ""), h2 = p.fin.slice(11).replace(":", "");
      const hh = (h) => h && h !== "0000" && h !== "2359" ? " " + h : "";
      const dates = d1 === d2 ? `${jourCourt(dateLocale(d1))}${hh(h1) && hh(h2) ? hh(h1) + " → " + h2 : ""}` : `${jourCourt(dateLocale(d1))}${hh(h1)} → ${jourCourt(dateLocale(d2))}${hh(h2)}`;
      return `<div class="phase ${cls}"><div class="rail"><div class="point"></div><div class="trait"></div></div>
        <div class="corps"><div class="carte"><div class="dates">${dates}</div><b>${esc(p.nom)}</b>${k === m.i ? '<span class="etiquette">en cours</span>' : ""}
        <div class="obj">${esc(p.objet)}</div>${k === m.i || cls === "" ? `<ul>${p.etapes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></div></div>`;
    }).join("");
    const reus = D.medot.reunions.filter((r) => concerne(r.qui)).map((r) => {
      const debut = r.heure ? dateLocale(r.date, r.heure) : null;
      return { ...r, jour: r.date, debut, fin: debut ? new Date(debut.getTime() + 90 * 60000) : r.date < iso(now) ? new Date(0) : null };
    });
    const taches = D.echeances.filter((e) => e.mode === "medot" && concerne(e.qui));
    return bandeau("medot", grand, petit, prochaine ? "Prochaine : " + esc(prochaine) : "") + blocPlan(now) + pileMode("medot", now) + `
      <section><h2>Planning jusqu'à l'OPORD 2 DIV</h2><div class="frise">${frise}</div>
        <p class="discret">${esc(D.medot.note || "")}</p></section>
      <section><h2>Grandes réunions MEDOT</h2><div class="liste">${reus.map((r) => carteReunion(r, now, true)).join("") || '<p class="discret">Aucune pour ce filtre.</p>'}</div></section>
      <section><h2>Tâches MEDOT</h2>${listeTaches(taches, now)}</section>
      <section><h2>Dans le battle rhythm</h2>${rythmeMode("medot", now)}</section>`;
  }

  function vueAto(now) {
    const a = etatAto(now);
    const LIB = { remis: "REMIS", retard: "EN RETARD", prochain: "PROCHAIN", attente: "À VENIR", nj: "NON JOUÉ" };
    const cartes = a.liste.map((x) => `<div class="carte ato-carte ${x.non_joue ? "nj" : ""}"><span class="statut ${x.statut}">${LIB[x.statut]}</span>
      <div class="num">${esc(x.num)}</div>
      <dl><dt>Jour ATO</dt><dd>${jj(x.jour)}</dd><dt>Conçu le</dt><dd>${jj(x.concu)}</dd><dt>Remis</dt><dd>${jj(x.remis)} 0800</dd></dl>${tags([x.pilote])}</div>`).join("");
    const grand = a.prochain ? `CONOPS ${esc(a.prochain.num)}` : "Tous remis";
    const petit = [a.prochain ? "Prochain à remettre au G35" : "ATO", a.prochain ? `Remis ${jourCourt(dateLocale(a.prochain.remis))} 0800 · conçu le ${jj(a.prochain.concu)} · ${esc(personne(a.prochain.pilote).nom)}` : esc(D.ato.regle)];
    const autres = D.echeances.filter((e) => e.mode === "ato" && concerne(e.qui));
    return bandeau("ato", grand, petit, a.prochain ? delai(a.prochain.l - now) : `${a.remis}/${a.total} remis`) + pileMode("ato", now) + blocPret("ato", now) + `
      <section><div class="entete-section"><h2>Les CONOPS du G5</h2><span class="discret">${a.remis}/${a.total} remis</span></div>
        <div class="grille-ato">${cartes}</div><p class="discret">${esc(D.ato.regle)} ${esc(D.ato.note || "")}</p></section>
      <section><h2>Cocher un CONOPS remis</h2>${listeTaches(autres, now)}</section>
      <section><h2>Dans le battle rhythm</h2>${rythmeMode("ato", now)}</section>`;
  }

  function vueAssessment(now) {
    const s = etatAssessment(now);
    const grand = s.prochain ? `BUB ${jourCourt(dateLocale(s.prochain.date))} 0800` : "Tous faits";
    const petit = ["Prochain point 8.2", `Présenté par ${esc(personne(D.assessment.presente).nom)} · ${s.faits}/${s.total} faits`];
    const contenu = D.assessment.contenu.map((c) => `<div class="carte"><b>${esc(c.titre)}</b><span>${esc(c.detail)}</span></div>`).join("");
    return bandeau("assessment", grand, petit, s.prochain ? delai(limite(s.prochain) - now) : "") + pileMode("assessment", now) + blocPret("assessment", now) + `
      <section><h2>Contenu du point 8.2</h2><div class="grille-contenu">${contenu}</div></section>
      <section><h2>Points 8.2, jour par jour</h2>${listeTaches(s.es.filter((e) => concerne(e.qui)), now, "Le point 8.2 est porté par " + esc(personne(D.assessment.presente).nom) + ".")}</section>
      <section><h2>Dans le battle rhythm</h2>${rythmeMode("assessment", now)}</section>`;
  }

  function vueAgenda(now) {
    const js = joursExercice();
    if (!jourChoisi) jourChoisi = js.includes(auj()) ? auj() : (auj() < js[0] ? js[0] : js[js.length - 1]);
    const chips = js.map((j) => `<button class="chip ${j === jourChoisi ? "actif" : ""}" data-jour="${j}">${j === auj() ? "Auj." : jourCourt(dateLocale(j))}</button>`).join("");
    const rs = reunions().filter((r) => r.jour === jourChoisi && concerne(r.participants));
    const aCaler = D.battle_rhythm.filter((r) => !r.heure && concerne(r.participants));
    const live = jourChoisi === auj();
    return `<section><div class="chips defile">${chips}</div></section>
      <section class="bloc-cadran">${cadran(jourChoisi, now, live)}</section>
      <section><div class="liste">${rs.map((r) => carteReunion(r, now)).join("") || '<p class="discret">Aucune réunion pour ce filtre.</p>'}</div></section>
      ${aCaler.length ? `<section><h2>À caler</h2><div class="liste">${aCaler.map((r) => carteReunion(r, now)).join("")}</div></section>` : ""}`;
  }

  let vueTaches = "afaire";
  function vueToutesTaches(now) {
    const es = D.echeances.filter((e) => concerne(e.qui)).filter((e) => vueTaches === "toutes" || (vueTaches === "faites") === estFaite(e));
    const chip = (v, t) => `<button class="chip petit ${vueTaches === v ? "actif" : ""}" data-vt="${v}">${t}</button>`;
    return `<section><div class="entete-section"><h2>${es.length} tâche${es.length > 1 ? "s" : ""}</h2><div class="chips">${chip("afaire", "À faire")}${chip("toutes", "Toutes")}${chip("faites", "Faites")}</div></div>
      <p class="discret">${texteEtatPartage()}</p>${listeTaches(es, now, vueTaches === "afaire" ? "Tout est fait pour ce filtre." : "Rien à afficher.")}</section>`;
  }

  function chiffres(liste, now) {
    const faites = liste.filter(estFaite).length, retard = liste.filter((e) => !estFaite(e) && limite(e) < now).length;
    return { total: liste.length, faites, retard, afaire: liste.length - faites - retard };
  }
  const pct = (c) => c.total ? Math.round(100 * c.faites / c.total) : 0;
  const grilleChiffres = (c) => `<div class="grille-chiffres"><div><b class="c-vert">${c.faites}</b><span>faites</span></div><div><b class="c-or">${c.afaire}</b><span>à venir</span></div><div><b class="c-rouge">${c.retard}</b><span>en retard</span></div></div>`;

  function vueBilan(now) {
    const liste = D.echeances.filter((e) => concerne(e.qui));
    const g = chiffres(liste, now);
    const MODES = [["medot", "MEDOT"], ["ato", "ATO"], ["assessment", "Assessment"], ["general", "Divers"]];
    const lignes = MODES.map(([m, t]) => { const c = chiffres(liste.filter((e) => (e.mode || "general") === m), now); return c.total ? `<tr><td>${t}</td><td class="c-vert">${c.faites}</td><td class="c-or">${c.afaire}</td><td class="c-rouge">${c.retard}</td><td><b>${pct(c)} %</b></td></tr>` : ""; }).join("");
    const pers = D.personnes.map((p) => { const c = chiffres(D.echeances.filter((e) => e.qui.includes(p.id)), now);
      return `<div class="carte personne" style="--c:${p.couleur}"><div style="display:flex;justify-content:space-between"><span class="nom">${esc(p.nom)}</span><b>${pct(c)} %</b></div><div class="jauge"><div style="width:${pct(c)}%"></div></div>${grilleChiffres(c)}</div>`; }).join("");
    const retard = liste.filter((e) => !estFaite(e) && limite(e) < now).sort(triTaches);
    const bientot = liste.filter((e) => !estFaite(e) && limite(e) >= now && limite(e) - now < 48 * 3600e3).sort(triTaches);
    return `<section><div class="carte"><div class="gros">${pct(g)} %</div><div class="discret">${g.faites} tâches faites sur ${g.total}${filtre === "tous" ? "" : " · " + esc(personne(filtre).nom)}</div><div class="jauge"><div style="width:${pct(g)}%"></div></div>${grilleChiffres(g)}</div></section>
      <section><h2>Par mode</h2><table class="bilan-modes"><thead><tr><th>Mode</th><th>Faites</th><th>À venir</th><th>Retard</th><th>%</th></tr></thead><tbody>${lignes}</tbody></table></section>
      <section><h2>Par personne</h2><div class="grille-cartes">${pers}</div></section>
      <section><h2>En retard</h2>${retard.length ? `<div class="liste">${retard.map((e) => carteTache(e, now, false)).join("")}</div>` : '<p class="discret c-vert">Aucune tâche en retard.</p>'}</section>
      <section><h2>Dans les 48 h</h2>${bientot.length ? `<div class="liste">${bientot.map((e) => carteTache(e, now, false)).join("")}</div>` : '<p class="discret">Rien d\'autre dans les 48 h.</p>'}</section>`;
  }

  function vueRappels() {
    const notif = !("Notification" in window) ? "Ce navigateur ne permet pas les notifications. Sur iPhone : installe d'abord l'appli sur l'écran d'accueil."
      : Notification.permission === "granted" ? `Activées pour : ${moi ? esc(personne(moi).nom) : "toute la cellule"}.`
      : Notification.permission === "denied" ? "Refusées dans les réglages du navigateur." : "";
    const R = reglages();
    return `<section><h2>Sur ce téléphone, je suis</h2><div class="seg">${[{ id: "tous", nom: "Personne" }, ...D.personnes].map((p) => `<button class="seg-b ${(moi || "tous") === p.id ? "on" : ""}" data-filtre="${p.id}">${esc(p.nom)}</button>`).join("")}</div>
      <p class="discret">Sert à signer tes coches, à te montrer tes tâches à glisser et à régler tes rappels.</p></section>
    <section><div class="grille-cartes">
      <div class="carte"><h3>Synchro par QR code</h3><p class="discret">Sans réseau. Un téléphone montre son QR, l'autre le scanne ; la coche la plus récente gagne. Puis inversez.</p>
        <div class="deux-boutons"><button class="principal" data-action="qr-montrer">Montrer mon QR</button><button class="principal secondaire" data-action="qr-scanner">Scanner</button></div>
        <p class="discret">${texteEtatPartage()}</p></div>
      <div class="carte"><h3>Dans mon agenda <span class="badge">fiable</span></h3><p class="discret">Réunions et échéances de la personne choisie en haut, avec alarme. Outlook, Google, iPhone.</p>
        <button class="principal" data-action="ics">Télécharger le fichier agenda (.ics)</button></div>
      <div class="carte"><h3>Mes rappels</h3>
        <p class="discret">Réglages propres à ce téléphone${moi ? ", pour " + esc(personne(moi).nom) : " (choisis qui tu es ci-dessus pour ne recevoir que les tiens)"}.</p>
        <div class="reglages">
          <label class="reglage"><input type="checkbox" data-reglage="actif_pret" ${R.actif_pret ? "checked" : ""}><span>« Prêt pour demain ? » chaque jour à</span><input type="time" data-reglage="pret_demain" value="${esc(R.pret_demain)}"></label>
          <label class="reglage"><input type="checkbox" data-reglage="actif_reunion" ${R.actif_reunion ? "checked" : ""}><span>Réunions, avant le début</span><select data-reglage="reunion_min">${[5, 10, 15, 30].map((n) => `<option value="${n}" ${n === R.reunion_min ? "selected" : ""}>${n} min</option>`).join("")}</select></label>
          <label class="reglage"><input type="checkbox" data-reglage="actif_echeance" ${R.actif_echeance ? "checked" : ""}><span>Échéances, avant l'heure limite</span><select data-reglage="echeance_h">${[1, 2, 6, 12, 24].map((n) => `<option value="${n}" ${n === R.echeance_h ? "selected" : ""}>${n} h</option>`).join("")}</select></label>
        </div>
        ${"Notification" in window && Notification.permission !== "granted" ? '<button class="principal" data-action="notif">Autoriser les notifications</button>' : ""}
        ${"Notification" in window && Notification.permission === "granted" ? '<button class="principal secondaire" data-action="notif-test">Envoyer une notification test</button>' : ""}
        <p class="discret">${notif} Les notifications partent si l'appli a été ouverte récemment ; pour une alarme sûre, ajoute aussi le fichier agenda.</p></div>
      <div class="carte"><h3>Installer sur le téléphone</h3><p class="discret"><b>iPhone :</b> Safari, Partager, « Sur l'écran d'accueil ».<br><b>Android :</b> Chrome, menu ⋮, « Installer l'application ».</p>
        ${invite ? '<button class="principal" data-action="installer">Installer l\'appli</button>' : ""}</div>
    </div></section>`;
  }

  function texteEtatPartage() {
    if (!D.partage_url) return "Coches enregistrées sur ce téléphone ; partage par QR code.";
    return partageOk === false ? "Partage en ligne injoignable : coches gardées ici, renvoyées au retour du réseau." : "Coches partagées en ligne avec toute la cellule.";
  }

  // ---------- Rendu ----------
  function rendrePersonnes() {
    const opts = [{ id: "tous", nom: "Tous" }, ...D.personnes];
    $("#personnes").innerHTML = opts.map((p) => `<button class="chip ${filtre === p.id ? "actif" : ""}" data-filtre="${p.id}">${p.couleur ? `<span class="pastille" style="background:${p.couleur}"></span>` : ""}${esc(p.nom)}</button>`).join("");
  }
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const JOURS_L = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  function horloge() { const n = new Date(); $("#horloge").innerHTML = `G5 · Achille 2 · ${JOURS_L[n.getDay()]} ${n.getDate()} ${MOIS[n.getMonth()]} · <b>${hm(n)}</b>`; ambiance(n); }

  function rendre() {
    if (!D) return;
    const now = new Date();
    const f = { accueil: vueAccueil, medot: vueMedot, ato: vueAto, assessment: vueAssessment, agenda: vueAgenda, taches: vueToutesTaches, bilan: vueBilan, rappels: vueRappels, revue: vueRevue, demain: vueDemain }[vue] || vueAccueil;
    const y = window.scrollY;
    $("#vue").innerHTML = f(now);
    brancherCarrousel();
    window.scrollTo(0, y);
    $("#titre-vue").textContent = VUES[vue]?.titre || "G5";
    $("#retour").hidden = vue === "accueil";
    document.documentElement.style.setProperty("--accent", VUES[vue]?.couleur || "var(--or)");
    $$(".barre-onglets a").forEach((a) => a.classList.toggle("actif", a.dataset.v === vue));
    horloge();
  }

  function router() {
    const v = location.hash.replace("#", "") || "accueil";
    const change = v !== vue;
    vue = VUES[v] ? v : "accueil";
    rendre();
    if (change) window.scrollTo(0, 0);
  }

  // Délégation des clics
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-filtre],[data-jour],[data-vt],[data-action],[data-aff],[data-planjour],[data-medotjour],[data-medotqui],[data-cadjour],[data-car],[data-suppr],.bascule button");
    if (!b) return;
    if (b.dataset.aff) { basculerAffect(b.dataset.aff, b.dataset.p); return; }
    if (b.dataset.planjour) { planJour = b.dataset.planjour; rendre(); return; }
    if (b.dataset.medotqui) { medotQui = b.dataset.medotqui; rendre(); return; }
    if (b.dataset.medotjour) { medotJour = b.dataset.medotjour; rendre(); return; }
    if (b.dataset.cadjour) { cadJour = b.dataset.cadjour; rendre(); return; }
    if (b.dataset.car) { allerSlide(+b.dataset.car); return; }
    if (b.dataset.suppr) { supprimerTache(b.dataset.suppr); return; }
    if (b.dataset.filtre) { moi = b.dataset.filtre === "tous" ? "" : b.dataset.filtre; localStorage.setItem("g5-moi", moi); rendre(); return; }
    if (b.dataset.jour) { jourChoisi = b.dataset.jour; rendre(); return; }
    if (b.dataset.vt) { vueTaches = b.dataset.vt; rendre(); return; }
    if (b.parentElement?.classList.contains("bascule")) { basculer(b.parentElement.dataset.id, b.dataset.fait === "1"); return; }
    const a = b.dataset.action;
    if (a) ev.preventDefault();
    if (a === "qr") choixQr();
    else if (a === "qr-montrer") montrerQr();
    else if (a === "qr-scanner") { fermerFenetre(); scannerQr(); }
    else if (a === "ics") exporterIcs();
    else if (a === "notif") activerNotif();
    else if (a === "installer") invite?.prompt();
    else if (a === "ajouter") ajouterTache();
    else if (a === "swipe") envoler(document.querySelector(`.pile .swipable[data-id="${CSS.escape(b.dataset.id)}"]`), b.dataset.fait === "1", b.dataset.id);
    else if (a === "revue-recommencer") { for (const id of [...vus]) { const e = tacheParId(id); if (e && !estFaite(e)) vus.delete(id); } rendre(); }
    else if (a === "notif-test") notifier("Test G5", "Les notifications marchent sur ce téléphone.", "test");
  });
  document.addEventListener("change", (ev) => {
    const r = ev.target.dataset.reglage; if (!r) return;
    const R = JSON.parse(localStorage.getItem("g5-rappels") || "{}");
    R[r] = ev.target.type === "checkbox" ? ev.target.checked : ev.target.type === "time" ? ev.target.value : Number(ev.target.value);
    localStorage.setItem("g5-rappels", JSON.stringify(R));
  });
  $("#retour").onclick = () => { location.hash = "#accueil"; };

  function basculer(id, fait) {
    etats[id] = { fait, par: moi || "", quand: new Date().toISOString() };
    localStorage.setItem("g5-etats", JSON.stringify(etats));
    envoyer(id);
    rendre();
  }

  // ---------- Partage en ligne (facultatif, Google Apps Script) ----------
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
      const j = await (await fetch(D.partage_url, { cache: "no-store" })).json();
      for (const [id, s] of Object.entries(j.etats || {})) if (!enAttente.includes(id)) etats[id] = s;
      localStorage.setItem("g5-etats", JSON.stringify(etats));
      partageOk = true;
    } catch { partageOk = false; }
    rendre();
  }

  // ---------- Synchro sans réseau par QR code ----------
  // Format : G5Q1:<hash>.<0|1>.<n° personne>.<minute base 36>;...
  const hacher = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const minute = (q) => Math.floor(new Date(q).getTime() / 60000);
  const masque = (qui) => D.personnes.reduce((m, p, i) => m | (qui.includes(p.id) ? 1 << i : 0), 0).toString(36);
  const deMasque = (m) => D.personnes.filter((_, i) => parseInt(m, 36) & (1 << i)).map((p) => p.id);
  const LETTRE = { ato: "a", assessment: "s", medot: "m", general: "g" }, DE_LETTRE = { a: "ato", s: "assessment", m: "medot", g: "general" };
  function charge() {
    const coches = Object.entries(etats).map(([id, s]) => {
      const n = D.personnes.findIndex((p) => p.id === s.par);
      return [hacher(id), s.fait ? 1 : 0, n < 0 ? "" : n, minute(s.quand).toString(36)].join(".");
    }).join(";");
    const rep = Object.entries(affect).map(([k, a]) => [hacher(k), masque(a.qui), minute(a.quand).toString(36), Math.max(-1, D.personnes.findIndex((p) => p.id === a.par)) + 1].join(".")).join(";");
    const pers = perso.map((t) => [t.id, t.date.replace(/-/g, ""), (t.heure || "").replace(":", ""), LETTRE[t.mode] || "g", masque(t.qui || []), minute(t.quand).toString(36), t.suppr ? 1 : 0, encodeURIComponent(t.titre)].join(",")).join(";");
    return `G5Q2:${coches}|${rep}|${pers}`;
  }
  function clesConnues() {
    const m = {};
    for (const r of reunions()) m[hacher(r.cleAffect)] = r.cleAffect;
    for (const r of D.medot.reunions) { const k = `med:${r.date}:${r.titre}`; m[hacher(k)] = k; }
    for (const e of D.echeances) { const k = `tache:${idTache(e)}`; m[hacher(k)] = k; }
    return m;
  }
  function fusionner(txt) {
    let coches = "", rep = "", pers = "";
    if (txt.startsWith("G5Q1:")) coches = txt.slice(5);
    else if (txt.startsWith("G5Q2:")) [coches, rep = "", pers = ""] = txt.slice(5).split("|");
    else throw new Error("Ce QR ne vient pas de l'appli G5.");
    let ajoutees = 0, repart = 0;
    // 1. Tâches ajoutées
    for (const part of pers.split(";").filter(Boolean)) {
      const [id, d8, h4, l, m, t, sup, titre] = part.split(",");
      const q = parseInt(t, 36), loc = perso.find((x) => x.id === id);
      if (loc && minute(loc.quand) >= q) continue;
      const tache = { id, date: `${d8.slice(0, 4)}-${d8.slice(4, 6)}-${d8.slice(6, 8)}`, heure: h4 ? `${h4.slice(0, 2)}:${h4.slice(2)}` : "", titre: decodeURIComponent(titre || ""), mode: DE_LETTRE[l] || "general", qui: deMasque(m), quand: new Date(q * 60000).toISOString(), suppr: sup === "1" };
      if (loc) Object.assign(loc, tache); else { perso.push(tache); if (!tache.suppr) ajoutees++; }
    }
    sauverPerso(); appliquer();
    // 2. Répartition
    const cles = clesConnues();
    for (const part of rep.split(";").filter(Boolean)) {
      const [h, m, t, n] = part.split(".");
      const k = cles[h]; if (!k) continue;
      const q = parseInt(t, 36);
      if (affect[k] && minute(affect[k].quand) >= q) continue;
      affect[k] = { qui: deMasque(m), par: n && n !== "0" ? (D.personnes[+n - 1] || {}).id || "" : "", quand: new Date(q * 60000).toISOString() };
      repart++;
    }
    sauverAffect(); appliquer();
    // 3. Coches
    const parHash = {};
    D.echeances.forEach((e) => parHash[hacher(idTache(e))] = idTache(e));
    let changees = 0, recues = 0;
    for (const part of coches.split(";").filter(Boolean)) {
      const [h, f, n, t] = part.split(".");
      const id = parHash[h];
      if (!id) continue;
      recues++;
      const m = parseInt(t, 36), loc = etats[id];
      if (loc && minute(loc.quand) >= m) continue;
      const fait = f === "1";
      if ((loc ? !!loc.fait : !!(tacheParId(id) || {}).fait) !== fait) changees++;
      etats[id] = { fait, par: n === "" ? "" : (D.personnes[+n] || {}).id || "", quand: new Date(m * 60000).toISOString() };
      if (D.partage_url && !enAttente.includes(id)) enAttente.push(id);
    }
    localStorage.setItem("g5-etats", JSON.stringify(etats));
    localStorage.setItem("g5-en-attente", JSON.stringify(enAttente));
    viderFile(); rendre();
    return { recues, changees, repart, ajoutees };
  }

  let flux = null, boucle = null;
  function fermerFenetre() {
    if (boucle) cancelAnimationFrame(boucle), boucle = null;
    if (flux) flux.getTracks().forEach((t) => t.stop()), flux = null;
    $("#fenetre").hidden = true; $("#fenetre-corps").innerHTML = "";
  }
  function ouvrirFenetre(titre, html) { $("#fenetre-titre").textContent = titre; $("#fenetre-corps").innerHTML = html; $("#fenetre").hidden = false; }
  $("#fenetre-fermer").onclick = fermerFenetre;
  $("#fenetre").addEventListener("click", (e) => { if (e.target.id === "fenetre") fermerFenetre(); });

  function choixQr() {
    const nb = Object.keys(etats).length;
    ouvrirFenetre("Partager par QR code", `<p class="discret">Rapprochez deux téléphones. L'un montre son QR, l'autre le scanne : coches, répartition et tâches ajoutées passent ; pour chaque élément, le plus récent gagne. Puis inversez.</p>
      <div class="deux-boutons"><button class="principal" data-action="qr-montrer">Montrer mon QR</button><button class="principal secondaire" data-action="qr-scanner">Scanner</button></div>`);
  }
  function montrerQr() {
    const q = qrcode(0, "M"); q.addData(charge()); q.make();
    const nb = Object.keys(etats).length + Object.keys(affect).length + perso.length;
    ouvrirFenetre("Mon QR", `<div class="qr-boite">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
      <p class="discret">${pluriel(nb, "élément")} de ce téléphone (coches, répartition, tâches ajoutées). L'autre téléphone appuie sur « QR ⇄ » puis « Scanner ». Monte la luminosité si la lecture traîne.</p>
      <button class="principal secondaire" data-action="qr-scanner">Puis scanner le sien</button>`);
  }
  async function scannerQr() {
    if (!navigator.mediaDevices?.getUserMedia) { ouvrirFenetre("Scanner", `<p>La caméra n'est pas disponible ici. Ouvre l'appli depuis son lien https ou depuis l'icône installée.</p>`); return; }
    ouvrirFenetre("Scanner un QR", `<div class="camera"><video id="video" playsinline muted autoplay></video><div class="viseur"></div></div><p class="discret">Vise le QR de l'autre téléphone.</p>`);
    try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); }
    catch { $("#fenetre-corps").innerHTML = `<p>Accès à la caméra refusé. Autorise-le dans les réglages du navigateur, puis réessaie.</p>`; return; }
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
      const { recues, changees, repart, ajoutees } = fusionner(txt);
      if (navigator.vibrate) navigator.vibrate(80);
      ouvrirFenetre("Synchro faite", `<p class="resultat">✓ <b>${pluriel(changees, "coche")}</b> mise${changees > 1 ? "s" : ""} à jour (sur ${recues} reçue${recues > 1 ? "s" : ""})<br>✓ <b>${pluriel(repart, "changement")}</b> de répartition<br>✓ <b>${pluriel(ajoutees, "tâche")}</b> ajoutée${ajoutees > 1 ? "s" : ""}</p>
        <p class="discret">Montre maintenant ton QR à l'autre téléphone pour qu'il reçoive aussi tes coches.</p>
        <button class="principal" data-action="qr-montrer">Montrer mon QR</button>`);
    } catch (e) {
      ouvrirFenetre("QR non reconnu", `<p>${esc(e.message)}</p><button class="principal" data-action="qr-scanner">Réessayer</button>`);
    }
  }

  // ---------- Export agenda (.ics) ----------
  const icsDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const icsTxt = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const VTZ = ["BEGIN:VTIMEZONE", "TZID:Europe/Paris",
    "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "END:STANDARD",
    "BEGIN:DAYLIGHT", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "END:DAYLIGHT",
    "END:VTIMEZONE"];
  function exporterIcs() {
    const avance = Number(reglages().reunion_min || 10);
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//G5//Battle rhythm//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:G5 ${moi ? personne(moi).nom : "cellule"}`, ...VTZ];
    for (const r of reunions().filter((r) => concerneMoi(r.participants))) {
      L.push("BEGIN:VEVENT", `UID:${r.cle.replace(/[^a-z0-9-]/gi, "")}@g5-br`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Paris:${icsDate(r.debut)}`, `DTEND;TZID=Europe/Paris:${icsDate(r.fin)}`,
        `SUMMARY:${icsTxt(r.titre + " · " + r.libelle)}`,
        `DESCRIPTION:${icsTxt(`${r.objet}\nPilote : ${r.pilote}\nG5 : ${r.participants.map((id) => personne(id).nom).join(", ")}${r.note ? "\n" + r.note : ""}`)}`,
        "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTxt(r.titre)}`, `TRIGGER:-PT${avance}M`, "END:VALARM", "END:VEVENT");
    }
    for (const e of D.echeances.filter((e) => !estFaite(e) && concerneMoi(e.qui) && e.mode !== "assessment")) {
      const uid = `ech-${idTache(e).replace(/[^a-z0-9-]/gi, "").slice(0, 40)}@g5-br`;
      const resume = `À rendre : ${e.titre}${e.libelle_date ? " (" + e.libelle_date + ")" : ""}`;
      const desc = `${e.pour ? "À remettre au " + e.pour + "\n" : ""}Qui : ${e.qui.map((id) => personne(id).nom).join(", ")}`;
      L.push("BEGIN:VEVENT", `UID:${uid}`, `DTSTAMP:${stamp}`);
      if (e.heure) { const d = dateLocale(e.date, e.heure); L.push(`DTSTART;TZID=Europe/Paris:${icsDate(d)}`, `DTEND;TZID=Europe/Paris:${icsDate(new Date(d.getTime() + 15 * 60000))}`); }
      else { const d = dateLocale(e.date), f = new Date(d); f.setDate(f.getDate() + 1); L.push(`DTSTART;VALUE=DATE:${iso(d).replace(/-/g, "")}`, `DTEND;VALUE=DATE:${iso(f).replace(/-/g, "")}`); }
      L.push(`SUMMARY:${icsTxt(resume)}`, `DESCRIPTION:${icsTxt(desc)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTxt(resume)}`, `TRIGGER:${e.heure ? "-PT12H" : "-PT6H"}`, "END:VALARM", "END:VEVENT");
    }
    L.push("END:VCALENDAR");
    const txt = L.map((l) => l.length <= 74 ? l : l.match(/.{1,60}/g).join("\r\n ")).join("\r\n") + "\r\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
    a.download = `G5-${moi ? personne(moi).nom : "cellule"}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------- Notifications locales ----------
  async function activerNotif() {
    if (!("Notification" in window)) return;
    const p = await Notification.requestPermission();
    if (p === "granted") notifier("Rappels activés", "Tu recevras tes rappels sur ce téléphone.", "test");
    rendre();
  }
  async function notifier(titre, corps, tag) {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) return reg.showNotification(titre, { body: corps, tag, icon: "icon-192.png", badge: "icon-192.png" });
      new Notification(titre, { body: corps, tag, icon: "icon-192.png" });
    } catch (e) { console.warn(e); }
  }
  function verifierRappels() {
    if (!D || !("Notification" in window) || Notification.permission !== "granted") return;
    const R = reglages(), now = new Date(), t0 = now.getTime();
    const deja = JSON.parse(localStorage.getItem("g5-notifies") || "[]");
    const ajouter = (k) => { deja.push(k); localStorage.setItem("g5-notifies", JSON.stringify(deja.slice(-400))); };
    if (R.actif_reunion) for (const r of reunions()) {
      if (!concerneMoi(r.participants)) continue;
      const t = r.debut.getTime() - t0;
      if (t > 0 && t <= R.reunion_min * 60000 && !deja.includes(r.cle)) { ajouter(r.cle); notifier(`${r.titre} à ${hm(r.debut)}`, `${r.libelle} · ${r.participants.map((id) => personne(id).nom).join(", ")}`, r.cle); }
    }
    if (R.actif_echeance) for (const e of D.echeances) {
      if (estFaite(e) || !e.heure || !concerneMoi(e.qui)) continue;
      const k = `ech-${idTache(e)}-${R.echeance_h}`, t = limite(e).getTime() - t0;
      if (t > 0 && t <= R.echeance_h * 3600e3 && !deja.includes(k)) { ajouter(k); notifier(`À rendre ${libelleDate(e)}`, `${e.titre} · ${e.qui.map((id) => personne(id).nom).join(", ")}`, k); }
    }
    if (R.actif_pret && R.pret_demain) {
      const k = `pret-${iso(now)}`, [h, m] = R.pret_demain.split(":").map(Number);
      const heure = new Date(now); heure.setHours(h, m, 0, 0);
      if (now >= heure && t0 - heure.getTime() < 3 * 3600e3 && !deja.includes(k)) {
        const p = pretDemain(["ato", "assessment"], now);
        if (p.es.length) { ajouter(k); notifier("Prêt pour demain ?", p.prets === p.es.length ? "Tout est prêt pour demain." : `${p.es.length - p.prets} sur ${p.es.length} pas encore prêt. Ouvre la revue.`, k); }
      }
    }
  }

  // ---------- Démarrage ----------
  let invite = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invite = e; if (vue === "rappels") rendre(); });
  window.addEventListener("hashchange", router);
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then((reg) => reg.update()).catch(() => {});
    // Nouvelle version installée : on recharge une fois pour l'afficher tout de suite
    let recharge = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!recharge && navigator.serviceWorker.controller) { recharge = true; location.reload(); } });
  }

  async function charger() {
    D = await (await fetch("data.json", { cache: "no-cache" })).json();
    preparerDonnees();
    appliquer();
    router();
    recupererPartage();
  }
  window.__g5 = { charge: () => charge(), fusionner: (t) => fusionner(t) }; // pour les tests
  charger().catch((e) => { $("#vue").innerHTML = `<p class="discret">Impossible de charger data.json (${esc(e.message)}).</p>`; });
  setInterval(() => {
    if (!D) return;
    verifierRappels();
    const saisie = document.activeElement && ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName);
    if (!$("#fenetre").hidden || saisie || glisse) return horloge();
    rendre();
  }, 30000);
  setInterval(() => { if (D && !document.hidden) recupererPartage(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D) charger().then(verifierRappels); });
})();

// ---------- Ciel étoilé animé (étoiles qui scintillent, étoile filante de temps en temps) ----------
(() => {
  const c = document.getElementById("ciel"); if (!c) return;
  const ctx = c.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W, H, etoiles = [], filante = null, dernier = 0;
  const TEINTES = ["255,255,255", "200,215,255", "255,225,200", "190,170,255", "160,220,255"];
  function taille() {
    const r = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight; c.width = W * r; c.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
    const n = Math.round(W * H / 3600);
    etoiles = Array.from({ length: n }, () => {
      // Plus d'étoiles le long d'une bande diagonale : la voie lactée
      const t = Math.random(), bande = Math.random() < 0.35;
      const x = bande ? t * W : Math.random() * W;
      const y = bande ? H * 0.15 + t * H * 0.6 + (Math.random() - 0.5) * H * 0.22 : Math.random() * H;
      return { x, y, r: Math.random() * 0.9 + 0.15, p: Math.random() * 6.28, v: 0.4 + Math.random() * 1.6, t: TEINTES[Math.random() * TEINTES.length | 0] };
    });
  }
  function dessiner(ms) {
    if (document.hidden) { requestAnimationFrame(dessiner); return; }
    if (ms - dernier < 40) { requestAnimationFrame(dessiner); return; } // ~25 images/s, économe en batterie
    dernier = ms;
    ctx.clearRect(0, 0, W, H);
    const s = ms / 1000;
    for (const e of etoiles) {
      const a = (calme ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(e.p + s * e.v))) * (window.__etoiles ?? 1);
      if (a < 0.02) continue;
      ctx.fillStyle = `rgba(${e.t},${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.28); ctx.fill();
    }
    if (!calme) {
      if (!filante && (window.__etoiles ?? 1) > 0.5 && Math.random() < 0.0015) filante = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.4, vx: 7 + Math.random() * 4, vy: 3 + Math.random() * 2, vie: 1 };
      if (filante) {
        const f = filante, g = ctx.createLinearGradient(f.x, f.y, f.x - f.vx * 12, f.y - f.vy * 12);
        g.addColorStop(0, `rgba(255,255,255,${f.vie})`); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 12, f.y - f.vy * 12); ctx.stroke();
        f.x += f.vx; f.y += f.vy; f.vie -= 0.02; if (f.vie <= 0) filante = null;
      }
    }
    requestAnimationFrame(dessiner);
  }
  addEventListener("resize", taille); taille(); requestAnimationFrame(dessiner);
})();
