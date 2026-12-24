import { lire, noterReponse } from "../store.js";
import { reponseFictive } from "../lib/demo.js";

/** Les contacts de démonstration répondent d'eux-mêmes, l'un après l'autre. Un vrai contact répond par son lien. */
export function repondreSeul(rdv, invites, contacts, dire) {
  invites.filter((r) => contacts.find((c) => c.id === r.contactId)?.demo).forEach((r, i) => {
    setTimeout(() => {
      const actuel = lire().rdv.find((x) => x.id === rdv.id);
      // modifié ou annulé entre-temps : cette réponse n'a plus de sens
      if (!actuel || actuel.annule || actuel.date !== rdv.date || !actuel.reponses.some((x) => x.contactId === r.contactId)) return;
      const rep = reponseFictive();
      if (noterReponse({ id: rdv.id, cle: r.contactId, nom: r.nom, ...rep })) dire(`${r.nom} ${rep.statut === "ACCEPTE" ? "vient" : "ne peut pas venir"}.`, `/rdv/${rdv.id}`);
    }, 2500 + i * 2200);
  });
}
