import { useEffect, useState } from "react";
import { Bike, Car, Footprints } from "lucide-react";
import { itineraire } from "../lib/services.js";
import { heure } from "../lib/dates.js";
import { heureDepart, MODES, texteDistance, texteDuree } from "../lib/trajet.js";
import { majProfil, useEtat } from "../store.js";

const ICONES = { pied: Footprints, velo: Bike, voiture: Car };

/** Itinéraires vers un lieu, dans les trois modes. */
export function useTrajets(lieu) {
  const { profil: { position, mode } } = useEtat();
  const [t, setT] = useState({});
  const cle = position && lieu ? [position.lat, position.lng, lieu.lat, lieu.lng].join() : "";
  useEffect(() => {
    setT({});
    if (!cle) return;
    let actif = true;
    // le vélo suit le tracé piéton, avec son allure
    for (const m of Object.keys(MODES)) itineraire(position, lieu, m).then((r) => actif && setT((x) => ({ ...x, [m]: r })));
    return () => { actif = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return { trajets: t, choisi: t[mode], mode };
}

export default function Trajet({ date, trajets, choisi, mode }) {
  const { profil } = useEtat();
  if (!profil.position) return <p className="aide"><a href="#/reglages">Indiquez votre point de départ</a> pour connaître le trajet et l’heure à laquelle partir.</p>;
  const depart = choisi && heureDepart(date, choisi.min);
  return (
    <section className="trajet" aria-label="Trajet">
      <div className="modes" role="group" aria-label="Moyen de transport">
        {Object.entries(MODES).map(([k, m]) => { const I = ICONES[k]; return (
          <button type="button" key={k} aria-pressed={mode === k} aria-label={m.nom} onClick={() => majProfil({ mode: k })}><I /><b>{trajets[k] ? texteDuree(trajets[k].min) : "…"}</b></button>
        ); })}
      </div>
      {choisi && (
        <p className="conseil">
          {date < Date.now() ? <strong>{texteDistance(choisi.metres)}</strong> : depart > Date.now() ? <strong>Partez à {heure(depart)}</strong> : <strong className="presse">Partez maintenant</strong>}
          <span>{texteDistance(choisi.metres)} depuis {profil.position.nom}{choisi.exact ? "" : ", estimation à vol d’oiseau"}</span>
        </p>
      )}
    </section>
  );
}
