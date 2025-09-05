# RAG (Retrieval-Augmented Generation) System

## Overview

This RAG system combines vector search capabilities using Qdrant with local language model inference through Ollama to provide AI-powered question answering based on your document knowledge base.

## Features

### Core Functionality

- **Semantic Search**: Find relevant document chunks using vector similarity
- **RAG Query Processing**: Complete question-answering pipeline with source citations
- **Local AI Inference**: Utilizes Ollama for embedding generation and text completion
- **Multi-tenant Support**: Isolated collections per organization
- **Document Management**: Vector cleanup and collection statistics

### API Endpoints

#### 1. Semantic Search

```http
POST /api/rag/search
```

Find relevant document chunks based on semantic similarity.

**Request Body:**

```json
{
  "query": "What is the company vacation policy?",
  "limit": 5,
  "scoreThreshold": 0.7
}
```

**Response:**

```json
{
  "results": [
    {
      "id": "vec_123",
      "score": 0.95,
      "payload": {
        "documentId": "doc_123",
        "chunk": "Company policy states...",
        "summary": "Vacation policy details"
      }
    }
  ],
  "processingTime": 234,
  "query": "vacation policy"
}
```

#### 2. RAG Query (Question Answering)

```http
POST /api/rag/query
```

Ask questions and get AI-generated answers with source citations.

**Request Body:**

```json
{
  "query": "How many vacation days do employees get?",
  "maxSources": 5,
  "scoreThreshold": 0.7,
  "includeMetadata": true,
  "temperature": 0.7
}
```

**Response:**

```json
{
  "answer": "Based on the company handbook, employees receive 20 vacation days annually...",
  "sources": [
    {
      "id": "vec_123",
      "score": 0.95,
      "payload": {
        "documentId": "doc_123",
        "chunk": "Annual vacation entitlement is 20 days...",
        "summary": "Vacation policy"
      }
    }
  ],
  "confidence": 85,
  "processingTime": 1247
}
```

#### 3. Collection Management

```http
GET /api/rag/collections
GET /api/rag/collections/{orgId}/info
GET /api/rag/collections/{orgId}/stats
```

#### 4. Document Vector Management

```http
DELETE /api/rag/documents/{documentId}/vectors
```

#### 5. Health Check

```http
GET /api/rag/health
```

## Configuration

### Environment Variables

```bash
# Qdrant Configuration
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=your-api-key

# Ollama Configuration
OLLAMA_URL=http://localhost:11434
EMBEDDING_MODEL=nomic-embed-text:latest
CHAT_MODEL=llama3.2:latest
```

### Required Models

Ensure these models are installed in your Ollama instance:

```bash
# Install embedding model
ollama pull nomic-embed-text:latest

# Install chat model
ollama pull llama3.2:latest
```

## System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   User Query    │───▶│   RAG Service   │───▶│   Qdrant DB     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │  Ollama Models  │
                       │  • Embeddings   │
                       │  • Chat/LLM     │
                       └─────────────────┘
```

### Processing Flow

1. **Query Embedding**: Convert user query to vector using Ollama embedding model
2. **Vector Search**: Find similar document chunks in Qdrant
3. **Context Preparation**: Combine relevant chunks into context
4. **Answer Generation**: Use Ollama chat model to generate response
5. **Response Assembly**: Return answer with sources and confidence

## Performance Considerations

### Optimization Tips

1. **Chunk Size**: Optimal chunk size is 500-1000 characters
2. **Score Threshold**: Use 0.7+ for high relevance, 0.5+ for broader results
3. **Context Length**: Limit to 3-5 sources to avoid token limits
4. **Caching**: Consider implementing response caching for common queries

### Monitoring

Monitor these metrics:

- Query processing time
- Vector search latency
- AI model response time
- Collection size and growth
- Cache hit rates

## Best Practices

### Query Design

- Use specific, well-formed questions
- Include relevant context terms
- Avoid overly broad queries

### Document Preparation

- Ensure high-quality source documents
- Use consistent formatting
- Include metadata for better filtering

### System Maintenance

- Regular vector database cleanup
- Monitor disk usage
- Update AI models periodically

## Troubleshooting

### Common Issues

**1. No search results**

- Check if documents are properly embedded
- Lower the score threshold
- Verify collection exists

**2. Slow response times**

- Check Ollama service status
- Monitor Qdrant performance
- Consider model optimization

**3. Poor answer quality**

- Adjust temperature settings
- Improve source document quality
- Use more specific queries

### Health Check

Use the health endpoint to verify system status:

```http
GET /api/rag/health
```

Expected response:

```json
{
  "qdrant": true,
  "ollama": true,
  "embeddingModel": true,
  "chatModel": true
}
```

## Development

### Service Structure

```
src/modules/rag/
├── rag.service.ts      # Core RAG logic
├── rag.controller.ts   # API endpoints
├── rag.module.ts       # Module configuration
└── dto.ts             # Data transfer objects
```

### Key Classes

- **RAGService**: Core business logic for search and generation
- **RAGController**: REST API endpoints and validation
- **RAGModule**: Dependency injection configuration

### Extending the System

To add new features:

1. **Custom Filters**: Extend search with metadata filters
2. **Advanced Analytics**: Add query analytics and insights
3. **Caching Layer**: Implement Redis caching for responses
4. **Batch Processing**: Add bulk query processing
5. **Custom Models**: Support for different embedding/chat models

## Security

- All requests require valid organization context
- Vector data is isolated per tenant
- API rate limiting recommended
- Input validation and sanitization

## Integration Examples

### Frontend Integration

```javascript
// Semantic search
const searchResults = await fetch('/api/rag/search', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-tenant-id': 'your-org-id',
  },
  body: JSON.stringify({
    query: 'employee benefits',
    limit: 5,
  }),
});

// RAG query
const answer = await fetch('/api/rag/query', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-tenant-id': 'your-org-id',
  },
  body: JSON.stringify({
    query: 'What are our remote work policies?',
    temperature: 0.7,
  }),
});
```

### Python Client Example

```python
import requests

def ask_question(question, org_id):
    response = requests.post(
        'http://localhost:5588/api/rag/query',
        headers={'x-tenant-id': org_id},
        json={
            'query': question,
            'maxSources': 5,
            'temperature': 0.7
        }
    )
    return response.json()

result = ask_question("What is the vacation policy?", "org-123")
print(f"Answer: {result['answer']}")
print(f"Confidence: {result['confidence']}%")
```

## License

This RAG system is part of the AI Admin Panel Multi-tenant application.
