import * as crypto from 'crypto';

export const decryptPayload = (privateKey: string, encryptedText: string): string => {
  if (!privateKey) throw new Error('Private Key missing');
  const buffer = Buffer.from(encryptedText, 'base64');
  const decrypted = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    buffer,
  );
  return decrypted.toString('utf8');
};
