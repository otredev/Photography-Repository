/* push.js: notificaciones web cifradas (RFC 8291 y 8292) sin servicios de terceros. */
const te = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), (c) => c.charCodeAt(0));
const une = (...l) => { const o = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; l.forEach((x) => { o.set(x, i); i += x.length; }); return o; };

export async function crearLlaves() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privada: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
const hkdf = async (sal, llave, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', llave, 'HKDF', false, ['deriveBits']), n * 8));

export async function cifrar(texto, { p256dh, auth }) {
  const suya = de64(p256dh), secreto = de64(auth), par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), pub = await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, par.privateKey, 256));
  const ikm = await hkdf(secreto, comun, une(te.encode('WebPush: info\0'), suya, mia), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), une(te.encode(texto), new Uint8Array([2]))));
  return une(sal, new Uint8Array([0, 0, 16, 0, mia.length]), mia, c);
}
export async function firma(endpoint, llaves, origen) {
  const p = (o) => b64(te.encode(JSON.stringify(o))), t = p({ typ: 'JWT', alg: 'ES256' }) + '.' + p({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origen });
  const k = await crypto.subtle.importKey('jwk', llaves.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return 'vapid t=' + t + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t))) + ', k=' + llaves.publica;
}
export async function enviar(aparato, aviso, llaves, origen) {
  const r = await fetch(aparato.endpoint, { method: 'POST', headers: { authorization: await firma(aparato.endpoint, llaves, origen), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' }, body: await cifrar(JSON.stringify(aviso), aparato.keys) });
  return r.status;
}
