// One background player for live training in the browser.
import { Learner, round } from './ppo.js';
let L = null;
onmessage = e => { if (e.data.seed !== undefined) { L = new Learner(e.data.seed); return; } postMessage(round(L, e.data)); };
