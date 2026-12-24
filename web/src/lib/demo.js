// Données de démonstration : personnes inventées, numéros réservés à la fiction par l'Arcep (06 39 98 …).
import { ecrireInvitation, ecrireReponse } from "./protocole.js";

export const LIEUX = [
  { nom: "Place de la Bourse", lat: 44.8415, lng: -0.5705 },
  { nom: "Place Gambetta", lat: 44.8411, lng: -0.5806 },
  { nom: "Place de la Victoire", lat: 44.831, lng: -0.5727 },
  { nom: "Jardin Public", lat: 44.8487, lng: -0.578 },
  { nom: "Place Saint-Michel", lat: 44.8344, lng: -0.5655 },
  { nom: "Darwin, quai des Queyries", lat: 44.8497, lng: -0.56 },
  { nom: "Cité du Vin", lat: 44.8625, lng: -0.5503 },
  { nom: "Gare Saint-Jean", lat: 44.8259, lng: -0.5561 },
  { nom: "Place Pey-Berland", lat: 44.8379, lng: -0.5771 },
  { nom: "Place des Quinconces", lat: 44.8453, lng: -0.5737 },
  { nom: "Parc Bordelais", lat: 44.8533, lng: -0.601 },
  { nom: "Marché des Capucins", lat: 44.8307, lng: -0.568 },
].map((l) => ({ ...l, nom: `${l.nom}, Bordeaux` }));

const CONTACTS = [
  ["lea", "Léa Marchand", "06 39 98 12 04", "Chartrons", 44.8542, -0.5712],
  ["karim", "Karim Benali", "06 39 98 27 51", "Saint-Genès", 44.8262, -0.5835],
  ["ines", "Inès Laborde", "06 39 98 33 18", "La Bastide", 44.8431, -0.5566],
  ["hugo", "Hugo Ferrand", "06 39 98 46 90", "Caudéran", 44.8512, -0.6105],
  ["maya", "Maya Duval", "06 39 98 58 63", "Nansouty", 44.8218, -0.5722],
].map(([id, nom, tel, quartier, lat, lng]) => ({ id, nom, tel, demo: true, depart: { nom: quartier, lat, lng } }));

const PHRASES = {
  ACCEPTE: ["J’arrive !", "Parfait, à tout à l’heure.", "Avec plaisir.", "Je serai là, je viens à vélo.", "Top, je réserve ma soirée."],
  REFUSE: ["Pas possible cette fois, désolé.", "Je travaille, on se rattrape bientôt ?"],
};
const hasard = (l) => l[Math.floor(Math.random() * l.length)];
/** Réponse d'un contact fictif : il accepte trois fois sur quatre. */
export function reponseFictive() {
  const statut = Math.random() < 0.75 ? "ACCEPTE" : "REFUSE";
  return { statut, message: hasard(PHRASES[statut]) };
}

export function donneesDemo(maintenant = Date.now()) {
  const dansHeures = (h) => Math.ceil((maintenant + h * 3_600_000) / 900_000) * 900_000;
  const leJour = (n, h, m = 0) => { const d = new Date(maintenant); d.setDate(d.getDate() + n); return d.setHours(h, m, 0, 0); };
  const lieu = (n) => LIEUX.find((l) => l.nom.startsWith(n));

  const envoye = (id, titre, genre, date, l, note, reponses) => {
    const rdv = { id, titre, genre, date, lieu: lieu(l), note, recu: false, annule: false, cree: maintenant - 90_000_000 };
    rdv.reponses = reponses.map(([contactId, statut, message]) => {
      const { nom, tel } = CONTACTS.find((c) => c.id === contactId);
      return { contactId, nom, tel, statut, message };
    });
    rdv.journal = rdv.reponses.flatMap((r, i) => [
      { sens: "envoye", avec: r.nom, texte: ecrireInvitation(rdv), date: rdv.cree + i * 1000 },
      ...(r.statut === "ATTENTE" ? [] : [{ sens: "recu", avec: r.nom, texte: ecrireReponse(id, r.statut, r.message), date: rdv.cree + (i + 1) * 420_000 }]),
    ]).sort((a, b) => a.date - b.date);
    return rdv;
  };
  const recu = (id, titre, genre, date, l, note, organisateur, maReponse) => {
    const rdv = { id, titre, genre, date, lieu: lieu(l), note, organisateur, recu: true, maReponse, annule: false, cree: maintenant - 7_200_000, reponses: [] };
    rdv.journal = [{ sens: "recu", avec: organisateur, texte: ecrireInvitation(rdv), date: rdv.cree }];
    return rdv;
  };

  return {
    profil: { nom: "Amine", mode: "pied", position: { nom: "Cours de l’Yser, Bordeaux", lat: 44.8287, lng: -0.5716 } },
    contacts: CONTACTS,
    rdv: [
      envoye("rdvcafe1", "Café avant le train", "cafe", dansHeures(1.6), "Place Saint-Michel", "Côté marché, table au soleil si possible.", [["lea", "ACCEPTE", "J’arrive !"], ["ines", "ACCEPTE", "Je viens à vélo."], ["karim", "ATTENTE", ""]]),
      recu("rdvconc1", "Concert de Noé", "concert", leJour(2, 20, 30), "Darwin", "J’ai deux places en plus.", "Hugo Ferrand", "ATTENTE"),
      envoye("rdvrepa1", "Dîner d’équipe", "repas", leJour(1, 19, 30), "Place Gambetta", "", [["karim", "ACCEPTE", "Top, je réserve ma soirée."], ["maya", "REFUSE", "Je travaille, on se rattrape bientôt ?"], ["hugo", "ACCEPTE", ""], ["lea", "ATTENTE", ""]]),
      recu("rdvspor1", "Footing sur les quais", "sport", leJour(4, 9), "Place de la Bourse", "8 km, rythme tranquille.", "Maya Duval", "ACCEPTE"),
      envoye("rdvcine1", "Séance de 21 h", "cinema", leJour(-3, 20, 45), "Place Gambetta", "", [["ines", "ACCEPTE", "Parfait, à tout à l’heure."]]),
      recu("rdvbala1", "Balade au Jardin Public", "autre", leJour(-8, 15), "Jardin Public", "", "Léa Marchand", "ACCEPTE"),
    ],
  };
}
