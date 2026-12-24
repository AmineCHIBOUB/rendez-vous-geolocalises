import { useEffect, useMemo, useState } from "react";
import { itineraire } from "../lib/services.js";
import { avancer, texteDuree } from "../lib/trajet.js";

/**
 * Simulation des arrivées : chacun part de son quartier et avance sur son vrai itinéraire.
 * Une seconde à l'écran vaut une minute.
 */
export function useArrivees(rdv, contacts, profil, actif) {
  const [routes, setRoutes] = useState(null);
  const [t, setT] = useState(0);
  const cle = rdv && rdv.reponses.map((r) => r.contactId + r.statut).join() + rdv.lieu.lat + rdv.lieu.lng;

  useEffect(() => {
    if (!actif) { setRoutes(null); setT(0); return; }
    let vivant = true;
    const gens = [
      ...(profil.position ? [{ nom: "Vous", depart: profil.position, mode: profil.mode }] : []),
      ...rdv.reponses.filter((r) => r.statut === "ACCEPTE").flatMap((r) => { const c = contacts.find((x) => x.id === r.contactId); return c?.depart ? [{ nom: r.nom, depart: c.depart, mode: "velo" }] : []; }),
    ];
    Promise.all(gens.map(async (g) => ({ ...g, route: await itineraire(g.depart, rdv.lieu, g.mode) }))).then((r) => vivant && setRoutes(r));
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actif, cle]);

  const fin = routes?.length ? Math.max(...routes.map((r) => r.route.min)) : 0;
  useEffect(() => {
    if (!fin || t >= fin) return;
    const i = setTimeout(() => setT((x) => Math.min(fin, x + 0.25)), 250);
    return () => clearTimeout(i);
  }, [t, fin]);

  return useMemo(() => routes?.map((r) => {
    const f = Math.min(1, t / r.route.min);
    return { nom: r.nom, reste: Math.max(0, Math.ceil(r.route.min - t)), ici: f >= 1, part: f, ...avancer(r.route.trace, f) };
  }), [routes, t]);
}

export default function Arrivees({ gens, arreter }) {
  return (
    <section className="arrivees" aria-label="Arrivées">
      <header><h2>Arrivées</h2><button type="button" className="bouton petit clair" onClick={arreter}>Arrêter</button></header>
      <p className="aide">Simulation accélérée : une seconde vaut une minute.</p>
      {!gens ? <p className="aide">Calcul des itinéraires…</p> : gens.length === 0 ? <p className="aide">Aucun participant n’a indiqué son point de départ.</p> : (
        <ul>{[...gens].sort((a, b) => a.reste - b.reste).map((g) => (
          <li key={g.nom}><span>{g.nom}</span><progress value={g.part} max="1" aria-label={`Trajet de ${g.nom}`} /><b>{g.ici ? "Arrivé" : texteDuree(g.reste)}</b></li>
        ))}</ul>
      )}
    </section>
  );
}
