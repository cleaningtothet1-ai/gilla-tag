// Pick four stages out of a training run and write brains.json for the game.
import fs from 'node:fs';
const st = JSON.parse(fs.readFileSync(new URL('checkpoint.json', import.meta.url))), S = st.snaps, last = S.at(-1);
const near = m => S.reduce((a, b) => (Math.abs(b.matches - m) < Math.abs(a.matches - m) ? b : a));
const pick = [['new', 'Clueless', S[0]], ['early', 'Beginner', S[1]], ['mid', 'Practised', near(last.matches * 0.2)], ['pro', 'Fully trained', last]];
fs.writeFileSync(new URL('brains.json', import.meta.url), JSON.stringify({ stages: pick.map(([id, name, s]) => ({ id, name, matches: s.matches, note: s.matches ? `Learned from ${s.matches.toLocaleString('en-US')} matches against copies of itself.` : 'Has never played a match. Its moves are random.', pi: s.pi })) }));
console.log(pick.map(p => p[1] + ' ' + p[2].matches).join(', '));
