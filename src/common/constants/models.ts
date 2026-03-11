export const PROVIDERS = {
  OLLAMA: 'ollama',
  OPENAI: 'openai',
} as const;

export const OPENAI_MODELS = {
  'gpt-4.1-2025-04-14': { prompt: 3.0, completion: 12.0 },
  'gpt-4o-2024-11-20': { prompt: 2.5, completion: 10.0 },
  'gpt-5-mini': { prompt: 0.25, completion: 2.0 },
  'gpt-5': { prompt: 1.25, completion: 10.0 },
};

export const OPENAI_CHAT_MODELS = Object.keys(OPENAI_MODELS);

export const OPENAI_EMBEDDING_MODELS: string[] = [
  'nomic-embed-text:latest',
  // 'text-embedding-3-small',
  // 'text-embedding-3-large',
  // 'text-embedding-ada-002',
];

export const OLLAMA_CHAT_MODEL: string = 'llama3.1:latest';
export const OLLAMA_EMBEDDING_MODEL: string = 'nomic-embed-text:latest';
