# Bible de la série « Timothée »

Compte TikTok : **timothe.lharcel** (Windsor.ai : « Timothée L'Harcelé »). Créateur : Marwane.
Deux épisodes par jour : **9 h** et **20 h** (heure de Paris). Durée **1 min à 1 min 15**.

## Règles absolues
- **Aucune musique** (contenu halal) : pas d'instrument, de mélodie ni de nasheed. Voix + bruitages doux seulement, aucun fond sonore.
- Personnages en **3D** (moteur `moteur/`), voix Tom réglée (`voice` du JSON d'exemple).
- **Feinte dès les 3 premières secondes** + un mystère qui court jusqu'à la fin + une révélation ou un rebondissement dans le dernier quart + fin sur un vote à deux cartes (« commente »).
- Humour pince-sans-rire ; les harceleurs peuvent être durs, mais on se moque d'eux ou de la situation, jamais de la souffrance de Timothée. Pas d'insultes racistes/homophobes, pas d'appel au suicide.
- Transformation = devenir fort, endurant, confiant. **Jamais** de régime, calories, jeûne ou pesée chiffrée (Timothée a 14 ans). « Manger mieux » si voté = vrais repas au lieu de grignoter, sans chiffres.
- Carte finale **3018** (harcèlement, gratuit, anonyme, confidentiel, 7j/7 9h–23h) à chaque épisode.

## Personnages
- **Timothée** (`who: tim`, corpulent), 14 ans, 4e B, gentil, dessine des dragons, rêve de créer des jeux vidéo. Surnom imposé : « Tim-boule ».
- **Kylian** (`who: kylian`), le caïd, casquette rouge, 1m80, « cerveau : en cours de chargement », moyenne 6,2/20.
- **Coach Malik** (`who: coach`), nouveau prof de sport, barbe, sifflet. Était « le mec en capuche » (`who: mystery`) de l'épisode 1. Propose d'entraîner Timothée.
- **Inès** (`who: ines`), 2e rang, a tout vu. Ép. 3 : c'est bien elle le « numéro inconnu » et la coureuse à capuche orange (`runner` dans la scène `street`, puis `ines` avec `top` orange) ; elle court tous les matins à 6 h. Elle « sait un truc sur Kylian » (à révéler).
- **La dame de la cantine** (`who: lady`), un seul mot : « Suivant ! ».
- **Maman** (chat « Maman ❤️ »), Timothée lui répond toujours « ça va ».

## Fils rouges
- Teaser de saison : « Dans 30 jours, quelqu'un met Kylian au tapis » — au tapis de sport, en combat réglo devant la classe (jamais une vengeance violente). Compte à rebours : épisode 1 = J-30, chaque jour -1.
- Jauge **CONFIANCE** (et **FORCE** une fois l'entraînement commencé) qui monte un peu à chaque épisode (valeurs dans `etat.json`).
- Garder 1 élément louche / mystère par épisode, révélé dans l'épisode ou le suivant.
- Mystère résolu (ép. 3) : le **numéro inconnu** = Inès (capuche orange, même orange que l'avatar du numéro).
- Mystère en cours (ép. 3) : Inès « sait un truc sur Kylian ». À révéler à l'ép. 4 ou 5 (pistes douces : Kylian redouble et a peur que ça se sache, Kylian a lui-même été moqué en primaire, Kylian ne sait pas nager… — rien de violent ni d'humiliant sur une vraie souffrance).
- Kylian ne tient pas 3 mètres en courant (ép. 3, il rate le bus) : running gag possible.
- Scène `street` (rue à l'aube, ép. 3) : `sky` night|dawn, `run` (décor qui défile + pose 3D `run`), `speedlines`, `sweat`, `pigeon` {x,y,s,dx}, `oldman` (papi + chien), `runner` (capuche orange), `ines`, `kylian` {run}, `bus`, `clock`.
- Entraînement : lundi 17 h au gymnase vide avec Coach Malik, gants prêtés qui « sentent le vieux fromage », sac de frappe rouge (`bag`, `gloves`, `punch`, `bagHit`, `coach` dans la scène `gym`).

## Historique (à compléter à chaque épisode)
- **Ép. 1 — Tim-boule** (3 déc. 20 h) : flash-forward Kylian au tapis ; Timothée mange aux toilettes, ballon dans le visage, groupe « 4e B (sans Tim) », casiers, cantine (« Suivant ! »), mec en capuche → Coach Malik. Vote : **muscu ou boxe**.
- **Ép. 2 — Jour 1 : Les gants qui sentent le fromage** (3 déc. 20 h 45) : feinte « 1er coup de poing » → le sac ne bouge pas, Timothée si ; vote ép. 1 : **boxe** (par défaut, 0 commentaire remonté) ; gants « fromage 97 % », règle 1 du coach (« son visage a déjà arrêté un ballon »), 10 coups = record ; Kylian lit l'emploi du temps à l'envers, se moque des gants ; Tim compte J-29 ; numéro inconnu « je t'ai vu au gymnase » → 2e rang → Inès détourne les yeux. Jauge FORCE 0 → 7. Vote : **courir à 6 h ou muscu**.
- **Ép. 3 — Jour 2 : Doublé par un pigeon** (4 déc. 9 h) : feinte « 6 h, quelqu'un le suit dans le noir » → un pigeon ; vote ép. 2 : **courir** (par défaut, 0 commentaire remonté par Windsor) ; réveil 5 h 59, le lit « fait une offre », poumons « en grève », doublé par un pigeon puis par un papi de 81 ans et son chien ; capuche orange au bout de la rue ; Kylian rate le bus et abandonne après 3 mètres ; Tim : « moi 1 km, toi 3 m » ; numéro inconnu « bien couru ce matin » → la capuche l'attend : **Inès** — « je sais un truc sur Kylian ». Jauge CONFIANCE 22 → 30. Vote : **le coach (muscu) ou Inès (courir à 6 h)**. J-28.
