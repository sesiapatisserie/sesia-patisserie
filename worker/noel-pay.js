/**
 * Commandes de Noël avec paiement en ligne SumUp (page de paiement hébergée).
 *
 * Déroulé :
 *  1. POST /api/noel          valide la commande, réserve les coffrets (base D1,
 *                             atomique), crée le paiement SumUp, renvoie son adresse.
 *  2. Le client paie sur la page SumUp, puis revient sur /noel/merci?ref=…
 *  3. POST /api/noel/webhook  SumUp prévient d'un changement de statut.
 *     GET  /api/noel/order    la page de remerciement demande l'état de la commande.
 *     Dans les deux cas, le statut est TOUJOURS revérifié auprès de SumUp (la
 *     notification n'est pas signée) avant de marquer la commande payée.
 *  4. Une fois payée, la commande est envoyée par e-mail à la pâtisserie, une seule fois.
 *
 * Secrets à définir : SUMUP_API_KEY, SUMUP_MERCHANT_CODE. Base : binding DB (D1).
 */
import noel from "../src/content/noel.json" with { type: "json" };
import { formatReceivedAt } from "./email.js";
import { isAllowedOrigin, json } from "./http.js";
import { buildNoelMime, customerSubject, euro, orderWindow, parseNoelOrder, renderCustomerHtml, renderCustomerText } from "./noel.js";

const MAX_PENDING_PER_VISITOR = 3;
/** Marge ajoutée à la durée de la page de paiement avant de rendre les coffrets au stock. */
const HOLD_GRACE_MS = 5 * 60_000;

/* -------------------------------------------------------------------------- */
/* Base de données                                                            */
/* -------------------------------------------------------------------------- */

let schemaReady;

/** Crée les tables au premier appel (idempotent) : aucune migration manuelle. */
function ensureSchema(db) {
  schemaReady ??= db
    .batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        items TEXT NOT NULL,
        total_cents INTEGER NOT NULL,
        nom TEXT NOT NULL,
        telephone TEXT NOT NULL,
        email TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        ip_hash TEXT,
        checkout_id TEXT,
        paid_at INTEGER,
        notified_at INTEGER
      )`),
      db.prepare("CREATE INDEX IF NOT EXISTS orders_checkout ON orders (checkout_id)"),
      db.prepare("CREATE INDEX IF NOT EXISTS orders_email ON orders (email)"),
    ])
    // Ajoute la colonne de l'e-mail client aux bases créées avant cette fonction (erreur ignorée si elle existe).
    .then(() => db.prepare("ALTER TABLE orders ADD COLUMN customer_notified_at INTEGER").run().catch(() => {}))
    .catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  return schemaReady;
}

const loadOrder = (db, id) => db.prepare("SELECT * FROM orders WHERE id = ?1").bind(id).first();
const loadByCheckout = (db, checkoutId) => db.prepare("SELECT * FROM orders WHERE checkout_id = ?1").bind(checkoutId).first();

/** Coffrets encore disponibles : stock – commandes payées – paniers en cours de paiement. */
async function remainingStock(db, now, config = noel) {
  const { results } = await db
    .prepare("SELECT items FROM orders WHERE status = 'PAID' OR (status = 'PENDING' AND expires_at > ?1)")
    .bind(now)
    .all();
  const used = {};
  for (const row of results) {
    for (const [id, qty] of Object.entries(JSON.parse(row.items))) used[id] = (used[id] ?? 0) + qty;
  }
  return Object.fromEntries(config.products.map((product) => [product.id, Math.max(0, product.stock - (used[product.id] ?? 0))]));
}

/**
 * Réserve les coffrets en UNE instruction SQL : la ligne n'est insérée que si le
 * stock suffit pour chaque produit. D1 exécutant les requêtes l'une après l'autre,
 * deux visiteurs simultanés ne peuvent jamais dépasser le stock.
 */
async function reserveOrder(db, order, now, expiresAt, config = noel) {
  const stocks = Object.fromEntries(config.products.map((product) => [product.id, product.stock]));
  const result = await db
    .prepare(
      `INSERT INTO orders (id, status, created_at, expires_at, items, total_cents, nom, telephone, email, slot_id, ip_hash)
       SELECT ?1, 'PENDING', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?11
       WHERE NOT EXISTS (
         SELECT 1 FROM json_each(?4) AS wanted
         WHERE COALESCE((
           SELECT SUM(json_extract(o.items, '$."' || wanted.key || '"')) FROM orders o
           WHERE o.status = 'PAID' OR (o.status = 'PENDING' AND o.expires_at > ?2)
         ), 0) + wanted.value > json_extract(?10, '$."' || wanted.key || '"')
       )`,
    )
    .bind(
      order.id,
      now,
      expiresAt,
      JSON.stringify(order.items),
      order.totalCents,
      order.nom,
      order.telephone,
      order.email,
      order.slot.id,
      JSON.stringify(stocks),
      order.ipHash,
    )
    .run();
  return result.meta.changes === 1;
}

/* -------------------------------------------------------------------------- */
/* SumUp                                                                      */
/* -------------------------------------------------------------------------- */

const sumupBase = (env) => (env.SUMUP_API_BASE || "https://api.sumup.com").replace(/\/$/, "");
const sumupHeaders = (env) => ({ "Content-Type": "application/json", Authorization: `Bearer ${env.SUMUP_API_KEY}` });

async function sumupCreateCheckout(env, { reference, amountCents, description, redirectUrl, returnUrl, validUntil }) {
  const response = await fetch(`${sumupBase(env)}/v0.1/checkouts`, {
    method: "POST",
    headers: sumupHeaders(env),
    body: JSON.stringify({
      checkout_reference: reference,
      amount: Number((amountCents / 100).toFixed(2)),
      currency: "EUR",
      merchant_code: env.SUMUP_MERCHANT_CODE,
      description,
      redirect_url: redirectUrl,
      return_url: returnUrl,
      valid_until: validUntil,
      hosted_checkout: { enabled: true },
    }),
  });
  if (!response.ok) throw new Error(`SumUp ${response.status} : ${(await response.text()).slice(0, 300)}`);
  const checkout = await response.json();
  if (!checkout.id || !checkout.hosted_checkout_url) throw new Error("Réponse SumUp sans adresse de paiement.");
  return checkout;
}

async function sumupGetCheckout(env, id) {
  const response = await fetch(`${sumupBase(env)}/v0.1/checkouts/${encodeURIComponent(id)}`, { headers: sumupHeaders(env) });
  if (!response.ok) throw new Error(`SumUp ${response.status} en lecture du paiement.`);
  return response.json();
}

/* -------------------------------------------------------------------------- */
/* Commande payée : vérification, e-mail                                      */
/* -------------------------------------------------------------------------- */

/** Reconstruit la commande (lignes, créneau) depuis la ligne de la base. */
function orderFromRow(row, config = noel) {
  const items = JSON.parse(row.items);
  const lines = config.products
    .filter((product) => items[product.id] > 0)
    .map((product) => ({
      id: product.id,
      name: product.name,
      qty: items[product.id],
      unitCents: product.priceCents,
      totalCents: items[product.id] * product.priceCents,
    }));
  let slot = null;
  for (const pickup of config.pickups) {
    const found = pickup.slots.find((candidate) => candidate.id === row.slot_id);
    if (found) slot = { ...found, place: pickup.place };
  }
  return {
    reference: row.id,
    checkoutId: row.checkout_id,
    nom: row.nom,
    telephone: row.telephone,
    email: row.email,
    lines,
    totalCents: row.total_cents,
    slot: slot ?? { place: "?", label: row.slot_id, time: "" },
  };
}

/** Envoie l'e-mail de commande payée à la pâtisserie, une seule fois même si plusieurs appels se croisent. */
async function notifyOwner(env, deps, row) {
  const claim = await env.DB
    .prepare("UPDATE orders SET notified_at = ?2 WHERE id = ?1 AND status = 'PAID' AND notified_at IS NULL")
    .bind(row.id, Date.now())
    .run();
  if (claim.meta.changes !== 1) return;
  try {
    const mime = buildNoelMime({
      from: env.MAIL_FROM,
      to: env.MAIL_TO,
      order: orderFromRow(row),
      receivedAt: formatReceivedAt(new Date(row.paid_at ?? Date.now())),
    });
    await env.EMAIL.send(new deps.EmailMessage(env.MAIL_FROM, env.MAIL_TO, mime));
  } catch (error) {
    // L'e-mail n'est pas parti : on libère la marque pour qu'un prochain passage réessaie.
    await env.DB.prepare("UPDATE orders SET notified_at = NULL WHERE id = ?1").bind(row.id).run();
    console.error("E-mail de commande payée non envoyé", row.id, error);
  }
}

const resendBase = (env) => (env.RESEND_API_BASE || "https://api.resend.com").replace(/\/$/, "");

/**
 * E-mail de confirmation à la cliente. Deux fournisseurs possibles, au choix :
 *  - Cloudflare Email Sending : binding CUSTOMER_EMAIL (plan Workers payant, domaine activé pour l'envoi) ;
 *  - Resend : secret RESEND_API_KEY.
 * Le routage d'e-mails historique (binding EMAIL) ne peut écrire qu'à l'adresse de la pâtisserie.
 * Facultatif : sans l'un des deux, rien n'est envoyé au client. Un échec n'affecte jamais la
 * commande ; il sera retenté au prochain passage.
 */
async function notifyCustomer(env, row) {
  if (!env.CUSTOMER_EMAIL && !env.RESEND_API_KEY) return;
  const claim = await env.DB
    .prepare("UPDATE orders SET customer_notified_at = ?2 WHERE id = ?1 AND status = 'PAID' AND customer_notified_at IS NULL")
    .bind(row.id, Date.now())
    .run();
  if (claim.meta.changes !== 1) return;
  try {
    const order = orderFromRow(row);
    const subject = customerSubject();
    const html = renderCustomerHtml(order);
    const text = renderCustomerText(order);
    if (env.CUSTOMER_EMAIL) {
      await env.CUSTOMER_EMAIL.send({
        from: { email: env.MAIL_FROM, name: "Sesia Pâtisserie" },
        to: row.email,
        replyTo: env.MAIL_TO,
        subject,
        html,
        text,
      });
    } else {
      const response = await fetch(`${resendBase(env)}/emails`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `noel-${row.id}`,
        },
        body: JSON.stringify({ from: `Sesia Pâtisserie <${env.MAIL_FROM}>`, to: [row.email], reply_to: env.MAIL_TO, subject, html, text }),
      });
      if (!response.ok) throw new Error(`Resend ${response.status} : ${(await response.text()).slice(0, 300)}`);
    }
  } catch (error) {
    await env.DB.prepare("UPDATE orders SET customer_notified_at = NULL WHERE id = ?1").bind(row.id).run();
    console.error("E-mail de confirmation client non envoyé", row.id, error);
  }
}

async function notifyPaid(env, deps, row) {
  await notifyOwner(env, deps, row);
  await notifyCustomer(env, row);
}

/**
 * Interroge SumUp et met la commande à jour. Seul le statut « PAID » renvoyé par
 * SumUp, avec la bonne référence, le bon montant et la bonne devise, valide la commande.
 * Renvoie la ligne à jour, avec `paymentStatus` (statut SumUp) en plus.
 */
async function settle(env, deps, row) {
  let paymentStatus = null;
  if (row.status !== "PAID" && row.checkout_id) {
    const checkout = await sumupGetCheckout(env, row.checkout_id);
    paymentStatus = checkout.status;
    if (checkout.status === "PAID") {
      const consistent =
        checkout.checkout_reference === row.id &&
        Math.abs(Number(checkout.amount) - row.total_cents / 100) < 0.005 &&
        (checkout.currency ?? "EUR") === "EUR" &&
        (!checkout.merchant_code || checkout.merchant_code === env.SUMUP_MERCHANT_CODE);
      if (!consistent) {
        console.error("Paiement SumUp incohérent avec la commande", row.id, JSON.stringify(checkout));
        paymentStatus = "MISMATCH";
      } else {
        await env.DB
          .prepare("UPDATE orders SET status = 'PAID', paid_at = ?2 WHERE id = ?1 AND status != 'PAID'")
          .bind(row.id, Date.now())
          .run();
      }
    } else if (checkout.status === "EXPIRED") {
      await env.DB.prepare("UPDATE orders SET status = 'EXPIRED' WHERE id = ?1 AND status = 'PENDING'").bind(row.id).run();
    }
    row = await loadOrder(env.DB, row.id);
  }
  if (row.status === "PAID") await notifyPaid(env, deps, row);
  return { ...row, paymentStatus };
}

/* -------------------------------------------------------------------------- */
/* Routes                                                                     */
/* -------------------------------------------------------------------------- */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newOrderId = () =>
  `NOEL-${Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => ALPHABET[byte % ALPHABET.length]).join("")}`;

async function visitorHash(request) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const paymentReady = (env) => Boolean(env.DB && env.SUMUP_API_KEY && env.SUMUP_MERCHANT_CODE && env.EMAIL);

async function handleStatus(env) {
  const body = { ...orderWindow(), now: new Date().toISOString(), paymentReady: paymentReady(env) };
  if (env.DB) {
    try {
      await ensureSchema(env.DB);
      body.remaining = await remainingStock(env.DB, Date.now());
    } catch (error) {
      console.error("Lecture du stock impossible", error);
    }
  }
  return json(body);
}

function soldOutMessage(wanted, remaining) {
  const parts = noel.products
    .filter((product) => (wanted[product.id] ?? 0) > (remaining[product.id] ?? 0))
    .map((product) => {
      const left = remaining[product.id] ?? 0;
      return left === 0 ? `« ${product.name} » est épuisé` : `il ne reste que ${left} « ${product.name} »`;
    });
  const detail = parts.join(" ; ");
  return `${noel.soldOutText} ${detail.charAt(0).toUpperCase()}${detail.slice(1)}.`;
}

async function handleCreate(request, env) {
  const url = new URL(request.url);
  if (!isAllowedOrigin(request.headers.get("Origin"), url.hostname)) return json({ ok: false, error: "Origine refusée." }, 403);

  let raw;
  try {
    raw = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }
  if (raw.botcheck) return json({ ok: true });

  const { data, error, code, status } = parseNoelOrder(raw);
  if (error) return json({ ok: false, error, code }, status);
  if (!paymentReady(env)) return json({ ok: false, error: "Le paiement en ligne n'est pas encore disponible.", code: "unavailable" }, 503);

  const db = env.DB;
  await ensureSchema(db);
  const now = Date.now();
  const ipHash = await visitorHash(request);

  // Anti-blocage du stock : un même visiteur ne peut pas garder des paniers en réserve à l'infini.
  const active = await db
    .prepare("SELECT COUNT(*) AS n FROM orders WHERE ip_hash = ?1 AND status = 'PENDING' AND expires_at > ?2")
    .bind(ipHash, now)
    .first();
  if (active.n >= MAX_PENDING_PER_VISITOR) {
    return json({ ok: false, error: "Trop de commandes en cours de paiement. Réessayez dans quelques minutes.", code: "too_many" }, 429);
  }
  // Une nouvelle commande de la même adresse e-mail remplace son panier non payé.
  await db.prepare("UPDATE orders SET status = 'EXPIRED' WHERE email = ?1 AND status = 'PENDING'").bind(data.email).run();

  const order = { ...data, id: newOrderId(), ipHash };
  const holdMs = noel.holdMinutes * 60_000;
  const reserved = await reserveOrder(db, order, now, now + holdMs + HOLD_GRACE_MS);
  if (!reserved) {
    const remaining = await remainingStock(db, now);
    return json({ ok: false, error: soldOutMessage(order.items, remaining), code: "sold_out", remaining }, 409);
  }

  try {
    const checkout = await sumupCreateCheckout(env, {
      reference: order.id,
      amountCents: order.totalCents,
      description: `Noël ${order.id} — ${order.lines.map((line) => `${line.qty}× ${line.name}`).join(", ")}`.slice(0, 200),
      redirectUrl: `${url.origin}/noel/merci?ref=${order.id}`,
      returnUrl: `${url.origin}/api/noel/webhook`,
      validUntil: new Date(now + holdMs).toISOString(),
    });
    await db.prepare("UPDATE orders SET checkout_id = ?2 WHERE id = ?1").bind(order.id, checkout.id).run();
    return json({ ok: true, ref: order.id, paymentUrl: checkout.hosted_checkout_url });
  } catch (cause) {
    console.error("Création du paiement SumUp impossible", cause);
    await db.prepare("UPDATE orders SET status = 'EXPIRED' WHERE id = ?1").bind(order.id).run();
    return json({ ok: false, error: "Le paiement est momentanément indisponible. Réessayez dans un instant.", code: "payment_error" }, 502);
  }
}

/** Notification SumUp : on n'en croit rien, on relit le paiement auprès de SumUp. */
async function handleWebhook(request, env, deps) {
  if (request.method !== "POST") return json({ ok: false, error: "Méthode non autorisée." }, 405);
  if (!paymentReady(env)) return json({ ok: false }, 503);
  let event;
  try {
    event = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }
  if (event?.event_type !== "CHECKOUT_STATUS_CHANGED" || typeof event.id !== "string") return json({ ok: true });

  await ensureSchema(env.DB);
  const row = await loadByCheckout(env.DB, event.id);
  if (!row) return json({ ok: true });
  try {
    await settle(env, deps, row);
    return json({ ok: true });
  } catch (error) {
    console.error("Traitement de la notification SumUp impossible", error);
    return json({ ok: false }, 500); // SumUp réessaiera (1 min, 5 min, 20 min, 2 h)
  }
}

/** État d'une commande pour la page de remerciement (aucune donnée personnelle renvoyée). */
async function handleOrder(request, env, deps) {
  if (request.method !== "GET") return json({ ok: false, error: "Méthode non autorisée." }, 405);
  if (!env.DB) return json({ ok: false, error: "Introuvable." }, 404);
  const ref = new URL(request.url).searchParams.get("ref") ?? "";
  if (!/^NOEL-[A-Z2-9]{10}$/.test(ref)) return json({ ok: false, error: "Introuvable." }, 404);

  await ensureSchema(env.DB);
  let row = await loadOrder(env.DB, ref);
  if (!row) return json({ ok: false, error: "Introuvable." }, 404);
  try {
    row = await settle(env, deps, row);
  } catch (error) {
    console.error("Vérification du paiement impossible", error);
    row = { ...row, paymentStatus: null };
  }
  const order = orderFromRow(row);
  return json({
    ok: true,
    status: row.status,
    paymentStatus: row.paymentStatus ?? null,
    ref: row.id,
    totalCents: row.total_cents,
    lines: order.lines.map(({ name, qty }) => ({ name, qty })),
    slot: order.slot,
  });
}

/** Point d'entrée : /api/noel, /api/noel/webhook, /api/noel/order. */
export async function handleNoel(request, env, deps) {
  const { pathname } = new URL(request.url);
  try {
    if (pathname === "/api/noel") {
      if (request.method === "GET") return await handleStatus(env);
      if (request.method === "POST") return await handleCreate(request, env);
      return json({ ok: false, error: "Méthode non autorisée." }, 405);
    }
    if (pathname === "/api/noel/webhook") return await handleWebhook(request, env, deps);
    if (pathname === "/api/noel/order") return await handleOrder(request, env, deps);
  } catch (error) {
    console.error("Erreur sur les commandes de Noël", error);
    return json({ ok: false, error: "Erreur du serveur." }, 500);
  }
  return json({ ok: false, error: "Introuvable." }, 404);
}

export { euro };
