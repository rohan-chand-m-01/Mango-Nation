import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';

// Read-only local page benchmark. Each visitor pauses between page views.
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3127');
const users = Number(process.argv[3] ?? 500);
const peakSeconds = Number(process.argv[4] ?? 30);
if (base.protocol !== 'http:' || base.hostname !== '127.0.0.1' ||
    !Number.isInteger(users) || users < 1 || users > 1000 ||
    !Number.isInteger(peakSeconds) || peakSeconds < 1 || peakSeconds > 1200) {
  throw new Error('Use a loopback URL, 1–1000 users and 1–1200 peak seconds.');
}
const paths = ['/', '/shop', '/shop/kesar', '/cart', '/checkout'];
const rampMs = 10000;
const started = performance.now();
const deadline = started + rampMs + peakSeconds * 1000;
const latencies = [];
const statuses = {};
let bytes = 0;

async function visitor(index) {
  await sleep(Math.floor(index / users * rampMs));
  let step = index % paths.length;
  while (performance.now() < deadline) {
    const start = performance.now();
    let status = 0;
    try {
      const response = await fetch(new URL(paths[step % paths.length], base), {
        signal: AbortSignal.timeout(10000),
      });
      status = response.status;
      bytes += (await response.arrayBuffer()).byteLength;
    } catch {
      status = 0;
    }
    latencies.push(performance.now() - start);
    statuses[status] = (statuses[status] ?? 0) + 1;
    step++;
    await sleep(1000 + ((index * 137 + step * 71) % 2000));
  }
}
await Promise.all(Array.from({ length: users }, (_, i) => visitor(i)));
latencies.sort((a, b) => a - b);
const percentile = q => Math.round(latencies[Math.ceil(latencies.length * q) - 1] ?? 0);
const failures = latencies.length - (statuses[200] ?? 0);
console.log(JSON.stringify({ users, rampSeconds: rampMs / 1000, peakSeconds,
  elapsedSeconds: Math.round((performance.now() - started) / 1000),
  requests: latencies.length, statuses, failures, bytes,
  totalP50Ms: percentile(.5), totalP95Ms: percentile(.95) }));
if (failures) process.exitCode = 1;
