import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, MessageSquare, QrCode, Share2 } from "lucide-react";
import { BASE, copier, Fenetre, useMessage } from "./base.jsx";
import { lienInvitation } from "../lib/liens.js";
import { heure, jour } from "../lib/dates.js";
import { useEtat } from "../store.js";

const enMinuscule = (t) => t[0].toLowerCase() + t.slice(1);
const phrase = (rdv) => `${rdv.titre}, ${enMinuscule(jour(rdv.date, rdv.date + 9e9))} à ${heure(rdv.date)}, ${rdv.lieu.nom}. Tu viens ?`;

export default function Partage({ rdv, invite, fermer }) {
  const { profil } = useEtat();
  const dire = useMessage();
  const [qr, setQr] = useState("");
  const lien = lienInvitation(BASE(), rdv, profil.nom || "Quelqu’un", invite);
  const texte = `${phrase(rdv)} ${lien}`;
  useEffect(() => { QRCode.toDataURL(lien, { margin: 1, width: 360, errorCorrectionLevel: "L", color: { dark: "#1d1640" } }).then(setQr, () => setQr("")); }, [lien]);
  const partager = () => navigator.share({ title: rdv.titre, text: phrase(rdv), url: lien }).catch(() => {});
  return (
    <Fenetre titre={invite ? `Inviter ${invite.nom}` : "Partager"} fermer={fermer}>
      <p>La personne ouvre le lien, voit le lieu sur la carte et répond. Elle n’a pas besoin de compte.</p>
      {qr ? <img className="qr" src={qr} alt="Code à scanner pour ouvrir l’invitation" width="180" height="180" /> : <p className="qr"><QrCode /></p>}
      <div className="actions-partage">
        <button type="button" className="bouton" onClick={() => copier(lien, dire)}><Copy />Copier le lien</button>
        <a className="bouton clair" href={`sms:${(invite?.tel ?? "").replace(/[^\d+]/g, "")}?body=${encodeURIComponent(texte)}`}><MessageSquare />SMS</a>
        <a className="bouton clair" href={`https://wa.me/?text=${encodeURIComponent(texte)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        {navigator.share && <button type="button" className="bouton clair" onClick={partager}><Share2 />Autre</button>}
      </div>
    </Fenetre>
  );
}
