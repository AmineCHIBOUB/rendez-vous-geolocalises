// Géoplateforme de l'IGN : recherche d'adresse et itinéraires, service public sans clé.
// Si le service ne répond pas, l'application continue avec une estimation.
import { distance, minutes } from "./trajet.js";

const BASE = "https://data.geopf.fr";

async function lire(url, signal) {
  const delai = AbortSignal.timeout(8000);
  const r = await fetch(url, { signal: signal ? AbortSignal.any([signal, delai]) : delai });
  if (!r.ok) throw new Error(`Réponse ${r.status}`);
  return r.json();
}

export async function chercherAdresse(texte, pres, signal) {
  const p = new URLSearchParams({ q: texte, limit: "5", index: "address,poi", lat: pres.lat, lon: pres.lng });
  const { features = [] } = await lire(`${BASE}/geocodage/search?${p}`, signal);
  return features.map(({ geometry, properties: x }) => {
    const nom = Array.isArray(x.name) ? x.name[0] : x.name;
    const ville = Array.isArray(x.city) ? x.city[0] : x.city;
    return { nom: x.label ?? [nom, ville].filter(Boolean).join(", "), lng: geometry.coordinates[0], lat: geometry.coordinates[1] };
  }).filter((l) => l.nom);
}

export async function nommerPosition({ lat, lng }) {
  try {
    const { features = [] } = await lire(`${BASE}/geocodage/reverse?lat=${lat}&lon=${lng}&limit=1&index=address`);
    if (features[0]?.properties.label) return features[0].properties.label;
  } catch { /* hors ligne ou hors de France : les coordonnées suffisent */ }
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

const memoire = new Map();
const point = (p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;

export function itineraire(a, b, mode) {
  const cle = [point(a), point(b), mode].join(";");
  if (!memoire.has(cle)) memoire.set(cle, calculer(a, b, mode));
  return memoire.get(cle);

  async function calculer() {
    try {
      const p = new URLSearchParams({
        resource: "bdtopo-osrm", start: point(a), end: point(b), profile: mode === "voiture" ? "car" : "pedestrian",
        optimization: "fastest", geometryFormat: "geojson", getSteps: "false", timeUnit: "second",
      });
      const r = await lire(`${BASE}/navigation/itineraire?${p}`);
      return {
        trace: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        metres: r.distance,
        // durée routière de l'IGN en voiture, allure moyenne à pied et à vélo
        min: mode === "voiture" ? Math.max(1, Math.ceil(r.duration / 60)) : minutes(r.distance, mode),
        exact: true,
      };
    } catch {
      memoire.delete(cle);
      const metres = distance(a, b) * 1.3;
      return { trace: [[a.lat, a.lng], [b.lat, b.lng]], metres, min: minutes(metres, mode), exact: false };
    }
  }
}

export const maPosition = () =>
  new Promise((ok, echec) => {
    if (!navigator.geolocation) return echec(new Error("La position n’est pas disponible sur cet appareil."));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => ok({ lat: coords.latitude, lng: coords.longitude }),
      (e) => echec(new Error(e.code === 1 ? "Position refusée. Autorisez-la dans votre navigateur, ou cherchez une adresse." : "Position introuvable. Cherchez plutôt une adresse.")),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  });
