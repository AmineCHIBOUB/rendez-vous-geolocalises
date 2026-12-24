import { useMemo, useState } from "react";
import { ArrowLeft, Check, Scale, TriangleAlert, UserPlus } from "lucide-react";
import { garderContact, garderRdv, useEtat } from "../store.js";
import { useCarte } from "../composants/Carte.jsx";
import { aller, Avatar, Photo, useMaintenant, useMessage } from "../composants/base.jsx";
import ChoixLieu from "../composants/ChoixLieu.jsx";
import { nommerPosition } from "../lib/services.js";
import { champDate, champHeure, conflit, heure, jour, lireChamps, raccourcis } from "../lib/dates.js";
import { GENRES } from "../lib/genres.js";
import { LIEUX } from "../lib/demo.js";
import { centre, distance, lieuxEquitables, texteDuree } from "../lib/trajet.js";
import { repondreSeul } from "./reponses.js";

const BORDEAUX = { lat: 44.8378, lng: -0.5716 };

export default function Formulaire({ id }) {
  const { contacts, profil, rdv } = useEtat();
  const dire = useMessage();
  const maintenant = useMaintenant();
  const ancien = id && rdv.find((r) => r.id === id && !r.recu && !r.annule);
  const [f, setF] = useState(() => {
    const date = ancien?.date ?? raccourcis()[0][1];
    return { titre: ancien?.titre ?? "", genre: ancien?.genre ?? "cafe", jour: champDate(date), heure: champHeure(date), lieu: ancien?.lieu ?? null, note: ancien?.note ?? "", invites: ancien?.reponses.map((r) => r.contactId) ?? [] };
  });
  const [erreurs, setErreurs] = useState({});
  const [equitable, setEquitable] = useState(null);
  const [ajout, setAjout] = useState(null);
  const maj = (c) => { setF((x) => ({ ...x, ...c })); setErreurs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in c)))); };

  const date = lireChamps(f.jour, f.heure);
  const gene = Number.isFinite(date) && conflit(rdv, date, id);
  // un invité venu par un lien n'est pas forcément dans les contacts
  const personnes = useMemo(() => {
    const hors = (ancien?.reponses ?? []).filter((r) => !contacts.some((c) => c.id === r.contactId)).map((r) => ({ id: r.contactId, nom: r.nom, tel: r.tel }));
    return [...contacts, ...hors];
  }, [contacts, ancien]);
  const invites = personnes.filter((c) => f.invites.includes(c.id));
  const departs = [...(profil.position ? [{ ...profil.position, nom: "Vous" }] : []), ...invites.filter((c) => c.depart).map((c) => ({ ...c.depart, nom: c.nom }))];

  const choisir = async (p) => {
    maj({ lieu: { ...p, nom: `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` } });
    const nom = await nommerPosition(p);
    setF((x) => (x.lieu?.lat === p.lat && x.lieu.lng === p.lng ? { ...x, lieu: { ...p, nom } } : x));
  };
  const chercherEquitable = () => {
    const milieu = centre(departs);
    // autour de Bordeaux on propose des lieux connus, ailleurs le point central
    const proches = distance(milieu, BORDEAUX) < 12_000 ? LIEUX : [{ ...milieu, nom: "Point central" }];
    setEquitable(lieuxEquitables(departs, proches, profil.mode));
  };
  const prendreEquitable = (l) => { setEquitable(null); l.nom === "Point central" ? choisir({ lat: l.lat, lng: l.lng }) : maj({ lieu: l }); };

  useCarte({
    choisir,
    points: [
      ...invites.filter((c) => c.depart).map((c) => ({ ...c.depart, texte: c.nom.split(" ")[0], type: "personne", titre: c.nom })),
      ...(equitable ?? []).map((e, i) => ({ ...e.lieu, texte: `${i + 1}. ${e.lieu.nom.split(",")[0]}`, ouvrir: () => prendreEquitable(e.lieu) })),
      ...(f.lieu ? [{ ...f.lieu, texte: f.titre || "Rendez-vous", actif: true }] : []),
    ],
    cadrer: `form-${f.lieu?.lat}-${f.lieu?.lng}-${f.invites.join()}-${equitable?.length ?? 0}`,
  }, [f.lieu, f.titre, f.invites, equitable, contacts]);

  if (id && !ancien) return <Introuvable />;

  const envoyer = (e) => {
    e.preventDefault();
    const err = {};
    if (!f.titre.trim()) err.titre = "Donnez un titre au rendez-vous.";
    if (!Number.isFinite(date)) err.jour = "Choisissez un jour et une heure.";
    else if (date < Date.now()) err.jour = "Cette heure est déjà passée.";
    if (!f.lieu) err.lieu = "Choisissez un lieu : une adresse, ou un point sur la carte.";
    setErreurs(err);
    const premier = Object.keys(err)[0];
    if (premier) return document.getElementById({ titre: "titre", jour: "jour", lieu: "lieu" }[premier])?.focus();
    const { rdv: garde, aPrevenir } = garderRdv({ id: ancien?.id, titre: f.titre.trim(), genre: f.genre, date, lieu: f.lieu, note: f.note.trim() }, invites);
    repondreSeul(garde, aPrevenir, contacts, dire);
    dire(ancien ? (aPrevenir.length ? "Rendez-vous modifié. Les invités doivent confirmer." : "Rendez-vous modifié.") : "Rendez-vous créé.");
    aller(`/rdv/${garde.id}`);
  };

  const ajouterContact = () => {
    const nom = ajout.nom.trim();
    if (!nom) return setAjout({ ...ajout, erreur: "Indiquez un nom." });
    const c = garderContact({ nom, tel: ajout.tel.trim(), depart: null });
    maj({ invites: [...f.invites, c.id] });
    setAjout(null);
  };

  return (
    <form onSubmit={envoyer} noValidate>
      <header className="entete"><a className="rond" href={ancien ? `#/rdv/${id}` : "#/"} aria-label="Retour"><ArrowLeft /></a><h1>{ancien ? "Modifier" : "Nouveau rendez-vous"}</h1></header>

      <fieldset className="genres"><legend>Pour quoi faire ?</legend>
        {Object.entries(GENRES).map(([k, g]) => (
          <label key={k}><input type="radio" name="genre" checked={f.genre === k} onChange={() => maj({ genre: k })} /><Photo genre={k} l={240} h={180} /><span>{g.nom}</span></label>
        ))}
      </fieldset>

      <div className="champ"><label htmlFor="titre">Titre</label>
        <input id="titre" value={f.titre} maxLength={80} placeholder="Café avant le train" aria-invalid={Boolean(erreurs.titre)} aria-describedby="e-titre" onChange={(e) => maj({ titre: e.target.value })} />
        <p id="e-titre" className="erreur">{erreurs.titre}</p></div>

      <div className="champ"><label htmlFor="jour">Quand</label>
        <div className="deux"><input id="jour" type="date" value={f.jour} min={champDate(maintenant)} aria-invalid={Boolean(erreurs.jour)} aria-describedby="e-jour" onChange={(e) => maj({ jour: e.target.value })} />
          <input type="time" aria-label="Heure" value={f.heure} step="300" aria-invalid={Boolean(erreurs.jour)} onChange={(e) => maj({ heure: e.target.value, jour: f.jour })} /></div>
        <div className="puces">{raccourcis(maintenant).map(([nom, d]) => <button type="button" key={nom} aria-pressed={d === date} onClick={() => maj({ jour: champDate(d), heure: champHeure(d) })}>{nom}</button>)}</div>
        <p id="e-jour" className="erreur">{erreurs.jour}</p>
        {gene && !erreurs.jour && <p className="attention"><TriangleAlert />Vous avez déjà « {gene.titre} » {jour(gene.date, maintenant).toLowerCase()} à {heure(gene.date)}.</p>}</div>

      <fieldset className="champ"><legend>Avec qui</legend>
        <div className="personnes">
          {personnes.map((c) => { const oui = f.invites.includes(c.id); return (
            <label key={c.id} className={oui ? "oui" : undefined}><input type="checkbox" checked={oui} onChange={() => { maj({ invites: oui ? f.invites.filter((x) => x !== c.id) : [...f.invites, c.id] }); setEquitable(null); }} />{oui ? <span className="avatar petit coche"><Check /></span> : <Avatar nom={c.nom} petit />}{c.nom}</label>
          ); })}
          {!ajout && <button type="button" onClick={() => setAjout({ nom: "", tel: "" })}><UserPlus />Ajouter</button>}
        </div>
        {ajout && (
          <div className="ajout-contact" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouterContact(); } }}>
            <input aria-label="Nom" placeholder="Nom" autoFocus value={ajout.nom} maxLength={40} aria-invalid={Boolean(ajout.erreur)} onChange={(e) => setAjout({ nom: e.target.value, tel: ajout.tel })} />
            <input aria-label="Téléphone, facultatif" placeholder="Téléphone (facultatif)" type="tel" value={ajout.tel} maxLength={20} onChange={(e) => setAjout({ ...ajout, tel: e.target.value })} />
            <button type="button" className="bouton petit" onClick={ajouterContact}>Ajouter</button>
            <button type="button" className="bouton petit clair" onClick={() => setAjout(null)}>Annuler</button>
            {ajout.erreur && <p className="erreur">{ajout.erreur}</p>}
          </div>
        )}
      </fieldset>

      <div className="champ"><label htmlFor="lieu">Où</label>
        <ChoixLieu id="lieu" valeur={f.lieu} changer={(l) => { maj({ lieu: l }); setEquitable(null); }} pres={profil.position ?? BORDEAUX} aide="Vous pouvez aussi toucher la carte." invalide={Boolean(erreurs.lieu)} />
        <p className="erreur">{erreurs.lieu}</p>
        {!f.lieu && departs.length > 1 && !equitable && <button type="button" className="equitable" onClick={chercherEquitable}><Scale /><span><strong>Trouver un lieu équitable</strong><span>Le trajet le plus long sera le plus court possible</span></span></button>}
        {!f.lieu && equitable && (
          <ol className="equitables">
            {equitable.map((e, i) => (
              <li key={e.lieu.nom}><button type="button" onClick={() => prendreEquitable(e.lieu)}><b>{i + 1}</b><span><strong>{e.lieu.nom}</strong><span>{e.temps.map((t) => `${t.nom.split(" ")[0]} ${texteDuree(t.min)}`).join(", ")}</span></span><span className="compte">{texteDuree(e.max)}<small>au plus</small></span></button></li>
            ))}
          </ol>
        )}</div>

      <div className="champ"><label htmlFor="note">Précision <span className="discret">(facultatif)</span></label>
        <textarea id="note" rows="2" maxLength={300} value={f.note} placeholder="Devant l’entrée principale" onChange={(e) => maj({ note: e.target.value })} /></div>

      <div className="pied"><button className="bouton large">{ancien ? "Enregistrer" : "Créer le rendez-vous"}</button></div>
    </form>
  );
}

export function Introuvable({ texte = "Ce rendez-vous n’est pas sur cet appareil." }) {
  useCarte({ cadrer: "rien" }, []);
  return <div className="vide seul"><h1>Introuvable</h1><p>{texte}</p><a className="bouton" href="#/">Voir mes rendez-vous</a></div>;
}
