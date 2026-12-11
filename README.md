# 👑 Soirée Miss France 2027

Appli web mobile-first pour noter, commenter et pronostiquer l'élection Miss France **en direct entre amis**
(samedi 12 décembre 2026, 21h10, TF1 — Futuroscope).

- **Front** : React 19 + Vite + TypeScript + Tailwind CSS 4
- **Back** : Supabase (PostgreSQL + Realtime + Storage) — open source (Apache 2.0)
- **Données** : 31 candidates dans [`src/data/candidates.json`](src/data/candidates.json), portraits dans [`public/images/candidates/`](public/images/candidates/)

## Fonctionnalités

| | |
|---|---|
| 🙋 Pseudo | Demandé au 1er lancement, stocké en `localStorage`, modifiable (tap sur son pseudo en haut à droite) |
| 👸 Candidates | Grille, recherche, filtres (À noter / Top 12 / Top 5), tri, badge « 🎯 ma mise », mises du groupe révélées après chaque phase |
| ⭐ Fiche | Infos + bio, **ma mise = ma note** (−5/−1/+1/+5), mises du groupe révélées après verrouillage, commentaires temps réel, navigation ◀ ▶ |
| 📸 Photos « par phase » | Chacun peut prendre l'écran télé en photo pour une phase (costumes, maillot, robe…). Elle remplace le portrait dans la grille pendant cette phase, et toutes restent visibles en galerie dans la fiche |
| 🎯 Jeu | **Phase 1** : note les Miss de 0 à 10 (120 pts au total) → score = somme de tes notes sur le Top 12. **Phase 2** : idem sur le Top 12 avec 50 pts → score = notes sur le Top 5. **Phase 3** : Miss France +50, 1re dauphine +30. Max 250 pts. Notes verrouillées côté serveur au changement de phase, notes des autres révélées ensuite |
| ✨ Annonces | Quand la régie déclare une Miss retenue, une cérémonie plein écran s'ouvre chez tout le monde : la shortlist se remplit une à une avec tes points gagnés, puis le classement s'affiche |
| 📜 Règles | Bouton dans l'en-tête, lance le générique Miss France (YouTube, ou `public/audio/miss-france.mp3` si présent) |
| 🏆 Podium | Podium des joueurs (total / par phase) mis à jour en direct dès que la régie coche les qualifiées |
| 🎬 Régie (admin) | **Phase du jeu** (verrouille les mises), tableau du show (pour les photos), Miss à l'écran (bandeau **EN DIRECT** + ouverture auto chez tout le monde), boutons ◀ ▶, shortlist Top 12 / Top 5, rang final, modération, reset |

**Accès régie** : tape **5 fois rapidement sur la couronne 👑** en haut à gauche (ou ouvre `https://ton-site/#admin`), puis saisis le PIN.

## 🚀 Mise en route (≈ 10 min)

### 1. Supabase (gratuit)
1. Crée un projet sur <https://supabase.com> (région *West EU / Paris*).
2. **SQL Editor → New query** : colle le contenu de [`supabase/schema.sql`](supabase/schema.sql).
   **Change d'abord le PIN admin** (ligne `-- ⚠️ CHANGE-MOI`, par défaut `2027`), puis *Run*.
3. **Project Settings → API** : récupère l'*URL* et la clé *anon public*.

> Le script crée les tables, la RLS, les fonctions admin, active le Realtime et crée le bucket Storage `photos`.
> Il est ré-exécutable sans risque.

### 2. En local
```bash
npm install
cp .env.example .env.local   # puis remplis les 2 variables
npm run dev                  # http://localhost:5173 (et via l'IP locale pour tester sur ton téléphone)
```
Node **≥ 20** requis.

> **Mise à jour d'une base existante** : exécuter [`supabase/migration_jeu.sql`](supabase/migration_jeu.sql) puis [`supabase/migration_notes.sql`](supabase/migration_notes.sql).

### 3. Déploiement

**Option A — GitHub Pages** (workflow fourni : [.github/workflows/deploy.yml](.github/workflows/deploy.yml))
1. Dépôt GitHub → *Settings → Secrets and variables → Actions* → ajoute les secrets `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
2. *Settings → Pages → Source* : **GitHub Actions**.
3. Pousse sur `master` (ou `main`) → onglet *Actions* → le site est en ligne sur `https://<user>.github.io/<repo>/`.

**Option B — Vercel** (ou Netlify, la config est fournie : `vercel.json` / `netlify.toml`) :
1. Pousse le dossier sur un dépôt GitHub.
2. Sur Vercel : *Add New → Project → Import* le dépôt (framework *Vite* détecté automatiquement).
3. *Environment Variables* : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
4. *Deploy* → partage l'URL (ou un QR code) au groupe.

## Variables d'environnement

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé *anon public* |

> ℹ️ **Pourquoi pas de `VITE_ADMIN_PIN` ?** Toute variable `VITE_*` est incluse **en clair** dans le JavaScript envoyé
> aux navigateurs : n'importe qui pourrait la lire. Le PIN est donc stocké dans la table `admin_config`
> (illisible par les clients) et chaque action admin passe par une fonction SQL `SECURITY DEFINER` qui le vérifie.
> Les tables `live_state` et `candidate_status` ne sont modifiables que par ces fonctions.

## Le soir J — conseils régie
- Avant le show : phase **🥂 Avant le show**, chacun fait son prono.
- À chaque passage : bouton **Suiv. ▶** (ordre alphabétique des régions) ou **📺 Direct** sur la bonne Miss.
  L'ordre de passage TV n'est pas l'ordre alphabétique : la recherche de la régie permet de la retrouver vite.
- Change la **phase** à chaque tableau : les photos envoyées par le groupe y sont rattachées.
- À l'annonce du Top 12 puis du Top 5 : coche les candidates, puis renseigne les **rangs finaux**.
- Remise à zéro (après une soirée de test) : bas de la régie → *Remettre la soirée à zéro* (taper `RESET`).

## Données
- Sources : Wikipédia « Miss France 2027 », pronomiss.com, presse régionale.
- Âges = âge le jour de l'élection. `number` = ordre alphabétique des régions (pas un numéro officiel).
- Portraits officiels : © SIPA / Benjamin Decoin (Miss Tahiti : photo du comité). Usage privé entre amis uniquement.
- Si une image manque, une carte avec les initiales s'affiche à la place.

## Limites connues (assumées pour un usage entre amis)
- Pas d'authentification : un pseudo = une identité. Deux personnes avec le même pseudo partagent leurs notes.
- Les votes/commentaires sont modifiables par n'importe quel client qui a la clé *anon* (sauf direct/shortlist, protégés par PIN).
- Free tier Supabase : 200 connexions realtime simultanées, largement suffisant.
