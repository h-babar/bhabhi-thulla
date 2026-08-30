import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "assets", "sfx");
const sampleRate = 44_100;
mkdirSync(output, { recursive: true });

let seed = 0x51f15e;
function noise() {
  seed = (seed * 1_664_525 + 1_013_904_223) >>> 0;
  return (seed / 0xffffffff) * 2 - 1;
}

function render(name, seconds, synth) {
  const count = Math.floor(seconds * sampleRate);
  const samples = new Int16Array(count);
  for (let index = 0; index < count; index += 1) {
    const value = Math.max(-1, Math.min(1, synth(index / sampleRate, index)));
    samples[index] = Math.round(value * 32_000);
  }
  const dataBytes = samples.byteLength;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataBytes, 40);
  Buffer.from(samples.buffer).copy(wav, 44);
  writeFileSync(resolve(output, `${name}.wav`), wav);
}

const burst = (time, at, length, frequency = 90) => {
  const local = time - at;
  if (local < 0 || local > length) return 0;
  const envelope = Math.sin(Math.PI * local / length) * Math.exp(-local * 16);
  return (noise() * 0.72 + Math.sin(2 * Math.PI * frequency * local) * 0.28) * envelope;
};

const note = (time, at, length, frequency, gain = 1) => {
  const local = time - at;
  if (local < 0 || local > length) return 0;
  const envelope = Math.sin(Math.PI * local / length) * Math.exp(-local * 2.8);
  return Math.sin(2 * Math.PI * frequency * local) * envelope * gain;
};

render("card-play", 0.22, (time) => burst(time, 0, 0.075, 78) * 0.8 + burst(time, 0.035, 0.11, 150) * 0.35);
render("card-deal", 0.62, (time) => [0, 0.105, 0.21, 0.315, 0.42].reduce((sum, at) => sum + burst(time, at, 0.085, 105), 0) * 0.62);
render("trick-sweep", 0.46, (time) => {
  const envelope = Math.sin(Math.PI * time / 0.46) * Math.exp(-time * 2.2);
  const moving = noise() * (0.55 + 0.45 * Math.sin(2 * Math.PI * (35 + time * 120) * time));
  return moving * envelope * 0.48 + burst(time, 0.31, 0.11, 70) * 0.5;
});
render("turn-warning", 0.18, (time) => note(time, 0, 0.17, 740, 0.48) + burst(time, 0, 0.035, 180) * 0.2);
render("escape", 0.74, (time) => note(time, 0, 0.38, 523, 0.45) + note(time, 0.13, 0.42, 659, 0.43) + note(time, 0.27, 0.45, 784, 0.4));
render("thulla-public", 0.92, (time) => burst(time, 0, 0.12, 65) * 0.75 + burst(time, 0.22, 0.13, 74) * 0.7 + note(time, 0.08, 0.54, 392, 0.3) + note(time, 0.3, 0.55, 523, 0.32));
render("thulla-receiver", 0.95, (time) => {
  const frequency = 310 - time * 190;
  const envelope = Math.sin(Math.PI * Math.min(1, time / 0.9)) * Math.exp(-time * 1.3);
  return Math.sin(2 * Math.PI * frequency * time + Math.sin(time * 28) * 0.8) * envelope * 0.44 + burst(time, 0, 0.1, 60) * 0.48;
});
render("match-win", 1.18, (time) => note(time, 0, 0.6, 523, 0.35) + note(time, 0.16, 0.65, 659, 0.35) + note(time, 0.34, 0.78, 784, 0.4) + burst(time, 0.55, 0.2, 120) * 0.24);
