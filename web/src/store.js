// État de l'application, gardé dans le navigateur : il n'y a ni compte ni serveur.
import { useSyncExternalStore } from "react";
import { donneesDemo } from "./lib/demo.js";
import { ATTENTE, ecrireAnnulation, ecrireInvitation, ecrireReponse } from "./lib/protocole.js";

const CLE = "geordv";
const vide = () => ({ profil: { nom: "", mode: "pied", position: null }, contacts: [], rdv: [], demo: false });

function charger() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE));
    if (Array.isArray(d?.rdv) && Array.isArray(d.contacts) && d.profil) return d;
  } catch { /* données illisibles ou stockage bloqué : on repart de la démonstration */ }
  return { ...donneesDemo(), demo: true };
}

let etat = charger();
const abonnes = new Set();

function poser(suivant) {
  etat = suivant;
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* navigation privée */ }
  abonnes.forEach((f) => f());
}

const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
export const useEtat = () => useSyncExternalStore(abonner, () => etat);
export const lire = () => etat;

// un autre onglet a modifié les données
globalThis.addEventListener?.("storage", (e) => { if (e.key === CLE) { etat = charger(); abonnes.forEach((f) => f()); } });

export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (o) => o.toString(16).padStart(2, "0")).join("");
const trace = (rdv, sens, avec, texte) => [...rdv.journal, { sens, avec, texte, date: Date.now() }];
const surRdv = (id, f) => poser({ ...etat, rdv: etat.rdv.map((r) => (r.id === id ? f(r) : r)) });

export const majProfil = (p) => poser({ ...etat, profil: { ...etat.profil, ...p } });
export const recommencer = () => poser({ ...donneesDemo(), demo: true });
export const viderTout = () => poser({ ...vide(), profil: { ...vide().profil, nom: etat.profil.nom } });

export function garderContact(c) {
  const contact = { ...c, id: c.id ?? nouvelId() };
  const existe = etat.contacts.some((x) => x.id === contact.id);
  poser({ ...etat, contacts: existe ? etat.contacts.map((x) => (x.id === contact.id ? contact : x)) : [...etat.contacts, contact] });
  return contact;
}
export const retirerContact = (id) => poser({ ...etat, contacts: etat.contacts.filter((c) => c.id !== id) });

/** Crée ou modifie un rendez-vous. Un changement de date ou de lieu redemande leur réponse aux invités. */
export function garderRdv(champs, invites) {
  const ancien = etat.rdv.find((r) => r.id === champs.id);
  const deplace = ancien && (ancien.date !== champs.date || ancien.lieu.lat !== champs.lieu.lat || ancien.lieu.lng !== champs.lieu.lng);
  const rdv = { cree: Date.now(), recu: false, annule: false, journal: [], ...ancien, ...champs, id: champs.id ?? nouvelId() };
  rdv.reponses = invites.map((c) => {
    const avant = ancien?.reponses.find((r) => r.contactId === c.id);
    return avant && !deplace ? avant : { contactId: c.id, nom: c.nom, tel: c.tel, statut: ATTENTE, message: "" };
  });
  const aPrevenir = rdv.reponses.filter((r) => deplace || !ancien?.reponses.some((a) => a.contactId === r.contactId));
  for (const r of aPrevenir) rdv.journal = trace(rdv, "envoye", r.nom, ecrireInvitation(rdv));
  poser({ ...etat, rdv: ancien ? etat.rdv.map((r) => (r.id === rdv.id ? rdv : r)) : [...etat.rdv, rdv] });
  return { rdv, aPrevenir };
}

export const relancer = (id, contactId) =>
  surRdv(id, (r) => ({ ...r, journal: trace(r, "envoye", r.reponses.find((x) => x.contactId === contactId)?.nom ?? "", ecrireInvitation(r)) }));

/** Réponse d'un invité. Retourne le rendez-vous, ou null s'il est inconnu ou annulé. */
export function noterReponse({ id, cle, nom, statut, message }) {
  const rdv = etat.rdv.find((r) => r.id === id && !r.recu);
  if (!rdv || rdv.annule) return null;
  let invite = rdv.reponses.find((r) => r.contactId === cle) ?? rdv.reponses.find((r) => r.nom === nom);
  const reponse = { statut, message };
  const reponses = invite
    ? rdv.reponses.map((r) => (r === invite ? { ...r, ...reponse } : r))
    : [...rdv.reponses, (invite = { contactId: cle || nouvelId(), nom, tel: "" }, { ...invite, ...reponse })];
  surRdv(id, (r) => ({ ...r, reponses, journal: trace(r, "recu", invite.nom, ecrireReponse(id, statut, message)) }));
  return { ...rdv, nomInvite: invite.nom };
}

export function repondre(invitation, statut, message) {
  const connu = etat.rdv.find((r) => r.id === invitation.id);
  const base = connu ?? { ...invitation, recu: true, annule: false, cree: Date.now(), reponses: [], journal: [] };
  if (!connu) base.journal = trace(base, "recu", base.organisateur, ecrireInvitation(base));
  const rdv = { ...base, ...invitation, recu: true, maReponse: statut, monMessage: message };
  rdv.journal = trace(base, "envoye", base.organisateur, ecrireReponse(base.id, statut, message));
  poser({ ...etat, rdv: connu ? etat.rdv.map((r) => (r.id === rdv.id ? rdv : r)) : [...etat.rdv, rdv] });
}

export function annuler(id) {
  surRdv(id, (r) => {
    let journal = r.journal;
    if (!r.recu) for (const x of r.reponses) journal = trace({ journal }, "envoye", x.nom, ecrireAnnulation(id));
    return { ...r, annule: true, journal };
  });
}
export function noterAnnulation(id) {
  const rdv = etat.rdv.find((r) => r.id === id && r.recu);
  if (rdv) surRdv(id, (r) => ({ ...r, annule: true, journal: trace(r, "recu", r.organisateur, ecrireAnnulation(id)) }));
  return rdv;
}
export const supprimer = (id) => poser({ ...etat, rdv: etat.rdv.filter((r) => r.id !== id) });
