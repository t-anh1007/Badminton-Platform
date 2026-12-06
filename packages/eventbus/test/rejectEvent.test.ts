import { describe, expect, it, vi } from 'vitest';
import { DEAD_LETTER_QUEUE, rejectEvent } from '../src/index.js';

function channelDouble() {
  return { nack: vi.fn(), assertQueue: vi.fn(async () => ({})), sendToQueue: vi.fn(() => true) };
}

describe('rejectEvent', () => {
  it('event hỏng vĩnh viễn: chép vào dead-letter rồi nack không requeue', async () => {
    const channel = channelDouble();
    const message = { content: Buffer.from('{"bad"'), fields: { redelivered: false, routingKey: 'MatchCreated' } };
    await rejectEvent(channel as never, message, new SyntaxError('Unexpected end'));
    expect(channel.sendToQueue).toHaveBeenCalledWith(DEAD_LETTER_QUEUE, message.content, expect.objectContaining({
      persistent: true,
      headers: expect.objectContaining({ 'x-routing-key': 'MatchCreated' }),
    }));
    expect(channel.nack).toHaveBeenCalledWith(message, false, false);
  });

  it('lỗi tạm lần đầu: requeue, không chép dead-letter', async () => {
    const channel = channelDouble();
    const message = { content: Buffer.from('{}'), fields: { redelivered: false } };
    await rejectEvent(channel as never, message, new Error('db down'));
    expect(channel.sendToQueue).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
  });
});
