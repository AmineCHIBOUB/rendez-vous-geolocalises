// Fichier .ics, lu par Google Agenda, Outlook et l'agenda du téléphone.
const utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const texte = (t) => (t ?? "").replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
// la norme limite une ligne à 75 octets, la suite commence par une espace
function plier(ligne) {
  const lignes = [];
  let courante = "";
  let taille = 0;
  for (const c of ligne) {
    const o = new TextEncoder().encode(c).length;
    if (taille + o > 73) { lignes.push(courante); courante = ""; taille = 0; }
    courante += c;
    taille += o;
  }
  return [...lignes, courante].join("\r\n ");
}

export const fichierAgenda = (rdv, maintenant = Date.now()) =>
  [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GeoRDV//FR", "BEGIN:VEVENT",
    `UID:${rdv.id}@geordv`, `DTSTAMP:${utc(maintenant)}`, `DTSTART:${utc(rdv.date)}`, `DTEND:${utc(rdv.date + 5_400_000)}`,
    `SUMMARY:${texte(rdv.titre)}`, `LOCATION:${texte(rdv.lieu.nom)}`, `GEO:${rdv.lieu.lat.toFixed(6)};${rdv.lieu.lng.toFixed(6)}`,
    ...(rdv.note ? [`DESCRIPTION:${texte(rdv.note)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${texte(rdv.titre)}`, "TRIGGER:-PT30M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(plier).join("\r\n");
