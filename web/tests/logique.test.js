import { describe, expect, it } from "vitest";
import { ecrireAnnulation, ecrireInvitation, ecrireReponse, lireMessage } from "../src/lib/protocole.js";
import { encoder, lienInvitation, lienReponse, lireCollage, lireInvitation, lireReponse } from "../src/lib/liens.js";
import { avancer, distance, estimer, heureDepart, lieuxEquitables, texteDistance, texteDuree } from "../src/lib/trajet.js";
import { conflit, dans, jour, raccourcis } from "../src/lib/dates.js";
import { fichierAgenda } from "../src/lib/agenda.js";

const rdv = { id: "abc", titre: "Café | déjeuner", date: 1798135200000, genre: "cafe", note: "Près de l’entrée ☕", lieu: { nom: "Place de la Bourse", lat: 44.841464, lng: -0.570493 } };
const code = (lien) => lien.split("/").at(-1);

describe("messages compatibles avec Android", () => {
  it("écrit et relit une invitation", () => {
    const sms = ecrireInvitation(rdv);
    expect(sms).toBe("RDV_INVITE:2|abc|44.841464,-0.570493|1798135200000|Café / déjeuner");
    expect(lireMessage(sms)).toMatchObject({ type: "invitation", id: "abc", lat: 44.841464, titre: "Café / déjeuner" });
  });
  it("comprend la version 1", () => {
    expect(lireMessage("RDV_INVITE:44.8,-0.57")).toMatchObject({ id: "", lat: 44.8, lng: -0.57, date: 0 });
    expect(lireMessage("RDV_REPONSE:ACCEPTE")).toMatchObject({ id: "", statut: "ACCEPTE" });
  });
  it("relit réponse et annulation", () => {
    expect(lireMessage(ecrireReponse("abc", "REFUSE", "Pas\nlibre | désolé"))).toEqual({ type: "reponse", id: "abc", statut: "REFUSE", message: "Pas libre / désolé" });
    expect(ecrireReponse("abc", "ACCEPTE", " ")).toBe("RDV_REPONSE:abc|ACCEPTE");
    expect(lireMessage(ecrireAnnulation("abc"))).toEqual({ type: "annulation", id: "abc" });
  });
  it.each(["", "bonjour", "RDV_INVITE:2|a|95,0|1|x", "RDV_INVITE:2|a|44.8|1|x", "RDV_INVITE:2|a|44.8,1|demain|x", "RDV_REPONSE:a|PEUTETRE", "RDV_ANNULE:"])("refuse « %s »", (m) => expect(lireMessage(m)).toBeNull());
});

describe("liens d’invitation", () => {
  it("garde les accents et les emojis", () => {
    const lien = lienInvitation("https://x.fr/", rdv, "Amine", { contactId: "c1" });
    expect(lireInvitation(code(lien))).toMatchObject({ id: "abc", note: rdv.note, organisateur: "Amine", cle: "c1", genre: "cafe", lieu: { nom: "Place de la Bourse" } });
  });
  it("revient avec la réponse de la bonne personne", () => {
    const lien = lienReponse("https://x.fr/", { id: "abc", cle: "c1" }, "ACCEPTE", "J’arrive", "Léa");
    expect(lireReponse(code(lien))).toEqual({ id: "abc", statut: "ACCEPTE", message: "J’arrive", cle: "c1", nom: "Léa" });
  });
  it("refuse un lien abîmé ou trafiqué", () => {
    expect(lireInvitation("n-importe-quoi")).toBeNull();
    expect(lireInvitation(encoder(null))).toBeNull();
    expect(lireInvitation(encoder({ m: "RDV_ANNULE:abc" }))).toBeNull();
    expect(lireInvitation(encoder({ m: ecrireInvitation(rdv), l: { a: 1 }, k: "__proto__", o: 12 }))).toMatchObject({ genre: "autre", organisateur: "Quelqu’un" });
  });
  it("reconnaît un lien ou un SMS collé au milieu d’un texte", () => {
    const lien = lienInvitation("https://x.fr/", rdv, "Amine");
    expect(lireCollage(`Salut ! ${lien} à ce soir`).route).toMatch(/^\/invitation\/[\w-]+$/);
    expect(lireCollage("De Léa : RDV_REPONSE:abc|ACCEPTE").message).toMatchObject({ id: "abc" });
    expect(lireCollage("rien ici")).toBeNull();
  });
});

describe("trajets", () => {
  const bourse = { lat: 44.841464, lng: -0.570493 };
  const gare = { lat: 44.8259, lng: -0.5561 };
  it("mesure et arrondit", () => {
    expect(distance(bourse, gare)).toBeGreaterThan(1900);
    expect(distance(bourse, gare)).toBeLessThan(2200);
    expect(estimer(bourse, gare, "velo")).toBeLessThan(estimer(bourse, gare, "pied"));
    expect(texteDistance(853)).toBe("850 m");
    expect(texteDistance(998)).toBe("1 km");
    expect(texteDistance(2516)).toBe("2,5 km");
    expect(texteDuree(65)).toBe("1 h 05");
    expect(heureDepart(3_600_000, 25)).toBe(1_800_000);
  });
  it("choisit le lieu dont le trajet le plus long est le plus court", () => {
    const milieu = { nom: "milieu", lat: 44.8337, lng: -0.5633 };
    const [premier] = lieuxEquitables([{ nom: "A", ...bourse }, { nom: "B", ...gare }], [{ nom: "chez A", ...bourse }, milieu], "pied");
    expect(premier.lieu.nom).toBe("milieu");
    expect(premier.max).toBe(Math.max(...premier.temps.map((t) => t.min)));
  });
  it("avance le long d’un tracé", () => {
    const trace = [[0, 0], [0, 1], [0, 2]];
    expect(avancer(trace, 0)).toMatchObject({ lng: 0 });
    expect(avancer(trace, 0.75).lng).toBeCloseTo(1.5);
    expect(avancer(trace, 2)).toMatchObject({ lng: 2 });
  });
});

describe("dates", () => {
  const m = new Date(2026, 11, 24, 16, 0).getTime();
  const h = 3_600_000;
  it("parle comme une personne", () => {
    expect(jour(m + 4 * h, m)).toBe("Aujourd’hui");
    expect(jour(m + 10 * h, m)).toBe("Demain");
    expect(dans(m + 1.5 * h, m)).toBe("Dans 1 h 30");
    expect(dans(m + 26 * h, m)).toBe("Dans 1 jour");
    expect(dans(m - 0.5 * h, m)).toBe("En cours");
  });
  it("ne propose que des horaires à venir", () => {
    expect(raccourcis(m).every(([, d]) => d > m)).toBe(true);
    expect(raccourcis(new Date(2026, 11, 24, 22).getTime()).map(([n]) => n)).not.toContain("Ce soir");
  });
  it("repère un autre rendez-vous trop proche", () => {
    const liste = [{ id: "a", date: m }, { id: "b", date: m + 5 * h, annule: true }];
    expect(conflit(liste, m + h)?.id).toBe("a");
    expect(conflit(liste, m + h, "a")).toBeUndefined();
    expect(conflit(liste, m + 5 * h)).toBeUndefined();
  });
});

describe("agenda", () => {
  const ics = fichierAgenda({ ...rdv, titre: "Café, thé; gâteaux", note: "é".repeat(120) }, 0);
  it("échappe le texte et rappelle 30 minutes avant", () => {
    expect(ics).toContain("SUMMARY:Café\\, thé\\; gâteaux");
    expect(ics).toContain("TRIGGER:-PT30M");
    expect(ics).toContain("GEO:44.841464;-0.570493");
  });
  it("respecte la longueur de ligne de la norme", () => {
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});
