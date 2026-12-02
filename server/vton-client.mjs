import http from 'node:http';
import https from 'node:https';

// Native fetch has an independent headers deadline that can precede a slow
// local inference job. Use one explicit deadline for the complete response.
export function postVton(url, payload, {timeoutMs = 600000, maxBytes = 7000000} = {}) {
  const transport = url.protocol === 'http:' ? http : url.protocol === 'https:' ? https : null;
  if (!transport) throw new Error('Unsupported VTON protocol');
  const body = JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const request = transport.request(url, {
      method: 'POST', signal: AbortSignal.timeout(timeoutMs),
      headers: {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body)},
    }, async response => {
      try {
        let size = 0;
        const chunks = [];
        for await (const chunk of response) {
          size += chunk.length;
          if (size > maxBytes) throw new Error('VTON response too large');
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        const status = response.statusCode;
        resolve({status, ok: status >= 200 && status < 300, json: async () => JSON.parse(raw)});
      } catch (error) { reject(error); }
    });
    request.on('error', reject);
    request.end(body);
  });
}
