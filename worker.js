function clean(v) {
  return String(v || '').trim().replace(/^["']|["'],?$/g, '').replace(/,$/, '').trim();
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

async function sha1Hex(str) {
  const buf = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-1', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyFirebaseAdmin(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) return null;
  const idToken = match[1].trim();
  const apiKey = clean(env.FIREBASE_API_KEY);
  const projectId = clean(env.FIREBASE_PROJECT_ID);
  if (!apiKey || !projectId) return null;

  // 1. Verify ID token with Firebase Auth REST API
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  );
  if (!lookupRes.ok) return null;
  const lookupData = await lookupRes.json();
  const user = lookupData.users && lookupData.users[0];
  if (!user || !user.localId) return null;

  // 2. Verify UID exists in Firestore admins/{uid}
  const adminDocRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/admins/${encodeURIComponent(user.localId)}`,
    {
      headers: { Authorization: `Bearer ${idToken}` }
    }
  );
  if (!adminDocRes.ok) return null;
  return { uid: user.localId, email: user.email };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/firebase-config' && request.method === 'GET') {
      return jsonResponse({
        apiKey: clean(env.FIREBASE_API_KEY),
        authDomain: clean(env.FIREBASE_AUTH_DOMAIN),
        projectId: clean(env.FIREBASE_PROJECT_ID),
        storageBucket: clean(env.FIREBASE_STORAGE_BUCKET),
        messagingSenderId: clean(env.FIREBASE_MESSAGING_SENDER_ID),
        appId: clean(env.FIREBASE_APP_ID)
      });
    }

    if (pathname === '/api/nav-check' && request.method === 'POST') {
      try {
        const body = await request.json();
        const code = Number(body && body.c);
        if (code === 68 || code === 71) {
          return jsonResponse({ url: '/vb-manage-9x' });
        }
      } catch {}
      return jsonResponse({ url: null });
    }

    if (pathname === '/api/cloudinary-sign' && request.method === 'POST') {
      const admin = await verifyFirebaseAdmin(request, env);
      if (!admin) {
        return jsonResponse({ error: 'Unauthorized. Admin login required.' }, 401);
      }
      const cloudName = clean(env.CLOUDINARY_CLOUD_NAME);
      const apiKey = clean(env.CLOUDINARY_API_KEY);
      const apiSecret = clean(env.CLOUDINARY_API_SECRET);
      if (!cloudName || !apiKey || !apiSecret) {
        return jsonResponse({ error: 'Cloudinary is not configured.' }, 500);
      }

      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'voltbazaar-products';
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = await sha1Hex(paramsToSign);

      return jsonResponse({ cloudName, apiKey, timestamp, folder, signature });
    }

    if (pathname === '/api/cloudinary-delete' && request.method === 'POST') {
      const admin = await verifyFirebaseAdmin(request, env);
      if (!admin) {
        return jsonResponse({ error: 'Unauthorized. Admin login required.' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const publicId = String(body.publicId || '').trim();
      if (!publicId || !publicId.startsWith('voltbazaar-products/')) {
        return jsonResponse({ error: 'Invalid Cloudinary publicId.' }, 400);
      }

      const cloudName = clean(env.CLOUDINARY_CLOUD_NAME);
      const apiKey = clean(env.CLOUDINARY_API_KEY);
      const apiSecret = clean(env.CLOUDINARY_API_SECRET);
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = await sha1Hex(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);

      const form = new URLSearchParams({
        public_id: publicId,
        api_key: apiKey,
        timestamp: String(timestamp),
        signature
      });
      const delRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
        method: 'POST',
        body: form
      });
      const delJson = await delRes.json();
      return jsonResponse(delJson, delRes.ok ? 200 : 400);
    }

    // Clean page route mapping for static assets
    const pageMap = {
      '/products': '/products.html',
      '/product': '/product.html',
      '/cart': '/cart.html',
      '/checkout': '/checkout.html',
      '/vb-manage-9x': '/admin.html'
    };
    if (pageMap[pathname]) {
      const rewritten = new URL(url);
      rewritten.pathname = pageMap[pathname];
      return env.ASSETS.fetch(new Request(rewritten, request));
    }

    return env.ASSETS.fetch(request);
  }
};
