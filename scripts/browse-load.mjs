import { performance } from 'node:perf_hooks';
import { connect, constants } from 'node:http2';
import { once } from 'node:events';

const base = process.argv[2];
const levels = (process.argv[3] ?? '25,100,250,500').split(',').map(Number);
if (!base || levels.some(n => !Number.isInteger(n) || n < 1 || n > 1000)) {
  console.error('Usage: node scripts/browse-load.mjs <base-url> [25,100,250,500]');
  process.exit(1);
}
const paths = ['/', '/shop', '/shop/kesar'];
const percentile = (values, q) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(q * sorted.length) - 1]);
};
async function request(path) {
  const start = performance.now();
  try {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(20000) });
    const firstByteMs = performance.now() - start;
    const bytes = (await response.arrayBuffer()).byteLength;
    return { status: response.status, cache: response.headers.get('x-vercel-cache') ?? 'unknown', firstByteMs, totalMs: performance.now() - start, bytes };
  } catch (error) {
    return { status: 0, error: error.cause?.code ?? error.message, totalMs: performance.now() - start, bytes: 0 };
  }
}
function requestHttp2(session, path) {
  const start = performance.now();
  return new Promise(resolve => {
    const stream = session.request({ ':method': 'GET', ':path': path });
    let status = 0, cache = 'unknown', firstByteMs, bytes = 0, finished = false;
    const finish = error => {
      if (finished) return;
      finished = true;
      resolve({ status: error ? 0 : status, cache, firstByteMs, bytes, error, totalMs: performance.now() - start });
    };
    stream.on('response', headers => {
      firstByteMs = performance.now() - start;
      status = Number(headers[':status']);
      cache = String(headers['x-vercel-cache'] ?? 'unknown');
    });
    stream.on('data', chunk => { bytes += chunk.length; });
    stream.on('end', () => finish());
    stream.on('error', error => finish(error.code ?? error.message));
    stream.on('aborted', () => finish('aborted'));
    stream.setTimeout(20000, () => { finish('timeout'); stream.close(constants.NGHTTP2_CANCEL); });
    stream.end();
  });
}
async function runHttp2(concurrency) {
  const sessions = [];
  try {
    for (let i = 0; i < Math.ceil(concurrency / 50); i++) {
      const session = connect(new URL(base).origin);
      sessions.push(session);
      session.on('error', () => {});
      const [settings] = await once(session, 'remoteSettings');
      if (settings.maxConcurrentStreams < 50) throw new Error('HTTP/2 stream limit is below 50');
    }
    return await Promise.all(Array.from({ length: concurrency }, (_, i) => requestHttp2(sessions[Math.floor(i / 50)], paths[i % paths.length])));
  } finally {
    for (const session of sessions) session.close();
  }
}
for (const path of paths) {
  const result = await request(path);
  if (result.status !== 200) throw new Error(`Warmup failed for ${path}: ${result.status}`);
}
for (const concurrency of levels) {
  const start = performance.now();
  const results = process.env.BROWSE_HTTP2 === '1'
    ? await runHttp2(concurrency)
    : await Promise.all(Array.from({ length: concurrency }, (_, i) => request(paths[i % paths.length])));
  const countBy = key => results.reduce((counts, result) => {
    const value = String(result[key] ?? 'unavailable');
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});
  const firstBytes = results.flatMap(r => r.firstByteMs === undefined ? [] : [r.firstByteMs]);
  const totals = results.map(r => r.totalMs);
  const p95 = percentile(totals, .95);
  const firstByteP95Ms = percentile(firstBytes, .95);
  const successful = results.filter(r => r.status === 200);
  console.log(JSON.stringify({ concurrency, transport: process.env.BROWSE_HTTP2 === '1' ? 'http2' : 'fetch', elapsedMs: Math.round(performance.now() - start), statuses: countBy('status'), cache: countBy('cache'), errors: results.filter(r => r.error).map(r => r.error).slice(0, 5), bytes: results.reduce((sum, r) => sum + r.bytes, 0), firstByteP95Ms, totalP50Ms: percentile(totals, .5), totalP95Ms: p95, successfulFirstByteP95Ms: percentile(successful.flatMap(r => r.firstByteMs === undefined ? [] : [r.firstByteMs]), .95), successfulTotalP95Ms: percentile(successful.map(r => r.totalMs), .95) }));
  // Full download time also depends on the load generator's available bandwidth.
  if (results.some(r => r.status !== 200) || firstByteP95Ms > 2000) {
    process.exitCode = 1;
    break;
  }
}
