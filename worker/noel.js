/**
 * Commandes de Noël : validation côté serveur et e-mail adressé à la pâtisserie.
 * Les prix, les quantités maximales et les créneaux viennent de
 * src/content/noel.json — jamais du navigateur : le montant est recalculé ici.
 * Fichier sans dépendance (testable sous Node) : worker/index.js l'utilise.
 */
import noel from "../src/content/noel.json" with { type: "json" };
import { BRAND, SANS, SERIF, button, clean, encodeHeader, escapeHtml, isEmail, row, sectionTitle, toBase64, wrap76 } from "./email.js";

export const euro = (cents) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/**
 * État de la fenêtre de commande à l'instant `now` (heure du serveur, donc
 * insensible à l'horloge du visiteur). Une date de configuration illisible
 * ferme les commandes plutôt que de les ouvrir par erreur.
 */
export function orderWindow(now = new Date(), config = noel) {
  const base = { opensAt: config.opensAt ?? null, closesAt: config.closesAt ?? config.promoUntil ?? null };
  if (config.active === false) return { state: "closed", ...base };
  const opens = base.opensAt ? Date.parse(base.opensAt) : null;
  const closes = base.closesAt ? Date.parse(base.closesAt) : null;
  if (Number.isNaN(opens) || Number.isNaN(closes)) return { state: "closed", ...base };
  const time = now.getTime();
  if (opens !== null && time < opens) return { state: "not_open", ...base };
  if (closes !== null && time >= closes) return { state: "closed", ...base };
  return { state: "open", ...base };
}

const invalid = (error) => ({ error, code: "invalid", status: 422 });

/** Valide la commande et recalcule le total. Renvoie { data } ou { error, code, status }. */
export function parseNoelOrder(raw, now = new Date(), config = noel) {
  const window = orderWindow(now, config);
  if (window.state === "not_open") {
    return { error: "Les commandes ne sont pas encore ouvertes.", code: "not_open", status: 403 };
  }
  if (window.state === "closed") return { error: "Les commandes sont closes.", code: "closed", status: 403 };

  const client = {
    nom: clean(raw.nom, 100),
    telephone: clean(raw.telephone, 30),
    email: clean(raw.email, 120),
  };
  if (!client.nom) return invalid("Nom et prénom requis.");
  if (client.telephone.replace(/\D/g, "").length < 10) return invalid("Numéro de téléphone invalide.");
  if (!isEmail(client.email)) return invalid("Adresse e-mail invalide.");

  const quantities = raw.quantites && typeof raw.quantites === "object" ? raw.quantites : {};
  const lines = [];
  for (const product of config.products) {
    const qty = Number(quantities[product.id] ?? 0);
    if (!Number.isInteger(qty) || qty < 0 || qty > product.maxPerOrder) {
      return invalid(`Quantité invalide pour « ${product.name} » (0 à ${product.maxPerOrder}).`);
    }
    if (qty > 0) {
      lines.push({ id: product.id, name: product.name, qty, unitCents: product.priceCents, totalCents: qty * product.priceCents });
    }
  }
  if (lines.length === 0) return invalid("Choisissez au moins un coffret.");

  const slotId = clean(raw.creneau, 60);
  let slot = null;
  for (const pickup of config.pickups) {
    const found = pickup.slots.find((candidate) => candidate.id === slotId);
    if (found) slot = { ...found, place: pickup.place };
  }
  if (!slot) return invalid("Merci de sélectionner un créneau de retrait.");
  if (raw.confirmation !== true) return invalid("Merci de cocher la case de confirmation.");

  return {
    data: {
      ...client,
      lines,
      items: Object.fromEntries(lines.map((line) => [line.id, line.qty])),
      totalCents: lines.reduce((sum, line) => sum + line.totalCents, 0),
      slot,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* E-mail                                                                     */
/* -------------------------------------------------------------------------- */

const summaryLines = (order) => order.lines.map((line) => `${line.qty} × ${line.name} — ${euro(line.totalCents)}`);

export function renderNoelText(order, receivedAt) {
  return [
    `COMMANDE DE NOËL PAYÉE EN LIGNE (${order.reference})`,
    "",
    `Client : ${order.nom}`,
    `E-mail : ${order.email}`,
    `Téléphone : ${order.telephone}`,
    "",
    "Commande :",
    ...summaryLines(order).map((line) => `  ${line}`),
    `Total : ${euro(order.totalCents)} — payé en ligne`,
    "",
    `Retrait : ${order.slot.place} — ${order.slot.label}, ${order.slot.time}`,
    "",
    "Rien à valider : le paiement est reçu. Répondez à cet e-mail pour écrire au client.",
    order.checkoutId && `Référence de paiement SumUp : ${order.checkoutId}`,
    `Payée le ${receivedAt} depuis ${BRAND.site}`,
  ]
    .filter((line) => line !== undefined && line !== false && line !== null)
    .join("\n");
}

export function renderNoelHtml(order, receivedAt) {
  const phoneHref = order.telephone.replace(/[^\d+]/g, "");
  const replySubject = encodeURIComponent(`Votre commande de Noël — ${BRAND.name}`);
  const link = (href, text) => `<a href="${escapeHtml(href)}" style="color:${BRAND.ink};text-decoration:underline">${escapeHtml(text)}</a>`;

  const items = order.lines
    .map((line) =>
      row(
        `${line.qty} ×`,
        `${escapeHtml(line.name)}<br><span style="font:400 13px/1.6 ${SANS};color:${BRAND.muted}">${euro(line.unitCents)} l'unité — ${euro(line.totalCents)}</span>`,
      ),
    )
    .join("");

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Commande de Noël payée</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.sand}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(order.nom)} : ${escapeHtml(euro(order.totalCents))}, retrait ${escapeHtml(order.slot.place)} ${escapeHtml(order.slot.label)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.sand}">
<tr><td align="center" style="padding:32px 14px">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border-radius:24px;overflow:hidden">

    <tr><td align="center" style="background:${BRAND.ink};padding:40px 32px 34px">
      <div style="font:400 34px/1 ${SERIF};letter-spacing:.08em;color:${BRAND.cream}">Sesia</div>
      <div style="margin-top:10px;font:600 10px/1 ${SANS};letter-spacing:.5em;text-transform:uppercase;color:${BRAND.goldLight}">Pâtisserie</div>
      <div style="width:44px;height:1px;background:${BRAND.gold};margin:26px auto 0"></div>
    </td></tr>

    <tr><td style="padding:44px 40px 8px">
      <div style="font:600 11px/1 ${SANS};letter-spacing:.3em;text-transform:uppercase;color:${BRAND.gold}">Commande de Noël · ${escapeHtml(order.reference ?? "")}</div>
      <div style="margin-top:16px;font:400 34px/1.12 ${SERIF};color:${BRAND.ink}">${escapeHtml(order.nom)}<br><span style="color:${BRAND.gold};font-style:italic">a payé sa commande.</span></div>
      <div style="margin-top:14px;font:400 15px/1.7 ${SANS};color:${BRAND.muted}">Bonjour Chloé, une commande vient d'être réglée en ligne depuis le site. Il n'y a rien à valider : il ne reste qu'à préparer les coffrets. Répondez à cet e-mail pour écrire au client, votre réponse partira directement chez lui.</div>
    </td></tr>

    <tr><td style="padding:22px 40px 6px">
      ${button(`mailto:${order.email}?subject=${replySubject}`, "Écrire au client", true)}
      ${button(`tel:${phoneHref}`, "Appeler", false)}
    </td></tr>

    <tr><td style="padding:26px 40px 0">
      ${sectionTitle("La commande")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table>
      <div style="margin-top:22px;padding:20px 24px;background:${BRAND.cream};border-radius:16px;border:1px solid #eadfce">
        <div style="font:600 10px/1 ${SANS};letter-spacing:.24em;text-transform:uppercase;color:${BRAND.muted}">Total payé en ligne</div>
        <div style="margin-top:10px;font:400 26px/1.2 ${SERIF};color:${BRAND.ink}">${escapeHtml(euro(order.totalCents))}</div>
      </div>
    </td></tr>

    <tr><td style="padding:34px 40px 0">
      ${sectionTitle("Le retrait")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("Lieu", escapeHtml(order.slot.place))}
        ${row("Jour", escapeHtml(order.slot.label))}
        ${row("Créneau", escapeHtml(order.slot.time))}
      </table>
    </td></tr>

    <tr><td style="padding:34px 40px 0">
      ${sectionTitle("Le client")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("Nom", escapeHtml(order.nom))}
        ${row("E-mail", link(`mailto:${order.email}`, order.email))}
        ${row("Téléphone", link(`tel:${phoneHref}`, order.telephone))}
      </table>
    </td></tr>

    <tr><td style="padding:44px 40px 40px">
      <div style="border-top:1px solid #e7ddd0;padding-top:22px;font:400 12px/1.7 ${SANS};color:${BRAND.muted}">
        Commande payée le ${escapeHtml(receivedAt)} depuis <a href="https://www.${BRAND.site}/noel" style="color:${BRAND.muted}">${BRAND.site}</a>.${order.checkoutId ? `<br>Référence de paiement SumUp : ${escapeHtml(order.checkoutId)}` : ""}
      </div>
    </td></tr>

  </table>

</td></tr>
</table>
</body>
</html>`;
}

/** Message MIME complet (multipart/alternative, UTF-8), prêt pour EmailMessage. */
export function buildNoelMime({ from, to, order, receivedAt }) {
  const boundary = `sesia_noel_${crypto.randomUUID().replace(/-/g, "")}`;
  const fullName = order.nom.replace(/["<>\\]/g, "");
  const subject = `Commande de Noël payée — ${fullName} — ${euro(order.totalCents)} — ${order.slot.place} ${order.slot.label}`;
  const part = (type, body) =>
    [`--${boundary}`, `Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", wrap76(toBase64(body)), ""].join("\r\n");

  return [
    `From: ${encodeHeader(BRAND.name)} <${from}>`,
    `To: ${to}`,
    `Reply-To: ${encodeHeader(fullName)} <${order.email}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${BRAND.site}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    [part("text/plain", renderNoelText(order, receivedAt)), part("text/html", renderNoelHtml(order, receivedAt)), `--${boundary}--`, ""].join("\r\n"),
  ].join("\r\n");
}

/* -------------------------------------------------------------------------- */
/* E-mail de confirmation envoyé à la cliente                                 */
/* -------------------------------------------------------------------------- */

export const customerSubject = () => "Votre commande de Noël est confirmée — Sesia Pâtisserie";

export function renderCustomerText(order, config = noel) {
  return [
    `Bonjour ${order.nom},`,
    "",
    "Votre paiement a bien été reçu et votre commande est confirmée.",
    "",
    "Votre commande :",
    ...summaryLines(order).map((line) => `  ${line}`),
    `Total payé : ${euro(order.totalCents)}`,
    "",
    `Retrait : ${order.slot.place} — ${order.slot.label}, ${order.slot.time}`,
    "Rendez-vous au créneau de retrait choisi pour récupérer vos gourmandises de Noël.",
    "",
    `Une question ? Répondez à cet e-mail ou appelez le ${config.contactPhone}.`,
    `Référence de commande : ${order.reference}`,
    "",
    "Merci pour votre confiance et à très bientôt !",
    "Sesia Pâtisserie — Landeronde, Vendée",
  ].join("\n");
}

export function renderCustomerHtml(order, config = noel) {
  const items = order.lines
    .map((line) =>
      row(
        `${line.qty} ×`,
        `${escapeHtml(line.name)}<br><span style="font:400 13px/1.6 ${SANS};color:${BRAND.muted}">${euro(line.unitCents)} l'unité — ${euro(line.totalCents)}</span>`,
      ),
    )
    .join("");

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Votre commande de Noël est confirmée</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.sand}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Paiement reçu : retrait ${escapeHtml(order.slot.place)}, ${escapeHtml(order.slot.label)}, ${escapeHtml(order.slot.time)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.sand}">
<tr><td align="center" style="padding:32px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border-radius:24px;overflow:hidden">

    <tr><td align="center" style="background:${BRAND.ink};padding:40px 32px 34px">
      <div style="font:400 34px/1 ${SERIF};letter-spacing:.08em;color:${BRAND.cream}">Sesia</div>
      <div style="margin-top:10px;font:600 10px/1 ${SANS};letter-spacing:.5em;text-transform:uppercase;color:${BRAND.goldLight}">Pâtisserie</div>
      <div style="width:44px;height:1px;background:${BRAND.gold};margin:26px auto 0"></div>
    </td></tr>

    <tr><td style="padding:44px 40px 8px">
      <div style="font:600 11px/1 ${SANS};letter-spacing:.3em;text-transform:uppercase;color:${BRAND.gold}">Commande de Noël · ${escapeHtml(order.reference ?? "")}</div>
      <div style="margin-top:16px;font:400 34px/1.12 ${SERIF};color:${BRAND.ink}">Merci pour votre commande&nbsp;!<br><span style="color:${BRAND.gold};font-style:italic">Elle est confirmée.</span></div>
      <div style="margin-top:14px;font:400 15px/1.7 ${SANS};color:${BRAND.muted}">Bonjour ${escapeHtml(order.nom)}, votre paiement a bien été reçu. Voici le récapitulatif de votre commande.</div>
    </td></tr>

    <tr><td style="padding:26px 40px 0">
      ${sectionTitle("Votre commande")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table>
      <div style="margin-top:22px;padding:20px 24px;background:${BRAND.cream};border-radius:16px;border:1px solid #eadfce">
        <div style="font:600 10px/1 ${SANS};letter-spacing:.24em;text-transform:uppercase;color:${BRAND.muted}">Total payé</div>
        <div style="margin-top:10px;font:400 26px/1.2 ${SERIF};color:${BRAND.ink}">${escapeHtml(euro(order.totalCents))}</div>
      </div>
    </td></tr>

    <tr><td style="padding:34px 40px 0">
      ${sectionTitle("Le retrait")}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("Lieu", escapeHtml(order.slot.place))}
        ${row("Jour", escapeHtml(order.slot.label))}
        ${row("Créneau", escapeHtml(order.slot.time))}
      </table>
      <div style="margin-top:18px;font:400 15px/1.7 ${SANS};color:${BRAND.muted}">Rendez-vous au créneau de retrait choisi pour récupérer vos gourmandises de Noël.</div>
    </td></tr>

    <tr><td style="padding:44px 40px 40px">
      <div style="border-top:1px solid #e7ddd0;padding-top:22px;font:400 13px/1.7 ${SANS};color:${BRAND.muted}">
        Une question&nbsp;? Répondez simplement à cet e-mail ou appelez le ${escapeHtml(config.contactPhone ?? "")}.<br>
        Merci pour votre confiance et à très bientôt&nbsp;!<br>
        <span style="color:${BRAND.ink}">Sesia Pâtisserie</span> · Landeronde, Vendée
      </div>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`;
}
