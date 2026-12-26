# EURO ANIME STUDIO V3 — plan d'implémentation

Branche isolée : `v3-development`. La branche `main` et le moteur V2 restent intacts.

## Base V2 validée
Le workflow baseline a réussi : dépendances, suite de tests, rendu de l'épisode 01 et vérification MP4. Cela valide l'exécution et les invariants couverts par les tests, pas à lui seul la qualité artistique de chaque image.

## Objectifs V3 et critères d'acceptation

1. **Collision / contact** — utiliser des hitboxes capsules par os, filtrer les alliés, détecter les contacts et les traversées rapides entre deux frames. Les événements d'impact doivent provenir du contact géométrique, pas d'un point arbitraire placé par la chorégraphie.
2. **Saisies / projections** — états explicites `approach → grab → carry → release → fall → recover`; pendant `carry`, le point de prise du défenseur est contraint à la main de l'attaquant. Vérifier continuité, absence de téléportation et séparation après relâchement.
3. **Pieds plantés** — poser des ancres monde sur les phases d'appui; résoudre hanche/genou avec IK vers l'ancre; relâcher progressivement lors du pas. Mesurer le glissement du pied en pixels par seconde.
4. **Animation** — garder l'animation sur deux comme option artistique, avec transitions et anticipation; aucune rupture de vitesse ou changement instantané d'orientation.
5. **Rendu** — conserver Kael et le Ravageur, leurs palettes, costumes et formes. Ajouter des angles 3/4 et profils à partir d'assets dessinés cohérents, pas de miroir automatique des détails asymétriques.
6. **Validation** — tests unitaires + rendu complet 1080×1920, 24 fps, 15 s; ffprobe, décodage, détection d'écrans noirs/gel, contrôle audio; planche contact et revue visuelle avant toute fusion dans main.

## Premier module V3
`src/collision.mjs` fournit des primitives pures et déterministes : distance point-segment, capsule-capsule, hitboxes par membre, filtrage allié/inactif et détection de trajectoire balayée. Sa suite de tests dédiée doit passer avant intégration au chorégraphe.

## Ordre des travaux
A. Valider les primitives de collision. B. intégrer les hitboxes dans le renderer/chorégraphe. C. implémenter saisie et projection contrainte. D. implémenter appuis plantés. E. rendre et examiner la V3. Aucun déploiement/remplacement du moteur principal avant ces critères.
