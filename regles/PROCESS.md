# Fabriquer et programmer une vidéo « Une Seule Règle »


> **Voix (03/12/2026)** : bloc `"voice": {"profil": "conte", "pad": 0.06, "min": 0.7}` obligatoire. Voix humaine Supertonic 3 (installée par `bash moteur/scripts/setup.sh`, à lancer avant tout). Ne jamais retoucher la hauteur de la voix ni revenir aux voix Piper : Marwane les a jugées horribles.

Deux tâches par jour : **~1 h → vidéo de 9 h**, **~13 h → vidéo de 20 h** (heure de Paris).

## 0. Préparer
Cloner `mxxrwn/timothee-videos` dans /home/claude/timothee-videos, `bash moteur/scripts/setup.sh`, lire `moteur/SKILL.md` (surtout « Format B » et les règles d'accroche), `regles/BIBLE.md`, `regles/etat.json`, et l'exemple `regles/histoires/01-allumeur-p1.json`.

## 1. Choisir quoi faire
- Si la dernière vidéo a `suite_promise: true` et `suite_faite: false` → faire la **suite** de cette histoire (Partie 2, 3…). Une histoire fait au plus 3 parties.
- Sinon → **nouvelle ville, nouvelle règle** (voir idées dans la BIBLE ou en inventer une).
- Avant d'écrire, lire avec Windsor (`tiktok_organic`, compte `_000JstSbeLXJMRuBwLx-DdbA9EkvsSh09-t`) les stats des vidéos récentes : `video_views_count`, `video_average_time_watched`, `video_full_watched_rate`, rétention (`video_view_retention_second/percentage`) et les commentaires (`comment_text`). Noter dans etat.json ce qui a marché/pas marché et s'en servir (si les gens partent à la seconde X, changer ce type de début).

## 2. Écrire
`regles/histoires/NN-nom.json` : même structure que l'exemple (`voice`, `hook`, `beats` avec `say`, `cam`, `chars`, `time`, `lamps`…). Réutiliser le monde existant (place + horloge, rue principale, colline, forêt, chambre x=500). Si l'histoire a besoin d'un nouvel objet ou d'une nouvelle créature, l'ajouter dans `moteur/scripts/monde.js` avec des formes simples de three.js, sans casser ce qui existe, et tester avec des images fixes.
`python3 moteur/scripts/tts.py <json> out/NN` → la durée doit être entre 60 et 95 s.

## 3. Rendre
Images de contrôle (`--page monde.html --stills …`, 10-15 instants) : vérifier cadrages (personnages de face : utiliser `cam: {on: ...}`), lumière, sous-titres. Puis rendu complet en arrière-plan + `mix.py`, et compression :
`ffmpeg -y -i out/NN/video_finale.mp4 -c:v libx264 -crf 24 -preset medium -maxrate 2500k -bufsize 5000k -pix_fmt yuv420p -c:a copy -movflags +faststart /tmp/regle-NN.mp4`

## 4. Mettre en ligne
Branche orpheline `vid-regle-NN` contenant seulement `regle-NN.mp4` (même méthode que `serie/PROCESS.md` étape 4). Lien : `https://raw.githubusercontent.com/mxxrwn/timothee-videos/vid-regle-NN/regle-NN.mp4`. Supprimer les branches `vid-regle-*` de plus de 3 jours.

## 5. Programmer
Buffer `create_post` : `channelId` **6b115a168541f09ecb2eb199**, `schedulingType: "automatic"`, `mode: "customScheduled"`, `dueAt` = créneau du jour (vérifier avec `get_account`), vidéo + description (1 phrase d'accroche + « Partie 2 ? Dis-le en commentaire 👇 » si cliffhanger + #histoire #conte #mystere #animation3d #storytime #pourtoi #fyp).

## 6. Mettre à jour
`regles/etat.json` (nouvelle entrée, `suite_faite` de l'histoire précédente si c'était une suite), `regles/BIBLE.md` (résumé), commit + push sur main. Résumé court pour Marwane (titre, règle, heure, lien vidéo, stats de la veille). Si une étape échoue, ne pas programmer une vidéo cassée.
