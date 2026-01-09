import { API_KEY_LENGTH, API_KEY_PREFIX } from '@common/constants/api-key';
import { randomBytes } from 'crypto';

/**
 * Generate a random API key with the specified prefix
 * @param prefix - The prefix to prepend to the key
 * @param length - The number of random bytes to generate
 * @returns A formatted API key string
 */
export function generateApiKey(
  prefix: string = API_KEY_PREFIX,
  length: number = API_KEY_LENGTH,
): string {
  return prefix + randomBytes(length).toString('hex');
}
