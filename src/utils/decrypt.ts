import * as crypto from 'crypto';

export const decryptPayload = (privateKey: string, encryptedText: string): string => {
  if (!privateKey) throw new Error('Private Key missing');

  let keyToUse = privateKey;
  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    // Decode the base64 to get the PEM format back
    keyToUse = Buffer.from(privateKey, 'base64').toString('utf8');
  }
  const buffer = Buffer.from(encryptedText, 'base64');
  const decrypted = crypto.privateDecrypt(
    {
      key: keyToUse,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    buffer,
  );
  return decrypted.toString('utf8');
};
