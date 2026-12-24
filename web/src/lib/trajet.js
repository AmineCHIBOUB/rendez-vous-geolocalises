// Distances et temps de trajet. Même formule de haversine que l'application Android (Trajet.java).
const RAYON_TERRE = 6_371_000;
const DETOUR = 1.3; // une rue n'est jamais tout à fait droite

export const MODES = {
  pied: { nom: "À pied", kmh: 4.8 },
  velo: { nom: "À vélo", kmh: 15 },
  voiture: { nom: "En voiture", kmh: 25 },
};

export function distance(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return RAYON_TERRE * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export const minutes = (metres, mode) => Math.max(1, Math.ceil(metres / ((MODES[mode].kmh * 1000) / 60)));
export const estimer = (a, b, mode) => minutes(distance(a, b) * DETOUR, mode);

export const texteDistance = (m) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
export const texteDuree = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`);

/** Heure de départ conseillée, avec cinq minutes de marge. */
export const heureDepart = (date, duree) => date - (duree + 5) * 60_000;

/**
 * Lieu équitable : celui dont le trajet le plus long est le plus court,
 * pour que personne ne traverse la ville pendant que les autres sont à deux pas.
 */
export function lieuxEquitables(departs, lieux, mode, combien = 3) {
  return lieux
    .map((lieu) => {
      const temps = departs.map((d) => ({ nom: d.nom, min: estimer(d, lieu, mode) }));
      return { lieu, temps, max: Math.max(...temps.map((t) => t.min)), total: temps.reduce((s, t) => s + t.min, 0) };
    })
    .sort((a, b) => a.max - b.max || a.total - b.total)
    .slice(0, combien);
}

export const centre = (points) => ({
  lat: points.reduce((s, p) => s + p.lat, 0) / points.length,
  lng: points.reduce((s, p) => s + p.lng, 0) / points.length,
});

/** Point situé à la fraction f (0 à 1) d'un tracé [[lat, lng], …]. */
export function avancer(trace, f) {
  const pts = trace.map(([lat, lng]) => ({ lat, lng }));
  if (f >= 1 || pts.length < 2) return pts.at(-1);
  const longueurs = pts.slice(1).map((p, i) => distance(pts[i], p));
  let reste = Math.max(0, f) * longueurs.reduce((s, l) => s + l, 0);
  for (let i = 0; i < longueurs.length; i++) {
    if (reste <= longueurs[i]) {
      const t = longueurs[i] ? reste / longueurs[i] : 0;
      return { lat: pts[i].lat + (pts[i + 1].lat - pts[i].lat) * t, lng: pts[i].lng + (pts[i + 1].lng - pts[i].lng) * t };
    }
    reste -= longueurs[i];
  }
  return pts.at(-1);
}
