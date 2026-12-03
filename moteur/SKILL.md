---
name: video-histoire-tiktok
description: Crée des vidéos verticales TikTok/Reels d'histoires narrées en français avec personnages 3D, 100 % sans musique (voix off, feinte d'accroche, sous-titres colorés, étiquettes, chats, fin « à toi de choisir »). Utiliser quand Marwane demande une vidéo/histoire/épisode dans ce style.
---

# Vidéo « histoire narrée » format TikTok

Recrée le format d'une vidéo virale analysée (série « Eugène la larve », ~72 s) : un narrateur pince-sans-rire raconte la vie d'un personnage en phrases très courtes, chaque phrase = un plan, avec des étiquettes de données qui « mesurent » le personnage, des écrans d'appli, et une fin interactive qui fait commenter pour l'épisode suivant.

Pipeline 100 % local : **histoire JSON → voix (Supertonic 3, voix humaine, sans retouche) → rendu image par image dans Chrome headless (décors SVG + personnages 3D three.js + surimpressions SVG) → voix + bruitages doux (AUCUNE musique, aucun fond sonore) → MP4 1080×1920 30 fps.**

## 1. Installer (une fois par session)
```bash
bash scripts/setup.sh
```
three.js est fourni dans `scripts/three.module.js` (licence MIT, `THREE_LICENSE.txt`). Si la voix ne se télécharge pas (réseau fermé), le dire à l'utilisateur ; ne pas utiliser les anciennes voix Piper v0.0.2 (elles perdent les voyelles nasales : « mange » devient « mage »).

## 2. Durée et voix (réglages validés par Marwane)
- **Durée cible : 1 min à 1 min 15.** Environ 38-42 beats, ~330 mots lus. `tts.py` affiche la durée : hors cible, ajouter/couper des beats avant de toucher à la vitesse.
- Voix : `"voice": {"profil": "conte" | "timothee", "pad": 0.06, "min": 0.7}` → **voix humaine Supertonic 3** (sherpa-onnx, 10 voix, `lang` fr). Marwane a jugé « horrible » toute voix Piper retouchée : **ne jamais retoucher la hauteur** d'une voix (PSOLA/rubberband) et ne pas revenir à Piper (profil `piper` = secours uniquement).
  - `conte` (Une Seule Règle) : voix masculine sid 5, vitesse 1.15. La plus proche de la vidéo modèle (empreinte 0,32/0,40), transcription Whisper sans faute sur le texte test.
  - `timothee` : voix masculine sid 9, vitesse 1.25. La plus proche de la vidéo modèle Timothée (0,58/0,44).
  - Réglages possibles par beat : `"speed"` (1.0 lent – 1.3 rapide), `"sid"` (0-4 voix féminines, 5-9 masculines). Ex. une réplique de mamie : `"sid": 2`.
  - Écrire les nombres en lettres et éviter les mots inventés difficiles à lire ; un nom propre mal lu → l'écrire comme il se prononce.
- Pas de clonage de la voix d'un autre créateur : on choisit et règle des voix libres pour s'en rapprocher. Si Marwane veut sa propre voix, il enregistre les `say` et on remplace `narration.wav` en gardant les timings.
- Changer la voix d'une vidéo déjà rendue sans refaire l'image : `python3 scripts/tts.py $S $O2 --fit $O/timeline.json` (garde les durées de beats et cale la voix sur l'ancienne pour les sous-titres), lier `$O/video_muette.mp4` dans `$O2`, puis `mix.py`.

## 3. Écrire l'histoire (le plus important)
Copier `examples/timothee-ep1.json` (73 s, référence validée) et le réécrire.

**Rétention — la feinte (demandé par Marwane : « feinter les spectateurs dès le début pour qu'ils restent jusqu'à la fin »)**
- **Ouvrir sur une scène du futur qui intrigue** (flash-forward, teinte orange `tint`, bandeau `chip: "DANS 30 JOURS"`) : « Lui, au sol, c'est Kylian… Et celui qui l'a mis là… tu vas jamais deviner. » puis `rewind: true` « Retour trente jours en arrière. »
- **Un élément louche récurrent** que le narrateur pointe sans l'expliquer (`mystery` : le mec en capuche, étiquette « NIVEAU LOUCHE : 100 % ») : « Et lui, au fond ? Retiens-le. On y revient. », puis réapparition (« Encore là. » + « VU : 3 FOIS »), **révélation dans le dernier quart** (capuche enlevée → le nouveau prof de sport).
- **Reboucler à la fin** sur la scène du début (« Dans 30 jours, tu sauras qui… ») pour que la série donne envie du suivant.
- Toutes les 5-8 s, une chute comique (« Il l'arrête. Avec son visage. », « Cerveau : en cours de chargement. », « La dame de la cantine. Pour dire : suivant. », « La pompe a gagné. »).

**Format**
- **Une idée par beat, 2 à 10 mots lus**. Rythme : un plan toutes les 1 à 2,5 s.
- **Sous-titre ≠ texte lu** : `cap` court (≤ 30 caractères) en MAJUSCULES, un ou deux mots-clés entre `*étoiles*` (couleur `hl` : y jaune, p rose, g vert, b bleu, o orange, r rouge).
- **Étiquettes** (`tags`) : chiffres précis et absurdes (« ROYAUTÉ : 0 % », « DIGNITÉ : -100 »). 1-2 par beat max, pas sur tous.
- **Écrans d'appli** (chat, stat) pour les moments-clés.
- **Fin interactive** : jauge (`bar`) + deux cartes (`choice`) « OU » + « commente » → décide l'épisode suivant.
- **Ton** : les harceleurs peuvent être durs (insultes, bousculades : `crowd: "insult"` + `words`, `act: "shove"`), mais l'humour se moque d'eux ou de la situation, jamais de la souffrance de la victime ; pas d'insultes racistes/homophobes ni d'appel au suicide, même « pour rire ».
- Chiffres réels (stats, numéros d'aide) : **les vérifier par recherche web** et citer la source à l'écran. Harcèlement en France : carte finale 3018 (gratuit, anonyme, confidentiel, 7j/7 9h–23h, vérifié déc. 2026).
- Texte lu : nombres en lettres si la prononciation compte ; « CPE » est bien prononcé (« cé-pé-e »).

## Règles d'accroche (tirées des statistiques réelles de l'épisode 1, 3 déc. 2026)
Ép. 1 : 221 vues, **97 % venues du « Pour toi »**, durée moyenne regardée **6,6 s sur 74 s**, vidéo vue en entier par **2 %**. Rétention : 74 % à 1 s, **51 % à 2 s**, 34 % à 3 s, 13 % à 8 s. TikTok a donc bien testé la vidéo sur des inconnus ; c'est l'ouverture qui les perd. Pour chaque épisode :
1. **Aucune image noire ni fondu au début** : la 1re image doit déjà montrer l'action et le texte.
2. **`hook` en haut de l'écran les 3 premières secondes** (champ `"hook": "ligne 1|ligne 2 en jaune"` de l'histoire) : une promesse compréhensible sans connaître la série (ex. « Il mange aux toilettes depuis 47 jours|Regarde ce qui arrive »).
3. **1re phrase compréhensible par quelqu'un qui n'a jamais vu la série** (97 % des spectateurs ne la connaissent pas) : pas de prénom inconnu en ouverture (« Lui, c'est Kylian… » ne dit rien à personne). Partir d'une image choc ou intrigante + une question implicite.
4. **Un changement de plan fort toutes les 1 s dans les 5 premières secondes**, sous-titre visible dès 0,0 s.
5. Chaque épisode **doit tenir seul** : rappel de 3 s maximum (« Timothée, 14 ans, harcelé parce qu'il est gros… ») avant le choix gagnant.
6. Raconter vite : couper tout beat qui n'ajoute ni info, ni blague, ni tension.

## Série « Timothée » (concept de Marwane)
- Timothée, 14 ans, 4e B, harcelé parce qu'il est gros (`build: "fort"` dans son preset). Harceleur : Kylian. Surnom : « Tim-boule ». Mystère : le mec en capuche = Coach Malik, nouveau prof de sport. Teaser de série : « dans 30 jours, quelqu'un met Kylian au tapis » (sur un tapis de sport, combat réglo — pas de vengeance violente).
- Ensuite **une vidéo par jour** (« JOUR 1 », « JOUR 2 »…) : on ouvre sur le choix gagnant (« Vous avez choisi : la muscu. »), on garde un nouveau mystère ou une feinte d'ouverture, on montre l'essai avec humour, puis nouveau choix à deux cartes (`icon` : haltere, gant, course, foot).
- Jauge récurrente (`bar`, « CONFIANCE » ou « FORCE ») qui monte d'un épisode à l'autre.
- La transformation = devenir **fort, endurant, confiant**. Pas de régime, de calories, de jeûne ni de pesée chiffrée pour un ado de 14 ans (risque de troubles alimentaires chez les jeunes spectateurs, et TikTok limite ce contenu). « Manger mieux », si voté = vrais repas au lieu de grignoter, sans chiffres.

## Format B : « conte mystère » dans un monde 3D en blocs (`--page monde.html`)
Analysé sur une 2e vidéo virale (« le Salueur », 2 min 48) : petite ville low-poly façon jeu de blocs, narrateur enfant à la 1re personne, **un seul mot à l'écran à la fois** (mots-clés en vert), plans de 1 à 2 s.
- **Recette de rétention** : une RÈGLE étrange de la ville dès la 1re phrase (« Dans ma ville, il n'y a qu'une seule règle… ») → la créature/légende liée à la règle → quelqu'un enfreint la règle → il disparaît, un indice concret reste (un objet de plus, un compte qui change : 46 → 47) → un proche fait quelque chose d'inexplicable → le narrateur le suit → **révélation qui retourne la légende** (le monstre était un protecteur, la victime était devenue gardien) → émotion → **cliffhanger** (« quelque chose s'est approché… et il n'était plus sur la colline ») + carte « Partie 2 ? ».
- Phrases très courtes, souvent coupées en deux beats (« Et à la place de la tête… » / « il a une lanterne. »). Mots-clés à mettre en vert : `*mot*` directement dans `say` (les étoiles ne sont pas lues).
- Durée : 1 min 30 à 2 min (~65-70 beats). Rendu 720×1280 agrandi en 1080×1920, ~0,35 s/image.
- Exemple complet : `examples/allumeur.json` (« L'Allumeur — Partie 1 »).
- Champs propres à ce mode : `time` (day|dawn|dusk|night), `lamps` (on|off), `lampsOnSweep` [x,z] (allumage en vague), `windowsLit`, `clock` [h,m] (horloge de la place), `eyes` (yeux du Noir dans la forêt : nombre 0-1 ou {o, z} pour avancer/reculer), `room` (chambre intérieure à x=500 avec fenêtre sur un réverbère), `tomLamp`/`mamieLamp` (réverbères qui apparaissent), `blink` ("tom"|"mamie"|"chambre" : clignote 3 fois), `allumeur` {pos, rot, scale, arms: down|up|reach, blink, dim} (créature haute à tête-lanterne), `card` (texte HTML d'une carte de fin), `noCap`, `fadeIn`, `flash`, `shake`. Ces réglages restent valables d'un beat au suivant tant qu'on ne les change pas (sauf `allumeur`, `blink`, `card`).
- Ajouts (Partie 2) : `lampsOffSweep` [x,z,vitesse] (extinction en vague, avec `lamps: "off"`), 3e valeur optionnelle de vitesse pour `lampsOnSweep`, `lampsKeep` ["mamie","tom","chambre"] (réverbères qui restent allumés même éteints ; persistant, `[]` pour annuler), `allumeur.dim2` (la lanterne faiblit pendant le beat ; sous 1, la vitre s'assombrit vraiment), `eyes: {o, z, at:[x,z], spread, s}` (yeux du Noir déplacés hors de la forêt, `s` = taille), `capY` (hauteur du sous-titre en %, 70 pour les gros plans visage). Attention : les poses `arms` et `scared` mettent les gants devant le visage en gros plan.
- Caméra : `cam` {p, p2, l, l2, fov} en coordonnées du monde, ou **`cam: {on: "id", d, d2, a, y, ly}`** pour cadrer automatiquement un personnage de face (d = distance, a = angle autour de lui, y = hauteur caméra, ly = hauteur visée). Attention : un personnage avec `rot` θ regarde vers (sin θ, cos θ) ; rot 0 = vers +z.
- Personnages en blocs (`chars`) : `who` noe|mamie|tom|voisin, `pos` [x,y,z], `rot`, `pose` stand|wave|walk|run|lookup|arms|scared, `expr` neutral|smile|happy|sad|tears|scared|shock|angry|sus|closed, `move` {to, dur}, `coatOn`. Plan de la ville : place + horloge en (0,0) ; rue principale x≈0 de z 20 à 95, maisons à x ±15 ; colline au nord (sommet ≈ (0, 21.3, -125)) ; forêt au-delà (z < -150).
- Même règle sonore : voix + bruitages doux, **jamais de musique**.

## 4. Format d'un beat
```json
{ "say": "Texte lu", "cap": "SOUS-TITRE *MOT-CLÉ*", "hl": "y",
  "scene": "toilet", "shot": {"x":540,"y":1090,"z":1.9}, "push": 0.05,
  "tim": {"mood":"sad","look":[0,0.5],"tears":true},
  "tags": [{"k":"libellé","v":"valeur","c":"p","at":[x,y],"to":[x,y],"delay":0.12}],
  "sfx": ["thud", ["ding", 0.5]], "cut": true, "flash": true, "shake": 1,
  "rewind": false, "tint": "#ff7a3c", "mystery": {"x":900,"y":1330,"s":0.6,"z":-350},
  "min": 0.6, "hold": 0, "chip": "TEXTE DU BANDEAU" }
```
- Monde = 1080×1920. `shot` = centre (x,y) + zoom z (≥1). `push` = zoom lent. Le cadre reste dans le décor.
- `tags.at` = coin haut-gauche **à l'écran** ; `to` = point visé **dans le monde** (ou écran si `"ui": true`).
- Scènes : `toilet` ; `hallway` (`crowd`: laugh|whisper|insult + `words`, `kylian`, `act`: shove|laugh, `coach`: "hood" | {objet}) ; `gym` (`act`: hit|laugh, `kylian`, `crowd`, `mats`, `hero` = silhouette mystère orange, `tim: false`) ; `classroom` (`ines`, `crowd`) ; `cantine` (`lady` + `bubble`, sinon Tim à table) ; `bedroom` (`zzz`, `wallTorn`) ; `trash` ; `notebook` (`torn`, `closed`).
- Écrans (`"ui"`) : `chat` (title, sub, initial, avatarColor, msgs[{name,text,me,color,seen}], animateFrom, input{text,mode}), `stat`, `bar` (label, from, to, mood — posé sur la chambre), `choice` (cards[{title,sub,color,at,icon}]), `end`.
- Personnages (3D) : `who` = tim | kylian | ines | mom | coach | mystery | lady | kid, ou surcharges (skin, hair, hairStyle mop|fade|short|bun|long, top, pants, cap, glasses, beard, hairnet, apron, whistle, build "fort"). Humeurs : neutral, sad, verysad, happy, soft, shock, smirk, laugh, eat, hurt, determined, sus. Poses : stand, sit, floor. `hands: {L:[x,y], R:[x,y]}` (IK), `prop`: sandwich|phone|tray, `glassesAskew`, `tilt`, `z` (profondeur, négatif = derrière). Les foules restent des silhouettes 2D. `"flat2d": true` sur l'histoire = tout en 2D (plus rapide).
- **Aucune musique (contenu halal)** : jamais d'instrument, de mélodie ni de nasheed. **Aucun fond sonore par défaut** (les ambiances bruitées ont été jugées « grésillantes »). Bruitages doux : pop (auto sur étiquettes), ding, thud/boing, heart. Éviter whoosh et rip.

Nouveau lieu : ajouter `SCENES.nom = (b, lt) => '…svg…'` dans `engine.js` en appelant `P(spec, lt)` pour chaque personnage 3D (tout ce qui est dessiné après le dernier `P` passe devant les personnages), et un éclairage dans `LIGHT` d'`engine3d.js`.

## 5. Produire
```bash
S=histoire.json; O=out/ep1
python3 scripts/tts.py $S $O                       # voix + timeline (affiche la durée)
python3 scripts/render.py $S $O/timeline.json $O --stills 1,12,30   # contrôler 8-15 images AVANT le rendu complet
python3 scripts/render.py $S $O/timeline.json $O   # 3D : ~0,4 s par image ≈ 15 min pour 75 s -> lancer en arrière-plan
python3 scripts/mix.py $S $O                       # voix + bruitages (sans musique) -> $O/video_finale.mp4
```
- Contrôler : étiquettes hors cadre, trait qui traverse un visage, sous-titre qui cache une bulle, bouche/yeux masqués.
- Changer un passage : `render.py … --beats 10-14` puis `mix.py`. Si un `say` change, relancer `tts.py` (les durées bougent → rendu complet).
- Livrer le MP4 avec SendUserFile, puis proposer la suite selon le choix gagnant.
