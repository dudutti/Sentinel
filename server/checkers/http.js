// HTTP/HTTPS checker. Returns up/down + response time + content length.
// Also runs a small bank of regexes to detect WordPress failure modes.
import axios from 'axios';
import https from 'node:tls';

const WP_FAILURE_PATTERNS = [
  { re: /briefly unavailable for scheduled maintenance/i, label: 'WP maintenance mode' },
  { re: /there has been a critical error on this website/i, label: 'WP critical error' },
  { re: /fatal error:/i, label: 'WP PHP fatal error' },
  { re: /parse error:\s*syntax error/i, label: 'WP PHP parse error' },
  { re: /wordpress.{0,40}(database|db).{0,40}(error|connection)/i, label: 'WP database error' },
  { re: /white screen of death/i, label: 'WSOD' },
  { re: /<wp-admin\/load-styles\.php/i, label: 'WP load-styles 404' },
];

const TIMEOUT = parseInt(process.env.CHECK_TIMEOUT || '10000', 10);

export async function checkHttp(url) {
  const start = Date.now();
  const result = {
    ok: false,
    status: 'down',
    http_code: null,
    response_time: null,
    content_length: null,
    reason: null,
    raw_error: null,
  };

  try {
    const res = await axios.get(url, {
      timeout: TIMEOUT,
      maxRedirects: 5,
      validateStatus: () => true, // we'll classify ourselves
      responseType: 'text',
      headers: { 'User-Agent': 'Sentinel/0.1 (+https://sentinel.local)' },
      // Don't throw on any 4xx/5xx
    });
    result.http_code = res.status;
    result.response_time = Date.now() - start;
    result.content_length = (res.data && typeof res.data === 'string') ? res.data.length : 0;

    // 5xx => hard down
    if (res.status >= 500) {
      result.reason = `HTTP ${res.status}`;
      return result;
    }

    // 4xx => degraded (the server answers but the URL is wrong / page removed).
    // A homepage returning 404 is usually a serious problem.
    if (res.status >= 400) {
      result.status = 'degraded';
      result.reason = `HTTP ${res.status}`;
      return result;
    }

    // WordPress failure detection
    const body = typeof res.data === 'string' ? res.data : '';
    for (const { re, label } of WP_FAILURE_PATTERNS) {
      if (re.test(body)) {
        result.status = 'down';
        result.reason = label;
        return result;
      }
    }

    // White screen heuristic: 200 OK with < 500 bytes of content.
    if (res.status === 200 && result.content_length < 500) {
      result.status = 'down';
      result.reason = 'Empty page (possible WSOD)';
      return result;
    }

    // OK
    result.ok = true;
    result.status = 'up';
    result.reason = null;
    return result;
  } catch (err) {
    result.response_time = Date.now() - start;
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      result.reason = 'Timeout';
    } else if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') {
      result.reason = 'DNS failure';
    } else if (err.code === 'ECONNREFUSED') {
      result.reason = 'Connection refused';
    } else if (err.code === 'CERT_HAS_EXPIRED' || err.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
      result.reason = 'SSL error';
    } else {
      result.reason = err.code || 'Network error';
    }
    result.raw_error = String(err.message || err).slice(0, 500);
    return result;
  }
}

// Returns days remaining before SSL cert expiry, or null if no TLS or error.
export function checkSsl(hostname) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (val) => { if (!settled) { settled = true; resolve(val); } };
    const timeout = setTimeout(() => done(null), Math.min(TIMEOUT, 5000));

    try {
      const sock = https.connect({ host: hostname, port: 443, servername: hostname, rejectUnauthorized: false }, () => {
        clearTimeout(timeout);
        try {
          const cert = sock.getPeerCertificate();
          if (!cert || !cert.valid_to) return done(null);
          const expiry = new Date(cert.valid_to).getTime();
          if (Number.isNaN(expiry)) return done(null);
          const days = Math.floor((expiry - Date.now()) / 86_400_000);
          done(days);
        } catch {
          done(null);
        } finally {
          sock.end();
        }
      });
      sock.on('error', () => { clearTimeout(timeout); done(null); });
    } catch {
      clearTimeout(timeout);
      done(null);
    }
  });
}
