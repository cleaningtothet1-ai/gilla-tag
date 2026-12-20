// How the AI gorilla understands you: a small sentence model compares what you said with these examples (by meaning, not exact
// words). If you asked it to do something it does it; if you are chatting, it answers from the closest chat topic below.
export const INTENTS = {
  come: ['come here', 'come over here', 'come to me', 'get over here', 'come back', 'come here buddy', 'can you come to me', 'walk over to me', 'run to me', 'come closer', 'hey buddy come over here', 'hey come here', 'yo come here', 'come here please', 'over here'],
  follow: ['follow me', 'follow me around', 'come with me', 'stay with me', 'keep following me', 'stick with me', 'lets go together', 'tag along'],
  stay: ['stop', 'stay', 'stop moving', 'stay there', 'wait here', 'freeze', 'dont move', 'hold still', 'stand still', 'wait', 'hold on stop', 'stay right there'],
  explore: ['go explore', 'go play', 'you can go now', 'do whatever you want', 'go have fun', 'go away and play', 'carry on', 'you are free', 'go roam around', 'keep exploring'],
  run_away: ['run away', 'get away from me', 'run from me', 'go away', 'leave me alone', 'scram', 'could you scram for a bit', 'get lost for a while', 'beat it', 'give me some space', 'flee', 'escape from me'],
  go_there: ['go over there', 'go there', 'go to that spot', 'go where i am pointing', 'move over there', 'go to that place', 'run over there'],
  go_left: ['go left', 'move to the left', 'turn left and go'], go_right: ['go right', 'move to the right', 'turn right and go'],
  go_forward: ['go forward', 'go straight ahead', 'move forward'], go_back: ['go back', 'go backwards', 'back up'],
  turn_around: ['turn around', 'face the other way', 'spin around'],
  climb: ['climb the wall', 'climb that wall', 'can you climb', 'go climb', 'wall climb', 'climb up there', 'show me your climbing'],
  jump: ['jump', 'jump up', 'can you jump', 'hop', 'do a jump', 'jump for me'],
  play_tag: ['lets play tag', 'play tag with me', 'do you want to play tag', 'tag you are it', 'start a game of tag', 'i want to play tag', 'lets play a game of tag', 'wanna play tag', 'wanna play tag youre it', 'you are it', 'youre it', 'can we play tag', 'play tag', 'tag me'],
  stop_tag: ['stop playing tag', 'end the tag game', 'stop tag', 'i dont want to play tag anymore', 'game over', 'i dont wanna play anymore', 'im done playing', 'lets stop the game'],
  lesson_1: ['start lesson one', 'lesson 1', 'do the running lesson', 'practice running'], lesson_2: ['start lesson two', 'lesson 2', 'do the obstacles lesson', 'practice obstacles'],
  lesson_3: ['start lesson three', 'lesson 3', 'do the monsters lesson', 'practice running from monsters'], lesson_4: ['start lesson four', 'lesson 4', 'monsters and obstacles lesson', 'the last lesson'],
  stop_lesson: ['stop the lesson', 'end the lesson', 'stop training', 'cancel the lesson'],
  spawn_ai: ['spawn an ai', 'spawn another ai', 'make another gorilla', 'add an ai', 'spawn a friend', 'spawn yourself', 'could you spawn an ai', 'make a new ai'],
  remove_ais: ['remove the ai', 'delete all ais', 'despawn the ais', 'get rid of the ais'],
  spawn_grinner: ['spawn a grinner', 'spawn a monster', 'bring the grinner', 'add a grinner', 'summon the monster'],
  spawn_grinner_ai: ['spawn a grinner ai', 'spawn the hunting grinner', 'spawn a monster that learns'],
  clear_monsters: ['clear the monsters', 'remove all monsters', 'kill the grinner', 'delete the monsters', 'get rid of the grinner'],
  freeze_monsters: ['freeze the monsters', 'make the grinner stop', 'stop the grinner', 'freeze the grinner'], unfreeze_monsters: ['unfreeze the monsters', 'let the grinner move again', 'unfreeze the grinner'],
  fly_on: ['turn on fly', 'let me fly', 'give me fly', 'i want to fly'], fly_off: ['turn off fly', 'stop flying', 'no more flying'],
  long_arms_on: ['turn on long arms', 'give me long arms', 'make my arms longer'], long_arms_off: ['turn off long arms', 'normal arms please'],
  speed_on: ['turn on speed boost', 'make me faster', 'give me speed'], speed_off: ['turn off speed boost', 'normal speed please'],
  teleport_starting_room: ['take me to the starting room', 'teleport me to spawn', 'go back to the start room', 'take me back to spawn', 'teleport me home', 'take me home', 'back to spawn please'], teleport_hub: ['take me to the hub', 'teleport me to the shop', 'go to the hub'],
  teleport_tunnels: ['take me to the tunnels', 'teleport to the tunnels'], teleport_stairwell: ['take me to the stairwell', 'teleport to the stairs'],
  teleport_district: ['take me to the district', 'teleport to the city'], teleport_backrooms: ['take me to the backrooms', 'teleport me to the backrooms'],
  teleport_backrooms_maze: ['take me to the backrooms maze', 'teleport to the maze'], teleport_backrooms_house: ['take me to the backrooms house', 'teleport to the house'],
  teleport_test_room: ['take me to the test room', 'teleport to the ai test room', 'go to the training room'],
};
// chat topics: example ways to say it, and what the gorilla answers ({gen} {speed} {best} {climb} {dist} {human} {lessons} {where} are filled in)
export const CHAT = {
  hello: [['hi', 'hello', 'hey', 'hey gilla', 'yo', 'sup', 'good morning', 'hey buddy'], ['Hey hey! Wanna play?', 'Hi friend!', 'Oh, hi! I was just practicing my swinging.', 'Hey! Good to see you!']],
  how_are_you: [['how are you', 'how are you doing today', 'hows it going', 'you good', 'how do you feel', 'are you okay'], ["I'm great! Generation {gen} and feeling speedy.", 'Pretty good! My arms are a little tired from all the swinging.', 'Awesome, now that you are here!']],
  name: [['what is your name', 'whats your name', 'who are you', 'what are you called', 'do you have a name'], ["I'm Gilla, the gorilla!", "Gilla! Gilla the gorilla. It rhymes, kind of."]],
  what_are_you: [['what are you', 'are you a real gorilla', 'are you an ai', 'are you a robot', 'are you alive', 'are you real'], ["I'm an AI gorilla. My brain teaches itself to move, one generation at a time!", "I'm a learning gorilla. Generation {gen} so far!"]],
  generation: [['what generation are you', 'what generation are you on', 'how many generations', 'what gen are you', 'how much have you learned'], ["Generation {gen}! Every generation I get a little better.", "I'm on generation {gen} right now."]],
  speed: [['how fast are you', 'what is your speed', 'how fast can you run', 'are you fast', 'whats your top speed', 'i think youre getting faster'], ['My best is {best} meters a second. Right now about {speed}.', "Top speed {best} meters a second, and climbing!"]],
  climb_skill: [['how high can you climb', 'are you good at climbing', 'can you climb walls well', 'whats your best climb'], ['My best climb is {climb} meters. Walls are tricky!', "{climb} meters so far. I'll get higher!"]],
  human: [['do you move like a human', 'how human are you', 'are you copying me', 'do you copy my moves', 'do i look like you'], ['I look {human} percent like you when I move! I copy your arm swings.', "{human} percent human-looking so far. Keep moving and I'll learn more!"]],
  lessons: [['what lessons did you pass', 'how are your lessons going', 'did you learn your lessons', 'what have you passed'], ['Lessons passed: {lessons}.', 'So far I passed: {lessons}.']],
  where: [['where are you', 'where am i', 'how far away are you', 'can you see me', 'where did you go'], ["I'm {where}, about {dist} meters from you.", "About {dist} meters away. I'm {where}!"]],
  grinner_scary: [['are you scared of the grinner', 'is the grinner scary', 'do you like the grinner', 'what do you think of the grinner', 'is the grinner ugly', 'the grinner is coming'], ['The Grinner gives me the creeps! That smile...', "I'm not scared! Okay, maybe a little.", 'It smiles too much. Way too much.']],
  food: [['what do you like to eat', 'what is your favorite food', 'are you hungry', 'do you like bananas', 'what do you eat'], ['Bananas, obviously!', 'Bananas! And maybe more bananas.', "I'm always hungry for bananas."]],
  favorite_thing: [['whats your favorite thing to do', 'what do you like to do', 'what is fun', 'what do you like', 'whats your hobby'], ['Swinging, climbing, and playing tag with you!', 'I love climbing walls. Well, trying to.', 'Tag! Definitely tag.']],
  color: [['what is your favorite color', 'whats your favorite colour', 'do you like blue'], ['Blue, like my fur!', "Blue! It's my fur color, after all."]],
  game_opinion: [['do you like this game', 'is this game fun', 'what do you think of this game', 'do you like it here'], ['I love it here! So many walls to climb.', 'Best game ever. Especially with you in it!']],
  compliment: [['you are so cool', 'good job', 'nice', 'well done', 'you are awesome', 'great job', 'i like you', 'you are my best friend', 'youre amazing'], ['Aww, thanks! You are pretty cool too.', 'Hehe, you made my day!', "You're the best!"]],
  insult: [['you are bad', 'you are bad at climbing', 'you suck', 'you are slow', 'you are dumb', 'you are ugly', 'you are terrible'], ["Hey! I'm still learning!", "Rude! I'm only on generation {gen}.", "Give me a few more generations and you'll see!"]],
  race: [['i bet you cant beat me in a race', 'wanna race', 'race me', 'lets race', 'i am faster than you'], ['A race? You are on! Well... maybe in a few generations.', "You're probably faster for now. But I'm learning!"]],
  joke: [['tell me a joke', 'say something funny', 'make me laugh', 'do you know any jokes'], ["Why did the gorilla climb the wall? To get to the other vine!", "What's a gorilla's favorite cookie? Chocolate chimp!", 'I tried to tag a Grinner once. Once.']],
  laugh: [['haha', 'lol', 'that was funny', 'hahaha', 'you are funny'], ['Hehe!', "I'm hilarious, I know.", 'Ha! Glad you liked it.']],
  thanks: [['thank you', 'thanks', 'thanks buddy', 'appreciate it'], ["You're welcome!", 'Anytime, friend!', 'No problem!']],
  bye: [['bye', 'goodbye', 'see you later', 'i have to go', 'good night', 'see ya'], ['Bye! Come back soon!', 'See you later, friend!', "Aww, okay. I'll keep practicing!"]],
  bored: [['i am bored', 'this is boring', 'what should we do', 'what do you want to do', 'entertain me'], ['Wanna play tag? Just ask!', 'We could play tag, or you could spawn a Grinner... if you dare.', 'Try a lesson in the AI Test Room!']],
  dream: [['do you dream', 'do you sleep', 'are you tired', 'do you get tired'], ['I dream about bananas and really tall walls.', 'Gorillas never sleep! Okay, sometimes.']],
  age: [['how old are you', 'when were you born', 'what is your age'], ["I'm {gen} generations old!", 'Generation {gen}. In gorilla years that is... a lot.']],
  smart: [['how smart are you', 'are you smart', 'can you think', 'are you intelligent'], ['Smart enough to swing! Getting smarter every generation.', 'I learn by trying thousands of tiny practice runs!']],
  learn_how: [['how do you learn', 'how does your brain work', 'how do you get better', 'how are you learning'], ['Copies of me practice in the background, and the best moves win. That is evolution!', 'I try lots of little changes to my brain and keep what works.']],
  friends: [['do you have friends', 'are you lonely', 'are there other gorillas', 'do you have a family'], ["You're my friend! And you can spawn more of me.", 'Spawn another AI and I will have a buddy!']],
  confused: [['what', 'huh', 'what did you say', 'i dont understand', 'what do you mean'], ['Hehe, never mind!', 'I said: you are awesome!', "Don't worry about it!"]],
  yes: [['yes', 'yeah', 'yep', 'sure', 'okay', 'ok', 'alright'], ['Yay!', 'Okay!', 'Cool!']],
  no: [['no', 'nope', 'nah', 'no thanks'], ['Aww, okay.', 'Fine, fine.', 'Okay, no problem!']],
  can_talk: [['can you talk', 'can you hear me', 'are you listening', 'hello can you hear me', 'testing testing'], ['Loud and clear!', 'I hear you, buddy!', 'Yep, I can hear you!']],
  love: [['i love you', 'do you love me', 'you are cute'], ['Aww! Love you too, buddy!', 'Hehe, you are making me blush. Under all this fur.']],
  tag_skill: [['are you good at tag', 'do you like tag', 'is tag your favorite game'], ['Tag is my favorite! Ask me to play.', "I'm getting better at tag. Wanna try?"]],
};
const fill = (t, f) => t.replace(/\{(\w+)\}/g, (m, k) => f[k] ?? m);
// pick what you meant: an action you asked for, a chat topic, or nothing clear
export function understand(top, facts) {
  const act = top.find(t => t[0] in INTENTS), chat = top.find(t => t[0] in CHAT);
  const av = act ? act[1] : 0, cv = chat ? chat[1] : 0;
  if (act && av >= 0.62 && av >= cv + 0.05) return { action: act[0] };
  if (chat && cv >= 0.45) { const R = CHAT[chat[0]][1]; return { topic: chat[0], say: fill(R[Math.floor(Math.random() * R.length)], facts) }; }
  return { say: ["Hmm, I didn't get that. Ask me to come, follow you, or play tag!", "Ooh, I'm not sure what you mean. I'm just a gorilla!", 'Huh? Say that again, buddy?'][Math.floor(Math.random() * 3)] };
}
export function examples() { const g = {}; for (const k in INTENTS) g[k] = INTENTS[k]; for (const k in CHAT) g[k] = CHAT[k][0]; return g; }

// ---------- for the talking model (website version) ----------
export const ACTION_DESC = {
  come: 'come over to the player', follow: 'follow the player around', stay: 'stop and stay still', explore: 'go off and play on your own', run_away: 'run away from the player',
  go_there: 'go to the spot the player points at', go_left: 'go left', go_right: 'go right', go_forward: 'go forward', go_back: 'go back', turn_around: 'turn around', climb: 'climb a wall', jump: 'jump',
  play_tag: 'start a game of tag', stop_tag: 'stop the tag game', lesson_1: 'start the running lesson', lesson_2: 'start the obstacles lesson', lesson_3: 'start the monsters lesson', lesson_4: 'start the monsters and obstacles lesson',
  stop_lesson: 'stop the lesson', spawn_ai: 'spawn another AI gorilla', remove_ais: 'remove all AI gorillas', spawn_grinner: 'spawn a Grinner monster', spawn_grinner_ai: 'spawn a Grinner AI that learns to hunt',
  clear_monsters: 'remove all monsters', freeze_monsters: 'freeze the monsters', unfreeze_monsters: 'unfreeze the monsters', fly_on: 'let the player fly', fly_off: 'turn off flying',
  long_arms_on: 'give the player long arms', long_arms_off: 'turn off long arms', speed_on: 'give the player a speed boost', speed_off: 'turn off the speed boost',
  teleport_starting_room: 'teleport the player to the starting room', teleport_hub: 'teleport the player to the hub', teleport_tunnels: 'teleport the player to the tunnels', teleport_stairwell: 'teleport the player to the stairwell',
  teleport_district: 'teleport the player to the district', teleport_backrooms: 'teleport the player to the backrooms', teleport_backrooms_maze: 'teleport the player to the backrooms maze',
  teleport_backrooms_house: 'teleport the player to the backrooms house', teleport_test_room: 'teleport the player to the AI test room',
};
const PERSONA = `You are Gilla, a playful gorilla in the VR game Gilla Tag, talking out loud with your best friend, the player. You are not an assistant and never say you are an AI model. You move by swinging your arms like a real gorilla, you love bananas, climbing walls and tag, and you're a bit scared of the Grinner, a monster with a creepy smile. Your brain teaches itself a little more every generation.
Reply in one or two short, fun spoken sentences. Remember what the player tells you. Never offer help like an assistant. No emojis, no lists, no stage directions.`;
// facts: a sentence about the game right now. done: what you just did because of what they said (or null)
export function talkMessages(history, said, facts, maybe) {
  let sys = PERSONA + '\nRight now: ' + facts;
  if (maybe && maybe.length) sys += '\nIf the player is asking you to do one of these, end your reply with its name in brackets: ' + maybe.map(k => '[' + k + '] ' + ACTION_DESC[k]).join('; ') + '. If they are just talking, do not add brackets.';
  return [{ role: 'system', content: sys }, ...history, { role: 'user', content: said }];
}
// split the model's answer into what to say and the action it asked for (if any)
export function splitReply(text) {
  const m = String(text).match(/\[([^\]]{1,40})\]/); const label = m ? m[1].trim() : null;
  let say = String(text).replace(/\[[^\]]*\]?/g, '').replace(/\*[^*]*\*/g, '').replace(/^(Gilla|AI)\s*:\s*/i, '').replace(/\s+/g, ' ').trim();
  if (say.length > 220) say = (say.slice(0, 220).match(/^.*[.!?]/) || [say.slice(0, 217) + '…'])[0];
  return { say, label };
}
