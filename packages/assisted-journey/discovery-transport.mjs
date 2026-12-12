import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { lookup } from 'node:dns';

export const discoveryBytes = Object.freeze({ response: 2 * 1024 * 1024, total: 8 * 1024 * 1024, headers: 16 * 1024 });

export function publicIpv4(address) {
  const [a, b, c] = address.split('.').map(Number);
  return a > 0 && a < 224 && ![10, 127].includes(a) &&
    !(a === 100 && b >= 64 && b <= 127) && !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) && !(a === 192 && [0, 168].includes(b)) &&
    !(a === 192 && b === 88 && c === 99) && !(a === 198 && [18, 19].includes(b)) &&
    !(a === 198 && b === 51 && c === 100) && !(a === 203 && b === 0 && c === 113);
}

export function discoveryTransport(origin, cookie, signal) {
  let bytes = 0;
  let rejected = 0;
  let exhausted = false;
  const total = new AbortController();
  const cancel = AbortSignal.any([signal, total.signal]);
  const hostname = origin.hostname.replace(/^\[|\]$/gu, '');
  const local = ['localhost', '127.0.0.1', '::1'].includes(hostname);
  const address = local ? (hostname === '::1' ? '::1' : '127.0.0.1') : null;
  // Use the validated result for the socket itself so the HTTP client cannot resolve a different address.
  const resolve = (_host, options, callback) => {
    if (hostname === 'localhost' && options.all) {
      return callback(null, [{ address: '127.0.0.1', family: 4 }, { address: '::1', family: 6 }]);
    }
    if (address) return callback(null, address, address === '::1' ? 6 : 4);
    lookup(hostname, { family: 4, all: true }, (error, addresses) => {
      if (error || !addresses.length || !addresses.every((result) => publicIpv4(result.address))) {
        callback(new Error('DISCOVERY_ORIGIN_BLOCKED'));
      } else callback(null, addresses[0].address, 4);
    });
  };

  function rejectSize(cumulative = false) {
    rejected++;
    if (cumulative) {
      exhausted = true;
      total.abort();
    }
    throw new Error('DISCOVERY_RESPONSE_LIMIT');
  }

  return {
    get exhausted() { return exhausted; },
    status: () => ({ ...discoveryBytes, bytes, rejected, exhausted }),
    async read(path, method, timeoutMs, acceptJson = false) {
      if (cancel.aborted) throw new Error('CANCELLED');
      const url = new URL(path);
      if (url.origin !== origin.origin || url.username || url.password || !['GET', 'HEAD'].includes(method) ||
          (!local && (origin.protocol !== 'https:' || /^[\d.]+$/u.test(hostname) || hostname.includes(':')))) {
        throw new Error('DISCOVERY_ORIGIN_BLOCKED');
      }
      const request = origin.protocol === 'https:' ? httpsRequest : httpRequest;
      const response = await new Promise((ready, reject) => {
        const call = request(url, {
          method, agent: false, lookup: resolve, autoSelectFamily: hostname === 'localhost', maxHeaderSize: discoveryBytes.headers,
          signal: AbortSignal.any([cancel, AbortSignal.timeout(Math.ceil(timeoutMs))]),
          headers: { 'accept-encoding': 'identity', ...(acceptJson === true ? { accept: 'application/json' } : {}),
            ...(cookie ? { cookie } : {}) },
        }, ready);
        call.once('error', reject);
        call.end();
      });
      try {
        const status = response.statusCode;
        const headers = Object.fromEntries(Object.entries(response.headers).filter(([, value]) => typeof value === 'string'));
        if (status >= 300 && status < 400) return { status, headers, body: Buffer.alloc(0) };
        if (method === 'HEAD' || status === 204) return { status, headers, body: Buffer.alloc(0) };
        if (headers['content-encoding'] && headers['content-encoding'].toLowerCase() !== 'identity') rejectSize();
        const declared = Number(headers['content-length']);
        if (declared > discoveryBytes.response) rejectSize();
        if (declared > discoveryBytes.total - bytes) rejectSize(true);
        const chunks = [];
        let size = 0;
        for await (const chunk of response) {
          const remaining = discoveryBytes.total - bytes;
          bytes += Math.min(remaining, chunk.length);
          if (chunk.length > remaining) rejectSize(true);
          size += chunk.length;
          if (size > discoveryBytes.response) rejectSize();
          chunks.push(chunk);
        }
        return { status, headers, body: Buffer.concat(chunks, size) };
      } finally { response.destroy(); }
    },
  };
}
