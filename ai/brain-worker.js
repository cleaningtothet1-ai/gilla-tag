// The AI gorilla's brain for talking. Everything runs here on the headset, in the background:
//  - ears:   Whisper base.en turns your voice into text
//  - sense:  all-MiniLM-L6-v2 works out which action you meant
//  - mouth:  Qwen2.5 Instruct (1.5B with WebGPU, 0.5B without) understands you and writes what the gorilla says
// Models download once from Hugging Face and the browser keeps them. Nothing you say is sent anywhere.
import { pipeline, AutoTokenizer, AutoModelForCausalLM, TextStreamer, env } from './transformers.js';
const BASE = new URL('./', import.meta.url).href;
env.allowLocalModels = false; env.allowRemoteModels = true; env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = { mjs: BASE + 'ort/ort-wasm-simd-threaded.asyncify.mjs', wasm: BASE + 'ort/ort-wasm-simd-threaded.asyncify.wasm' };
// every CPU core when the page is cross-origin isolated (coi-serviceworker.js turns that on)
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, self.navigator?.hardwareConcurrency || 4) : 1;
const post = (m) => self.postMessage(m);
const S = { gpu: false, embed: null, bank: null, asr: null, tok: null, llm: null, llmName: '' };
// download progress, added up over every file
const files = {};
function progress(stage) { return (p) => { if (p.status === 'progress' && p.total) { files[p.file + stage] = [p.loaded, p.total]; let a = 0, b = 0; for (const k in files) { a += files[k][0]; b += files[k][1]; } post({ type: 'progress', stage, got: a, total: b }); } }; }
async function hasGPU() { try { return !!(self.navigator?.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; } }
async function loadSmall() {
  S.gpu = await hasGPU(); post({ type: 'device', gpu: S.gpu, threads: env.backends.onnx.wasm.numThreads });
  S.embed = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { device: 'wasm', dtype: 'q8', progress_callback: progress('sense') });
  S.asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', S.gpu
    ? { device: 'webgpu', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, progress_callback: progress('ears') }
    : { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, progress_callback: progress('ears') });
  post({ type: 'ready', part: 'small' });
}
async function loadBig() {
  const id = S.gpu ? 'onnx-community/Qwen2.5-1.5B-Instruct' : 'onnx-community/Qwen2.5-0.5B-Instruct';
  S.tok = await AutoTokenizer.from_pretrained(id, { progress_callback: progress('mouth') });
  S.llm = await AutoModelForCausalLM.from_pretrained(id, { device: S.gpu ? 'webgpu' : 'wasm', dtype: S.gpu ? 'q4f16' : 'q4', use_external_data_format: false, progress_callback: progress('mouth') });
  S.llmName = id.split('/')[1]; post({ type: 'ready', part: 'big', name: S.llmName });
}
async function vec(texts) { const t = await S.embed(texts, { pooling: 'mean', normalize: true }); return t.tolist(); }
async function setExamples(groups) { const names = [], texts = []; for (const k in groups) for (const t of groups[k]) { names.push(k); texts.push(t); }
  const V = []; for (let i = 0; i < texts.length; i += 32) V.push(...await vec(texts.slice(i, i + 32))); S.bank = { names, V }; }
async function classify(text) {
  const [q] = await vec([text]); const best = {};
  S.bank.V.forEach((v, i) => { let d = 0; for (let j = 0; j < v.length; j++) d += v[j] * q[j]; const k = S.bank.names[i]; if (!(k in best) || d > best[k]) best[k] = d; });
  return Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => [k, +v.toFixed(3)]);
}
let small = null, big = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'load') { small = small || loadSmall(); await small; big = big || loadBig(); await big; }
    else if (m.type === 'examples') { await small; await setExamples(m.groups); post({ type: 'examples-ready' }); }
    else if (m.type === 'classify') { await small; post({ type: 'meaning', id: m.id, top: await classify(m.text) }); }
    else if (m.type === 'hear') { await small; const t0 = performance.now();
      const r = await S.asr(m.audio); post({ type: 'heard', id: m.id, text: String(r?.text || '').trim(), ms: performance.now() - t0 }); }
    else if (m.type === 'chat') { await big; const t0 = performance.now();
      const inp = S.tok.apply_chat_template(m.messages, { add_generation_prompt: true, return_dict: true });
      const out = await S.llm.generate({ ...inp, max_new_tokens: m.max || 48, streamer: new TextStreamer(S.tok, { skip_prompt: true, skip_special_tokens: true, callback_function: (t) => post({ type: 'part', id: m.id, text: t }) }), do_sample: true, temperature: 0.7, top_p: 0.9, repetition_penalty: 1.1 });
      const text = S.tok.batch_decode(out.slice(null, [inp.input_ids.dims[1], null]), { skip_special_tokens: true })[0].trim();
      post({ type: 'said', id: m.id, text, ms: performance.now() - t0 }); }
  } catch (err) { post({ type: 'error', id: m.id, text: String(err?.message || err) }); }
};
