import { useState } from "react";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { garderContact, retirerContact, useEtat } from "../store.js";
import { useCarte } from "../composants/Carte.jsx";
import { Avatar, Fenetre, useMessage } from "../composants/base.jsx";
import ChoixLieu from "../composants/ChoixLieu.jsx";

function Fiche({ contact, fermer }) {
  const { profil } = useEtat();
  const [c, setC] = useState(contact);
  const [erreur, setErreur] = useState("");
  const dire = useMessage();
  const garder = (e) => {
    e.preventDefault();
    if (!c.nom.trim()) return setErreur("Indiquez un nom.");
    if (c.tel.trim() && c.tel.replace(/\D/g, "").length < 4) return setErreur("Ce numéro est trop court.");
    garderContact({ ...c, nom: c.nom.trim(), tel: c.tel.trim() });
    dire("Contact enregistré.");
    fermer();
  };
  return (
    <Fenetre titre={contact.id ? "Modifier le contact" : "Nouveau contact"} fermer={fermer}>
      <form onSubmit={garder} noValidate>
        <div className="champ"><label htmlFor="c-nom">Nom</label><input id="c-nom" autoFocus maxLength={40} value={c.nom} onChange={(e) => setC({ ...c, nom: e.target.value })} /></div>
        <div className="champ"><label htmlFor="c-tel">Téléphone <span className="discret">(facultatif)</span></label><input id="c-tel" type="tel" maxLength={20} value={c.tel} onChange={(e) => setC({ ...c, tel: e.target.value })} /></div>
        <div className="champ"><label htmlFor="c-lieu">Point de départ habituel <span className="discret">(facultatif)</span></label>
          <ChoixLieu id="c-lieu" valeur={c.depart} changer={(depart) => setC({ ...c, depart })} pres={profil.position ?? { lat: 44.84, lng: -0.57 }} aide="Un quartier suffit. Il sert à trouver un lieu équitable." /></div>
        <p className="erreur" role="alert">{erreur}</p>
        <button className="bouton large">Enregistrer</button>
      </form>
    </Fenetre>
  );
}

export default function Contacts() {
  const { contacts } = useEtat();
  const [fiche, setFiche] = useState(null);
  const [aRetirer, setARetirer] = useState(null);
  useCarte({
    points: contacts.filter((c) => c.depart).map((c) => ({ ...c.depart, texte: c.nom.split(" ")[0], titre: c.nom, type: "personne" })),
    cadrer: `contacts-${contacts.length}`,
  }, [contacts]);
  return (
    <>
      <header className="entete"><h1>Contacts</h1><button type="button" className="bouton petit" onClick={() => setFiche({ nom: "", tel: "", depart: null })}><UserPlus />Ajouter</button></header>
      {contacts.length === 0 ? <div className="vide"><p>Ajoutez les personnes que vous voyez souvent, avec leur quartier.</p></div> : (
        <ul className="invites contacts">
          {contacts.map((c) => (
            <li key={c.id}><Avatar nom={c.nom} /><span><strong>{c.nom}</strong><span className="discret">{[c.depart?.nom, c.tel].filter(Boolean).join(", ") || "Sans numéro"}</span></span>
              <button type="button" className="rond" aria-label={`Modifier ${c.nom}`} onClick={() => setFiche(c)}><Pencil /></button>
              <button type="button" className="rond" aria-label={`Supprimer ${c.nom}`} onClick={() => setARetirer(c)}><Trash2 /></button></li>
          ))}
        </ul>
      )}
      {fiche && <Fiche contact={fiche} fermer={() => setFiche(null)} />}
      {aRetirer && <Fenetre titre={`Supprimer ${aRetirer.nom} ?`} fermer={() => setARetirer(null)}><p>Les rendez-vous déjà créés ne changent pas.</p><div className="deux"><button type="button" className="bouton clair" onClick={() => setARetirer(null)}>Garder</button><button type="button" className="bouton rouge" onClick={() => { retirerContact(aRetirer.id); setARetirer(null); }}>Supprimer</button></div></Fenetre>}
    </>
  );
}
