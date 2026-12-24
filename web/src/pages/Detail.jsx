import { useState } from "react";
import { ArrowLeft, BellRing, CalendarPlus, ExternalLink, Pencil, Route, Share2, Trash2 } from "lucide-react";
import { annuler, relancer, supprimer, useEtat } from "../store.js";
import { useCarte } from "../composants/Carte.jsx";
import { aller, Avatar, copier, Fenetre, Photo, Statut, useMaintenant, useMessage } from "../composants/base.jsx";
import Trajet, { useTrajets } from "../composants/Trajet.jsx";
import Partage from "../composants/Partage.jsx";
import Arrivees, { useArrivees } from "../composants/Arrivees.jsx";
import { dans, heure, jour } from "../lib/dates.js";
import { fichierAgenda } from "../lib/agenda.js";
import { Introuvable } from "./Formulaire.jsx";
import { repondreSeul } from "./reponses.js";
import { Repondre } from "./Invitation.jsx";

function telecharger(rdv) {
  const url = URL.createObjectURL(new Blob([fichierAgenda(rdv)], { type: "text/calendar;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: "rendez-vous.ics" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Detail({ id }) {
  const { rdv: tous, contacts, profil } = useEtat();
  const rdv = tous.find((r) => r.id === id);
  const maintenant = useMaintenant();
  const dire = useMessage();
  const [partage, setPartage] = useState(null); // {} pour tous, { invite } pour une personne
  const [confirmer, setConfirmer] = useState(false);
  const [suivi, setSuivi] = useState(false);
  const { trajets, choisi, mode } = useTrajets(rdv?.lieu);
  const gens = useArrivees(rdv, contacts, profil, suivi);

  useCarte({
    points: rdv ? [
      ...(gens ?? []).map((g) => ({ lat: g.lat, lng: g.lng, texte: g.nom.split(" ")[0], type: "personne", titre: g.nom })),
      { ...rdv.lieu, texte: rdv.titre, actif: true },
    ] : [],
    trace: suivi ? null : choisi?.trace,
    approximatif: choisi && !choisi.exact,
    sansMoi: suivi,
    cadrer: `rdv-${id}-${rdv?.lieu.lat}-${suivi ? `suivi${Boolean(gens)}` : choisi?.metres ?? 0}`,
  }, [rdv, choisi, gens, suivi]);

  if (!rdv) return <Introuvable />;
  const passe = rdv.date < maintenant - 3_600_000;
  const actif = !rdv.annule && !passe;
  const oui = rdv.reponses.filter((r) => r.statut === "ACCEPTE").length;
  const relance = (r) => {
    relancer(id, r.contactId);
    if (contacts.find((c) => c.id === r.contactId)?.demo) { dire(`Relance envoyée à ${r.nom}.`); repondreSeul(rdv, [r], contacts, dire); }
    else setPartage({ invite: r });
  };

  return (
    <article className="detail">
      <header className="couverture">
        <Photo genre={rdv.genre} l={880} h={520} />
        <a className="rond" href="#/" aria-label="Retour"><ArrowLeft /></a>
        <div><span className={`delai${rdv.annule ? " non" : ""}`}>{rdv.annule ? "Annulé" : dans(rdv.date, maintenant)}</span><h1>{rdv.titre}</h1></div>
      </header>

      <dl className="infos">
        <div><dt>Quand</dt><dd>{jour(rdv.date, maintenant)} à {heure(rdv.date)}</dd></div>
        <div><dt>Où</dt><dd>{rdv.lieu.nom}</dd></div>
        {rdv.recu && <div><dt>Organisé par</dt><dd>{rdv.organisateur}</dd></div>}
        {rdv.note && <div><dt>Précision</dt><dd>{rdv.note}</dd></div>}
      </dl>

      {actif && rdv.recu && <Repondre rdv={rdv} />}
      {!rdv.annule && !suivi && <Trajet date={rdv.date} trajets={trajets} choisi={choisi} mode={mode} />}
      {suivi && <Arrivees gens={gens} arreter={() => setSuivi(false)} />}

      <div className="actions">
        {actif && !rdv.recu && <button type="button" onClick={() => setPartage({})}><Share2 />Partager</button>}
        {actif && <button type="button" onClick={() => telecharger(rdv)}><CalendarPlus />Agenda</button>}
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${rdv.lieu.lat},${rdv.lieu.lng}`} target="_blank" rel="noopener noreferrer"><ExternalLink />Google Maps</a>
        {actif && !rdv.recu && oui > 0 && !suivi && <button type="button" onClick={() => setSuivi(true)}><Route />Arrivées</button>}
        {actif && !rdv.recu && <a href={`#/modifier/${id}`}><Pencil />Modifier</a>}
      </div>

      {!rdv.recu && (
        <section aria-labelledby="t-inv">
          <h2 id="t-inv">Invités {rdv.reponses.length > 0 && <span className="discret">{oui} sur {rdv.reponses.length} viennent</span>}</h2>
          {rdv.reponses.length === 0 ? <p className="aide">Personne pour l’instant. Partagez le lien pour inviter.</p> : (
            <ul className="invites">
              {rdv.reponses.map((r) => (
                <li key={r.contactId}><Avatar nom={r.nom} /><span><strong>{r.nom}</strong>{r.message && <q>{r.message}</q>}</span><Statut valeur={r.statut} />
                  {actif && r.statut === "ATTENTE" && <button type="button" className="rond" aria-label={`Relancer ${r.nom}`} title="Relancer" onClick={() => relance(r)}><BellRing /></button>}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {rdv.journal.length > 0 && (
        <details className="journal"><summary>Messages échangés ({rdv.journal.length})</summary>
          <p className="aide">Ces messages courts sont aussi compris par l’application Android. Touchez-en un pour le copier.</p>
          <ol>{rdv.journal.map((m, i) => (
            <li key={i} className={m.sens}><span>{m.sens === "envoye" ? "À" : "De"} {m.avec}, {heure(m.date)}</span><button type="button" onClick={() => copier(m.texte, dire, "Message copié.")}>{m.texte}</button></li>
          ))}</ol>
        </details>
      )}

      {actif && !rdv.recu ? <button type="button" className="danger" onClick={() => setConfirmer(true)}>Annuler le rendez-vous</button>
        : <button type="button" className="danger" onClick={() => { supprimer(id); dire("Rendez-vous supprimé."); aller("/"); }}><Trash2 />Supprimer de la liste</button>}

      {partage && <Partage rdv={rdv} invite={partage.invite} fermer={() => setPartage(null)} />}
      {confirmer && (
        <Fenetre titre="Annuler ce rendez-vous ?" fermer={() => setConfirmer(false)}>
          <p>{rdv.reponses.length ? "Il restera dans votre liste, marqué comme annulé. Pensez à prévenir vos vrais invités : copiez le message d’annulation dans « Messages échangés »." : "Il restera dans votre liste, marqué comme annulé."}</p>
          <div className="deux"><button type="button" className="bouton clair" onClick={() => setConfirmer(false)}>Garder</button><button type="button" className="bouton rouge" onClick={() => { annuler(id); setConfirmer(false); dire("Rendez-vous annulé."); }}>Annuler le rendez-vous</button></div>
        </Fenetre>
      )}
    </article>
  );
}
