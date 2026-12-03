# Fabriquer et programmer un épisode (procédure des tâches automatiques)


> **Voix (03/12/2026)** : bloc `"voice": {"profil": "timothee", "pad": 0.06, "min": 0.7}` obligatoire. Voix humaine Supertonic 3 (installée par `bash moteur/scripts/setup.sh`, à lancer avant tout). Ne jamais retoucher la hauteur de la voix ni revenir aux voix Piper : Marwane les a jugées horribles.

Chaque tâche planifiée fabrique **un** épisode et le programme dans Buffer pour son créneau :
- tâche de **midi** → épisode de **20 h le jour même** ;
- tâche de **~0 h 40** → épisode de **9 h le jour même**.

## 0. Préparer
```bash
cd /home/claude/timothee-videos   # (cloner mxxrwn/timothee-videos ici s'il n'y est pas)
bash moteur/scripts/setup.sh
```
Lire `moteur/SKILL.md` (format, champs, rendu), `serie/BIBLE.md` (personnages, règles) et `serie/etat.json` (épisodes sortis).

## 1. Compter le vote de l'épisode précédent
- Outils Windsor.ai, connecteur `tiktok_organic`, compte `_0002aGB_VE71gLWNUNKvprMAM3NuFehziqe`. Toujours `get_fields` avant `get_data`.
- Retrouver la vidéo : champs `video_id`, `video_caption`, `video_create_datetime` sur les 7 derniers jours ; prendre celle dont la date/heure correspond à `sortie` de l'épisode précédent (ou dont la légende commence pareil). Noter `tiktok_video_id` dans `etat.json`.
- Lire les commentaires : `comment_text`, `comment_username`, `comment_video_id` (plage de dates qui inclut la date de la vidéo). Ne garder que ceux de cette vidéo.
- Compter : une voix par `comment_username`, mot-clé de `options` trouvé dans le texte (minuscules, sans accents). Égalité ou 0 vote → `option_par_defaut`. Écrire `resultat_vote` = {"gagnant", "votes": {...}}.
- Si Windsor ne répond pas : prendre `option_par_defaut` et le signaler dans le résumé final.

## Règles d'accroche (tirées des statistiques réelles de l'épisode 1, 3 déc. 2026)
Ép. 1 : 221 vues, **97 % venues du « Pour toi »**, durée moyenne regardée **6,6 s sur 74 s**, vidéo vue en entier par **2 %**. Rétention : 74 % à 1 s, **51 % à 2 s**, 34 % à 3 s, 13 % à 8 s. TikTok a donc bien testé la vidéo sur des inconnus ; c'est l'ouverture qui les perd. Pour chaque épisode :
1. **Aucune image noire ni fondu au début** : la 1re image doit déjà montrer l'action et le texte.
2. **`hook` en haut de l'écran les 3 premières secondes** (champ `"hook": "ligne 1|ligne 2 en jaune"` de l'histoire) : une promesse compréhensible sans connaître la série (ex. « Il mange aux toilettes depuis 47 jours|Regarde ce qui arrive »).
3. **1re phrase compréhensible par quelqu'un qui n'a jamais vu la série** (97 % des spectateurs ne la connaissent pas) : pas de prénom inconnu en ouverture (« Lui, c'est Kylian… » ne dit rien à personne). Partir d'une image choc ou intrigante + une question implicite.
4. **Un changement de plan fort toutes les 1 s dans les 5 premières secondes**, sous-titre visible dès 0,0 s.
5. Chaque épisode **doit tenir seul** : rappel de 3 s maximum (« Timothée, 14 ans, harcelé parce qu'il est gros… ») avant le choix gagnant.
6. Raconter vite : couper tout beat qui n'ajoute ni info, ni blague, ni tension.

## 2. Écrire l'épisode N+1
- `episodes/epNN.json` (NN sur 2 chiffres), même format que `episodes/ep01.json`, même bloc `voice`, **avec un champ `hook`** (voir règles d'accroche ci-dessus).
- Structure : feinte d'ouverture (3 s) → « Vous avez choisi : <gagnant> » (avec le nombre de votes s'il y en a) → l'essai avec humour (échecs, chute comique, petites victoires) → Kylian / harceleurs → mystère ou élément louche → rebondissement dans le dernier quart → jauge (`bar`) → nouveau vote à deux cartes (`choice`) → beat « commente » → carte 3018.
- Bandeau `chip` : « TIMOTHÉE · JOUR N » ; compte à rebours du teaser « J-xx » (épisode 1 = J-30).
- Varier les lieux (gym avec `mats`, hallway, cantine, chambre, classroom…), réutiliser les étiquettes absurdes, les chats.
- `python3 moteur/scripts/tts.py episodes/epNN.json out/epNN` : la durée doit être entre **60 et 75 s** ; sinon ajuster les beats et relancer.

## 3. Rendre
```bash
python3 moteur/scripts/render.py episodes/epNN.json out/epNN/timeline.json out/epNN --stills <8-12 instants>
```
Regarder les images (étiquettes hors cadre, traits sur les visages, sous-titres qui cachent tout) et corriger.
Rendu complet en arrière-plan (~15-20 min), en surveillant `seg_*.mp4` :
```bash
python3 moteur/scripts/render.py episodes/epNN.json out/epNN/timeline.json out/epNN && python3 moteur/scripts/mix.py episodes/epNN.json out/epNN
ffmpeg -y -i out/epNN/video_finale.mp4 -c:v libx264 -crf 24 -preset medium -maxrate 2500k -bufsize 5000k -pix_fmt yuv420p -c:a copy -movflags +faststart /tmp/epNN.mp4
```
Vérifier la durée (60-75 s) et 2-3 images de la vidéo finale.

## 4. Mettre la vidéo en ligne (branche orpheline, pas dans main)
```bash
D=/tmp/vid-epNN && rm -rf $D && mkdir $D && cp /tmp/epNN.mp4 $D/ && cd $D && git init -q -b vid-epNN \
 && git add epNN.mp4 && git -c user.name=mxxrwn -c user.email=118925302+mxxrwn@users.noreply.github.com commit -qm "Vidéo épisode NN" \
 && git push https://github.com/mxxrwn/timothee-videos vid-epNN
```
Lien public : `https://raw.githubusercontent.com/mxxrwn/timothee-videos/vid-epNN/epNN.mp4`.
Nettoyage : supprimer les branches `vid-ep*` des épisodes sortis depuis plus de 3 jours (`git push https://github.com/mxxrwn/timothee-videos --delete vid-epXX`).

## 5. Programmer dans Buffer
`create_post` : `channelId` **6b11494e8541f09ecb2df2d9** (TikTok timothe.lharcel), `schedulingType: "automatic"`, `mode: "customScheduled"`, `dueAt` = créneau (ex. `2026-12-04T09:00:00+01:00`, heure de Paris — vérifier l'heure avec `get_account`), `assets: [{video: {url}}]`, `text` = description (question + « vote en commentaire 👇 » + 5-7 hashtags : #harcelement #histoire #animation3d #serie #pourtoi …). Offre gratuite : 10 posts programmés max.

## 6. Mettre à jour la série
Ajouter l'épisode dans `serie/etat.json` (sortie, video_url, buffer_post_id, description, question, options + mots-clés, option_par_defaut, jauges), une ligne dans l'historique de `serie/BIBLE.md`, puis commit et push sur `main`.

## 7. Résumé
Terminer par un message court pour Marwane : numéro et heure de l'épisode, résultat du vote, la question posée, le lien de la vidéo, et tout problème rencontré. Si quelque chose a échoué, **ne pas programmer** une vidéo cassée : le dire.
