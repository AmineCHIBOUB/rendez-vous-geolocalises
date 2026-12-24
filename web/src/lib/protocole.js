// Protocole des messages GeoRDV, identique à celui de l'application Android
// (app/src/main/java/fr/enseirb/geordv/model/MessageRdv.java).
//   RDV_INVITE:2|id|latitude,longitude|dateHeureMillis|titre
//   RDV_REPONSE:id|ACCEPTE|message facultatif
//   RDV_ANNULE:id

const INVITE = "RDV_INVITE:";
const REPONSE = "RDV_REPONSE:";
const ANNULE = "RDV_ANNULE:";

export const ACCEPTE = "ACCEPTE";
export const REFUSE = "REFUSE";
export const ATTENTE = "ATTENTE";

// le séparateur ne doit pas apparaître dans un texte libre
const nettoyer = (texte) => (texte ?? "").replaceAll("|", "/").replace(/\s*\n\s*/g, " ").trim();

// découpe en « max » morceaux, le dernier garde le reste, comme String.split(regex, max) en Java
function couper(texte, max) {
  const morceaux = texte.split("|");
  return morceaux.length <= max ? morceaux : [...morceaux.slice(0, max - 1), morceaux.slice(max - 1).join("|")];
}

export function lirePosition(texte) {
  const morceaux = (texte ?? "").split(",").map((m) => m.trim());
  if (morceaux.length !== 2 || morceaux.some((m) => !/^-?\d+(\.\d+)?$/.test(m))) return null;
  const [lat, lng] = morceaux.map(Number);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const ecrireInvitation = (rdv) =>
  `${INVITE}2|${rdv.id}|${rdv.lieu.lat.toFixed(6)},${rdv.lieu.lng.toFixed(6)}|${rdv.date}|${nettoyer(rdv.titre)}`;

export function ecrireReponse(id, statut, message) {
  const texte = nettoyer(message);
  return `${REPONSE}${id}|${statut}${texte ? `|${texte}` : ""}`;
}

export const ecrireAnnulation = (id) => ANNULE + id;

/** Lit un message GeoRDV. Retourne { type, … } ou null s'il n'est pas valable. */
export function lireMessage(sms) {
  const texte = (sms ?? "").trim();
  if (texte.startsWith(INVITE)) {
    const contenu = texte.slice(INVITE.length);
    const p = couper(contenu, 5);
    if (p.length >= 4 && p[0] === "2") {
      const position = lirePosition(p[2]);
      if (!position || !p[1] || !/^\d{1,15}$/.test(p[3])) return null;
      return { type: "invitation", id: p[1], ...position, date: Number(p[3]), titre: p[4] ?? "" };
    }
    // version 1 : uniquement les coordonnées
    const position = lirePosition(contenu);
    return position && { type: "invitation", id: "", ...position, date: 0, titre: "" };
  }
  if (texte.startsWith(REPONSE)) {
    const p = couper(texte.slice(REPONSE.length), 3);
    const [id, statut, message = ""] = p.length === 1 ? ["", p[0].trim()] : p.map((m) => m.trim());
    return [ACCEPTE, REFUSE].includes(statut) ? { type: "reponse", id, statut, message } : null;
  }
  if (texte.startsWith(ANNULE)) {
    const id = texte.slice(ANNULE.length).trim();
    return id ? { type: "annulation", id } : null;
  }
  return null;
}
