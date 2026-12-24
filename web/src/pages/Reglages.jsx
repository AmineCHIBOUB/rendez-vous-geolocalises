import { useState } from "react";
import { majProfil, recommencer, useEtat, viderTout } from "../store.js";
import { useCarte } from "../composants/Carte.jsx";
import { Fenetre, useMessage } from "../composants/base.jsx";
import ChoixLieu from "../composants/ChoixLieu.jsx";

function changerTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  try { t ? localStorage.setItem("geordv-theme", t) : localStorage.removeItem("geordv-theme"); } catch { /* navigation privée */ }
}

export default function Reglages() {
  const { profil } = useEtat();
  const dire = useMessage();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "");
  const [droit, setDroit] = useState(globalThis.Notification?.permission ?? "absent");
  const [vider, setVider] = useState(false);
  useCarte({ cadrer: `reglages-${profil.position?.lat}` }, [profil.position]);
  return (
    <>
      <header className="entete"><h1>Réglages</h1></header>
      <div className="champ"><label htmlFor="r-nom">Votre prénom</label><input id="r-nom" value={profil.nom} maxLength={40} onChange={(e) => majProfil({ nom: e.target.value })} /><p className="aide">Affiché aux personnes que vous invitez.</p></div>
      <div className="champ"><label htmlFor="r-lieu">D’où partez-vous d’habitude ?</label><ChoixLieu id="r-lieu" valeur={profil.position} changer={(position) => majProfil({ position })} pres={{ lat: 44.84, lng: -0.57 }} aide="Sert à calculer vos trajets." /></div>
      <fieldset className="champ"><legend>Apparence</legend><div className="onglets">{[["", "Comme l’appareil"], ["clair", "Clair"], ["sombre", "Sombre"]].map(([v, n]) => <button type="button" key={v} aria-pressed={theme === v} onClick={() => { changerTheme(v); setTheme(v); }}>{n}</button>)}</div></fieldset>
      <section className="champ"><h2>Rappels</h2><p className="aide">Un rappel s’affiche 30 minutes avant, si GeoRDV est ouvert dans un onglet. Pour être prévenu à coup sûr, ajoutez le rendez-vous à votre agenda.</p>
        {droit === "default" && <button type="button" className="bouton clair" onClick={async () => setDroit(await Notification.requestPermission())}>Autoriser les notifications</button>}
        {droit === "granted" && <p>Notifications autorisées.</p>}
        {droit === "denied" && <p>Notifications bloquées dans votre navigateur.</p>}</section>
      <section className="champ"><h2>Vos données</h2><p className="aide">Tout reste dans ce navigateur. Les adresses que vous cherchez et vos trajets sont envoyés à l’IGN, qui fournit la carte et les itinéraires.</p>
        <div className="deux"><button type="button" className="bouton clair" onClick={() => { recommencer(); dire("Les exemples sont de retour."); }}>Remettre les exemples</button><button type="button" className="bouton clair" onClick={() => setVider(true)}>Tout effacer</button></div></section>
      {vider && <Fenetre titre="Tout effacer ?" fermer={() => setVider(false)}><p>Vos rendez-vous et vos contacts seront supprimés de cet appareil, sans retour possible.</p><div className="deux"><button type="button" className="bouton clair" onClick={() => setVider(false)}>Garder</button><button type="button" className="bouton rouge" onClick={() => { viderTout(); setVider(false); dire("Tout est effacé."); }}>Tout effacer</button></div></Fenetre>}
    </>
  );
}
