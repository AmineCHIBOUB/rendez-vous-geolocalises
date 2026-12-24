import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { GENRES } from "../lib/genres.js";

/* ----- adresses de page : tout se passe après le # ----- */
const lireRoute = () => location.hash.slice(1) || "/";
const suivre = (f) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };
export const useRoute = () => useSyncExternalStore(suivre, lireRoute);
export const aller = (r) => { location.hash = r; };
export const BASE = () => location.origin + location.pathname;

/* ----- heure courante, mise à jour chaque demi-minute ----- */
export function useMaintenant() {
  const [t, setT] = useState(Date.now);
  useEffect(() => { const i = setInterval(() => setT(Date.now()), 30_000); return () => clearInterval(i); }, []);
  return t;
}

/* ----- petits messages ----- */
const Messages = createContext(() => {});
export const useMessage = () => useContext(Messages);
export function FournisseurMessages({ children }) {
  const [liste, setListe] = useState([]);
  const dire = useCallback((texte, vers) => {
    const id = crypto.randomUUID();
    setListe((l) => [...l.slice(-2), { id, texte, vers }]);
    setTimeout(() => setListe((l) => l.filter((m) => m.id !== id)), 6000);
  }, []);
  return (
    <Messages value={dire}>
      {children}
      <div className="messages" role="status">
        {liste.map((m) => (
          <p key={m.id}>{m.texte}{m.vers && <a href={`#${m.vers}`}>Voir</a>}</p>
        ))}
      </div>
    </Messages>
  );
}

const TEINTES = ["#ffd7bd", "#cfe6ff", "#d9f0c4", "#f7cfe0", "#e2d8ff", "#ffe79a"];
export function Avatar({ nom, petit }) {
  const n = [...nom].reduce((s, c) => s + c.codePointAt(0), 0);
  const lettres = nom.split(/\s+/).slice(0, 2).map((m) => m[0]).join("").toUpperCase();
  return <span className={`avatar${petit ? " petit" : ""}`} style={{ background: TEINTES[n % TEINTES.length] }} aria-hidden="true">{lettres}</span>;
}

export function Photo({ genre, l = 480, h = 300, alt = "" }) {
  const [ko, setKo] = useState(false);
  return <span className="photo">{!ko && <img src={GENRES[genre].photo(l, h)} alt={alt} loading="lazy" onError={() => setKo(true)} />}</span>;
}

export function Fenetre({ titre, fermer, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={titre} onClose={fermer} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="fenetre">
        <header><h2>{titre}</h2><button type="button" className="rond" aria-label="Fermer" onClick={() => ref.current.close()}><X /></button></header>
        {children}
      </div>
    </dialog>
  );
}

export const STATUTS = { ACCEPTE: "Accepté", REFUSE: "Refusé", ATTENTE: "En attente" };
export const Statut = ({ valeur }) => <span className={`statut ${valeur.toLowerCase()}`}>{STATUTS[valeur]}</span>;

export async function copier(texte, dire, ok = "Lien copié.") {
  try { await navigator.clipboard.writeText(texte); dire(ok); } catch { dire("La copie est bloquée par le navigateur."); }
}
