---
titre: Consignes de l'opérateur
type: regle
statut: actif
maj: 2026-12-02
---

# Consignes

| Date | Consigne | Pourquoi |
| --- | --- | --- |
| 2026-10-25 | **Livrer en gestes séparés, chacun vérifié** : commit, puis push de `master`, puis tag, puis push du tag — jamais `commit && tag && push` d'un seul bloc. | Un commit refusé (identité git absente) a laissé le tag se poser et partir sur le commit de la version précédente ; il a fallu le supprimer à distance. |
| 2026-11-06 | **Le titre du panneau reste sobre** : il tient sur une ligne, sans annonce passagère. Ce qui est ponctuel passe par un toast ou par `/cockpit`. | La flèche vers la nouvelle version, à côté du titre, faisait passer le numéro à la ligne dans un dock étroit : jugé « inutile, moche » par l'opérateur, retiré en 0.5.1. |
| 2026-12-02 | **Un droit qui manque se demande par KoA**, pas à l'opérateur : `permission_demander` pour une règle `Bash` / `mcp__`, `automode_demander` quand le classifieur du mode auto refuse ou ne juge pas (`Write`, `Edit`). Lancer la commande à faire accorder seule, sans `&&`, `;`, `\|` ni `cd`. | Le classifieur a cessé de juger les écritures ; proposer à l'opérateur de basculer de mode à la main l'a fait revenir deux fois, et la session repassait en auto. L'opérateur a demandé : « fait les demandes par koa pour ajouter tous les droits nécessaires ». |
