// Stedy · le mannequin 3D des démos. Ce dossier part dans un fichier à part, chargé à la première séance (js/demo3d.ts).
import { scene, MAT } from './homme.js';
import { EX } from './mouv/tous.js';
import corps from './homme.bin?url';
import normal from './h-normal.webp?url';
import trait from './h-trait.webp?url';
import muscles from './h-muscles.png?url';
export { EX, MAT };
export const ouvrir = (cv) => scene(cv, EX, { fichiers: { corps, normal, trait, muscles } });
