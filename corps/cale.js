// petits rehaussements du corps (m), calculés par « bash caler.sh » : dos et cuisses posés sur le tapis ou le coussin, jamais dedans
import D from'./cale-tous.js';
export const caler=EX=>Object.fromEntries(Object.entries(EX).map(([n,x])=>[n,D[n]?{...x,at:t=>{const R=x.at(t);return{...R,pelvis:[R.pelvis[0],R.pelvis[1]+D[n],R.pelvis[2]]}}}:x]));
