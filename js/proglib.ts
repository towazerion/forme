import { openTrain } from './train.ts';
import { plusTag, plusCount, plusGroup } from './plusui.ts';
import { restT } from './cardio.ts';
import { inSess } from './pace.ts';
import { pl, tr } from './i18n.ts';
import { $, JOINT, S, UI, capacityOf, catalogOf, equipSet, equipTxt, esc, fits, groupOf, lvOf, muscleBadge, norm, placeOf, save, setPerWeek, glue } from './core.ts';
import { LEVELS, altFor, profileOf, tplMinutes } from './plan.ts';
import { plusAsk, plusOn } from './plus.ts';
import { render } from './render.ts';
import { acceptTemplate, undoAccept } from './social.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* Stedy · proglib.ts (v0.10.207) : programmes tout prêts.
   Des trames classiques, écrites pour l'app (pas la méthode d'un auteur). On les parcourt, on voit chaque séance, puis on en fait
   son programme ou on ajoute seulement les séances. Même chemin qu'un programme reçu par lien (js/social.ts › acceptTemplate) :
   rien n'est supprimé, « Annuler » remet tout comme avant.
   Avant l'aperçu, le programme est adapté : matériel, niveau et articulations (plan.ts › altFor).
   Volumes et fourchettes : 2 à 4 séries, chaque muscle au moins 2 fois par semaine quand c'est possible
   (ACSM, position stand 2009 ; Schoenfeld et al., Sports Med 2016). */

export interface Prog { id: string; name: string; sub: string; who: string; place: 'gym' | 'home' | 'bw'; lv: 'new' | 'mid' | 'adv'; days: number; s: [string, string[]][] }
// une ligne : « exercice | séries × min-max / repos »
export const PROGS: Prog[] = [
  { id: 'mach3', name: 'Débuter sur machines', sub: 'corps entier, gestes guidés', who: 'Tu commences la muscu, ou tu reprends : des machines simples, tout le corps à chaque séance.', place: 'gym', lv: 'new', days: 3, s: [
    ['Corps entier A', ['Presse à cuisses|3×10-15/90', 'Chest press|3×8-12/90', 'Tirage vertical|3×8-12/90', 'Leg curl|2×10-15/75', 'Élévations latérales machine|2×12-15/60', 'Planche (secondes)|2×20-40/60']],
    ['Corps entier B', ['Rowing machine appui pectoral|3×8-12/90', 'Développé épaules machine|3×8-12/90', 'Leg extension|3×10-15/75', 'Hip thrust machine|3×8-12/90', 'Curl biceps machine|2×10-15/60', 'Extension triceps machine|2×10-15/60']],
  ] },
  { id: 'soft2', name: 'Reprise en douceur', sub: '2 séances, équilibre compris', who: 'Après une longue pause, ou passé 60 ans : charges modérées, repos longs, un exercice d\'équilibre à chaque fois.', place: 'gym', lv: 'new', days: 2, s: [
    ['Reprise A', ['Presse à cuisses|2×10-15/120', 'Chest press|2×10-15/120', 'Rowing machine appui pectoral|2×10-15/120', 'Équilibre sur une jambe (secondes par jambe)|2×15-30/60', 'Mollets debout machine|2×12-15/90', 'Pallof press poulie|2×10-12/60']],
    ['Reprise B', ['Squat sur chaise (assis-debout)|2×10-15/120', 'Tirage vertical|2×10-15/120', 'Développé épaules machine|2×10-15/120', 'Marche talon-pointe (pas)|2×10-20/60', 'Leg curl assis|2×10-15/90', 'Bird dog|2×8-12/60']],
  ] },
  { id: 'exp3', name: '30 minutes chrono', sub: 'peu de temps, l\'essentiel', who: 'Trois séances courtes de gros mouvements, avec peu de repos.', place: 'gym', lv: 'mid', days: 3, s: [
    ['Express A', ['Goblet squat|3×8-12/75', 'Développé couché haltères|3×8-12/75', 'Rowing haltère un bras|3×8-12/60', 'Planche (secondes)|2×30-60/45']],
    ['Express B', ['Soulevé de terre roumain haltères|3×8-12/75', 'Développé militaire haltères|3×8-12/75', 'Tirage vertical|3×8-12/75', 'Crunch poulie|2×10-15/45']],
    ['Express C', ['Presse à cuisses|3×10-15/75', 'Développé incliné haltères|3×8-12/75', 'Rowing assis|3×8-12/75', 'Hip thrust machine|2×10-15/60']],
  ] },
  { id: 'base3', name: 'Force de base', sub: 'peu d\'exercices, lourds', who: 'Tu connais déjà les barres et tu veux monter tes charges. Deux séances en alternance, repos longs.', place: 'gym', lv: 'mid', days: 3, s: [
    ['Force A', ['Squat barre|4×4-6/180', 'Développé couché barre|4×4-6/180', 'Rowing barre buste penché|4×6-8/150', 'Planche (secondes)|3×30-60/60']],
    ['Force B', ['Soulevé de terre|3×4-6/180', 'Développé militaire barre|4×4-6/180', 'Tractions|4×4-8/150', 'Relevés de genoux suspendu|3×8-15/60']],
  ] },
  { id: 'ul4', name: 'Haut / Bas', sub: 'chaque muscle 2 fois par semaine', who: 'Le classique à 4 séances : assez de volume pour prendre du muscle, assez de repos pour récupérer.', place: 'gym', lv: 'mid', days: 4, s: [
    ['Haut A', ['Développé couché barre|4×6-8/150', 'Rowing barre buste penché|4×6-10/120', 'Développé militaire haltères|3×8-12/90', 'Tirage vertical|3×8-12/90', 'Curl biceps haltère|3×8-12/60', 'Extension triceps poulie|3×10-15/60']],
    ['Bas A', ['Squat barre|4×6-8/150', 'Soulevé de terre roumain barre|3×8-10/120', 'Leg extension|3×10-15/75', 'Leg curl|3×10-15/75', 'Mollets debout machine|4×10-15/60', 'Crunch poulie|3×10-15/60']],
    ['Haut B', ['Développé incliné haltères|4×8-12/120', 'Tractions|4×5-10/120', 'Rowing assis|3×8-12/90', 'Élévations latérales haltères|4×12-15/60', 'Curl marteau|3×8-12/60', 'Extension triceps poulie nuque|3×10-15/60']],
    ['Bas B', ['Presse à cuisses|4×8-12/120', 'Hip thrust barre|4×8-12/120', 'Fentes bulgares|3×8-12/90', 'Leg curl assis|3×10-15/75', 'Mollets assis|4×12-20/60', 'Relevés de jambes|3×8-15/60']],
  ] },
  { id: 'ppl3', name: 'Push / Pull / Legs', sub: 'pousser, tirer, jambes', who: 'Une famille de muscles par séance. À faire une fois par semaine, ou deux tours si tu as 6 jours ; avec 3 jours, un corps entier travaille chaque muscle plus souvent.', place: 'gym', lv: 'mid', days: 3, s: [
    ['Push', ['Développé couché barre|4×6-10/150', 'Développé incliné haltères|3×8-12/120', 'Développé épaules machine|3×8-12/90', 'Élévations latérales poulie|4×12-20/60', 'Extension triceps poulie|3×10-15/60', 'Extension triceps poulie nuque|2×10-15/60']],
    ['Pull', ['Tractions|4×5-10/150', 'Rowing machine appui pectoral|4×8-12/120', 'Tirage vertical prise neutre|3×8-12/90', 'Face pull|3×12-20/60', 'Curl barre EZ|3×8-12/60', 'Curl marteau|2×10-12/60']],
    ['Legs', ['Squat barre|4×6-10/150', 'Soulevé de terre roumain barre|4×8-10/120', 'Presse à cuisses|3×10-15/120', 'Leg curl|3×10-15/75', 'Mollets debout machine|4×10-15/60', 'Crunch poulie|3×10-15/60']],
  ] },
  { id: 'glute3', name: 'Fessiers et jambes', sub: '2 séances bas, 1 séance haut', who: 'La priorité au bas du corps, avec une séance du haut pour ne rien négliger.', place: 'gym', lv: 'mid', days: 3, s: [
    ['Fessiers lourds', ['Hip thrust barre|4×6-10/150', 'Soulevé de terre roumain haltères|3×8-12/120', 'Fentes bulgares|3×8-12/90', 'Abduction à la poulie|3×12-20/60', 'Mollets debout machine|3×12-15/60']],
    ['Haut du corps', ['Développé incliné haltères|3×8-12/90', 'Tirage vertical|3×8-12/90', 'Rowing assis|3×8-12/90', 'Élévations latérales haltères|3×12-15/60', 'Planche (secondes)|3×30-60/60']],
    ['Jambes et fessiers', ['Presse à cuisses|4×8-12/120', 'Pull-through à la poulie|3×10-15/90', 'Step-up haltères|3×8-12/90', 'Kickback poulie|3×12-15/60', 'Abducteurs machine|3×15-20/60', 'Leg curl assis|3×10-15/75']],
  ] },
  { id: 'arms4', name: 'Haut du corps en priorité', sub: 'épaules, bras et dos', who: 'Trois séances pour le haut, une complète pour les jambes.', place: 'gym', lv: 'mid', days: 4, s: [
    ['Pecs et triceps', ['Développé couché haltères|4×8-12/120', 'Développé incliné machine|3×8-12/90', 'Écarté poulie basse|3×10-15/75', 'Développé couché prise serrée|3×6-10/120', 'Extension triceps poulie à la corde|3×10-15/60']],
    ['Jambes', ['Squat barre|4×6-10/150', 'Soulevé de terre roumain barre|3×8-10/120', 'Leg extension|3×10-15/75', 'Leg curl assis|3×10-15/75', 'Mollets debout machine|4×10-15/60']],
    ['Dos et biceps', ['Tractions|4×5-10/150', 'Rowing haltère un bras|3×8-12/90', 'Tirage prise serrée|3×8-12/90', 'Curl incliné haltères|3×8-12/75', 'Curl poulie|3×10-15/60']],
    ['Épaules et bras', ['Développé militaire haltères|4×8-12/120', 'Élévations latérales poulie|4×12-20/60', 'Oiseau machine|3×12-20/60', 'Curl pupitre barre EZ|3×8-12/75', 'Barre au front (EZ)|3×8-12/75']],
  ] },
  { id: 'pb4', name: 'Force et muscle', sub: 'du lourd, puis du volume', who: 'Un gros mouvement lourd en premier, puis des séries plus longues. Pour qui s\'entraîne depuis plus de 2 ans.', place: 'gym', lv: 'adv', days: 4, s: [
    ['Squat', ['Squat barre|5×3-5/180', 'Presse à cuisses|3×8-12/120', 'Leg curl|4×8-12/75', 'Mollets debout machine|4×10-15/60', 'Roulette abdominale|3×6-12/75']],
    ['Développé couché', ['Développé couché barre|5×3-5/180', 'Développé incliné haltères|4×8-12/120', 'Rowing machine appui pectoral|4×8-12/90', 'Élévations latérales haltères|4×12-15/60', 'Extension triceps poulie|3×10-15/60']],
    ['Soulevé de terre', ['Soulevé de terre|4×3-5/180', 'Fentes bulgares|3×8-12/90', 'Tirage vertical prise neutre|4×8-12/90', 'Extensions lombaires (banc à 45°)|3×10-15/75', 'Curl marteau|3×8-12/60']],
    ['Développé militaire', ['Développé militaire barre|5×3-5/180', 'Tractions|4×5-10/120', 'Dips|3×6-12/90', 'Face pull|3×12-20/60', 'Curl barre droite|3×8-12/60']],
  ] },
  { id: 'ppl6', name: 'Push / Pull / Legs, 6 jours', sub: 'gros volume, chaque séance 2 fois', who: 'Six séances par semaine : réservé à qui récupère bien et dort assez.', place: 'gym', lv: 'adv', days: 6, s: [
    ['Push A', ['Développé couché barre|4×5-8/150', 'Développé militaire haltères|3×8-12/120', 'Écarté poulie vis-à-vis|3×10-15/75', 'Élévations latérales poulie|4×12-20/60', 'Extension triceps poulie|4×10-15/60']],
    ['Pull A', ['Rowing barre buste penché|4×6-10/150', 'Tirage vertical|3×8-12/90', 'Rowing poulie basse un bras|3×10-12/75', 'Oiseau machine|3×12-20/60', 'Curl barre EZ|4×8-12/75']],
    ['Legs A', ['Squat barre|4×5-8/180', 'Leg extension|3×10-15/75', 'Leg curl|4×8-12/75', 'Mollets debout machine|4×10-15/60', 'Crunch poulie|3×10-15/60']],
    ['Push B', ['Développé incliné haltères|4×8-12/120', 'Dips|3×6-12/120', 'Développé épaules machine|3×8-12/90', 'Élévations latérales haltères|4×12-15/60', 'Extension triceps poulie nuque|3×10-15/60']],
    ['Pull B', ['Tractions|4×5-10/150', 'Rowing assis|4×8-12/90', 'Pullover poulie haute|3×10-15/75', 'Face pull|3×12-20/60', 'Curl incliné haltères|3×8-12/75']],
    ['Legs B', ['Soulevé de terre roumain barre|4×6-10/150', 'Presse à cuisses|4×10-15/120', 'Hip thrust barre|3×8-12/120', 'Fentes marchées haltères|3×8-12/90', 'Mollets assis|4×12-20/60']],
  ] },
  { id: 'ulp5', name: 'Haut / Bas et Push / Pull / Legs', sub: 'du lourd et du volume', who: 'Deux séances lourdes d\'abord, puis trois avec plus de répétitions. Pour qui s\'entraîne depuis plus de 2 ans et peut venir 5 fois.', place: 'gym', lv: 'adv', days: 5, s: [
    ['Haut lourd', ['Développé couché barre|4×4-6/180', 'Rowing barre buste penché|4×6-8/150', 'Développé militaire haltères|3×6-10/120', 'Tirage vertical prise neutre|3×8-12/90', 'Curl barre EZ|3×8-12/60', 'Extension triceps poulie|3×10-15/60']],
    ['Bas lourd', ['Squat barre|4×4-6/180', 'Soulevé de terre roumain barre|3×6-8/150', 'Presse à cuisses|3×8-12/120', 'Leg curl|3×10-15/75', 'Mollets debout machine|4×10-15/60']],
    ['Push', ['Développé incliné haltères|4×8-12/120', 'Développé épaules machine|3×8-12/90', 'Écarté poulie vis-à-vis|3×10-15/75', 'Élévations latérales poulie|4×12-20/60', 'Extension triceps poulie nuque|3×10-15/60']],
    ['Pull', ['Tractions|4×5-10/150', 'Rowing machine appui pectoral|4×8-12/90', 'Pullover poulie haute|3×10-15/75', 'Face pull|3×12-20/60', 'Curl incliné haltères|3×8-12/60']],
    ['Legs', ['Hack squat machine|4×8-12/150', 'Hip thrust barre|3×8-12/120', 'Leg extension|3×10-15/75', 'Leg curl assis|4×10-15/75', 'Mollets assis|4×12-20/60', 'Crunch poulie|3×10-15/60']],
  ] },
  { id: 'db3', name: 'Haltères à la maison', sub: 'corps entier, sans banc', who: 'Une paire d\'haltères, une marche et un peu de place suffisent.', place: 'home', lv: 'new', days: 3, s: [
    ['Maison A', ['Goblet squat|3×8-12/90', 'Développé au sol haltères|3×8-12/90', 'Rowing haltères buste penché|3×8-12/90', 'Glute bridge haltère|3×10-15/75', 'Curl biceps haltère|2×8-12/60', 'Planche (secondes)|2×20-40/60']],
    ['Maison B', ['Soulevé de terre roumain haltères|3×8-12/90', 'Développé militaire haltères|3×8-12/90', 'Rowing haltère un bras|3×8-12/75', 'Step-up haltères|3×8-12/75', 'Extension triceps haltère nuque|2×10-15/60', 'Bird dog|2×8-12/45']],
    ['Maison C', ['Squat sumo haltère|3×10-15/90', 'Pompes sur les genoux|3×8-20/75', 'Rowing coudes ouverts haltères|3×10-15/75', 'Fentes arrière haltères|3×8-12/75', 'Élévations latérales haltères|3×12-15/60', 'Crunch inversé|2×10-20/45']],
  ] },
  { id: 'dbb4', name: 'Haltères et banc', sub: 'haut / bas, 4 séances', who: 'Un vrai programme de prise de muscle à la maison, avec un banc réglable.', place: 'home', lv: 'mid', days: 4, s: [
    ['Haut A', ['Développé couché haltères|4×8-12/120', 'Rowing haltère un bras|4×8-12/75', 'Développé militaire haltères|3×8-12/90', 'Pullover haltère|3×10-15/75', 'Curl incliné haltères|3×8-12/60', 'Barre au front haltères|3×10-15/60']],
    ['Bas A', ['Goblet squat|4×10-15/90', 'Soulevé de terre roumain haltères|4×8-12/90', 'Fentes bulgares|3×8-12/90', 'Hip thrust haltère|3×10-15/75', 'Mollets debout haltères|4×12-20/60', 'Planche (secondes)|3×30-60/60']],
    ['Haut B', ['Développé incliné haltères|4×8-12/120', 'Rowing haltères appui poitrine|4×8-12/90', 'Développé Arnold|3×8-12/90', 'Oiseau haltères|3×12-20/60', 'Curl marteau|3×8-12/60', 'Extension triceps haltère nuque|3×10-15/60']],
    ['Bas B', ['Squat haltères|4×8-12/90', 'Soulevé de terre roumain une jambe haltère|3×8-12/75', 'Fentes marchées haltères|3×10-12/90', 'Glute bridge haltère|3×12-15/60', 'Mollets une jambe haltère|3×10-15/60', 'Relevés de jambes allongé|3×8-20/60']],
  ] },
  { id: 'dbb5', name: 'Haltères, niveau confirmé', sub: 'avec un banc réglable', who: 'Pour qui s\'entraîne chez soi depuis plus de 2 ans : beaucoup de travail sur une jambe, pour que des haltères moyens restent difficiles.', place: 'home', lv: 'adv', days: 5, s: [
    ['Haut lourd', ['Développé couché haltères|4×6-10/150', 'Rowing haltère un bras|4×6-10/90', 'Développé militaire haltères|3×6-10/120', 'Rowing haltères buste penché|3×8-12/90', 'Curl incliné haltères|3×8-12/60', 'Barre au front haltères|3×10-15/60']],
    ['Bas lourd', ['Fentes bulgares|4×6-10/120', 'Soulevé de terre roumain haltères|4×6-10/150', 'Goblet squat talons surélevés|3×10-15/90', 'Hip thrust haltère|3×10-15/75', 'Mollets une jambe haltère|4×10-15/60']],
    ['Push', ['Développé incliné haltères|4×8-12/120', 'Développé Arnold|3×8-12/90', 'Pompes déclinées (pieds surélevés)|3×8-15/90', 'Élévations latérales haltères|4×12-15/60', 'Extension triceps au sol haltères|3×10-15/60']],
    ['Pull', ['Rowing haltères appui poitrine|4×8-12/90', 'Pullover haltère|3×10-15/75', 'Rowing coudes ouverts haltères|3×10-15/75', 'Curl marteau|3×8-12/60', 'Oiseau haltères|3×12-20/60']],
    ['Legs', ['Squat haltères|4×8-12/120', 'Soulevé de terre roumain une jambe haltère|3×8-12/75', 'Fentes marchées haltères|3×8-12/90', 'Leg curl glissé (serviette)|3×6-12/75', 'Mollets debout haltères|4×12-20/60', 'Relevés de jambes allongé|3×8-20/60']],
  ] },
  { id: 'kb3', name: 'Kettlebell', sub: 'force et souffle, corps entier', who: 'Une ou deux kettlebells, un peu d\'espace. Apprends d\'abord le soulevé de terre avant le swing.', place: 'home', lv: 'mid', days: 3, s: [
    ['Kettlebell A', ['Soulevé de terre kettlebell|4×8-15/90', 'Pompes|4×8-20/75', 'Rowing kettlebell un bras|3×8-12/75', 'Fentes arrière avec appui|3×8-12/75', 'Marche valise kettlebell (secondes)|3×20-40/75']],
    ['Kettlebell B', ['Goblet squat kettlebell|4×8-12/90', 'Swing kettlebell|4×10-20/75', 'Rowing kettlebell un bras|4×8-12/75', 'Développé kettlebell un bras|3×6-10/90', 'Planche (secondes)|3×30-60/60']],
  ] },
  { id: 'bw3', name: 'Poids du corps', sub: 'sans matériel, chez toi', who: 'Rien à acheter : le sol, une chaise et une table solide. Les variantes suivent tes progrès.', place: 'bw', lv: 'new', days: 3, s: [
    ['Corps A', ['Squat poids du corps|3×12-20/75', 'Pompes surélevées (mains sur un support)|3×8-20/75', 'Rowing inversé (sous une table ou une barre)|3×6-15/90', 'Glute bridge|3×12-20/60', 'Dead bug|2×10-15/45', 'Mollets debout (poids du corps)|2×15-25/45']],
    ['Corps B', ['Fentes arrière avec appui|3×8-12/75', 'Pompes sur les genoux|3×8-20/75', 'Tirage allongé à la serviette|3×10-15/75', 'Good morning poids du corps|3×12-20/60', 'Gainage latéral (secondes)|2×20-45/45', 'Bird dog|2×8-12/45']],
    ['Corps C', ['Step-up (poids du corps)|3×10-20/75', 'Pompes contre un mur|3×10-25/60', 'Rowing à la serviette (porte)|3×8-15/75', 'Chaise contre un mur (secondes)|3×20-60/60', 'Pont fessier une jambe|3×10-15/60', 'Planche (secondes)|2×30-60/45']],
  ] },
  { id: 'cali3', name: 'Tractions et pompes', sub: 'progresser au poids du corps', who: 'Une barre de traction et de la patience : tractions, pompes difficiles et gainage.', place: 'bw', lv: 'mid', days: 3, s: [
    ['Tirer', ['Tractions|5×3-8/150', 'Rowing inversé (sous une table ou une barre)|3×8-15/90', 'Suspension (secondes)|3×15-45/60', 'Relevés de genoux suspendu|3×8-15/60']],
    ['Pousser', ['Pompes déclinées (pieds surélevés)|4×6-15/90', 'Pompes piquées mains surélevées|4×6-15/90', 'Pompes prise serrée|3×8-15/75', 'Planche toucher d\'épaules|3×10-24/60', 'Gainage creux (secondes)|3×15-40/60']],
    ['Jambes et négatives', ['Tractions négatives|3×3-8/120', 'Squat bulgare (poids du corps)|4×8-15/90', 'Soulevé de terre roumain une jambe (poids du corps)|3×8-12/75', 'Leg curl glissé (serviette)|3×6-12/75', 'Chaise contre un mur (secondes)|3×30-60/60', 'Mollets une jambe (poids du corps)|4×12-20/45']],
  ] },
  { id: 'cali4', name: 'Tractions et pistols', sub: 'avec une barre de traction', who: 'Tu fais déjà 8 tractions et 20 pompes d\'affilée. Une barre de traction, et des variantes sur un bras ou une jambe.', place: 'bw', lv: 'adv', days: 4, s: [
    ['Haut A', ['Tractions|5×4-8/150', 'Pompes archer|4×4-10/120', 'Rowing inversé (sous une table ou une barre)|3×8-15/90', 'Pompes piquées pieds surélevés|3×5-12/120', 'Relevés de jambes|3×8-15/75']],
    ['Bas A', ['Pistol squat assisté|4×4-10/120', 'Nordic curl|3×4-8/120', 'Hip thrust une jambe|3×8-15/75', 'Mollets une jambe (poids du corps)|4×12-20/45', 'Gainage creux (secondes)|3×20-40/60']],
    ['Haut B', ['Tractions prise neutre|4×4-10/150', 'Pompes piquées|4×6-15/120', 'Tractions prise large|3×4-10/120', 'Pompes diamant|3×6-15/90', 'Planche latérale dynamique|3×8-15/60']],
    ['Bas B', ['Squat bulgare (poids du corps)|4×8-15/90', 'Leg curl glissé (serviette)|4×6-12/75', 'Fentes sautées|3×6-16/90', 'Pont fessier une jambe|3×10-15/60', 'Mollets une jambe (poids du corps)|4×12-20/45', 'Relevés de genoux suspendu|3×8-15/60']],
  ] },
  { id: 'bwx3', name: 'Sans matériel, niveau confirmé', sub: 'corps entier, variantes dures', who: 'Les pompes et les squats classiques sont devenus faciles : ici, place aux variantes dures, souvent sur un bras ou une jambe. Il te faut une table solide, une chaise, une porte et une serviette.', place: 'bw', lv: 'adv', days: 3, s: [
    ['Corps A', ['Pompes archer|4×4-10/120', 'Rowing inversé (sous une table ou une barre)|4×8-15/90', 'Pistol squat assisté|4×4-10/120', 'Leg curl glissé (serviette)|3×6-12/75', 'Gainage creux (secondes)|3×20-40/60']],
    ['Corps B', ['Pompes piquées pieds surélevés|4×5-12/120', 'Tirage allongé à la serviette|4×10-15/75', 'Squat bulgare (poids du corps)|4×8-15/90', 'Nordic curl|3×4-8/120', 'Planche latérale dynamique|3×8-15/60']],
    ['Corps C', ['Pompes diamant|4×6-15/90', 'Rowing à la serviette (porte)|4×8-15/75', 'Fentes sautées|3×6-16/90', 'Hip thrust une jambe|3×8-15/75', 'Mollets une jambe (poids du corps)|4×12-20/45', 'V-ups|3×6-15/60']],
  ] },
];
const parse = (l: string) => { const m = /^(.+)\|(\d+)×(\d+)-(\d+)\/(\d+)$/.exec(l)!; return { name: m[1], sets: +m[2], min: +m[3], max: +m[4], rest: +m[5] }; };
/** Le programme adapté à la personne : { tpls, n: exercices changés, off: retirés faute d'équivalent }. */
export function fitProg(P: Prog, p = profileOf()) {
  const allow = equipSet(p), { cap, gentle, kid, young, senior } = capacityOf(p), careful = gentle || p.level === 'new' || (p.age || 0) >= 55;
  let n = 0, off = 0;
  const tpls = P.s.map(([name, lines]) => {
    const taken = new Set<string>(lines.map((l) => norm(parse(l).name))), ex = [];
    for (const x of lines.map(parse)) {
      const c = catalogOf(x.name);
      if (!c) continue;
      const row = [c.name, 0, 0, 0, 0, c.equip, c.pattern];
      if (!fits(allow, c.name, c.equip) || lvOf(row) > cap + (gentle || kid ? 0 : 1) || (gentle && JOINT.has(c.name))) {
        const alt = altFor(c.g, c.pattern, allow, taken);
        if (!alt || (gentle && JOINT.has(alt))) { off++; continue; }
        taken.add(norm(alt)); n++;
        const a = catalogOf(alt);
        // un exercice en secondes ou au poids du corps garde sa propre fourchette (v0.10.384 : entre deux exercices au poids du corps aussi, sinon un pistol squat devenait « squat, 4 à 10 reps »)
        ex.push(a.bw || a.bw !== c.bw || /\((secondes|pas)/.test(alt + x.name) ? { ...x, name: alt, min: a.min, max: a.max } : { ...x, name: alt });
        continue;
      }
      ex.push(x);
    }
    // moins de 18 ans : pas de séries courtes et lourdes (même règle que plan.ts › planExercise)
    // v0.10.211 : débutant, 55 ans et plus, articulations à ménager ou 16-17 ans confirmé : jamais sous 6 reps avec une charge ; 3 séries au plus avant 16 ans et dès 65 ans
    const lo = kid ? 10 : young && p.level !== 'adv' ? 8 : careful || young ? 6 : 0;
    return { name, ex: ex.map((x) => ({ ...x, ...(lo && x.min < lo && !catalogOf(x.name)?.bw ? { min: lo, max: Math.max(lo + (lo > 6 ? 4 : 2), x.max) } : {}), ...(kid || senior ? { sets: Math.min(3, x.sets) } : {}) })) };
  });
  return { program: true, tpls, n, off };
}
/** Programmes à éviter à cet âge (avant 16 ans, dès 65 ans) : ceux pour confirmés, très lourds, à gros volume ou aux variantes dures. */
export const progOk = (P: Prog, p = profileOf()) => { const { kid, senior } = capacityOf(p); return !(P.lv === 'adv' && (kid || senior)); };
/** Combien de programmes cette personne voit, tous lieux confondus (l'offre Stedy+ dit ce nombre). */
export const progN = () => PROGS.filter((P) => progOk(P)).length;
const place = () => UI.plPlace || placeOf(profileOf());
/** v0.10.315 · Programmes gratuits : un par lieu (salle, maison, sans matériel), en plus du programme sur mesure. Les autres se lisent en entier et se prennent avec Stedy+. */
export const PROG_FREE = ['mach3', 'db3', 'bw3'];
export const progFree = (id: string) => PROG_FREE.includes(id);
export const progMin = (P: Prog) => { const m = P.s.map(([, l]) => tplMinutes(l.map(parse))); return Math.round(m.reduce((a, b) => a + b, 0) / m.length / 5) * 5; };
const daysTxt = (n) => tr('{n} séances / sem.', { n });

export function openProgs() {
  const cur = place(), rank = { new: 0, mid: 1, adv: 2 }, me = rank[profileOf().level] ?? 0;
  const list = PROGS.filter((P) => P.place === cur && progOk(P)).sort((a, b) => (plusOn() ? 0 : +progFree(b.id) - +progFree(a.id)) || Math.abs(rank[a.lv] - me) - Math.abs(rank[b.lv] - me));
  const row = (P: Prog) => `<button class="food-row pl-row" data-action="pl-open" data-id="${P.id}"><span class="grow"><b>${tr(P.name)}</b><br><span class="small muted">${tr(P.sub)}</span><br><span class="small muted">${daysTxt(P.days)} · ~${progMin(P)} min · ${tr(LEVELS[P.lv].name)}</span></span>${ic('chevR', 'chev')}</button>`, own = plusOn() ? list : list.filter((P) => progFree(P.id)), more = list.filter((P) => !own.includes(P));
  $('#sheet-title').textContent = tr('Programmes tout prêts');
  $('#sheet-body').innerHTML = `${plusCount(PROGS.filter((P) => progOk(P) && progFree(P.id)).length, progN())}<div class="seg mini portion-mode pl-seg" role="radiogroup" aria-label="${tr('Où t\'entraînes-tu ?')}">${[['gym', 'Salle'], ['home', 'Maison'], ['bw', 'Poids du corps']].map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" role="radio" aria-checked="${cur === k}" data-action="pl-place" data-v="${k}">${tr(l)}</button>`).join('')}</div>
    ${own.map(row).join('')}${more.length ? plusGroup() + more.map(row).join('') : ''}`;
  showSheet();
}
export function openProg(id: string) {
  const P = PROGS.find((x) => x.id === id); if (!P) return;
  const F = fitProg(P);
  UI.incomingTpl = null;
  $('#sheet-title').textContent = tr(P.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${daysTxt(P.days)} · ~${progMin(P)} min · ${tr(LEVELS[P.lv].name)}</p>
    <p class="pl-who">${tr(P.who)}</p>
    ${P.lv === 'adv' && profileOf().level === 'new' ? `<div class="hint with-ic">${ic('info')}<span>${tr('Prévu pour plus de 2 ans d\'entraînement. Pour commencer, prends plutôt un programme « Débutant ».')}</span></div>` : ''}${P.id === 'cali4' && !/[gt]/.test(equipSet(profileOf())) ? `<div class="hint with-ic">${ic('info')}<span>${tr('Il faut une barre de traction. Si tu en as une, ajoute-la à ton matériel dans Profil.')}</span></div>` : ''}
    ${F.n || F.off ? `<div class="hint with-ic">${ic('info')}<span>${F.n ? tr(pl(F.n) ? '{n} exercices changés pour ton matériel et ton niveau.' : '{n} exercice changé pour ton matériel et ton niveau.', { n: F.n }) : ''}${F.off ? ` ${tr(pl(F.off) ? '{n} retirés, sans équivalent chez toi.' : '{n} retiré, sans équivalent chez toi.', { n: F.off })}` : ''}</span></div>` : ''}
    ${F.tpls.filter((t) => t.ex.length).map((t) => `<details class="faq pl-s"><summary><span class="grow"><b>${esc(tr(t.name))}</b><small>${tr(pl(t.ex.length) ? '{n} exercices' : '{n} exercice', { n: t.ex.length })}</small></span><span class="mrow">${[...new Set<any>(t.ex.map((x) => groupOf(x.name)))].slice(0, 5).map((g) => muscleBadge(g, 22)).join('')}</span>${ic('chevR', 'chev')}</summary>
      <ul class="tpl-in-list">${t.ex.map((x) => `<li><b>${esc(tr(x.name))}</b><span class="small muted">${glue(`${x.sets} × ${x.min}–${x.max}${/\(secondes/.test(x.name) ? ' s' : ''} · ${equipTxt(catalogOf(x.name)?.equip)} · ${restT(x.rest)}`)}</span></li>`).join('')}</ul></details>`).join('')}
    <p class="small muted" style="margin:12px 0 14px">${tr('Tes charges connues sont reprises. Tes séances actuelles restent dans la liste.')}</p>
    <button class="primary block big" data-action="pl-take" data-id="${P.id}">${tr('En faire mon programme')}${progFree(P.id) ? '' : plusTag('on-btn')}</button>
    <button class="tinted block" data-action="pl-take" data-id="${P.id}" data-add="1" style="margin-top:8px">${tr('Juste ajouter les séances')}${progFree(P.id) ? '' : plusTag()}</button>
    <button class="plain block" data-action="pl-list" style="margin-top:6px">${tr('Voir les autres programmes')}</button>`;
  showSheet();
}
/** Applique : comme un programme reçu, et l'objectif de la semaine suit le rythme du programme. « Annuler » remet tout. */
export function takeProg(id: string, addOnly = false) {
  const P = PROGS.find((x) => x.id === id); if (!P) return null;
  const F = fitProg(P), prev = { n: S.settings.perWeek, log: JSON.stringify(S.settings.perWeekLog || null) };
  const cardio = S.templates.filter((t) => t.rotation && t.cardio).length;
  const t: any = acceptTemplate({ program: true, tpls: F.tpls.filter((x) => x.ex.length) }, !addOnly);
  if (!t) return null;
  if (!addOnly) { setPerWeek(Math.min(7, P.days + cardio)); save(); }
  return { t, undo: () => {
    undoAccept(t);
    if (!addOnly) { S.settings.perWeek = prev.n; const l = JSON.parse(prev.log); if (l) S.settings.perWeekLog = l; else delete S.settings.perWeekLog; save(); }
  } };
}
/** v0.10.278 · Séances de l'ancien programme encore là, si on peut y revenir. */
export const oldProg = () => { const P = S.settings.prevProg; if (!P) return []; const L = S.templates.filter((t) => P.ids.includes(t.id) && t.exercises?.length); return L.length && L.some((t) => !t.rotation) ? L : []; };
/** Échange le programme en cours et l'ancien ; rend de quoi annuler. */
export function swapProg() {
  const L = oldProg(); if (!L.length) return null;
  const was = JSON.stringify([S.settings.prevProg, S.settings.perWeek, S.settings.perWeekLog || null, S.templates.map((t) => [t.id, !!t.rotation])]), n = S.settings.prevProg.n, cur = S.templates.filter((t) => t.rotation && !t.cardio && !t.emergency), ids = new Set(L.map((t) => t.id));
  S.settings.prevProg = { ids: cur.map((t) => t.id), n: S.settings.perWeek || 3 };
  for (const t of S.templates) if (!t.cardio && !t.emergency) t.rotation = ids.has(t.id);
  setPerWeek(n || S.settings.perWeek); save();
  return () => { const [p, w, l, R] = JSON.parse(was); S.settings.prevProg = p; S.settings.perWeek = w; if (l) S.settings.perWeekLog = l; else delete S.settings.perWeekLog; const M = new Map<string, boolean>(R); for (const t of S.templates) if (M.has(t.id)) t.rotation = M.get(t.id); save(); };
}
export const ACTIONS_PROG: Record<string, (el: any) => any> = {
  'prog-back': () => { const undo = swapProg(); if (!undo) return; buzz(16); render(); toast(tr('Ton ancien programme est de retour'), () => { undo(); if (!inSess()) render(); }); },
  'pl-list': () => openProgs(),
  'pl-place': (el) => { UI.plPlace = el.dataset.v; buzz(6); openProgs(); },
  'pl-open': (el) => openProg(el.dataset.id),
  'pl-take': (el) => {
    if (!progFree(el.dataset.id) && !plusOn()) return plusAsk('programs', () => ACTIONS_PROG['pl-take'](el));
    const add = el.dataset.add === '1', r = takeProg(el.dataset.id, add);
    if (!r) return;
    closeSheet(); buzz(20);
    if (!inSess() && UI.tab === 'train') { UI.trPart = 0; render(true); }   // v0.10.336 : le programme est déjà là
    else if (!inSess()) openTrain(0);
    toast(add ? tr('{n} séances ajoutées dans « Autres séances »', { n: r.t.all.length }) : tr('Nouveau programme, {n} séances par semaine', { n: S.settings.perWeek }), () => { r.undo(); if (!inSess()) render(); });
  },
};
