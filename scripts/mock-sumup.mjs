/**
 * Faux serveur SumUp pour tester le paiement des coffrets de Noël en local,
 * sans compte ni argent : npm run mock:sumup
 *  - POST /v0.1/checkouts       crée un paiement (comme l'API SumUp)
 *  - GET  /v0.1/checkouts/{id}  renvoie son statut
 *  - POST /emails  (faux Resend) et GET /emails pour les relire
 *  - GET  /pay/{id}             page de paiement simulée (Payer / Échouer / Expirer),
 *                               qui prévient le site puis redirige comme le ferait SumUp.
 */
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT ?? 4010);
const checkouts = new Map();
const emails = []; // faux Resend : e-mails « envoyés »

const send = (res, status, body, type = "application/json") => {
  res.writeHead(status, { "Content-Type": `${type}; charset=utf-8` });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};
const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (req.method === "POST" && pathname === "/emails") {
    const mail = JSON.parse((await readBody(req)) || "{}");
    emails.push(mail);
    console.log(`[mock-resend] e-mail à ${mail.to} : ${mail.subject}`);
    return send(res, 200, { id: `mock-${emails.length}` });
  }
  if (req.method === "GET" && pathname === "/emails") return send(res, 200, emails);

  if (req.method === "POST" && pathname === "/v0.1/checkouts") {
    if (!req.headers.authorization?.startsWith("Bearer ")) return send(res, 401, { message: "Unauthorized" });
    const body = JSON.parse((await readBody(req)) || "{}");
    for (const field of ["checkout_reference", "amount", "currency", "merchant_code"]) {
      if (body[field] === undefined) return send(res, 400, { message: "Validation error", error_code: "MISSING", param: field });
    }
    const id = randomUUID();
    const checkout = { ...body, id, status: "PENDING", date: new Date().toISOString(), hosted_checkout_url: `http://127.0.0.1:${PORT}/pay/${id}` };
    checkouts.set(id, checkout);
    console.log(`[mock-sumup] checkout ${id} : ${body.amount} ${body.currency} (${body.checkout_reference})`);
    return send(res, 201, checkout);
  }

  const apiMatch = pathname.match(/^\/v0\.1\/checkouts\/([^/]+)$/);
  if (req.method === "GET" && apiMatch) {
    const checkout = checkouts.get(apiMatch[1]);
    return checkout ? send(res, 200, checkout) : send(res, 404, { message: "Not found" });
  }

  const payMatch = pathname.match(/^\/pay\/([^/]+)(?:\/(pay|fail|expire))?$/);
  if (payMatch) {
    const checkout = checkouts.get(payMatch[1]);
    if (!checkout) return send(res, 404, "Paiement introuvable ou expiré.", "text/plain");
    const action = payMatch[2];
    if (req.method === "GET" && !action) {
      return send(
        res,
        200,
        `<!doctype html><meta charset="utf-8"><title>SumUp (simulation)</title>
         <body style="font:16px system-ui;max-width:28rem;margin:4rem auto;padding:0 1rem">
         <h1>Paiement SumUp — simulation</h1>
         <p><b>${checkout.amount} ${checkout.currency}</b><br>${checkout.description ?? ""}</p>
         <p>Statut : <b>${checkout.status}</b></p>
         ${["pay:Payer", "fail:Échec du paiement", "expire:Laisser expirer"].map((entry) => { const [a, label] = entry.split(":"); return `<form method="post" action="/pay/${checkout.id}/${a}"><button style="margin:.3rem 0;padding:.7rem 1.2rem">${label}</button></form>`; }).join("")}`,
        "text/html",
      );
    }
    if (req.method === "POST" && action) {
      checkout.status = { pay: "PAID", fail: "FAILED", expire: "EXPIRED" }[action];
      console.log(`[mock-sumup] ${checkout.id} → ${checkout.status}`);
      if (checkout.return_url) {
        fetch(checkout.return_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event_type: "CHECKOUT_STATUS_CHANGED", id: checkout.id }) }).catch((error) =>
          console.log("[mock-sumup] notification non reçue :", error.message),
        );
      }
      res.writeHead(303, { Location: checkout.redirect_url ?? "/" });
      return res.end();
    }
  }
  send(res, 404, { message: "Not found" });
}).listen(PORT, "127.0.0.1", () => console.log(`[mock-sumup] en écoute sur http://127.0.0.1:${PORT}`));
