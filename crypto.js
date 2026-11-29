// Descifrado AES-256-GCM con clave PBKDF2-SHA256 (compatible con arbol/crypt.py).
function b64ToBytes(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function decryptPayload(blob, password) {
  if (!password) throw new Error("Escribe la contraseña");
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle) {
    // WebCrypto solo existe en páginas seguras (https o localhost).
    throw new Error("Este navegador no permite descifrar en esta dirección. Abre la página con https://");
  }
  try {
    const base = await subtle.importKey(
      "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"],
    );
    const key = await subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: b64ToBytes(blob.salt), iterations: blob.iter },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"],
    );
    const plain = await subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(blob.iv) }, key, b64ToBytes(blob.ct),
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error("Contraseña incorrecta");
  }
}
