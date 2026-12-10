/* Liaison avec la base FFR (configurateur ffr-configurateur-2026).
   Lecture seule. Les adresses et les correspondances sont dans data/base.json,
   modifiables sans toucher au code.

   Ce que l'outil récupère :
   - packs de quincaillerie (data/packs_quincaillerie.json) : liste « Pack quincaillerie » du bloc 8,
     filtrée selon la gamme, le niveau RC, le fonctionnement et l'antipanique de la serrure ;
   - articles (data/articles.json) : dans un texte automatique, {{art:986451}} devient
     « 986.451 – désignation » ; {{art:986451|ref}} ou {{art:986451|designation}} pour une seule partie ;
   - abaque vitrage (data/vitrages.json) : parclose et joints validés selon l'épaisseur de vitrage.

   Si la base ne répond pas, la dernière copie gardée dans le navigateur est utilisée ;
   sans copie, l'outil fonctionne comme avant (les renvois {{art:…}} affichent la seule référence). */
(function () {
  'use strict';
  const CLE_CACHE = 'commentaires.base.cache';
  const DELAI_MS = 6000;

  const etat = {
    reglages: null,        // data/base.json
    donnees: null,         // { articles, packs, vitrages }
    statut: 'inactive',    // inactive | connectee | cache | indisponible
    date: null,            // date de la lecture
    url: '',
    indexArticles: {}
  };

  function lireCache() {
    try { const v = localStorage.getItem(CLE_CACHE); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function ecrireCache(val) {
    try { localStorage.setItem(CLE_CACHE, JSON.stringify(val)); } catch (e) { /* stockage plein ou indisponible */ }
  }

  async function lireJSON(url) {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), DELAI_MS);
    try {
      const rep = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
      if (!rep.ok) throw new Error(url + ' : ' + rep.status);
      return await rep.json();
    } finally { clearTimeout(minuteur); }
  }

  // Adresse de la base : ?base=… dans l'adresse de la page (essais, serveur local), sinon data/base.json.
  function adresseBase(reglages) {
    let url = '';
    try { url = new URLSearchParams(location.search).get('base') || ''; } catch (e) { url = ''; }
    url = url || reglages.url || '';
    return url && !url.endsWith('/') ? url + '/' : url;
  }

  const chiffres = r => String(r || '').replace(/\D/g, '');

  function indexer(articles) {
    const idx = {};
    Object.values(articles || {}).forEach(a => {
      [a.ref, a.catalogue, chiffres(a.ref), chiffres(a.catalogue)].forEach(k => {
        if (k && !idx[k]) idx[k] = a;
      });
      // « 986451 » doit aussi trouver « 986.451F.ND » : clé sur les 6 premiers chiffres.
      const six = chiffres(a.ref).slice(0, 6);
      if (six.length === 6 && !idx[six]) idx[six] = a;
    });
    return idx;
  }

  function installer(donnees, statut, date) {
    etat.donnees = donnees;
    etat.statut = statut;
    etat.date = date;
    etat.indexArticles = indexer(donnees && donnees.articles);
  }

  async function charger(reglages) {
    etat.reglages = reglages || { actif: false };
    if (!etat.reglages.actif) { etat.statut = 'inactive'; return etat; }
    etat.url = adresseBase(etat.reglages);
    const f = etat.reglages.fichiers || {};
    try {
      const noms = Object.keys(f);
      const lus = await Promise.all(noms.map(n => lireJSON(etat.url + f[n])));
      const donnees = {};
      noms.forEach((n, i) => { donnees[n] = lus[i]; });
      const date = new Date().toISOString();
      installer(donnees, 'connectee', date);
      ecrireCache({ url: etat.url, date, donnees });
    } catch (e) {
      const c = lireCache();
      if (c && c.donnees) installer(c.donnees, 'cache', c.date);
      else etat.statut = 'indisponible';
      etat.erreur = String(e.message || e);
    }
    return etat;
  }

  // ---------- articles ----------
  function article(ref) {
    const k = String(ref || '').trim();
    return etat.indexArticles[k] || etat.indexArticles[chiffres(k)] || null;
  }
  function libelleArticle(ref, partie) {
    const a = article(ref);
    if (!a) return String(ref);
    if (partie === 'ref') return a.ref;
    if (partie === 'designation') return a.designation;
    return a.ref + ' – ' + a.designation;
  }
  // Remplace les renvois {{art:REF}} / {{art:REF|ref}} / {{art:REF|designation}} d'un texte.
  function resoudre(texte) {
    return String(texte || '').replace(/\{\{\s*art\s*:\s*([^}|]+?)\s*(?:\|\s*(ref|designation)\s*)?\}\}/g,
      (m, ref, partie) => libelleArticle(ref, partie));
  }

  // ---------- packs de quincaillerie ----------
  function criteresVoulus(s, cfg) {
    const m = (etat.reglages && etat.reglages.correspondances) || {};
    const R = window.Regles;
    const voulus = {};
    const serie = (m.gammes || {})[s.gamme];
    if (!serie) return null; // gamme sans pack dans la base
    voulus['Série'] = [serie];
    const rc = R.niveaux(s, 'RC', cfg).map(n => (m.prefixeClassement || 'CR') + n);
    if (!rc.length) return null; // les packs couvrent des solutions classées
    voulus['Classement'] = rc;
    const v = s.vp && s.vp.serrure;
    if (v && v.on) {
      const verr = (m.fonctionnement || {})[v.fonct];
      if (verr) voulus['Type de verrouillage'] = [verr];
      const sortie = v.antipanique ? (m.sortieAntipanique || '') : (m.sortieSansAntipanique || '');
      if (sortie) voulus['Type de sortie'] = [sortie];
    }
    return voulus;
  }

  function packsCompatibles(s, cfg) {
    const packs = (etat.donnees && etat.donnees.packs) || [];
    if (!packs.length || !window.Regles.typeActif(s, 'porte', cfg)) return [];
    const voulus = criteresVoulus(s, cfg);
    if (!voulus) return [];
    return packs.filter(p => Object.keys(voulus).every(k => {
      const dispo = (p.criteres || {})[k];
      return !dispo || dispo.some(x => voulus[k].includes(x));
    }));
  }
  function pack(titre) {
    const packs = (etat.donnees && etat.donnees.packs) || [];
    return packs.find(p => p.titre === titre) || null;
  }
  // Lignes du pack pour le commentaire : titre + descriptif (+ articles si demandé dans base.json).
  function lignesPack(titre, avecVs) {
    const p = pack(titre);
    if (!p) return null;
    const r = (etat.reglages && etat.reglages.affichage) || {};
    const out = { titre: (r.prefixePack || 'Pack quincaillerie ') + p.titre, descriptif: (p.descriptif || []).slice(), articles: [] };
    if (r.articlesDuPack) {
      const art = x => (x.qte ? x.qte + ' × ' : '') + x.libelle + (x.ref ? ' (' + libelleArticle(x.ref, 'ref') + ')' : '');
      out.articles = (p.vantail_principal || []).map(art);
      if (avecVs) out.articlesVs = (p.vantail_secondaire || []).map(art);
    }
    return out;
  }

  // ---------- abaque vitrage ----------
  function vitrage(gamme, epaisseur) {
    const r = (etat.reglages && etat.reglages.affichage) || {};
    if (!r.abaqueVitrage) return null;
    const cle = ((etat.reglages.correspondances || {}).gammesVitrage || {})[gamme];
    const ab = cle && etat.donnees && etat.donnees.vitrages && etat.donnees.vitrages[cle];
    const ep = Number(String(epaisseur || '').replace(',', '.'));
    if (!ab || !ep) return null;
    const l = (ab.lignes || []).find(x => Number(x.epaisseur) === ep && x.statut === 'validée');
    if (!l) return null;
    const joints = [l.joint_int, l.joint_ext].filter(Boolean);
    return 'parclose ' + l.parclose + (joints.length ? ', joints ' + joints.join(' / ') : '');
  }

  function description() {
    const d = etat.date ? new Date(etat.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';
    switch (etat.statut) {
      case 'connectee': return { classe: 'ok', texte: 'Base FFR connectée', detail: 'Données lues le ' + d + ' — ' + etat.url };
      case 'cache': return { classe: 'cache', texte: 'Base FFR : copie du ' + d, detail: 'Base injoignable, dernière copie utilisée. ' + (etat.erreur || '') };
      case 'indisponible': return { classe: 'ko', texte: 'Base FFR indisponible', detail: 'Pas de packs ni de désignations d’articles. ' + (etat.erreur || '') };
      default: return null;
    }
  }

  window.BaseFFR = { charger, article, libelleArticle, resoudre, packsCompatibles, pack, lignesPack, vitrage, description, etat };
})();
