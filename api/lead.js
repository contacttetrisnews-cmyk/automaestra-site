// Vercel Serverless Function : reçoit le parcours d'inscription qualifié
// (6 étapes) et l'envoie par e-mail via le SMTP IONOS.
// Mêmes variables d'environnement que /api/contact.

import nodemailer from 'nodemailer';

const LIMITE = 5;
const FENETRE_MS = 10 * 60 * 1000;
const memoire = new Map();

function tauxDepasse(ip) {
  const maintenant = Date.now();
  const anciens = memoire.get(ip) || [];
  const recents = anciens.filter((t) => maintenant - t < FENETRE_MS);
  if (recents.length >= LIMITE) { memoire.set(ip, recents); return true; }
  recents.push(maintenant); memoire.set(ip, recents); return false;
}

function propre(v, max) {
  if (v == null) return '';
  return String(v).trim().slice(0, max).replace(/[<>]/g, '');
}

function echappe(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

async function lireBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let brut = '';
  if (typeof req.body === 'string') brut = req.body;
  else if (Buffer.isBuffer(req.body)) brut = req.body.toString('utf8');
  else brut = await new Promise((ok) => {
    let acc = ''; req.on('data', (c) => (acc += c));
    req.on('end', () => ok(acc)); req.on('error', () => ok(''));
  });
  if (!brut) return {};
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/json')) { try { return JSON.parse(brut); } catch { return {}; } }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const o = {};
    for (const p of brut.split('&')) {
      const [k, v = ''] = p.split('=');
      if (k) o[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
    return o;
  }
  try { return JSON.parse(brut); } catch { return {}; }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, erreur: 'methode' });
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'inconnu';
  if (tauxDepasse(ip)) return res.status(429).json({ ok: false, erreur: 'taux' });

  const corps = await lireBody(req);

  if (corps.site && String(corps.site).length > 0) {
    return res.status(200).json({ ok: true }); // bot
  }

  const prenom = propre(corps.prenom, 80);
  const telephone = propre(corps.telephone, 40);
  const email = propre(corps.email, 120);
  const ville = propre(corps.ville, 80);
  const source = propre(corps.source, 60);
  const code = propre(corps.code, 20);
  const neph = propre(corps.neph, 20);
  const mois_cible = propre(corps.mois_cible, 40);
  const experience = propre(corps.experience, 20);
  const rgpd = corps.rgpd === 'oui' || corps.rgpd === true || corps.rgpd === 'on';
  const etape = propre(corps.etape, 20) || 'complet'; // 'partiel' (après étape 1) ou 'complet'
  const partiel = etape === 'partiel';

  if (!prenom || !telephone || !rgpd || !source) {
    return res.status(400).json({ ok: false, erreur: 'champs' });
  }

  const telNormalise = telephone.replace(/[^\d+]/g, '');
  if (telNormalise.replace(/\D/g, '').length < 9) {
    return res.status(400).json({ ok: false, erreur: 'telephone' });
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_TO } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM || !SMTP_TO) {
    return res.status(500).json({ ok: false, erreur: 'config' });
  }

  const port = Number(SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  // Libellés lisibles
  const codeLib = { oui: 'Oui, obtenu', en_cours: 'En cours de révision', non: 'Pas encore commencé' }[code] || code;
  const nephLib = { oui: 'Oui, obtenu', non: 'Non', inconnu: 'Ne sait pas ce que c\'est' }[neph] || neph;
  const expLib = { jamais: 'Jamais touché un volant', un_peu: 'Quelques heures', souvent: 'Régulièrement' }[experience] || experience;

  const sujet = partiel
    ? `[À rappeler] Prospect commencé — ${prenom} (${ville})`
    : `[Qualifié ✓] Prospect complet — ${prenom} (${ville})`;

  const enteteTexte = partiel
    ? 'PROSPECT COMMENCÉ sur automaestra.fr (étape 1 validée, parcours en cours)'
    : 'Parcours d\'inscription COMPLÉTÉ sur automaestra.fr';

  const texte = [
    enteteTexte,
    '',
    `Prénom      : ${prenom}`,
    `Téléphone   : ${telNormalise}`,
    `E-mail      : ${email || '—'}`,
    `Ville       : ${ville}`,
    `Source      : ${source}`,
    '',
    partiel ? '(Les réponses code / NEPH / mois / expérience ne sont pas encore remplies.' : `Code        : ${codeLib}`,
    partiel ? ' Un second e-mail suivra si le prospect finit le parcours.)' : `NEPH        : ${nephLib}`,
    partiel ? '' : `Mois cible  : ${mois_cible}`,
    partiel ? '' : `Expérience  : ${expLib}`,
    '',
    `Consentement: oui`,
    `IP          : ${ip}`,
    `Date        : ${new Date().toISOString()}`,
  ].filter((l) => l !== '' || true).join('\n');

  const banniere = partiel
    ? '<div style="background:#FFF4E6;border-left:4px solid #D97706;padding:10px 14px;margin-bottom:14px;font-family:system-ui;font-size:13px;color:#7C2D12"><b>Prospect commencé</b> — coordonnées déjà renseignées, questionnaire en cours. Un 2e e-mail suivra si le parcours est terminé.</div>'
    : '<div style="background:#D1FAE5;border-left:4px solid #047857;padding:10px 14px;margin-bottom:14px;font-family:system-ui;font-size:13px;color:#064E3B"><b>Prospect qualifié</b> — parcours complet, profil connu.</div>';

  const html = `
    ${banniere}
    <h2 style="font-family:system-ui;margin:0 0 12px">${partiel ? 'Prospect commencé' : 'Prospect qualifié'} — Maestra</h2>
    <table style="font-family:system-ui;border-collapse:collapse;line-height:1.7">
      <tr><td style="padding-right:16px"><b>Prénom</b></td><td>${echappe(prenom)}</td></tr>
      <tr><td><b>Téléphone</b></td><td><a href="tel:${echappe(telNormalise)}">${echappe(telNormalise)}</a></td></tr>
      <tr><td><b>E-mail</b></td><td>${email ? '<a href="mailto:' + echappe(email) + '">' + echappe(email) + '</a>' : '—'}</td></tr>
      <tr><td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0"></td></tr>
      <tr><td><b>Ville</b></td><td>${echappe(ville)}</td></tr>
      <tr><td><b>Source</b></td><td>${echappe(source)}</td></tr>
      ${partiel ? '' : `
      <tr><td colspan="2"><hr style="border:none;border-top:1px solid #eee;margin:8px 0"></td></tr>
      <tr><td><b>Code</b></td><td>${echappe(codeLib)}</td></tr>
      <tr><td><b>NEPH</b></td><td>${echappe(nephLib)}</td></tr>
      <tr><td><b>Mois cible</b></td><td>${echappe(mois_cible)}</td></tr>
      <tr><td><b>Expérience</b></td><td>${echappe(expLib)}</td></tr>`}
    </table>
    <p style="font-family:system-ui;color:#666;font-size:12px;margin-top:16px">
      IP ${echappe(ip)} — ${echappe(new Date().toISOString())}
    </p>`;

  try {
    const info = await transport.sendMail({
      from: `"Maestra — site" <${SMTP_FROM}>`,
      to: SMTP_TO,
      replyTo: email || SMTP_FROM,
      subject: sujet,
      text: texte,
      html,
    });
    console.log('SMTP lead ok', info.messageId);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('SMTP lead erreur', e && e.message, e && e.code);
    return res.status(502).json({ ok: false, erreur: 'smtp', detail: e && e.message });
  }
}
