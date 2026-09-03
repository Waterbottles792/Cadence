// AES-256-GCM encryption for OAuth tokens stored in the database.
// Key is a 32-byte hex string from TOKEN_ENCRYPTION_KEY env var.

const ALG = 'AES-GCM';
const KEY_LEN = 256;
const IV_LEN = 12; // 96-bit IV for GCM

function getKeyBytes(): ArrayBuffer {
  const hex = process.env.TOKEN_ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error('TOKEN_ENCRYPTION_KEY must be a 64-char hex string (32 bytes)');
  }
  const buf = Buffer.from(hex, 'hex');
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

async function importKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', getKeyBytes(), { name: ALG, length: KEY_LEN }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function encrypt(plaintext: string): Promise<string> {
  const key = await importKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: ALG, iv }, key, encoded);

  // Store as "iv_hex:ciphertext_hex"
  const ivHex = Buffer.from(iv).toString('hex');
  const ctHex = Buffer.from(ciphertext).toString('hex');
  return `${ivHex}:${ctHex}`;
}

export async function decrypt(stored: string): Promise<string> {
  const [ivHex, ctHex] = stored.split(':');
  if (!ivHex || !ctHex) throw new Error('Invalid encrypted format');

  const key = await importKey();
  const iv = Uint8Array.from(Buffer.from(ivHex, 'hex'));
  const ct = Uint8Array.from(Buffer.from(ctHex, 'hex'));

  const plaintext = await crypto.subtle.decrypt({ name: ALG, iv }, key, ct);
  return new TextDecoder().decode(plaintext);
}
