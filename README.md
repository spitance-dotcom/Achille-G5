# G5 · Battle rhythm ACHILLE 2

Petite appli web (installable sur téléphone) pour la cellule G5 : réunions du jour, qui doit être où, échéances, rappels.

**Ouvrir l'appli :** https://spitance-dotcom.github.io/Achille-G5/

## Ce qu'elle fait

| Bloc | Contenu |
|---|---|
| Maintenant | Pour chacun : réunion en cours, réunion suivante, prochaine chose à rendre |
| Journée | Battle rhythm du jour choisi, réunion en cours surlignée |
| Échéances | Ce qu'il faut rendre, quand, par qui (rouge = dépassé, or = moins de 24 h) |
| Rappels | Fichier agenda `.ics` (fiable) ou notifications de l'appli |
| Filtre | Tous / Simon / Alexandre / Florian (mémorisé sur le téléphone) |

## Installer sur son téléphone

- **iPhone (Safari)** : ouvrir le lien, Partager, « Sur l'écran d'accueil ».
- **Android (Chrome)** : ouvrir le lien, menu ⋮, « Installer l'application ».

Puis choisir son prénom, et **Télécharger le fichier agenda** : les réunions arrivent dans l'agenda du téléphone avec une alarme avant chacune. C'est la solution la plus fiable pour les rappels. Les notifications de l'appli ne marchent que si elle a été ouverte récemment (et sur iPhone, seulement une fois installée sur l'écran d'accueil).

## Mettre à jour les données

Tout est dans **`data.json`**. Sur GitHub : ouvrir le fichier, crayon ✏️, modifier, « Commit changes ». L'appli est à jour 1 à 2 minutes après.

| Je veux… | Je modifie dans `data.json` |
|---|---|
| Changer une heure de réunion | `battle_rhythm` → `heure` (format `"14:00"`, ou `null` si à fixer) |
| Changer qui y va | `participants` : `["simon", "alexandre", "florian"]` |
| Ajouter une échéance | copier une ligne de `echeances`, changer `date`, `heure` (facultatif), `titre`, `qui` |
| Cocher une échéance faite | ajouter `"fait": true` |
| Changer les jours d'exercice | `exercice` → `debut` / `fin` |

Attention aux virgules et guillemets : si la page affiche « Impossible de charger data.json », c'est une virgule en trop ou manquante.

Après une mise à jour, chacun peut retélécharger le fichier `.ics` (les événements existants sont remplacés, pas dupliqués, dans la plupart des agendas).

## Confidentialité

La page est publique. N'y mettre que les prénoms, aucun nom de famille, lieu, ni détail des ordres.
