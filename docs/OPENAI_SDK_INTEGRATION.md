# OpenAI SDK Integration with Ollama

## Overview

The RAG service has been updated to use the **OpenAI SDK** with Ollama as the backend instead of direct HTTP calls. This provides several benefits:

## Benefits of OpenAI SDK Integration

### 1. **Standardized API Interface**

- Uses the industry-standard OpenAI chat completions format
- Consistent with other OpenAI-compatible services
- Better type safety and error handling

### 2. **Improved Error Handling**

- Built-in retry logic and connection management
- Better timeout handling
- More descriptive error messages

### 3. **Enhanced Features**

- Streaming support (easily configurable)
- Better token counting and limits
- Built-in request/response validation

### 4. **Future Compatibility**

- Easy to switch between different LLM providers
- Compatible with OpenAI, Azure OpenAI, and other providers
- Simplified model management

## Implementation Details

### Service Configuration

```typescript
constructor() {
  // Initialize OpenAI client configured for Ollama
  this.openai = new OpenAI({
    baseURL: `${this.ollamaUrl}/v1`, // Ollama's OpenAI-compatible endpoint
    apiKey: 'ollama', // Ollama doesn't require a real API key
  });
}
```

### Chat Completions

```typescript
const completion = await this.openai.chat.completions.create({
  model: this.chatModel,
  messages: [
    {
      role: 'system',
      content: 'Your system prompt here...',
    },
    {
      role: 'user',
      content: `Context:\n${context}\n\nQuestion: ${query}`,
    },
  ],
  temperature,
  top_p: 0.9,
  max_tokens: 2000,
  stream: false,
});
```

### Embeddings

```typescript
const response = await this.openai.embeddings.create({
  model: this.embeddingModel,
  input: text,
});
```

## Configuration

### Environment Variables

The same environment variables are used:

```bash
OLLAMA_URL="http://localhost:11434"
EMBEDDING_MODEL="nomic-embed-text:latest"
CHAT_MODEL="llama3.2:latest"
```

### Ollama Compatibility

Ensure your Ollama instance supports OpenAI-compatible endpoints:

```bash
# Ollama automatically exposes OpenAI-compatible endpoints at /v1/
# No additional configuration needed for modern Ollama versions
```

## API Changes

### Request Format

- **Before**: Custom Ollama prompt format
- **After**: OpenAI chat messages format with roles (system, user, assistant)

### Response Handling

- **Before**: Direct `response.data.response` access
- **After**: Structured `completion.choices[0].message.content`

### Error Handling

- **Before**: Manual axios error parsing
- **After**: OpenAI SDK error types and built-in retry logic

## Migration Benefits

1. **Better Type Safety**: Full TypeScript support with proper types
2. **Streaming Ready**: Easy to enable streaming responses
3. **Consistent Interface**: Same code works with OpenAI, Azure OpenAI, etc.
4. **Better Debugging**: More detailed error messages and request tracking
5. **Performance**: Built-in connection pooling and request optimization

## Testing

The health check endpoint still works the same way, testing both:

- Ollama service availability via `/api/tags`
- Model availability verification

## Future Enhancements

With OpenAI SDK integration, you can easily add:

### 1. Streaming Responses

```typescript
const stream = await this.openai.chat.completions.create({
  model: this.chatModel,
  messages: [...],
  stream: true,
});
```

### 2. Function Calling

```typescript
const completion = await this.openai.chat.completions.create({
  model: this.chatModel,
  messages: [...],
  functions: [...],
  function_call: 'auto',
});
```

### 3. Multiple Provider Support

```typescript
// Easy to switch between providers
const openaiProvider = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const ollamaProvider = new OpenAI({ baseURL: 'http://localhost:11434/v1' });
const azureProvider = new OpenAI({
  baseURL: 'https://your-resource.openai.azure.com/v1',
  apiKey: process.env.AZURE_OPENAI_KEY,
});
```

## Compatibility Notes

- ✅ **Ollama 0.1.26+**: Full OpenAI API compatibility
- ✅ **All existing endpoints**: No breaking changes to RAG API
- ✅ **Environment variables**: Same configuration as before
- ✅ **Model names**: Use the same Ollama model names

The migration is seamless from the API consumer's perspective - all RAG endpoints work exactly the same way!
