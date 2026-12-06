import { describe, expect, it } from 'vitest';
import { answerPlayerQuestion } from '../src/domain/playerAssistant.js';
import type { PlayerDataClient } from '../src/clients/playerData.js';

describe('answerPlayerQuestion — KE-10', () => {
  it('người chưa khai trình độ hỏi gợi ý kèo nhận hướng dẫn khai Passport, không phải "đang bận"', async () => {
    const data = {
      suggestMatches: async () => ({ status: 409, body: { error: { code: 'PASSPORT_REQUIRED', message: 'Create a Passport' } } }),
    } as unknown as PlayerDataClient;
    const reply = await answerPlayerQuestion({ question: 'Tìm kèo phù hợp cho mình', authorization: 'Bearer x', links: [], data });
    expect(reply.intent).toBe('match');
    expect(reply.actionPath).toBe('/passport');
    expect(reply.answer).toContain('khai trình độ');
  });
});
