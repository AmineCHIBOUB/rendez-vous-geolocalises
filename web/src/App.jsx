import { useEffect, useRef } from "react";
import { CalendarDays, Plus, Settings, Users } from "lucide-react";
import Carte, { FournisseurCarte } from "./composants/Carte.jsx";
import { FournisseurMessages, useMessage, useRoute } from "./composants/base.jsx";
import { lire, useEtat } from "./store.js";
import { heure } from "./lib/dates.js";
import Accueil from "./pages/Accueil.jsx";
import Formulaire from "./pages/Formulaire.jsx";
import Detail from "./pages/Detail.jsx";
import Invitation, { ReponseRecue } from "./pages/Invitation.jsx";
import Contacts from "./pages/Contacts.jsx";
import Reglages from "./pages/Reglages.jsx";

function page(route) {
  const [nom, param] = route.split("/").slice(1);
  switch (nom) {
    case "nouveau": return <Formulaire key="nouveau" />;
    case "modifier": return <Formulaire key={param} id={param} />;
    case "rdv": return <Detail key={param} id={param} />;
    case "invitation": return <Invitation key={param} code={param} />;
    case "reponse": return <ReponseRecue key={param} code={param} />;
    case "contacts": return <Contacts />;
    case "reglages": return <Reglages />;
    default: return <Accueil />;
  }
}

/** Rappel 30 minutes avant, tant que GeoRDV est ouvert dans un onglet. */
function useRappels() {
  const dire = useMessage();
  useEffect(() => {
    const faits = new Set();
    const verifier = () => {
      for (const r of lire().rdv) {
        const reste = r.date - Date.now();
        if (r.annule || (r.recu && r.maReponse !== "ACCEPTE") || reste <= 0 || reste > 1_800_000 || faits.has(r.id + r.date)) continue;
        faits.add(r.id + r.date);
        const texte = `${r.titre} à ${heure(r.date)}, ${r.lieu.nom}`;
        dire(`Bientôt : ${texte}`, `/rdv/${r.id}`);
        try { if (globalThis.Notification?.permission === "granted") new Notification("Rendez-vous dans moins de 30 minutes", { body: texte, icon: "/icone.svg" }); } catch { /* interdit sur certains téléphones */ }
      }
    };
    verifier();
    const i = setInterval(verifier, 30_000);
    return () => clearInterval(i);
  }, [dire]);
}

const LIENS = [["/", CalendarDays, "Rendez-vous"], ["/nouveau", Plus, "Nouveau"], ["/contacts", Users, "Contacts"], ["/reglages", Settings, "Réglages"]];

function Coque() {
  const route = useRoute();
  const { rdv } = useEtat();
  const panneau = useRef(null);
  useRappels();
  useEffect(() => { panneau.current.scrollTop = 0; scrollTo(0, 0); }, [route]);
  const attente = rdv.filter((r) => r.recu && r.maReponse === "ATTENTE" && !r.annule && r.date > Date.now()).length;
  const ici = (r) => (r === "/" ? route === "/" || route.startsWith("/rdv") : route.startsWith(r));
  return (
    <div className="app">
      <a className="evitement" href="#contenu" onClick={(e) => { e.preventDefault(); panneau.current.focus(); }}>Aller au contenu</a>
      <nav className="barre" aria-label="Menu principal">
        <a className="marque" href="#/" aria-label="GeoRDV, accueil"><img src="/icone.svg" alt="" width="40" height="40" /></a>
        {LIENS.map(([r, Icone, nom]) => (
          <a key={r} href={`#${r}`} aria-current={ici(r) ? "page" : undefined} className={r === "/nouveau" ? "ajout" : undefined}>
            <Icone /><span>{nom}</span>{r === "/" && attente > 0 && <b aria-label={`${attente} invitation en attente`}>{attente}</b>}
          </a>
        ))}
      </nav>
      <main className="panneau" ref={panneau} tabIndex={-1} id="contenu">{page(route)}</main>
      <Carte />
    </div>
  );
}

export default function App() {
  return <FournisseurMessages><FournisseurCarte><Coque /></FournisseurCarte></FournisseurMessages>;
}
