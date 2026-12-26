# EURO ANIME STUDIO v2 - rapport

## Lancer
    npm ci && npm test && node render.mjs scenes/episode01.json
    node modelsheet.mjs      # planche visages et mains
Il faut Node 22 et FFmpeg.

## Vérifié (14 tests automatiques + contrôle visuel)
- IK analytique à deux segments (coudes, genoux), cible hors portée gérée.
- Squelette à longueurs d'os constantes, miroir et rotation du corps.
- Animation des personnages à 12 poses/s, vidéo à 24 images/s.
- 2 personnages vectoriels à 4 niveaux d'ombre, contour variable.
- 6 expressions, clignement, 5 formes de main à 5 doigts.
- Cheveux (mèches) et pans de vêtements simulés.
- Point de contact des coups mesuré sur le squelette, arrêt sur impact.
- Têtes dans le cadre hors gros plans, sur les 360 images de l'épisode.
- MP4 1080x1920, 24 i/s, 15 s, H.264 + AAC, contrôlé par ffprobe/FFmpeg.

## Présent mais limité
- Personnages dessinés par code : une seule vue (3/4 profil). Pas le niveau d'un dessinateur.
- "Smear" = ruban le long de la trajectoire, pas une image déformée dessinée à la main.
- Flou de mouvement = copies décalées.
- Projection (`throw`) : pas de vraie saisie, l'adversaire ne suit pas les mains.
- Marche, course, dash : compilés et vus sur images fixes ; glissement des pieds non mesuré.
- La détection de collision n'est pas physique : le chorégraphe place l'attaquant à la bonne distance.
- Les membres peuvent se superposer entre les deux personnages (pas de gestion de profondeur).
- Planche contact : images choisies, pas une relecture des 360 images.

## Non fait
- Déformation écrasement/étirement.
- Voix et synchronisation des lèvres ; la bande-son est synthétisée.
- Cloudflare (aucun Worker, aucune interface).
- Génération automatique de scénario ou de nouveaux personnages.
- Vues de face et de dos.
- Workflow GitHub Actions : écrit, jamais exécuté sur GitHub.

## Modules (src/)
characterFactory, rigging, inverseKinematics, animationController, choreographer,
effectsEngine, stageFactory, audioEngine, renderer, qualityChecker (+ shapes).
