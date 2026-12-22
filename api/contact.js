// Vercel Serverless Function : reçoit le formulaire de rappel et l'envoie
// par e-mail via le SMTP IONOS. Variables d'environnement requises :
//   SMTP_HOST=smtp.ionos.fr
//   SMTP_PORT=465
//   SMTP_USER=blr@automaestra.fr
//   SMTP_PASS=••••••••
//   SMTP_FROM=blr@automaestra.fr
//   SMTP_TO=blr@automaestra.fr        (destinataire, souvent le même)

import nodemailer from 'nodemailer';

const LIMITE = 5;                    // 5 messages / IP / fenêtre
const FENETRE_MS = 10 * 60 * 1000;   // 10 minutes
const memoire = new Map();           // IP -> [timestamps]

function tauxDepasse(ip) {
  const maintenant = Date.now();
  const anciens = memoire.get(ip) || [];
  const recents = anciens.filter((t) => maintenant - t < FENETRE_MS);
  if (recents.length >= LIMITE) {
    memoire.set(ip, recents);
    return true;
  }
  recents.push(maintenant);
  memoire.set(ip, recents);
  return false;
}

function propre(valeur, max) {
  if (typeof valeur !== 'string') return '';
  return valeur.trim().slice(0, max).replace(/[<>]/g, '');
}

function echappe(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, erreur: 'methode' });
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'inconnu';
  if (tauxDepasse(ip)) {
    return res.status(429).json({ ok: false, erreur: 'taux' });
  }

  let corps = req.body;
  if (typeof corps === 'string') {
    try { corps = JSON.parse(corps); } catch { corps = {}; }
  }
  corps = corps || {};

  // Pot de miel : si le champ caché est rempli, c'est un bot
  if (corps.site && String(corps.site).length > 0) {
    return res.status(200).json({ ok: true }); // on simule le succès pour le bot
  }

  const prenom = propre(corps.prenom, 80);
  const telephone = propre(corps.telephone, 40);
  const formule = propre(corps.formule, 120);
  const consentement = corps.consentement === 'oui' || corps.consentement === true || corps.consentement === 'on';

  if (!prenom || !telephone || !consentement) {
    return res.status(400).json({ ok: false, erreur: 'champs' });
  }

  // Normalisation très simple du téléphone (chiffres + + initial)
  const telNormalise = telephone.replace(/[^\d+]/g, '');
  if (telNormalise.replace(/\D/g, '').length < 9) {
    return res.status(400).json({ ok: false, erreur: 'telephone' });
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_TO } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM || !SMTP_TO) {
    return res.status(500).json({ ok: false, erreur: 'config' });
  }

  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 465,
    secure: Number(SMTP_PORT) !== 587, // 465 = SSL, 587 = STARTTLS
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const sujet = `Demande de rappel — ${prenom} (${formule})`;
  const texte = [
    'Nouveau formulaire de rappel sur automaestra.fr',
    '',
    `Prénom      : ${prenom}`,
    `Téléphone   : ${telNormalise}`,
    `Formule     : ${formule}`,
    `Consentement: oui`,
    '',
    `IP          : ${ip}`,
    `User-Agent  : ${req.headers['user-agent'] || ''}`,
    `Date        : ${new Date().toISOString()}`,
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
    await transport.sendMail({
      from: `"Maestra — site" <${SMTP_FROM}>`,
      to: SMTP_TO,
      replyTo: `"${prenom.replace(/"/g, '')}" <${SMTP_FROM}>`,
      subject: sujet,
      text: texte,
      html,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('SMTP', e && e.message);
    return res.status(502).json({ ok: false, erreur: 'smtp' });
  }
}
