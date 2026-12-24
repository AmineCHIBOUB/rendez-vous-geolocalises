import { createContext, useContext, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEtat } from "../store.js";

const PLAN = "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}";

const Vue = createContext(null);
export const FournisseurCarte = ({ children }) => {
  const [vue, setVue] = useState({});
  return <Vue value={{ vue, setVue }}>{children}</Vue>;
};

/** Chaque page décrit ce que la carte doit montrer : { points, trace, choisir, cadrer }. */
export function useCarte(vue, deps) {
  const { setVue } = useContext(Vue);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setVue(vue); }, deps);
}

function repere(p) {
  // le texte est posé avec textContent : un nom venu d'un lien ne peut pas injecter de HTML
  const el = document.createElement("span");
  el.className = `repere ${p.type ?? "lieu"}${p.actif ? " actif" : ""}`;
  el.textContent = p.texte;
  return L.divIcon({ html: el, className: "", iconSize: [0, 0] });
}

export default function Carte() {
  const { vue } = useContext(Vue);
  const { profil } = useEtat();
  const boite = useRef(null);
  const carte = useRef(null);
  const calque = useRef(null);
  const cadree = useRef(false);
  const derniere = useRef(vue);
  derniere.current = vue;

  useEffect(() => {
    const c = L.map(boite.current, { zoomControl: false, attributionControl: true }).setView([44.8378, -0.5716], 14);
    c.attributionControl.setPrefix(false);
    L.control.zoom({ position: "bottomright", zoomInTitle: "Agrandir", zoomOutTitle: "Réduire" }).addTo(c);
    L.tileLayer(PLAN, { maxZoom: 19, minZoom: 3, className: "fond", attribution: 'Carte et itinéraires © <a href="https://www.ign.fr/">IGN</a>' }).addTo(c);
    calque.current = L.layerGroup().addTo(c);
    c.on("click", (e) => derniere.current.choisir?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    carte.current = c;
    const taille = new ResizeObserver(() => c.invalidateSize());
    taille.observe(boite.current);
    return () => { taille.disconnect(); c.remove(); };
  }, []);

  const moi = profil.position;
  const { points = [], trace } = vue;
  useEffect(() => {
    const g = calque.current;
    g.clearLayers();
    if (trace?.length) {
      L.polyline(trace, { className: "trace-bord", interactive: false }).addTo(g);
      L.polyline(trace, { className: "trace", interactive: false, dashArray: vue.approximatif ? "2 10" : null }).addTo(g);
    }
    if (moi && !vue.sansMoi) L.marker(moi, { icon: repere({ type: "moi", texte: "Vous" }), interactive: false, keyboard: false }).addTo(g);
    for (const p of points) {
      const m = L.marker(p, { icon: repere(p), interactive: Boolean(p.ouvrir), keyboard: Boolean(p.ouvrir), title: p.titre ?? "", zIndexOffset: p.actif ? 500 : 0 }).addTo(g);
      if (p.ouvrir) m.on("click", p.ouvrir);
    }
  }, [points, trace, moi, vue]);

  // recadre seulement quand la page le demande, pour ne pas bouger la carte sous le doigt
  useEffect(() => {
    if (!vue.cadrer) return;
    const pts = [...points.map((p) => [p.lat, p.lng]), ...(trace ?? []), ...(moi && !vue.sansMoi ? [[moi.lat, moi.lng]] : [])];
    const bouge = { animate: cadree.current };
    if (pts.length === 1) carte.current.setView(pts[0], 15, bouge);
    else if (pts.length) carte.current.fitBounds(pts, { paddingTopLeft: [70, 70], paddingBottomRight: [80, 50], maxZoom: 16, ...bouge });
    cadree.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue.cadrer]);

  return <div ref={boite} className="carte" data-choix={vue.choisir ? "" : undefined} role="region" aria-label="Carte" />;
}
