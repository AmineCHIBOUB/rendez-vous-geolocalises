import { useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { majProfil, noterReponse, repondre, useEtat } from "../store.js";
import { useCarte } from "../composants/Carte.jsx";
import { Avatar, BASE, copier, Photo, useMaintenant, useMessage } from "../composants/base.jsx";
import ChoixLieu from "../composants/ChoixLieu.jsx";
import Trajet, { useTrajets } from "../composants/Trajet.jsx";
import { lienReponse, lireInvitation, lireReponse } from "../lib/liens.js";
import { conflit, dans, heure, jour } from "../lib/dates.js";
import { Introuvable } from "./Formulaire.jsx";

/** Accepter ou refuser, puis renvoyer la réponse à l'organisateur. */
export function Repondre({ rdv, nouveau }) {
  const { rdv: tous, profil } = useEtat();
  const dire = useMessage();
  const [message, setMessage] = useState(rdv.monMessage ?? "");
  const [nom, setNom] = useState(profil.nom);
  const [change, setChange] = useState(nouveau || rdv.maReponse === "ATTENTE");
  const gene = conflit(tous, rdv.date, rdv.id);
  const donner = (statut) => {
    if (nom.trim() && nom.trim() !== profil.nom) majProfil({ nom: nom.trim() });
    repondre(rdv, statut, message.trim());
    setChange(false);
  };

  if (!change) {
    const oui = rdv.maReponse === "ACCEPTE";
    // sans clé, l'invitation vient des données de démonstration ou d'un SMS : le lien reste utilisable
    const lien = lienReponse(BASE(), rdv, rdv.maReponse, rdv.monMessage, profil.nom || "Un invité");
    const texte = `${oui ? "Je viens" : "Je ne peux pas venir"} : ${rdv.titre}. ${lien}`;
    return (
      <section className={`ma-reponse ${oui ? "oui" : "non"}`}>
        <p><strong>{oui ? "Vous y allez" : "Vous n’y allez pas"}</strong><button type="button" className="texte" onClick={() => setChange(true)}>Changer</button></p>
        <p>Envoyez votre réponse à {rdv.organisateur} pour qu’elle s’affiche chez lui.</p>
        <div className="deux"><button type="button" className="bouton" onClick={() => copier(lien, dire, "Lien de réponse copié.")}>Copier la réponse</button><a className="bouton clair" href={`sms:?body=${encodeURIComponent(texte)}`}>Par SMS</a></div>
      </section>
    );
  }
  return (
    <section className="ma-reponse">
      <h2>Vous venez ?</h2>
      {gene && <p className="attention">Vous avez déjà « {gene.titre} » à {heure(gene.date)} ce jour-là.</p>}
      {!profil.nom && <><label htmlFor="mon-nom">Votre prénom</label><input id="mon-nom" value={nom} maxLength={40} onChange={(e) => setNom(e.target.value)} /></>}
      <label htmlFor="mot">Un mot pour {rdv.organisateur} <span className="discret">(facultatif)</span></label>
      <input id="mot" value={message} maxLength={140} placeholder="J’arrive dans 10 minutes" onChange={(e) => setMessage(e.target.value)} />
      <div className="deux"><button type="button" className="bouton vert" onClick={() => donner("ACCEPTE")}><Check />J’y vais</button><button type="button" className="bouton clair" onClick={() => donner("REFUSE")}><X />Pas cette fois</button></div>
    </section>
  );
}

/** Page ouverte par la personne invitée, depuis le lien reçu. */
export default function Invitation({ code }) {
  const { rdv: tous, profil } = useEtat();
  const maintenant = useMaintenant();
  const invitation = useMemo(() => lireInvitation(code), [code]);
  const garde = invitation && tous.find((r) => r.id === invitation.id);
  // même identifiant mais autre date ou autre lieu : l'organisateur a déplacé le rendez-vous
  const deplace = garde?.recu && (garde.date !== invitation.date || garde.lieu.lat !== invitation.lieu.lat);
  const rdv = garde && !deplace ? garde : invitation;
  const { trajets, choisi, mode } = useTrajets(rdv?.lieu);
  useCarte({
    points: rdv ? [{ ...rdv.lieu, texte: rdv.titre, actif: true }] : [],
    trace: choisi?.trace,
    approximatif: choisi && !choisi.exact,
    cadrer: `inv-${rdv?.id}-${choisi?.metres ?? 0}`,
  }, [rdv, choisi]);
  if (!rdv) return <Introuvable texte="Ce lien d’invitation est incomplet. Demandez à la personne de vous le renvoyer." />;
  if (garde && !garde.recu) return <div className="vide seul"><h1>C’est votre rendez-vous</h1><p>Ce lien est fait pour vos invités.</p><a className="bouton" href={`#/rdv/${garde.id}`}>Ouvrir « {garde.titre} »</a></div>;
  const passe = rdv.date < maintenant;
  return (
    <article className="detail">
      <header className="couverture"><Photo genre={rdv.genre} l={880} h={520} />
        <div><span className={`delai${passe ? " non" : ""}`}>{passe ? "Déjà passé" : dans(rdv.date, maintenant)}</span><h1>{rdv.titre}</h1></div></header>
      <p className="de"><Avatar nom={rdv.organisateur} petit />{deplace ? <span><strong>{rdv.organisateur}</strong> a changé l’heure ou le lieu</span> : <span><strong>{rdv.organisateur}</strong> vous invite</span>}</p>
      <dl className="infos">
        <div><dt>Quand</dt><dd>{jour(rdv.date, maintenant)} à {heure(rdv.date)}</dd></div>
        <div><dt>Où</dt><dd>{rdv.lieu.nom}</dd></div>
        {rdv.note && <div><dt>Précision</dt><dd>{rdv.note}</dd></div>}
      </dl>
      {!passe && <Repondre key={rdv.maReponse ?? "nouveau"} rdv={rdv} nouveau={!garde || deplace} />}
      {profil.position ? <Trajet date={rdv.date} trajets={trajets} choisi={choisi} mode={mode} /> : (
        <div className="champ"><label htmlFor="depart-inv">D’où partez-vous ?</label><ChoixLieu id="depart-inv" valeur={null} changer={(l) => l && majProfil({ position: l })} pres={rdv.lieu} aide="Pour connaître le trajet. Cette adresse reste sur votre appareil." /></div>
      )}
      <p className="aide"><a href="#/">Voir tous mes rendez-vous</a></p>
    </article>
  );
}

/** Page ouverte par l'organisateur, depuis le lien de réponse. */
export function ReponseRecue({ code }) {
  const [resultat, setResultat] = useState(undefined);
  const fait = useRef(false);
  const r = useMemo(() => lireReponse(code), [code]);
  useCarte({ cadrer: "reponse" }, []);
  useEffect(() => {
    if (fait.current) return; // une seule fois, même si React rejoue l'effet
    fait.current = true;
    setResultat(r && noterReponse(r));
  }, [r]);
  if (resultat === undefined) return null;
  if (!resultat) return <Introuvable texte={r ? "Cette réponse concerne un rendez-vous absent de cet appareil, ou annulé. Ouvrez le lien là où vous avez créé le rendez-vous." : "Ce lien de réponse est incomplet."} />;
  const oui = r.statut === "ACCEPTE";
  return (
    <div className="vide seul"><Avatar nom={resultat.nomInvite} /><h1>{resultat.nomInvite} {oui ? "vient" : "ne peut pas venir"}</h1>
      {r.message && <p>« {r.message} »</p>}<a className="bouton" href={`#/rdv/${resultat.id}`}>Ouvrir « {resultat.titre} »</a></div>
  );
}
