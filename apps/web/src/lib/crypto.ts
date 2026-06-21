import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { config } from "./config";

/**
 * Envelope encryption for sensitive blobs (connected-account sessions/cookies).
 * AES-256-GCM with a server master key (ENCRYPTION_KEY). Never log plaintext.
 *
 * Format: base64( iv[12] | authTag[16] | ciphertext ). For production, swap the
 * static master key for a KMS-issued data key per record — the call sites don't
 * change.
 */

function masterKey(): Buffer {
  const raw = config.encryptionKey;
  if (!raw) {
    // Derive an ephemeral dev key so demo mode works; NOT for production.
    return createHash("sha256").update("job-hunter-dev-key-do-not-use-in-prod").digest();
  }
  // Accept base64 or hex; normalize to 32 bytes via SHA-256 if needed.
  const buf = Buffer.from(raw, "base64");
  return buf.length === 32 ? buf : createHash("sha256").update(raw).digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptSecret(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}
