export const PROVIDERS = {
  OLLAMA: 'ollama',
  OPENAI: 'openai',
} as const;

export const OPENAI_CHAT_MODELS: string[] = [
  'gpt-4.1-2025-04-14',
  'gpt-4o-2024-11-20',
  'gpt-5-mini',
  'gpt-5',
];

export const OPENAI_EMBEDDING_MODELS: string[] = [
  'nomic-embed-text:latest',
  // 'text-embedding-3-small',
  // 'text-embedding-3-large',
  // 'text-embedding-ada-002',
];

export const OLLAMA_CHAT_MODEL: string = 'llama3.1:latest';
export const OLLAMA_EMBEDDING_MODEL: string = 'nomic-embed-text:latest';
