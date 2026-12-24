// Une invitation tient entièrement dans son lien : pas de compte ni de serveur.
// Le contenu est placé après le #, une partie que le navigateur n'envoie jamais au site.
import { ecrireInvitation, ecrireReponse, lireMessage } from "./protocole.js";
import { GENRES } from "./genres.js";

const court = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

export function encoder(objet) {
  const octets = new TextEncoder().encode(JSON.stringify(objet));
  return btoa(String.fromCharCode(...octets)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decoder(texte) {
  try {
    const binaire = atob(texte.replaceAll("-", "+").replaceAll("_", "/"));
    const objet = JSON.parse(new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0))));
    return objet && typeof objet === "object" ? objet : null;
  } catch {
    return null;
  }
}

export const lienInvitation = (base, rdv, organisateur, invite) =>
  `${base}#/invitation/${encoder({ m: ecrireInvitation(rdv), l: rdv.lieu.nom, o: organisateur, k: rdv.genre, n: rdv.note || undefined, g: invite?.contactId })}`;

export const lienReponse = (base, rdv, statut, message, nom) =>
  `${base}#/reponse/${encoder({ m: ecrireReponse(rdv.id, statut, message), g: rdv.cle, n: nom })}`;

/** Le lien vient de l'extérieur : tout est contrôlé avant d'être utilisé. */
export function lireInvitation(code) {
  const o = decoder(code);
  const m = o && lireMessage(o.m);
  if (m?.type !== "invitation" || !m.id || !m.date) return null;
  return {
    id: m.id.slice(0, 40),
    titre: m.titre.slice(0, 80) || "Rendez-vous",
    date: m.date,
    genre: Object.hasOwn(GENRES, o.k) ? o.k : "autre",
    lieu: { lat: m.lat, lng: m.lng, nom: court(o.l, 120) || "Lieu du rendez-vous" },
    note: court(o.n, 300),
    organisateur: court(o.o, 40) || "Quelqu’un",
    cle: court(o.g, 40),
  };
}

export function lireReponse(code) {
  const o = decoder(code);
  const m = o && lireMessage(o.m);
  if (m?.type !== "reponse" || !m.id) return null;
  return { id: m.id, statut: m.statut, message: m.message.slice(0, 300), cle: court(o.g, 40), nom: court(o.n, 40) || "Un invité" };
}

/** Accepte un lien GeoRDV ou un SMS de l'application Android. */
export function lireCollage(texte) {
  const lien = /#\/(invitation|reponse)\/([\w-]+)/.exec(texte ?? "");
  if (lien) return { route: `/${lien[1]}/${lien[2]}` };
  const sms = /RDV_(INVITE|REPONSE|ANNULE):.*/s.exec(texte ?? "");
  const m = sms && lireMessage(sms[0]);
  return m ? { message: m } : null;
}
