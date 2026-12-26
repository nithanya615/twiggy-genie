const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const WEB_URL = (process.env.WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');

async function check(label, url, validate) {
  try {
    const res = await fetch(url);
    const body = await res.text();
    const ok = res.ok && validate(body, res);
    console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} (${res.status}) -> ${url}`);
    return ok;
  } catch (err) {
    console.log(`FAIL | ${label} -> ${err instanceof Error ? err.message : err}`);
    return false;
  }
}

async function main() {
  const results = await Promise.all([
    check('API Health', `${API_URL}/api/health`, (body) => body.includes('"ok":true') && body.includes('"restaurants":120')),
    check('OAuth Discovery', `${API_URL}/.well-known/oauth-authorization-server`, (body) => body.includes('authorization_endpoint')),
    check('Web Home /', `${WEB_URL}/`, (body) => body.includes('Twiggy') || body.includes('__next')),
    check('Web Orders /orders', `${WEB_URL}/orders`, (body) => body.includes('__next') || body.includes('html')),
    check('Web Admin /admin', `${WEB_URL}/admin`, (body) => body.includes('__next') || body.includes('html')),
  ]);

  if (results.every(Boolean)) {
    console.log('\n[smoke:web] All smoke checks passed.');
    process.exit(0);
  }
  console.error('\n[smoke:web] One or more smoke checks failed.');
  process.exit(1);
}

main();
