// Lancer : npm test  (ou : node --test worker/noel.test.mjs)
import assert from "node:assert/strict";
import { test } from "node:test";
import noel from "../src/content/noel.json" with { type: "json" };
import { buildNoelMime, customerSubject, euro, orderWindow, parseNoelOrder, renderCustomerHtml, renderCustomerText, renderNoelHtml } from "./noel.js";

const slot = noel.pickups[1].slots[0]; // Landeronde
const valid = () => ({
  nom: "Camille Martin",
  telephone: "06 12 34 56 78",
  email: "camille@example.com",
  quantites: { "kit-chocolat-chaud": 2, "duo-pain-epices": 1 },
  creneau: slot.id,
  confirmation: true,
});
const NOW = new Date("2026-12-01T19:00:00Z");

test("le total est recalculé côté serveur depuis les prix du site", () => {
  const { data, error } = parseNoelOrder({ ...valid(), total: 1, prix: 0 }, NOW);
  assert.equal(error, undefined);
  assert.equal(data.totalCents, 2 * 2990 + 1490);
  assert.equal(data.slot.place, "Landeronde");
  assert.deepEqual(data.items, { "kit-chocolat-chaud": 2, "duo-pain-epices": 1 });
});

test("refuse un créneau inconnu, une quantité hors limites et une commande vide", () => {
  assert.equal(parseNoelOrder({ ...valid(), creneau: "inconnu" }, NOW).code, "invalid");
  assert.equal(parseNoelOrder({ ...valid(), quantites: { "kit-chocolat-chaud": 11 } }, NOW).code, "invalid");
  assert.equal(parseNoelOrder({ ...valid(), quantites: { "kit-chocolat-chaud": -1 } }, NOW).code, "invalid");
  assert.equal(parseNoelOrder({ ...valid(), quantites: { "kit-chocolat-chaud": 1.5 } }, NOW).code, "invalid");
  assert.equal(parseNoelOrder({ ...valid(), quantites: {} }, NOW).code, "invalid");
});

test("exige coordonnées valides et case de confirmation", () => {
  assert.equal(parseNoelOrder({ ...valid(), nom: " " }, NOW).status, 422);
  assert.equal(parseNoelOrder({ ...valid(), email: "pas-un-mail" }, NOW).status, 422);
  assert.equal(parseNoelOrder({ ...valid(), telephone: "0612" }, NOW).status, 422);
  assert.equal(parseNoelOrder({ ...valid(), confirmation: "true" }, NOW).status, 422);
  assert.equal(parseNoelOrder({ ...valid(), confirmation: false }, NOW).status, 422);
});

test("fenêtre de commande : refus avant l'ouverture et après la fermeture, selon l'heure du serveur", () => {
  const config = { ...noel, opensAt: "2026-12-01T20:00:00+01:00", closesAt: "2026-12-10T20:00:00+01:00" };
  const before = new Date("2026-12-01T18:59:59Z"); // 19h59m59s à Paris
  const at = new Date("2026-12-01T19:00:00Z"); // 20h00 pile à Paris
  const after = new Date("2026-12-10T19:00:00Z");
  assert.equal(orderWindow(before, config).state, "not_open");
  assert.equal(parseNoelOrder(valid(), before, config).status, 403);
  assert.equal(parseNoelOrder(valid(), before, config).code, "not_open");
  assert.equal(orderWindow(at, config).state, "open");
  assert.equal(parseNoelOrder(valid(), at, config).error, undefined);
  assert.equal(parseNoelOrder(valid(), after, config).code, "closed");
});

test("une date de configuration illisible ferme les commandes (jamais d'ouverture par erreur)", () => {
  assert.equal(orderWindow(NOW, { ...noel, opensAt: "demain 20h" }).state, "closed");
});

test("sans limite configurée, les commandes sont ouvertes", () => {
  assert.equal(orderWindow(NOW, { ...noel, opensAt: null, closesAt: null }).state, "open");
});

test("l'e-mail échappe le HTML et neutralise les injections d'en-têtes", () => {
  const { data } = parseNoelOrder({ ...valid(), nom: 'Eve <script>alert(1)</script>\r\nBcc: x@y.z' }, NOW);
  data.reference = "NOEL-TEST";
  assert.ok(!renderNoelHtml(data, "aujourd'hui").includes("<script>"));
  const mime = buildNoelMime({ from: "commandes@sesia-patisserie.com", to: "sesiapatisserie@gmail.com", order: data, receivedAt: "x" });
  const headers = mime.split("\r\n\r\n")[0];
  assert.ok(!/^Bcc:/im.test(headers), "pas d'en-tête Bcc injecté");
  assert.match(headers, /^Subject: =\?UTF-8\?B\?/m);
  assert.match(headers, /^Reply-To: /m);
});

test("euro() formate les centimes", () => {
  assert.match(euro(2990), /29,90\s€/);
});

test("interrupteur général : active = false ferme les commandes", () => {
  assert.equal(orderWindow(NOW, { ...noel, active: false }).state, "closed");
  assert.equal(parseNoelOrder(valid(), NOW, { ...noel, active: false }).code, "closed");
});

test("sans closesAt, les commandes se ferment à la fin de la promotion (promoUntil)", () => {
  const config = { ...noel, closesAt: null, promoUntil: "2026-12-14T00:00:00+01:00" };
  assert.equal(orderWindow(new Date("2026-12-13T22:59:59Z"), config).state, "open");
  assert.equal(orderWindow(new Date("2026-12-13T23:00:00Z"), config).state, "closed");
});

test("closesAt plus tôt que promoUntil l'emporte", () => {
  const config = { ...noel, closesAt: "2026-12-10T20:00:00+01:00", promoUntil: "2026-12-14T00:00:00+01:00" };
  assert.equal(orderWindow(new Date("2026-12-10T19:00:00Z"), config).state, "closed");
});

test("e-mail client : récapitulatif, retrait, total payé, et aucune injection HTML", () => {
  const { data } = parseNoelOrder({ ...valid(), nom: "Léa <img src=x onerror=alert(1)>" }, NOW);
  data.reference = "NOEL-TEST";
  const html = renderCustomerHtml(data), text = renderCustomerText(data);
  assert.ok(!html.includes("<img src=x"), "nom échappé");
  assert.match(html, /74,70/); assert.match(html, /Landeronde/); assert.match(html, /07 81 55 86 07/);
  assert.match(text, /Total payé : 74,70/); assert.match(text, /NOEL-TEST/);
  assert.match(customerSubject(), /confirmée/);
});
