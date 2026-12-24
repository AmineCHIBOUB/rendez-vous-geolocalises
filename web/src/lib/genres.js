const photo = (id) => (l, h) => `https://images.unsplash.com/photo-${id}?w=${l}&h=${h}&fit=crop&q=70&auto=format`;

export const GENRES = {
  cafe: { nom: "Café", photo: photo("1469307580733-007134b82100") },
  repas: { nom: "Repas", photo: photo("1611765083444-a3ce30f1c885") },
  sport: { nom: "Sport", photo: photo("1576751691889-568b63882cd5") },
  cinema: { nom: "Cinéma", photo: photo("1574267432553-4b4628081c31") },
  concert: { nom: "Concert", photo: photo("1540039155733-5bb30b53aa14") },
  autre: { nom: "Balade", photo: photo("1744579798107-f2d34a22fb13") },
};
