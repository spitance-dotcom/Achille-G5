# G5 · Battle rhythm ACHILLE 2

Petite appli web (installable sur téléphone) pour la cellule G5 : réunions du jour, qui doit être où, échéances, rappels.

**Ouvrir l'appli :** https://spitance-dotcom.github.io/Achille-G5/

## Ce qu'elle fait

| Onglet | Contenu |
|---|---|
| Aujourd'hui | Pour chacun : réunion en cours, suivante, prochaine chose à rendre ; battle rhythm du jour |
| Tâches | Chaque tâche avec une bascule **Pas fait** (gauche) / **Fait** (droite) ; rouge = en retard, or = moins de 24 h |
| Bilan | % fait pour la cellule et par personne, tâches en retard, tâches des 48 h |
| Rappels | Fichier agenda `.ics` (fiable), notifications de l'appli, installation |
| Filtre (en haut) | Tous / Simon / Alexandre / Florian, mémorisé sur le téléphone. Choisir son prénom avant de cocher : la coche est signée. |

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
| Ajouter une tâche | copier une ligne de `echeances`, lui donner un `id` nouveau (court, sans espace) |
| Changer les jours d'exercice | `exercice` → `debut` / `fin` |

Attention aux virgules et guillemets : si la page affiche « Impossible de charger data.json », c'est une virgule en trop ou manquante.

Après une mise à jour, chacun peut retélécharger le fichier `.ics` (les événements existants sont remplacés, pas dupliqués, dans la plupart des agendas).

## Synchro sans réseau (QR code)

Dans l'onglet Tâches, carte « Synchro sans réseau » : un téléphone appuie sur **Montrer mon QR**, l'autre sur **Scanner un QR** et vise l'écran. Pour chaque tâche, la coche la plus récente gagne. Ensuite on inverse, pour que les deux aient tout. Marche sans réseau sur iPhone et Android (la caméra demande une autorisation la première fois). Bibliothèques incluses dans `vendor/` (voir `vendor/LISEZMOI.txt`).

## Partage des coches entre téléphones (Google Sheet)

Sans réglage, chaque téléphone garde ses propres coches. Pour que les coches soient communes à la cellule (5 minutes, une seule fois) :

1. Créer une Google Sheet vide (nom libre, par exemple « G5 coches »).
2. Dans la Sheet : **Extensions > Apps Script**. Effacer le contenu, coller celui de [`partage/apps-script.gs`](partage/apps-script.gs), enregistrer.
3. **Déployer > Nouveau déploiement**, type **Application Web**. Exécuter en tant que : **Moi**. Qui a accès : **Tout le monde**. Cliquer **Déployer** et autoriser l'accès.
4. Copier l'URL qui finit par `/exec`.
5. Dans `data.json`, la coller dans `"partage_url": "…"` puis « Commit changes ».

L'onglet Tâches affiche alors « Coches partagées avec toute la cellule ». Hors réseau, les coches restent sur le téléphone et partent au retour du réseau. La Sheet garde l'historique : qui a coché quoi et quand.

## Confidentialité

La page est publique. N'y mettre que les prénoms, aucun nom de famille, lieu, ni détail des ordres.
