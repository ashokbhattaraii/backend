/**
 * OpenAI SDK with Ollama Integration Example
 *
 * This example demonstrates how the RAG service now uses OpenAI SDK
 * with Ollama as the backend for better compatibility and features.
 */

import OpenAI from 'openai';

// Example: Initialize OpenAI client for Ollama
const ollamaClient = new OpenAI({
  baseURL: 'http://localhost:11434/v1', // Ollama's OpenAI-compatible endpoint
  apiKey: 'ollama', // Placeholder - Ollama doesn't require real API key
});

// Example: Chat completion with conversation context
async function exampleChatCompletion() {
  try {
    const completion = await ollamaClient.chat.completions.create({
      model: 'llama3.2:latest',
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant that answers questions based on provided context.',
        },
        {
          role: 'user',
          content:
            'What are the company vacation policies based on the employee handbook?',
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
      top_p: 0.9,
    });

    console.log('Generated Answer:', completion.choices[0]?.message?.content);
    console.log('Usage:', completion.usage);
  } catch (error) {
    console.error('Chat completion error:', error);
  }
}

// Example: Generate embeddings
async function exampleEmbeddings() {
  try {
    const response = await ollamaClient.embeddings.create({
      model: 'nomic-embed-text:latest',
      input: 'This is a sample text to embed for semantic search.',
    });

    const embedding = response.data[0]?.embedding;
    console.log('Embedding vector length:', embedding?.length);
    console.log('First 5 dimensions:', embedding?.slice(0, 5));
  } catch (error) {
    console.error('Embedding generation error:', error);
  }
}

// Example: Streaming response
async function exampleStreaming() {
  try {
    const stream = await ollamaClient.chat.completions.create({
      model: 'llama3.2:latest',
      messages: [
        {
          role: 'user',
          content: 'Explain quantum computing in simple terms.',
        },
      ],
      stream: true,
      temperature: 0.8,
    });

    console.log('Streaming response:');
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        process.stdout.write(content);
      }
    }
    console.log('\n--- End of stream ---');
  } catch (error) {
    console.error('Streaming error:', error);
  }
}

// Example: Error handling with OpenAI SDK
async function exampleErrorHandling() {
  try {
    await ollamaClient.chat.completions.create({
      model: 'non-existent-model',
      messages: [{ role: 'user', content: 'test' }],
    });
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      console.error('API Error:', error.status, error.message);
      console.error('Error code:', error.code);
      console.error('Error type:', error.type);
    } else {
      console.error('Unknown error:', error);
    }
  }
}

// Example: Multi-provider setup (OpenAI SDK flexibility)
const setupMultipleProviders = () => {
  // Ollama local provider
  const ollama = new OpenAI({
    baseURL: 'http://localhost:11434/v1',
    apiKey: 'ollama',
  });

  // OpenAI cloud provider
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  // Azure OpenAI provider
  const azure = new OpenAI({
    baseURL: 'https://your-resource.openai.azure.com',
    apiKey: process.env.AZURE_OPENAI_KEY,
    defaultQuery: { 'api-version': '2024-02-15-preview' },
    defaultHeaders: {
      'api-key': process.env.AZURE_OPENAI_KEY,
    },
  });

  return { ollama, openai, azure };
};

// Example: Provider-agnostic function
async function generateAnswer(
  provider: OpenAI,
  model: string,
  question: string,
  context: string,
) {
  const completion = await provider.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content: 'Answer based on the provided context.',
      },
      {
        role: 'user',
        content: `Context: ${context}\n\nQuestion: ${question}`,
      },
    ],
    temperature: 0.7,
  });

  return completion.choices[0]?.message?.content || 'No response generated';
}

// Example usage in your application
async function demonstrateRAGIntegration() {
  console.log('=== OpenAI SDK with Ollama Integration Demo ===\n');

  // 1. Basic chat completion
  console.log('1. Chat Completion Example:');
  await exampleChatCompletion();
  console.log('\n');

  // 2. Embedding generation
  console.log('2. Embedding Generation Example:');
  await exampleEmbeddings();
  console.log('\n');

  // 3. Streaming response
  console.log('3. Streaming Response Example:');
  await exampleStreaming();
  console.log('\n');

  // 4. Error handling
  console.log('4. Error Handling Example:');
  await exampleErrorHandling();
  console.log('\n');

  // 5. Multi-provider flexibility
  console.log('5. Multi-Provider Setup Example:');
  const providers = setupMultipleProviders();

  const context =
    'Company policy states that employees get 20 vacation days annually.';
  const question = 'How many vacation days do we get?';

  try {
    const answer = await generateAnswer(
      providers.ollama,
      'llama3.2:latest',
      question,
      context,
    );
    console.log('Answer using Ollama:', answer);
  } catch (error) {
    console.error('Error with Ollama provider:', error);
  }
}

// Benefits of OpenAI SDK integration:
const benefits = {
  standardization: 'Uses industry-standard OpenAI API format',
  typeScript: 'Full TypeScript support with proper types',
  errorHandling: 'Built-in error handling and retry logic',
  streaming: 'Easy streaming support for real-time responses',
  flexibility: 'Switch between providers (OpenAI, Azure, Ollama) easily',
  features: 'Access to advanced features like function calling',
  maintenance: 'Better maintained and documented SDK',
  community: 'Large community and ecosystem support',
};

console.log('Benefits of OpenAI SDK Integration:', benefits);

// Export functions for use in other modules
export {
  exampleChatCompletion,
  exampleEmbeddings,
  exampleStreaming,
  exampleErrorHandling,
  setupMultipleProviders,
  generateAnswer,
  demonstrateRAGIntegration,
};
