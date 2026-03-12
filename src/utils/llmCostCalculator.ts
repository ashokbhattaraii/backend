import { OPENAI_MODELS } from '@common/constants/models';

export function estimateLLMCost(
  promptTokens: number,
  completionTokens: number,
  modelName: string,
): number {
  const rate = OPENAI_MODELS[modelName as keyof typeof OPENAI_MODELS];

  if (!rate) {
    throw new Error(`Unknown model pricing for ${modelName}`);
  }

  return (promptTokens * rate.prompt + completionTokens * rate.completion) / 1_000_000;
}
