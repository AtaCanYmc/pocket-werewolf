// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { connectModel, ModelSetupError } from '../../scripts/player/model';

const KEY = 'secret-key';
const connect = () => connectModel('groq/openai/gpt-oss-20b', { GROQ_API_KEY: KEY });
const messages = [{ role: 'user' as const, content: 'abcdef' }];
const signal = () => AbortSignal.timeout(2000);
const request = vi.fn<typeof fetch>();
const answer = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

beforeEach(() => { vi.stubGlobal('fetch', request); });
afterEach(() => { vi.unstubAllGlobals(); request.mockReset(); });

it('sends the question to the company with its key', async () => {
  request.mockResolvedValue(answer({ choices: [{ message: { content: 'vote 3' } }], usage: { total_tokens: 42 } }));
  expect(await connect().ask(messages, signal())).toEqual({ text: 'vote 3', tokens: 42 });
  const [url, init] = request.mock.calls[0];
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
  expect(init!.headers).toMatchObject({ authorization: `Bearer ${KEY}` });
  expect(JSON.parse(init!.body as string)).toMatchObject({ model: 'openai/gpt-oss-20b', messages });
});

it('estimates the tokens if the company does not count them, and takes an empty answer', async () => {
  request.mockResolvedValue(answer({ choices: [{ message: { content: null } }] }));
  expect(await connect().ask(messages, signal())).toEqual({ text: '', tokens: 2 });
});

it('needs a known company and its key, except on this computer', () => {
  expect(() => connectModel('gpt', {})).toThrow(/<company>\/<model>/);
  expect(() => connectModel('toString/x', {})).toThrow(ModelSetupError);
  expect(() => connectModel('openai/x', { GROQ_API_KEY: KEY })).toThrow('OPENAI_API_KEY');
  expect(connectModel('ollama/x', {}).isOnThisComputer).toBe(true);
});

it('waits once if it asks too often', async () => {
  request.mockResolvedValueOnce(answer({}, 429, { 'retry-after': '0.01' })).mockImplementation(async () => answer({}, 429, { 'retry-after': '0.01' }));
  await expect(connect().ask(messages, signal())).rejects.toThrow('allows no more questions');
  expect(request).toHaveBeenCalledTimes(2);

  request.mockReset().mockResolvedValue(answer({}, 429, { 'retry-after': '600' }));
  await expect(connect().ask(messages, signal())).rejects.toThrow('allows no more questions');
  expect(request).toHaveBeenCalledTimes(1);
});

it('tells a wrong setup from a problem that may pass, and never shows the key', async () => {
  const failing = async (status: number) => {
    request.mockResolvedValue(answer({ error: { message: `Incorrect key ${KEY}` } }, status));
    const error = await connect().ask(messages, signal()).catch(err => err);
    expect(error.message).not.toContain(KEY);
    return error;
  };
  expect(await failing(401)).toBeInstanceOf(ModelSetupError);
  expect(await failing(404)).toBeInstanceOf(ModelSetupError);
  expect(await failing(500)).not.toBeInstanceOf(ModelSetupError);

  request.mockResolvedValue(answer({}, 400));
  await expect(connect().check()).rejects.toThrow('does not accept the key');
  request.mockRejectedValue(new TypeError('fetch failed'));
  await expect(connect().check()).rejects.toThrow('does not answer');
  request.mockResolvedValue(answer({}));
  await connect().check();
});
