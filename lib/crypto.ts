import crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '12345678901234567890123456789012'; // Must be 32 chars
const IV_LENGTH = 16;

export function encrypt(text: string) {
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
  } catch (error) {
    console.error("Encryption failed:", error);
    throw new Error("Failed to encrypt data");
  }
}

export function decrypt(text: string) {
  try {
    if (!text) return "";
    
    const textParts = text.split(':');
    if (textParts.length < 2) {
        // Not encrypted or invalid format
        // Return as-is if it looks like a key, or empty if unsafe?
        // For safety, assume if it's not encrypted format, it might be legacy plain text
        // BUT, if we can't be sure, returning it might leak info if we expected encryption.
        // Given this is a local tool, returning it is helpful for migration.
        console.warn("Decrypt: Invalid format, returning raw text (legacy support)");
        return text;
    }

    const ivHex = textParts.shift()!;
    const encryptedHex = textParts.join(':');
    
    if (!ivHex || !encryptedHex) return "";

    const iv = Buffer.from(ivHex, 'hex');
    const encryptedText = Buffer.from(encryptedHex, 'hex');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    return decrypted.toString();
  } catch (error) {
    console.error("Decryption failed:", error);
    // Return empty string to avoid crashing the app
    return "";
  }
}
