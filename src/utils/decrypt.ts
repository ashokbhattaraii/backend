import * as crypto from 'crypto';

// use fs to read key: fs.readFileSync("private_key.pem", "utf8");
export const decryptPayload = (privateKey: string, encryptedText: string) => {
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
