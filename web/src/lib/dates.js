const MIN = 60_000;
const fmt = (o) => new Intl.DateTimeFormat("fr-FR", o);
const fJour = fmt({ weekday: "long", day: "numeric", month: "long" });
const fCourt = fmt({ weekday: "short", day: "numeric", month: "short" });
const fHeure = fmt({ hour: "2-digit", minute: "2-digit" });

export const heure = (d) => fHeure.format(d);
const minuit = (d) => new Date(d).setHours(0, 0, 0, 0);
const ecart = (d, m) => Math.round((minuit(d) - minuit(m)) / (1440 * MIN));

export function jour(d, maintenant = Date.now(), court = false) {
  const n = ecart(d, maintenant);
  if (n === 0) return "Aujourd’hui";
  if (n === 1) return "Demain";
  if (n === -1) return "Hier";
  const t = (court ? fCourt : fJour).format(d);
  return t[0].toUpperCase() + t.slice(1);
}

export function dans(d, maintenant = Date.now()) {
  const m = Math.round((d - maintenant) / MIN);
  if (m < 0) return m > -120 ? "En cours" : "Passé";
  if (m === 0) return "Maintenant";
  if (m < 60) return `Dans ${m} min`;
  if (m < 1440) return `Dans ${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
  const j = ecart(d, maintenant);
  return `Dans ${j} jour${j > 1 ? "s" : ""}`;
}

const deux = (n) => String(n).padStart(2, "0");
export const champDate = (d) => { const x = new Date(d); return `${x.getFullYear()}-${deux(x.getMonth() + 1)}-${deux(x.getDate())}`; };
export const champHeure = (d) => { const x = new Date(d); return `${deux(x.getHours())}:${deux(x.getMinutes())}`; };
export const lireChamps = (date, h) => new Date(`${date}T${h}`).getTime();

/** Raccourcis du formulaire, uniquement ceux qui sont encore à venir. */
export function raccourcis(maintenant = Date.now()) {
  const a = (jours, h, m = 0) => { const d = new Date(maintenant); d.setDate(d.getDate() + jours); return d.setHours(h, m, 0, 0); };
  const samedi = (6 - new Date(maintenant).getDay() + 7) % 7;
  return [
    ["Ce soir", a(0, 19, 30)],
    ["Demain midi", a(1, 12, 30)],
    ["Demain soir", a(1, 19, 30)],
    ["Samedi", a(samedi, 15)],
  ].filter(([, d]) => d > maintenant + 15 * MIN);
}

/** Rendez-vous trop proche d'un autre, à moins d'une heure et demie. */
export const conflit = (liste, date, saufId) =>
  liste.find((r) => r.id !== saufId && !r.annule && r.maReponse !== "REFUSE" && Math.abs(r.date - date) < 90 * MIN);
