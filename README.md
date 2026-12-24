# GeoRDV : se donner rendez-vous sur une carte

Choisissez un lieu et une heure, envoyez l'invitation : la personne voit la carte, son trajet, l'heure à laquelle partir, et répond. **Sans compte ni serveur.**

## Voir le site

**[geordv-demo.onrender.com](https://geordv-demo.onrender.com)**

Les rendez-vous et les contacts d'exemple sont fictifs. Ce que vous ajoutez reste dans votre navigateur.

![Accueil](docs/accueil.png)

![Trajet vers un rendez-vous](docs/trajet.png)

Deux applications parlent le même langage :

| | Version web (`web/`) | Application Android (`app/`) |
|---|---|---|
| Invitation | un lien, un QR code, SMS ou WhatsApp | un SMS lu par l'application |
| Technique | React, Vite, Leaflet, cartes et itinéraires de l'IGN | Java natif, sans bibliothèque externe |

Projet commencé à l'ENSEIRB-MATMECA avec l'application Android, puis prolongé par la version web.

## Version web

- **Accueil** : prochain rendez-vous, heure de départ conseillée, invitations en attente, tout sur la carte
- **Lieu équitable** : propose les lieux où le trajet le plus long est le plus court, selon le quartier de chacun
- **Trajet réel** à pied, à vélo ou en voiture, avec le tracé des rues
- **Invitations** : lien personnel, QR code, réponse avec un mot, relance, modification, annulation
- **Arrivées** : simulation accélérée de chaque participant sur son itinéraire
- **Agenda** (`.ics` avec rappel), contacts, alerte si deux rendez-vous se suivent de trop près, thème sombre, téléphone

```bash
cd web
npm install
npm run dev     # http://localhost:5173
npm test
```

**Comment une invitation voyage sans serveur.** Elle est écrite dans le lien, après le `#`, une partie que le navigateur n'envoie jamais au site. La réponse revient par un autre lien. Le contenu reprend le protocole SMS décrit plus bas : un SMS de l'application Android peut être collé dans la version web.

**Limites assumées.** Un lien n'est pas signé : il faut faire confiance à la personne qui l'envoie. Le rappel ne s'affiche que si l'onglet est ouvert, d'où l'export vers l'agenda. Les adresses et itinéraires passent par la [Géoplateforme de l'IGN](https://geoservices.ign.fr/), limitée à la France ; si elle ne répond pas, le trajet est estimé à vol d'oiseau. Dans la démonstration, les contacts sont fictifs et répondent tout seuls.

Photos [Unsplash](https://unsplash.com/license), icônes [Lucide](https://lucide.dev) (ISC), police Onest (OFL).

# Application Android

## Fonctionnalités

### Organiser un rendez-vous
- Titre, **date et heure** (sélecteurs natifs)
- Un ou plusieurs invités : saisie du numéro ou choix dans le **répertoire**
- Lieu : **position GPS actuelle** ou coordonnées saisies, avec aperçu sur la carte
- Envoi de l'invitation par SMS à tous les invités

### Recevoir une invitation
- **Notification** dès la réception du SMS, avec le **nom du contact**
- Détail du rendez-vous : titre, date, **distance et temps de marche** depuis sa position
- **Carte** avec le lieu nommé et **itinéraire** à pied en un clic
- Réponse **Accepter / Refuser** avec un **message** facultatif (« J'arrive dans 10 min »)

### Suivre ses rendez-vous
- **Historique** de tous les rendez-vous envoyés et reçus
- **Suivi des réponses** pour chaque invitation envoyée : qui a accepté, refusé ou n'a pas encore répondu, avec leurs messages
- **Rappel** par notification 30 minutes avant le rendez-vous
- **Annulation** d'un rendez-vous : les invités sont prévenus automatiquement par SMS
- **Partage** du rendez-vous par n'importe quelle application (WhatsApp, e-mail…) avec un lien Google Maps

## Comment ça marche

```mermaid
sequenceDiagram
    participant O as Organisateur
    participant I as Invité
    O->>I: SMS RDV_INVITE:2|id|lat,lng|date|titre
    Note over I: Notification « Invitation de … »
    I->>O: SMS RDV_REPONSE:id|ACCEPTE|J'arrive !
    Note over O: Notification + suivi des réponses
    Note over O,I: Rappel 30 min avant le rendez-vous
    O-->>I: SMS RDV_ANNULE:id (si annulation)
```

### Protocole SMS

| Message | Format |
|---|---|
| Invitation | `RDV_INVITE:2\|id\|latitude,longitude\|dateHeure\|titre` |
| Réponse | `RDV_REPONSE:id\|ACCEPTE ou REFUSE\|message` |
| Annulation | `RDV_ANNULE:id` |

- L'**identifiant** relie chaque réponse au bon rendez-vous, même si l'organisateur en a plusieurs en cours.
- Le **format de la version 1** (`RDV_INVITE:lat,lng` et `RDV_REPONSE:ACCEPTE`) est toujours compris, pour rester compatible avec les anciennes installations.
- Les messages longs sont découpés et recomposés automatiquement.
- Un même numéro peut arriver sous plusieurs formes (`06…` ou `+33 6…`) : les numéros sont comparés sur leurs 9 derniers chiffres.

## Architecture

```
fr.enseirb.geordv
├── MainActivity              création d'un rendez-vous
├── InvitationRecueActivity   invitation reçue : détails, distance, réponse
├── HistoriqueActivity        liste des rendez-vous envoyés et reçus
├── DetailRdvActivity         suivi des réponses, annulation, partage
├── SmsReceiver               réception des SMS GeoRDV
├── RappelReceiver            rappel 30 minutes avant
├── model/                    Java pur, testé sans téléphone
│   ├── RendezVous
│   ├── MessageRdv            protocole SMS (écriture et lecture)
│   ├── Numeros               nettoyage et comparaison des numéros
│   └── Trajet                distance (haversine) et temps de marche
├── data/
│   └── RdvDatabase           stockage SQLite (rendez-vous et réponses)
└── util/                     notifications, SMS, contacts, cartes, rappels
```

**Choix techniques**
- **Aucune bibliothèque externe** : SQLite, notifications, alarmes et sélecteurs de date sont ceux d'Android.
- **Notifications plutôt qu'ouverture directe d'un écran** : depuis Android 10, une application ne peut plus afficher un écran depuis l'arrière-plan.
- Le **récepteur de SMS est protégé** (`BROADCAST_SMS`) : seul le système peut lui transmettre des messages.
- La logique métier (`model/`) n'utilise pas Android : elle est couverte par des **tests unitaires JUnit**.

## Tests

```bash
./gradlew test
```

Les tests couvrent le protocole SMS (écriture, lecture, compatibilité avec la version 1, messages invalides), la comparaison des numéros et le calcul des distances.

## Installation

1. Ouvrir le projet dans **Android Studio**.
2. Lancer l'application sur **deux téléphones** (ou deux émulateurs) pour échanger des SMS.
3. Accepter les permissions : SMS, position, contacts et notifications.

Configuration : Android 5.0 minimum (API 21), cible Android 15 (API 35).

## Historique des versions

| Version | Ajouts |
|---|---|
| 1 | Invitation GPS par SMS, plusieurs destinataires, choix d'un contact, acceptation ou refus |
| 2 | Affichage du lieu sur une carte |
| 3 | Lieu du rendez-vous saisi manuellement |
| 4 | Titre, date et heure, notifications, historique, suivi des réponses, message de réponse, distance et itinéraire, rappels, annulation, partage, tests unitaires |
| 5 | Version web : liens d'invitation, lieu équitable, itinéraires réels |

## Auteur

Amine CHIBOUB · [LinkedIn](https://www.linkedin.com/in/mohamed-amine-chiboub/) · [GitHub](https://github.com/AmineCHIBOUB)
