// les 322 exercices et les 44 mouvements d'échauffement et de mobilité
import{caler}from'../cale.js';
import{EX as pecs}from'./pecs.js';import{EX as epaules}from'./epaules.js';import{EX as dos}from'./dos.js';import{EX as abdos}from'./abdos.js';import{EX as jambes}from'./jambes.js';import{EX as fessiers}from'./fessiers.js';import{EX as echauf}from'./echauf.js';import{EX as etire}from'./etire.js';
const TOUT={...pecs,...epaules,...dos,...abdos,...jambes,...fessiers,...echauf,...etire};
// couché sur un banc : la tête repose sur le dossier
for(const n of Object.keys(TOUT))if(/^(Développé (couché|incliné|décliné|haltères prise neutre|serré haltères)|Écarté (incliné )?haltères|Barre au front|Pullover haltère)/.test(n)&&!/machine$|élastique/.test(n)||/Smith/.test(n)&&/^Développé (couché|incliné)/.test(n)){const e=TOUT[n],at=e.at;TOUT[n]={...e,at:t=>({...at(t),banc:1})}}
export const EX=caler(TOUT);
