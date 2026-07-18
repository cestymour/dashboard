# Dashboard PWA

Hub centralisé qui liste, catégorise et lance dynamiquement les applications
web déclarées dans `config.json`. Aucun framework, aucune dépendance externe.

## Structure

```
index.html       page unique
styles.css       thème clair/sombre auto + design des cartes
app.js           lecture de config.json, cascade de découverte, rendu
sw.js            service worker (shell offline)
manifest.json    manifeste PWA du dashboard lui-même
config.json      catalogue des applis (catégories → apps)
icons/           icônes PWA (192, 512, maskable, apple-touch, favicon)
```

## Déployer sur GitHub Pages

1. Placer ce dossier à la racine d'un dépôt (ou dans un sous-dossier `docs/`).
2. Activer GitHub Pages sur la branche/dossier concerné (Settings → Pages).
3. Vérifier que le dashboard est bien servi sur le **même domaine**
   (`username.github.io`) que les applis listées dans `config.json` : c'est
   ce qui permet aux `fetch()` de découverte de fonctionner sans souci CORS.

## Ajouter une application

Ajouter un bloc dans `config.json`, dans la catégorie voulue :

```json
{ "url": "https://username.github.io/mon-app/" }
```

Nom et icône sont détectés automatiquement (manifest.json → index.html →
nom du dossier). Pour forcer un nom d'affichage :

```json
{ "url": "https://username.github.io/mon-app/", "custom_name": "Mon App" }
```

L'ordre des catégories et des applis affichées respecte exactement l'ordre
du fichier JSON.

## Notes techniques

- Les couleurs d'accent par catégorie sont dérivées automatiquement du nom
  de la catégorie (hash → palette de 6 teintes) : aucune configuration
  manuelle nécessaire, dans le même esprit que la détection des icônes.
- Le service worker ne met en cache que le shell du dashboard ; les requêtes
  de découverte vers les applis tierces ne sont jamais interceptées.
- `prefers-reduced-motion` est respecté (animations de chargement et de
  survol désactivées).
