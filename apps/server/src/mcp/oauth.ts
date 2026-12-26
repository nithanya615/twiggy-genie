import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { CITIES, getCityCoordinates } from '@twiggy/shared';
import { prisma } from '../db.js';
import { hashToken, issueToken, signHmac, verifyHmac } from '../services/auth.js';

function getBaseUrl(req: Request): string {
  if (process.env.MCP_BASE_URL?.trim()) {
    return process.env.MCP_BASE_URL.trim().replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol;
  const host = req.get('x-forwarded-host') || req.get('host');
  return `${proto}://${host}`;
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isAllowedRedirectUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function computePkceChallenge(codeVerifier: string): string {
  return crypto.createHash('sha256').update(codeVerifier).digest('base64url');
}

function renderAuthorizeHtml(params: {
  clientName: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  error?: string;
}): string {
  const errBanner = params.error
    ? `<div class="err">${escapeHtml(params.error)}</div>`
    : '';
  const cityOptions = CITIES.map((c) => `<option value="${c}">${c}</option>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Authorize ${escapeHtml(params.clientName)} — Twiggy Genie</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{min-height:100vh;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;background:#1a090c url('/login-bg.jpg') center/cover no-repeat;display:flex;align-items:center;justify-content:center;padding:24px;color:#111827}
  .backdrop{position:fixed;inset:0;background:rgba(17,12,14,0.62);backdrop-filter:blur(6px)}
  .card{position:relative;z-index:2;width:100%;max-width:440px;background:#fafafb;border-radius:24px;padding:28px;box-shadow:0 24px 60px rgba(0,0,0,0.42);border:1px solid rgba(255,255,255,0.6)}
  .brand{display:flex;align-items:center;gap:12px;margin-bottom:16px}
  .brand img{width:44px;height:44px;border-radius:12px;object-fit:cover;background:#fff;border:1px solid #ececef}
  h1{font-size:20px;font-weight:800;letter-spacing:-0.02em}
  .sub{font-size:13px;color:#4b5563;margin-top:2px}
  .scope-box{background:#fff1f2;border:1px solid #fecdd3;border-radius:12px;padding:12px 14px;margin:14px 0;font-size:12.5px;color:#881337}
  .tabs{display:flex;gap:6px;background:#ececef;padding:4px;border-radius:12px;margin-bottom:16px}
  .tabs button{flex:1;border:0;background:transparent;padding:8px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer;color:#4b5563}
  .tabs button.active{background:#fff;color:#111827;box-shadow:0 1px 4px rgba(0,0,0,0.08)}
  label{display:block;font-size:12px;font-weight:700;color:#374151;margin:10px 0 4px}
  input,select{width:100%;padding:10px 12px;border:1px solid #d1d5db;border-radius:10px;font-size:14px;background:#fff}
  .btn{width:100%;margin-top:18px;padding:12px;border:0;border-radius:12px;background:#FF2E43;color:#fff;font-size:14px;font-weight:800;cursor:pointer}
  .btn:hover{background:#E11D33}
  .err{background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:10px 12px;border-radius:10px;font-size:13px;margin-bottom:12px}
  .hidden{display:none}
</style>
</head>
<body>
  <div class="backdrop"></div>
  <div class="card">
    <div class="brand">
      <img src="/logo.png" alt="Twiggy Genie" onerror="this.style.display='none'" />
      <div>
        <h1>Connect Twiggy Genie MCP</h1>
        <div class="sub"><strong>${escapeHtml(params.clientName)}</strong> requests access</div>
      </div>
    </div>
    <div class="scope-box">
      Requested scope: <strong>${escapeHtml(params.scope)}</strong> — allows searching dishes, managing your cart, previewing/placing orders, and reading your dietary profile.
    </div>
    ${errBanner}
    <div class="tabs">
      <button type="button" id="t-login" class="active" onclick="setMode('login')">Sign In</button>
      <button type="button" id="t-signup" onclick="setMode('signup')">Create Account</button>
    </div>
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="mode" id="mode" value="login" />
      <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(params.codeChallengeMethod)}" />
      <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />

      <div id="signup-fields" class="hidden">
        <label>Name</label>
        <input type="text" name="name" placeholder="Your full name" />
        <label>City</label>
        <select name="city">${cityOptions}</select>
      </div>
      <label>Email</label>
      <input type="email" name="email" required placeholder="demo@twiggy.app" />
      <label>Password</label>
      <input type="password" name="password" required placeholder="••••••••" />
      <button class="btn" type="submit">Authorize & Continue</button>
    </form>
  </div>
  <script>
    function setMode(m){
      document.getElementById('mode').value = m;
      document.getElementById('t-login').classList.toggle('active', m==='login');
      document.getElementById('t-signup').classList.toggle('active', m==='signup');
      document.getElementById('signup-fields').classList.toggle('hidden', m==='login');
    }
  </script>
</body>
</html>`;
}

export function createOAuthRouter(): Router {
  const router = Router();

  // RFC 9728 Protected Resource Metadata
  const protectedResourceMeta = (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    res.json({
      resource: `${base}/mcp`,
      authorization_servers: [base],
      bearer_methods_supported: ['header'],
      scopes_supported: ['mcp', 'orders:read', 'orders:write', 'profile:read'],
    });
  };
  router.get('/.well-known/oauth-protected-resource', protectedResourceMeta);
  router.get('/.well-known/oauth-protected-resource/mcp', protectedResourceMeta);

  // RFC 8414 Authorization Server Metadata & OpenID Configuration
  const authServerMeta = (req: Request, res: Response) => {
    const base = getBaseUrl(req);
    res.json({
      issuer: base,
      authorization_endpoint: `${base}/oauth/authorize`,
      token_endpoint: `${base}/oauth/token`,
      registration_endpoint: `${base}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['mcp', 'orders:read', 'orders:write', 'profile:read'],
    });
  };
  router.get('/.well-known/oauth-authorization-server', authServerMeta);
  router.get('/.well-known/openid-configuration', authServerMeta);

  // RFC 7591 Dynamic Client Registration (persisted in DB)
  router.post('/oauth/register', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        client_name?: string;
        redirect_uris?: unknown;
        grant_types?: unknown;
        token_endpoint_auth_method?: string;
      };

      const redirectUris = Array.isArray(body.redirect_uris)
        ? body.redirect_uris.filter((u): u is string => typeof u === 'string' && isAllowedRedirectUri(u))
        : [];

      if (redirectUris.length === 0) {
        res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: 'At least one valid https:// or localhost http:// redirect_uri is required.',
        });
        return;
      }

      const clientId = `twgc_${crypto.randomBytes(12).toString('base64url')}`;
      const clientName = (body.client_name?.trim() || 'MCP Client').slice(0, 80);
      const grantTypes = ['authorization_code'];

      await prisma.oAuthClient.create({
        data: {
          clientId,
          clientName,
          redirectUrisJson: JSON.stringify(redirectUris),
          grantTypesJson: JSON.stringify(grantTypes),
          tokenEndpointAuthMethod: 'none',
        },
      });

      res.status(201).json({
        client_id: clientId,
        client_name: clientName,
        redirect_uris: redirectUris,
        grant_types: grantTypes,
        token_endpoint_auth_method: 'none',
      });
    } catch (err) {
      res.status(500).json({
        error: 'server_error',
        error_description: err instanceof Error ? err.message : 'Client registration failed.',
      });
    }
  });

  // GET /oauth/authorize
  router.get('/oauth/authorize', async (req: Request, res: Response) => {
    const clientId = String(req.query.client_id ?? '');
    const redirectUri = String(req.query.redirect_uri ?? '');
    const responseType = String(req.query.response_type ?? '');
    const codeChallenge = String(req.query.code_challenge ?? '');
    const codeChallengeMethod = String(req.query.code_challenge_method ?? '');
    const state = String(req.query.state ?? '');
    const scope = String(req.query.scope ?? 'mcp');

    if (responseType !== 'code') {
      res.status(400).json({ error: 'unsupported_response_type', error_description: 'Only response_type=code is supported.' });
      return;
    }
    if (codeChallengeMethod !== 'S256' || codeChallenge.length < 20) {
      res.status(400).json({ error: 'invalid_request', error_description: 'PKCE S256 code_challenge is required.' });
      return;
    }

    const client = await prisma.oAuthClient.findUnique({ where: { clientId } });
    if (!client) {
      res.status(400).json({ error: 'invalid_client', error_description: 'Unknown client_id. Register via POST /oauth/register first.' });
      return;
    }

    const registeredUris = JSON.parse(client.redirectUrisJson) as string[];
    if (!registeredUris.includes(redirectUri)) {
      res.status(400).json({ error: 'invalid_redirect_uri', error_description: 'redirect_uri does not exactly match registered client.' });
      return;
    }

    res.type('html').send(
      renderAuthorizeHtml({
        clientName: client.clientName,
        clientId,
        redirectUri,
        state,
        codeChallenge,
        codeChallengeMethod,
        scope,
      }),
    );
  });

  // POST /oauth/authorize
  router.post('/oauth/authorize', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, string>;
    const mode = body.mode || 'login';
    const clientId = body.client_id || '';
    const redirectUri = body.redirect_uri || '';
    const state = body.state || '';
    const codeChallenge = body.code_challenge || '';
    const codeChallengeMethod = body.code_challenge_method || 'S256';
    const scope = body.scope || 'mcp';
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    const client = await prisma.oAuthClient.findUnique({ where: { clientId } });
    if (!client) {
      res.status(400).json({ error: 'invalid_client' });
      return;
    }
    const registeredUris = JSON.parse(client.redirectUrisJson) as string[];
    if (!registeredUris.includes(redirectUri)) {
      res.status(400).json({ error: 'invalid_redirect_uri' });
      return;
    }
    if (codeChallengeMethod !== 'S256' || codeChallenge.length < 20) {
      res.status(400).json({ error: 'invalid_request', error_description: 'PKCE S256 required.' });
      return;
    }

    try {
      let user = await prisma.user.findUnique({ where: { email } });
      if (mode === 'signup') {
        if (user) {
          throw new Error('An account with that email already exists. Switch to Sign In.');
        }
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters.');
        }
        const city = (body.city || 'Bengaluru') as string;
        const coords = getCityCoordinates(city);
        user = await prisma.user.create({
          data: {
            email,
            passwordHash: await bcrypt.hash(password, 10),
            name: body.name?.trim() || email.split('@')[0] || 'Twiggy User',
            city,
            address: `${city} Central`,
            lat: coords.lat,
            lng: coords.lng,
            diet: 'veg',
            allergens: '[]',
            defaultBudget: 500,
            role: 'USER',
          },
        });
      } else {
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
          throw new Error('Invalid email or password.');
        }
      }

      // Issue HMAC-signed opaque authorization code persisted with hashed lookup
      const nonce = crypto.randomBytes(18).toString('base64url');
      const sig = signHmac(`${nonce}.${clientId}.${redirectUri}`);
      const rawCode = `${nonce}.${sig}`;
      const codeHash = hashToken(rawCode);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await prisma.oAuthAuthCode.create({
        data: {
          codeHash,
          userId: user.id,
          clientId,
          redirectUri,
          codeChallenge,
          codeChallengeMethod,
          scope,
          expiresAt,
        },
      });

      const target = new URL(redirectUri);
      target.searchParams.set('code', rawCode);
      if (state) target.searchParams.set('state', state);
      res.redirect(302, target.toString());
    } catch (err) {
      res.status(401).type('html').send(
        renderAuthorizeHtml({
          clientName: client.clientName,
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
          error: err instanceof Error ? err.message : 'Authorization failed.',
        }),
      );
    }
  });

  // POST /oauth/token (validates HMAC signature, DB single-use code, redirect_uri, client_id, PKCE S256)
  router.post('/oauth/token', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, string>;
    const grantType = body.grant_type;
    const rawCode = body.code || '';
    const redirectUri = body.redirect_uri || '';
    const clientId = body.client_id || '';
    const codeVerifier = body.code_verifier || '';

    if (grantType !== 'authorization_code') {
      res.status(400).json({ error: 'unsupported_grant_type' });
      return;
    }
    if (!rawCode || !redirectUri || !clientId || !codeVerifier) {
      res.status(400).json({ error: 'invalid_request', error_description: 'Missing required token parameters.' });
      return;
    }

    const parts = rawCode.split('.');
    if (parts.length !== 2 || !verifyHmac(`${parts[0]}.${clientId}.${redirectUri}`, parts[1]!)) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid authorization code signature.' });
      return;
    }

    const codeHash = hashToken(rawCode);
    const record = await prisma.oAuthAuthCode.findUnique({ where: { codeHash } });
    if (!record) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code not found.' });
      return;
    }
    if (record.usedAt !== null) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code already used.' });
      return;
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code expired.' });
      return;
    }
    if (record.clientId !== clientId || record.redirectUri !== redirectUri) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Client or redirect_uri mismatch.' });
      return;
    }

    const computedChallenge = computePkceChallenge(codeVerifier);
    const expectedBuf = Buffer.from(record.codeChallenge);
    const actualBuf = Buffer.from(computedChallenge);
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'PKCE S256 verification failed.' });
      return;
    }

    // Consume authorization code atomically
    const consumed = await prisma.oAuthAuthCode.updateMany({
      where: { codeHash, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) {
      res.status(400).json({ error: 'invalid_grant', error_description: 'Authorization code replay rejected.' });
      return;
    }

    const issued = await issueToken(record.userId);
    res.json({
      access_token: issued.token,
      token_type: 'Bearer',
      expires_in: Math.max(60, Math.floor((issued.expiresAt.getTime() - Date.now()) / 1000)),
      scope: record.scope,
    });
  });

  return router;
}
