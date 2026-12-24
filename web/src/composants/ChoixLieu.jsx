import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { chercherAdresse, maPosition, nommerPosition } from "../lib/services.js";
import { lirePosition } from "../lib/protocole.js";

/** Recherche d'adresse, position actuelle ou coordonnées « 44.84, -0.57 ». */
export default function ChoixLieu({ id, valeur, changer, pres, aide, invalide }) {
  const [texte, setTexte] = useState("");
  const [trouves, setTrouves] = useState(null);
  const [etat, setEtat] = useState("");
  const demande = useRef(0);

  useEffect(() => {
    const t = texte.trim();
    if (t.length < 3) { setTrouves(null); setEtat(""); return; }
    const coord = lirePosition(t);
    if (coord) { setTrouves([{ ...coord, nom: `${coord.lat}, ${coord.lng}` }]); return; }
    const arret = new AbortController();
    const attente = setTimeout(async () => {
      setEtat("Recherche…");
      try {
        const r = await chercherAdresse(t, pres, arret.signal);
        setTrouves(r);
        setEtat(r.length ? "" : "Aucune adresse trouvée.");
      } catch {
        if (!arret.signal.aborted) { setTrouves(null); setEtat("La recherche ne répond pas. Touchez plutôt la carte."); }
      }
    }, 300);
    return () => { clearTimeout(attente); arret.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texte]);

  const prendre = (l) => { changer(l); setTexte(""); setTrouves(null); setEtat(""); };
  const ici = async () => {
    const n = ++demande.current;
    setEtat("Recherche de votre position…");
    try {
      const p = await maPosition();
      const nom = await nommerPosition(p);
      if (n === demande.current) prendre({ ...p, nom });
    } catch (e) { setEtat(e.message); }
  };

  if (valeur) {
    return (
      <p className="lieu-choisi"><MapPin /><span>{valeur.nom}</span>
        <button type="button" className="rond" aria-label="Changer de lieu" onClick={() => changer(null)}><X /></button></p>
    );
  }
  return (
    <div className="choix-lieu">
      <div className="recherche">
        <Search />
        <input id={id} type="search" value={texte} autoComplete="off" placeholder="Adresse ou lieu" aria-invalid={invalide} aria-describedby={`${id}-aide`}
          onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (trouves?.[0]) prendre(trouves[0]); } }} />
        <button type="button" className="rond" aria-label="Utiliser ma position" title="Utiliser ma position" onClick={ici}><LocateFixed /></button>
      </div>
      {trouves?.length > 0 && (
        <ul className="propositions">{trouves.map((l) => <li key={`${l.nom}${l.lat}`}><button type="button" onClick={() => prendre(l)}><MapPin />{l.nom}</button></li>)}</ul>
      )}
      <p id={`${id}-aide`} className="aide" role="status">{etat || aide}</p>
    </div>
  );
}
