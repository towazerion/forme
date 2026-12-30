// Stedy · fonction Supabase « push » (30 décembre 2026). À coller en entier dans Edge Functions › Deploy a new function › Via Editor, nom : push
// La base l'appelle avec le numéro d'une ligne de push_queue. Elle ne reçoit et n'envoie qu'un prénom et une sorte. Aucune bibliothèque, aucun secret à saisir.
// Appelée par quelqu'un d'autre, elle ne peut qu'envoyer ce qui devait déjà partir : la ligne doit exister, et ne part qu'une fois.
// GET : rend la clé PUBLIQUE, celle que l'app donne au téléphone pour s'inscrire (et crée la paire la première fois).
const SITE = 'https://towazerion.github.io/forme/';
// « pense à toi » et pas « t'attend » : le serveur ne sait pas si la personne est malade ou enceinte, et ne doit pas le savoir.
// Demande d'ami : sans le nom, qu'un inconnu choisit lui-même et qui s'afficherait sur l'écran verrouillé.
const TXT: Record<string, Record<string, [string, string]>> = {
  fr: { friend: ['Nouvelle demande', 'Quelqu\'un veut t\'ajouter à ses amis'], accepted: ['C\'est parti', '{x} a accepté ton invitation'], meet: ['Séance à deux', '{x} te parle d\'une séance ensemble'], nudge: ['Un signe', '{x} pense à toi'], duel: ['Duel', '{x} te propose un duel'] },
  en: { friend: ['New request', 'Someone wants to add you as a friend'], accepted: ['You\'re in', '{x} accepted your invite'], meet: ['Workout together', '{x} has something about a workout together'], nudge: ['Thinking of you', '{x} is thinking of you'], duel: ['Duel', '{x} challenged you to a duel'] },
};
// Affiché à la place d'un duel ou d'une séance proposés si le TÉLÉPHONE a noté que la personne est malade, enceinte ou en pause. Joint à chaque fois : le serveur ne sait pas s'il servira.
const SOFT: Record<string, string> = { fr: 'Des nouvelles de tes amis', en: 'News from your friends' };
const HOSTS = /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//;

const te = new TextEncoder(), C = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...L: Uint8Array[]) => { const o = new Uint8Array(L.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of L) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await C.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
/** Chiffre pour un téléphone (RFC 8291, aes128gcm) : le service de Google ou d'Apple transporte le message sans pouvoir le lire. */
export async function seal(text: string, p256dh: string, auth: string, pair?: CryptoKeyPair, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const me = pair || await C.generateKey(EC, true, ['deriveBits']) as CryptoKeyPair, to = un64(p256dh), pub = new Uint8Array(await C.exportKey('raw', me.publicKey));
  const shared = new Uint8Array(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', to, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(un64(auth), shared, cat(te.encode('WebPush: info\0'), to, pub), 32);
  const key = await C.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}
type Keys = { pub: string; priv: JsonWebKey };
/** La signature qui prouve au service que c'est bien Stedy (RFC 8292). */
export async function pass(endpoint: string, k: Keys, now = Date.now()) {
  const part = (o: unknown) => b64(te.encode(JSON.stringify(o)));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SITE })}`;
  const key = await C.importKey('jwk', k.priv, SIGN, false, ['sign']);
  return `vapid t=${head}.${b64(await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head)))}, k=${k.pub}`;
}

const env = (k: string) => Deno.env.get(k) || '';
const secret = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')); return k.default || Object.values(k)[0] || env('SUPABASE_SERVICE_ROLE_KEY'); } catch { return env('SUPABASE_SERVICE_ROLE_KEY'); } };
async function rpc(fn: string, args: unknown) {
  const k = String(secret()), r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args), headers: { 'Content-Type': 'application/json', apikey: k, ...(k.startsWith('eyJ') ? { Authorization: `Bearer ${k}` } : {}) } });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
let KEYS: Keys | null = null;
async function keys(): Promise<Keys> {
  if (KEYS) return KEYS;
  let k = await rpc('push_key', {});
  if (!k) {
    const p = await C.generateKey(SIGN, true, ['sign', 'verify']) as CryptoKeyPair;
    k = await rpc('push_key', { p_pub: b64(await C.exportKey('raw', p.publicKey)), p_priv: await C.exportKey('jwk', p.privateKey) });   // deux appels en même temps : la première paire gardée gagne
  }
  return KEYS = k as Keys;
}
type Sub = { endpoint: string; p256dh: string; auth: string; lang: string; ttl: number };

Deno.serve(async (req: Request) => {
  try {
    if (req.method === 'GET') return Response.json({ key: (await keys()).pub });
    const id = Number((await req.json().catch(() => null))?.id);
    if (!Number.isSafeInteger(id) || id < 1) return new Response('rien');
    const k = await keys(), q = await rpc('push_take', { p_id: id });
    if (!q?.name || !TXT.fr[q.kind]) return new Response('rien');
    await Promise.all((q.subs as Sub[]).filter((s) => HOSTS.test(s.endpoint)).map(async (s) => {
      try {
        const [title, body] = TXT[s.lang === 'en' ? 'en' : 'fr'][q.kind];
        const r = await fetch(s.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
          headers: { TTL: String(Math.max(0, Math.min(14400, Math.floor(Number(s.ttl) || 0)))), Urgency: 'normal', Topic: q.kind, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await pass(s.endpoint, k) },
          body: await seal(JSON.stringify({ title, body: body.replace('{x}', () => q.name), go: q.kind === 'duel' ? 'defis' : 'amis', tag: `stedy-${q.kind}`, ...(q.kind === 'duel' || q.kind === 'meet' ? { soft: SOFT[s.lang === 'en' ? 'en' : 'fr'] } : {}) }), s.p256dh, s.auth) });
        if (r.status === 404 || r.status === 410) await rpc('push_drop', { p_endpoint: s.endpoint });   // app désinstallée ou accord retiré
        else if (!r.ok) console.error('envoi refusé', r.status, new URL(s.endpoint).host);
      } catch (e) { console.error('envoi raté', (e as Error).name); }
    }));
    return new Response('ok');
  } catch (e) { console.error(String((e as Error).message)); return new Response('erreur', { status: 500 }); }
});
