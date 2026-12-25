// Vercel Serverless Function : reçoit le formulaire de rappel et l'envoie
// par e-mail via le SMTP IONOS.
//
// Variables d'environnement requises (Vercel → Settings → Environment Variables) :
//   SMTP_HOST=smtp.ionos.fr      (ou smtp.ionos.com selon le domaine)
//   SMTP_PORT=465                (465 = SSL, 587 = STARTTLS)
//   SMTP_USER=blr@automaestra.fr
//   SMTP_PASS=••••••••           (mot de passe de la boîte)
//   SMTP_FROM=blr@automaestra.fr (doit matcher SMTP_USER chez IONOS)
//   SMTP_TO=blr@automaestra.fr   (où recevoir)
//
// Diagnostic : GET /api/contact?debug=1 renvoie l'état de la config sans révéler les secrets.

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

function propre(valeur, max) {
  if (valeur == null) return '';
  return String(valeur).trim().slice(0, max).replace(/[<>]/g, '');
}

function echappe(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Parse le body quelle que soit la façon dont Vercel nous l'a passé
async function lireBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;

  let brut = '';
  if (typeof req.body === 'string') {
    brut = req.body;
  } else if (Buffer.isBuffer(req.body)) {
    brut = req.body.toString('utf8');
  } else {
    brut = await new Promise((ok) => {
      let acc = '';
      req.on('data', (c) => (acc += c));
      req.on('end', () => ok(acc));
      req.on('error', () => ok(''));
    });
  }
  if (!brut) return {};

  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('application/json')) {
    try { return JSON.parse(brut); } catch { return {}; }
  }
  if (ct.includes('application/x-www-form-urlencoded')) {
    const o = {};
    for (const pair of brut.split('&')) {
      const [k, v = ''] = pair.split('=');
      if (k) o[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
    return o;
  }
  try { return JSON.parse(brut); } catch { return {}; }
}

export default async function handler(req, res) {
  // Diagnostic : vérifie que les env vars sont bien là, sans les révéler
  if (req.method === 'GET' && (req.query || {}).debug === '1') {
    return res.status(200).json({
      ok: true,
      config: {
        host: process.env.SMTP_HOST || null,
        port: process.env.SMTP_PORT || null,
        user_set: !!process.env.SMTP_USER,
        pass_set: !!process.env.SMTP_PASS,
        from_set: !!process.env.SMTP_FROM,
        to_set: !!process.env.SMTP_TO,
        nodemailer_version: nodemailer.version || null,
      }
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, erreur: 'methode' });
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'inconnu';
  if (tauxDepasse(ip)) return res.status(429).json({ ok: false, erreur: 'taux' });

  const corps = await lireBody(req);

  if (corps.site && String(corps.site).length > 0) {
    return res.status(200).json({ ok: true }); // bot : on simule le succès
  }

  const prenom = propre(corps.prenom, 80);
  const telephone = propre(corps.telephone, 40);
  const formule = propre(corps.formule, 120);
  const cons = corps.consentement;
  const consentement = cons === 'oui' || cons === true || cons === 'on' || cons === 'true';

  if (!prenom || !telephone || !consentement) {
    return res.status(400).json({ ok: false, erreur: 'champs', recu: { prenom: !!prenom, telephone: !!telephone, consentement } });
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
    secure: port === 465,      // 465 = SSL implicite, 587 = STARTTLS
    requireTLS: port === 587,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const sujet = `Demande de rappel — ${prenom} (${formule})`;
  const texte = [
    'Nouveau formulaire de rappel sur automaestra.fr',
    '',
    `Prénom       : ${prenom}`,
    `Téléphone    : ${telNormalise}`,
    `Formule      : ${formule}`,
    `Consentement : oui`,
    '',
    `IP           : ${ip}`,
    `User-Agent   : ${req.headers['user-agent'] || ''}`,
    `Date         : ${new Date().toISOString()}`,
  ].join('\n');

  const html = `
    <h2 style="font-family:system-ui;margin:0 0 12px">Demande de rappel — Maestra</h2>
    <table style="font-family:system-ui;border-collapse:collapse">
      <tr><td><b>Prénom</b></td><td>${echappe(prenom)}</td></tr>
      <tr><td><b>Téléphone</b></td><td><a href="tel:${echappe(telNormalise)}">${echappe(telNormalise)}</a></td></tr>
      <tr><td><b>Formule</b></td><td>${echappe(formule)}</td></tr>
      <tr><td><b>Consentement</b></td><td>oui</td></tr>
    </table>
    <p style="font-family:system-ui;color:#666;font-size:12px;margin-top:16px">
      IP ${echappe(ip)} — ${echappe(new Date().toISOString())}
    </p>`;

  try {
    const info = await transport.sendMail({
      from: `"Maestra — site" <${SMTP_FROM}>`,
      to: SMTP_TO,
      replyTo: SMTP_FROM,
      subject: sujet,
      text: texte,
      html,
    });
    console.log('SMTP ok', info.messageId);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('SMTP erreur', e && e.message, e && e.code);
    return res.status(502).json({ ok: false, erreur: 'smtp', detail: e && e.message });
  }
}
