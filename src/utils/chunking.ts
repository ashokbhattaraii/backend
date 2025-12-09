/**
 * Splits text into chunks following best practices:
 * - Chunk size: 200-500 characters
 * - Overlap: 50-100 characters
 * - Split at sentence boundaries
 *
 * @param text - The text to chunk
 * @param minSize - Minimum chunk size (default 200)
 * @param maxSize - Maximum chunk size (default 500)
 * @param overlap - Number of overlapping characters (default 75)
 * @returns Array of text chunks
 */
export function chunkText(
  text: string,
  minSize: number = 200,
  maxSize: number = 500,
  overlap: number = 75,
): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*/g) || [];
  const chunks: string[] = [];
  let currentChunk = '';

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i].trim();

    if ((currentChunk + ' ' + sentence).length > maxSize) {
      if (currentChunk.length >= minSize) {
        chunks.push(currentChunk.trim());
        // Start new chunk with overlap
        currentChunk = currentChunk.slice(-overlap) + ' ' + sentence;
      } else {
        // Force include sentence if minSize not reached
        currentChunk += ' ' + sentence;
      }
    } else {
      currentChunk += ' ' + sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
