import { useMemo, useState } from "react";
import { ClipboardPaste, Plus } from "lucide-react";
import { noterAnnulation, noterReponse, useEtat } from "../store.js";
import { useTrajets } from "../composants/Trajet.jsx";
import { useCarte } from "../composants/Carte.jsx";
import { aller, Avatar, Fenetre, Photo, Statut, useMaintenant, useMessage } from "../composants/base.jsx";
import { dans, heure, jour } from "../lib/dates.js";
import { encoder, lireCollage } from "../lib/liens.js";
import { ecrireInvitation } from "../lib/protocole.js";
import { estimer, heureDepart, MODES, texteDuree } from "../lib/trajet.js";

function Coller({ fermer }) {
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState("");
  const dire = useMessage();
  const lireTexte = (e) => {
    e.preventDefault();
    const r = lireCollage(texte);
    const m = r?.message;
    if (r?.route) { aller(r.route); return fermer(); }
    if (m?.type === "invitation" && m.id && m.date) {
      aller(`/invitation/${encoder({ m: ecrireInvitation({ ...m, lieu: { lat: m.lat, lng: m.lng } }), l: `${m.lat.toFixed(5)}, ${m.lng.toFixed(5)}` })}`);
      return fermer();
    }
    if (m?.type === "reponse") {
      const rdv = noterReponse({ ...m, nom: "Un invité" });
      if (rdv) { dire("Réponse ajoutée."); aller(`/rdv/${rdv.id}`); return fermer(); }
      return setErreur("Cette réponse ne correspond à aucun de vos rendez-vous.");
    }
    if (m?.type === "annulation") {
      const rdv = noterAnnulation(m.id);
      if (rdv) { dire(`« ${rdv.titre} » est annulé.`); return fermer(); }
      return setErreur("Cette annulation ne correspond à aucun de vos rendez-vous.");
    }
    setErreur("Ce texte ne contient ni lien GeoRDV ni SMS de l’application.");
  };
  return (
    <Fenetre titre="Coller un message" fermer={fermer}>
      <form onSubmit={lireTexte}>
        <label htmlFor="colle">Lien d’invitation, ou SMS envoyé par l’application Android</label>
        <textarea id="colle" rows="4" value={texte} autoFocus aria-invalid={Boolean(erreur)} aria-describedby="colle-erreur" onChange={(e) => { setTexte(e.target.value); setErreur(""); }} />
        <p id="colle-erreur" className="erreur" role="alert">{erreur}</p>
        <button className="bouton" disabled={!texte.trim()}>Lire le message</button>
      </form>
    </Fenetre>
  );
}

export function LigneRdv({ r, maintenant }) {
  const oui = r.reponses.filter((x) => x.statut === "ACCEPTE").length;
  return (
    <li>
      <a className={`ligne${r.annule ? " annule" : ""}`} href={`#/rdv/${r.id}`}>
        <Photo genre={r.genre} l={160} h={160} />
        <span className="ligne-texte">
          <strong>{r.titre}</strong>
          <span>{jour(r.date, maintenant, true)}, {heure(r.date)}</span>
          <span className="discret">{r.lieu.nom}</span>
        </span>
        {r.annule ? <span className="statut refuse">Annulé</span> : r.recu ? <Statut valeur={r.maReponse} /> : r.reponses.length > 0 && <span className="compte" aria-label={`${oui} accepté sur ${r.reponses.length}`}>{oui}/{r.reponses.length}</span>}
      </a>
    </li>
  );
}

export default function Accueil() {
  const { rdv, profil } = useEtat();
  const maintenant = useMaintenant();
  const [passes, setPasses] = useState(false);
  const [coller, setColler] = useState(false);

  const { avenir, finis } = useMemo(() => {
    const tri = [...rdv].sort((a, b) => a.date - b.date);
    const fin = maintenant - 3_600_000;
    return { avenir: tri.filter((r) => r.date > fin), finis: tri.filter((r) => r.date <= fin).reverse() };
  }, [rdv, maintenant]);
  const invitations = avenir.filter((r) => r.recu && r.maReponse === "ATTENTE" && !r.annule);
  const actifs = avenir.filter((r) => !r.annule && (!r.recu || r.maReponse === "ACCEPTE"));
  const prochain = actifs[0];
  const liste = passes ? finis : avenir.filter((r) => r !== prochain && !invitations.includes(r));

  const visibles = passes ? finis : [...actifs, ...invitations];
  useCarte({
    points: visibles.map((r) => ({ ...r.lieu, texte: r.titre, titre: r.titre, actif: r === prochain, type: r.recu && r.maReponse === "ATTENTE" ? "invitation" : "lieu", ouvrir: () => aller(`/rdv/${r.id}`) })),
    cadrer: `accueil-${passes}-${visibles.map((r) => r.id).join()}`,
  }, [rdv, passes, prochain?.id]);

  const { choisi } = useTrajets(prochain?.lieu);
  const duree = prochain && profil.position && (choisi?.min ?? estimer(profil.position, prochain.lieu, profil.mode));
  return (
    <>
      <header className="entete">
        <h1>{profil.nom ? `Bonjour ${profil.nom}` : "Vos rendez-vous"}</h1>
        <button type="button" className="rond" aria-label="Coller un message reçu" title="Coller un message reçu" onClick={() => setColler(true)}><ClipboardPaste /></button>
      </header>

      {!passes && prochain && (
        <a className="prochain" href={`#/rdv/${prochain.id}`}>
          <Photo genre={prochain.genre} l={880} h={480} />
          <span className="prochain-texte">
            <span className="delai">{dans(prochain.date, maintenant)}</span>
            <strong>{prochain.titre}</strong>
            <span>{jour(prochain.date, maintenant)} à {heure(prochain.date)}, {prochain.lieu.nom}</span>
          </span>
          {duree && prochain.date > maintenant && (
            <span className="depart"><span>Partez à <b>{heure(heureDepart(prochain.date, duree))}</b></span><span>environ {texteDuree(duree)} {MODES[profil.mode].nom.toLowerCase()}</span></span>
          )}
        </a>
      )}

      {!passes && invitations.length > 0 && (
        <section aria-labelledby="t-invit">
          <h2 id="t-invit">Vous êtes invité</h2>
          <ul className="invitations">
            {invitations.map((r) => (
              <li key={r.id}><a href={`#/rdv/${r.id}`}><Avatar nom={r.organisateur} /><span><strong>{r.titre}</strong><span>{r.organisateur}, {jour(r.date, maintenant).toLowerCase()} à {heure(r.date)}</span></span><span className="bouton petit" aria-hidden="true">Répondre</span></a></li>
            ))}
          </ul>
        </section>
      )}

      <div className="onglets" role="group" aria-label="Période">
        <button type="button" aria-pressed={!passes} onClick={() => setPasses(false)}>À venir</button>
        <button type="button" aria-pressed={passes} onClick={() => setPasses(true)}>Passés</button>
      </div>
      {liste.length > 0 ? <ul className="liste">{liste.map((r) => <LigneRdv key={r.id} r={r} maintenant={maintenant} />)}</ul>
        : <div className="vide"><p>{passes ? "Vos rendez-vous terminés s’afficheront ici." : prochain ? "Rien d’autre de prévu." : "Aucun rendez-vous prévu. Choisissez un lieu, une heure, et envoyez le lien."}</p>{!passes && <a className="bouton" href="#/nouveau"><Plus />Nouveau rendez-vous</a>}</div>}
      {coller && <Coller fermer={() => setColler(false)} />}
    </>
  );
}
