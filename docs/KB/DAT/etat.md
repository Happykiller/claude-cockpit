---
titre: État de session et store partagé
type: dat
statut: actif
maj: 2026-10-25
---

# État et store

Trois mémoires, de durées différentes :

| Où | Durée | Ce qu'on y met |
| --- | --- | --- |
| variables du module (`let` en tête de `register.tsx`) | jusqu'au prochain rechargement du mod | ce que le prochain tick replie dans l'état : minuteur, mode lu dans le pied du prompt, largeur du dock |
| `$.state` (atomes `cockpit/*`, déclarés dans `types/index.d.ts`) | la session, rechargements compris | ce que le dessin lit : activité, plan, espace session, tâches de fond, sections repliées |
| `$.store` | **toutes les sessions** de la machine | calibrage (`samples`, 60 étapes), plans finis (`plans`, 40, chacun marqué de sa session), sections repliées, cycle `shift+tab`, dernière release vue, largeur de référence, registre des statistiques (`ledger`) |

Ce qui en découle :

- **Le store est partagé entre sessions concurrentes** : ses bornes (`KEEP_PLANS = 40`) sont dimensionnées
  pour qu'une session active ne chasse pas les plans des autres, et le panneau ne montre que ceux de sa
  session.
- **Un rechargement garde `$.state` et `$.store` et perd le module** : le nouveau code lit des valeurs
  écrites par l'ancien. Un champ ajouté à un type d'état est donc **absent** des états existants : le lire
  avec un repli (`stored.flow ?? []`), comme le fait le rendu du `Pane`. Voir [lois](../REGLES/lois.md).
- **Le dessin n'écrit jamais** : ce qu'il observe (le mode lu dans le pied du prompt) passe par une
  variable du module, que le tick suivant reporte dans l'état.
- **Le registre des statistiques (`ledger`) s'écrit avec `ifVersion`** : chaque session lit les
  transcripts depuis le registre qu'elle a lu, et son écriture ne passe que si personne n'a écrit entre
  temps ; sinon elle jette son travail et repart du registre neuf au scan suivant (une minute, ou une fin
  de tour). Ainsi aucune ligne ne compte deux fois. Il porte : l'ancre de la semaine (un `resetsAt` de
  `seven_day`), 26 semaines de tokens par modèle, l'offset lu de chaque transcript, les tarifs appris
  des lignes `cost-state`, et pour la semaine en cours et la précédente les fins d'id des réponses
  comptées (10 caractères chacune, pour ne pas recompter une session forkée). Le store entier est borné
  à 4 Mio : ne pas y ajouter de liste qui grossit sans fin.
- **Un registre sans ancre relit tout** : c'est ainsi qu'un bug de la première version (ancre jamais
  posée, fichiers marqués lus sans rien compter) se rattrape seul. Un premier remplissage plus gros que
  le budget d'un scan (24 Mio) se poursuit sous le drapeau `backfill`, et le relevé de % qui le suit
  devient la base de la valeur d'un point : sinon toute la semaine passée tomberait dans un seul point.
- Le compte des tokens commence au chargement du mod : une session déjà en cours avant ne compte pas ce
  qui précède (limite documentée au README).
