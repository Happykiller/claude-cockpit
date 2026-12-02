---
titre: Les statistiques — semaines du compte et valeur d'un point
type: daf
statut: actif
maj: 2026-12-02
---

# Les statistiques

La question de l'opérateur : *mes 50 % de cette semaine contiennent-ils moins de tokens que la semaine
dernière ?* Autrement dit, Anthropic a-t-il changé ses quotas. Le panneau `/cockpit stats` y répond.

## Les choix et leur raison

- **La semaine est celle du compte**, la fenêtre `seven_day` qui finit à son `resetsAt`, et pas une semaine
  du calendrier : c'est la seule que le « 50 % » décrit. Hors abonnement (pas de `seven_day`), semaines
  calendaires depuis le lundi minuit local, et pas de valeur d'un point.
- **La source, ce sont les transcripts de la machine** (`~/.claude/projects/**/*.jsonl`, sous-agents
  compris), pas les seules sessions où le cockpit tourne : 30 jours d'historique dès l'installation, et
  toutes les sessions comptent. Choix de l'opérateur (option B du design, 2026-12-02). Lecture locale :
  la [loi 1](../REGLES/lois.md) tient, rien ne sort.
- **L'unité est le dollar au tarif API, pas le token brut.** Le quota est vraisemblablement pondéré
  (Opus pèse plus que Sonnet, le cache relu presque rien) : en tokens bruts, un changement de mélange de
  modèles ressemblerait à un changement de quota. Chaque token est pesé au ratio de l'API (sortie 5×,
  cache relu 0,1×, écriture 1 h 2×, 5 min 1,25×), puis multiplié par un tarif **appris** des lignes
  `cost-state` que Claude Code écrit dans ses transcripts (son propre `/cost`). Tarif de famille en repli.
- **Valeur d'un point** = dollars dépensés ici ÷ points de semaine montés pendant ces dépenses. Un point
  qui monte sans dépense lue attend dix minutes qu'une dépense le réclame (la réponse n'est peut-être pas
  encore lue) ; sinon il compte comme **consommé ailleurs** (claude.ai, une autre machine) et sort du calcul.
  Confiance : sous 3 points « trop tôt », à 10 « sûr ». Verdict : ±10 % = stable.
- **Pas de rétro-calcul** : les transcripts ne gardent aucun % de quota. La valeur d'un point ne se mesure
  que depuis l'installation ; la première comparaison fiable arrive après un renouvellement complet.

## Limites connues

- Une conso ailleurs **simultanée** à une conso ici ne se distingue pas : elle gonfle les points et fait
  baisser la valeur d'un point. Le ⚠ ne voit que les points montés sans aucune dépense locale.
- Le `%` n'est relu qu'au retour d'une réponse de la session qui lit : une session inactive ne relève rien.
