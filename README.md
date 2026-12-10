# Commentaires

Configurateur FORSTER de génération de commentaires techniques (menuiserie aluminium / acier).

Le formulaire de gauche décrit la configuration. L'aperçu de droite rédige le commentaire en temps réel
(Arial 14). Le bouton **Copier le commentaire** le colle avec sa mise en forme dans Word ou Outlook.

Cahier des charges complet : [CAHIER_DES_CHARGES.md](CAHIER_DES_CHARGES.md).

## Mise en ligne (GitHub Pages)

1. Sur GitHub, ouvrez le dépôt → **Settings** → **Pages**.
2. *Build and deployment* → *Source* : **Deploy from a branch** ; *Branch* : **main** / **(root)** → **Save**.
3. Après une minute, l'adresse du site s'affiche en haut de cette page (pour ce dépôt : `https://duveyantoine-source.github.io/Commentaires-xg/`).

> GitHub Pages sur un dépôt **privé** demande un abonnement GitHub payant (Pro, Team ou Enterprise).
> Avec un compte gratuit, il faut rendre le dépôt public. Les listes et les textes réglementaires deviennent alors visibles par tous.

## Installer sur un poste Windows

Une fois le site en ligne, l'application s'installe comme un logiciel, sans droits administrateur :

1. Ouvrez l'adresse du site dans **Microsoft Edge** ou **Google Chrome**.
2. Cliquez sur le bouton **Installer l'application** en haut de la page. Vous pouvez aussi cliquer sur l'icône d'installation à droite de la barre d'adresse, ou passer par le menu **…** → *Applications* → *Installer Commentaires*.
3. Commentaires s'ouvre alors dans sa propre fenêtre et apparaît dans le menu Démarrer. Vous pouvez l'épingler à la barre des tâches.

L'application fonctionne aussi hors connexion, avec la dernière version consultée. Les mises à jour, y compris celles du Panneau de contrôle, arrivent automatiquement au lancement suivant quand le poste est connecté.
Pour la désinstaller : clic droit sur l'icône dans le menu Démarrer → *Désinstaller*.

## Modifier les listes et les textes

**Sans toucher au code :** dans l'application, ouvrez **Panneau de contrôle**, puis saisissez la clé d'accès. La marche à suivre pour créer la clé figure sur la page. Cliquez ensuite sur **Enregistrer**.
Les modifications apparaissent tout de suite dans votre navigateur, et pour tous les utilisateurs environ une minute plus tard.

**À la main :** modifiez les fichiers du dossier `data/` directement sur GitHub :

| Fichier | Contenu |
|---|---|
| `data/config.json` | gammes, séries, conditions, types, toutes les listes déroulantes, et les listes et cases à cocher ajoutées depuis le panneau |
| `data/textes.json` | textes automatiques (réglementaires, mise en œuvre, renforts…) et leurs déclencheurs |
| `data/base.json` | liaison avec la base FFR : adresse, correspondances, affichage |

Dans un texte, une ligne qui commence par `- ` devient une puce. Deux espaces avant le `-` ajoutent un niveau de retrait. `**mot**` met le mot en gras.

## Liaison avec la base FFR

L'application lit en direct les données publiées par le configurateur
[`ffr-configurateur-2026`](https://github.com/duveyantoine-source/ffr-configurateur-2026). La lecture est **seule** : rien n'est écrit dans la base.
Réglages : `data/base.json` (adresse, fichiers lus, correspondances des valeurs, affichage).

| Donnée de la base | Utilisation dans Commentaires |
|---|---|
| `data/packs_quincaillerie.json` | bloc 8, liste **Pack quincaillerie (base FFR)** : packs compatibles avec la gamme, le niveau RC et l'antipanique choisis. Le titre et le descriptif s'écrivent sous « Vantail principal ». |
| `data/articles.json` | dans un texte automatique, `{{art:032800}}` devient « 032.800F.50 – désignation » ; `{{art:032800\|ref}}` ou `{{art:032800\|designation}}` pour une seule partie |
| `data/vitrages.json` | Remplissages : parclose et joints validés pour l'épaisseur de vitrage saisie (Unico, Presto) |

Le voyant de l'en-tête indique l'état : **connectée**, **copie du …** (base injoignable, dernière copie gardée dans le navigateur) ou **indisponible**
(l'outil fonctionne alors comme avant, sans packs ni désignations). Pour essayer une autre base, ajoutez `?base=https://…/` à l'adresse.
Quand la base passera sur un serveur (phase 2), seule l'adresse de `data/base.json` change.

## Organisation du code

```
index.html           application
admin.html           panneau de contrôle
css/style.css        mise en page (css/admin.css pour le panneau)
js/base.js           liaison en lecture avec la base FFR (packs, articles, abaque vitrage)
js/regles.js         règles d'affichage (EI120, Thermfix, vantaux…) — utilisées par le formulaire ET le texte
js/generateur.js     rédaction du commentaire + mise en forme HTML / texte brut
js/formulaire.js     construction du formulaire à partir de config.json
js/donnees.js        chargement des données
js/app.js            démarrage, aperçu, copie, réinitialisation
js/admin.js          panneau de contrôle (enregistrement via l'API GitHub)
js/pwa.js            installation sur le poste (bouton « Installer »)
sw.js                fonctionnement hors connexion et mises à jour
manifest.webmanifest nom, icônes et couleurs de l'application installée
```

Pour tester sur un poste : `python3 -m http.server` dans ce dossier, puis ouvrez http://localhost:8000.
Un double-clic sur `index.html` ne suffit pas, car le navigateur bloque alors la lecture des fichiers `data/`.
