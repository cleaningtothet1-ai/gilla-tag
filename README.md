# Gilla Tag

A VR-only gorilla-locomotion game that runs in the browser (WebXR). Built for Meta Quest's browser.

**Play:** https://cleaningtothet1-ai.github.io/gilla-tag/ — open it in the headset's browser and tap anywhere to enter VR.

## Controls

- Move by pushing your hands against the ground and walls.
- **Y** — open/close the owner panel (Monsters, Player, Teleport, AI, Lessons, Tag). Use the arrows at the top to switch pages.
- **Hold grip** — talk to the AI gorilla. Let go when you're done talking.

## Talking to the AI

The AI understands what you say and talks back. Everything runs on your headset; nothing is sent to a server:

- **Whisper** (base.en) turns your voice into text.
- **Qwen2.5 Instruct** writes the reply. The 1.5B model is used when the browser has WebGPU; otherwise the 0.5B model is used.
- **all-MiniLM-L6-v2** works out whether you asked for something (come here, play tag, fly, spawn a Grinner, …) and the game does it.

The models download from Hugging Face the first time you play (about 1.4 GB with WebGPU, about 0.8 GB without) and are cached by the browser after that. Until the reply model has loaded, the AI answers with short built-in lines.

## Credits

- Maps by [stripes](https://sketchfab.com/stripesvr), CC BY 4.0
- Player model by jlozano0137, CC BY 4.0
- Grinner by gaber123s, CC BY 4.0
- Movement based on GorillaLocomotion

See [NOTICE.md](NOTICE.md) for software and model licenses.
