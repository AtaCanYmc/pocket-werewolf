/** Companies and programs that accept the chat requests of OpenAI. `env` names the variable with the key. */
const PROVIDERS = {
  openai: { url: 'https://api.openai.com/v1', env: 'OPENAI_API_KEY' },
  gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai', env: 'GEMINI_API_KEY' },
  groq: { url: 'https://api.groq.com/openai/v1', env: 'GROQ_API_KEY' },
  // On this computer, free and without a key
  ollama: { url: 'http://localhost:11434/v1', env: null }
};

/** Many models think first, and their thoughts count too */
const MAX_ANSWER_TOKENS = 3000;
const LONGEST_PAUSE_MS = 15_000;

export interface Message { role: 'system' | 'user' | 'assistant'; content: string }
export interface Answer { text: string; tokens: number }
/** Asks a model. Throws an Error if there is no answer before the signal ends it. */
export type Ask = (messages: Message[], signal: AbortSignal) => Promise<Answer>;

/** An error that asking again will not solve. */
export class ModelSetupError extends Error {}
/** The plan of the key allows no question at this moment. */
export class ModelLimitError extends Error {}

const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const stop = () => { clearTimeout(timer); reject(new Error('The model took too long.')); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  signal.addEventListener('abort', stop, { once: true });
});

/** The model behind a name such as "groq/openai/gpt-oss-20b". `keys` holds the variables of the computer. */
export function connectModel(name: string, keys: Record<string, string | undefined>, url?: string) {
  const [, company, model] = /^([^/]+)\/(.+)$/.exec(name) ?? [];
  if (!company || !Object.hasOwn(PROVIDERS, company)) {
    throw new ModelSetupError(`Name the model as <company>/<model>, with one of these companies: ${Object.keys(PROVIDERS).join(', ')}.`);
  }
  const provider = PROVIDERS[company as keyof typeof PROVIDERS];
  const key = provider.env && keys[provider.env];
  if (provider.env && !key) throw new ModelSetupError(`There is no ${provider.env}. Write it into the file .env.`);
  const base = url ?? provider.url;
  const headers = { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) };

  /** Asks for the list of models, which costs nothing, so that a wrong key does not show only in the game. */
  async function check() {
    const response = await fetch(`${base}/models`, { headers, signal: AbortSignal.timeout(15_000) })
      .catch(() => { throw new ModelSetupError(`${base} does not answer.`); });
    if ([400, 401, 403].includes(response.status)) throw new ModelSetupError(`${company} does not accept the key in ${provider.env}.`);
  }

  const ask: Ask = async (messages, signal) => {
    for (let isRetry = false; ; isRetry = true) {
      const response = await fetch(`${base}/chat/completions`, {
        method: 'POST', headers, signal,
        body: JSON.stringify({ model, messages, max_completion_tokens: MAX_ANSWER_TOKENS })
      }).catch(() => { throw new Error(signal.aborted ? 'The model took too long.' : `${base} does not answer.`); });

      // The answer of the company may repeat a part of the key, so it is not shown
      if (response.status === 401) throw new ModelSetupError(`${company} does not accept the key in ${provider.env}.`);
      if (response.status === 404) throw new ModelSetupError(`${company} does not know the model "${model}".`);
      const wait = Number(response.headers.get('retry-after') ?? NaN) * 1000;
      if (response.status === 429 && !isRetry && wait <= LONGEST_PAUSE_MS) {
        await pause(wait, signal);
        continue;
      }
      if (response.status === 429) throw new ModelLimitError(`${company} allows no more questions for now.`);
      if (!response.ok) throw new Error(`${company} answered with the error ${response.status}.`);

      const body = await response.json().catch(() => null);
      const text = body?.choices?.[0]?.message?.content;
      const used = body?.usage?.total_tokens;
      const written = messages.map(m => m.content).join('') + (typeof text === 'string' ? text : '');
      return { text: typeof text === 'string' ? text : '', tokens: typeof used === 'number' ? used : Math.ceil(written.length / 3) };
    }
  };
  return { ask, check, isOnThisComputer: !provider.env };
}
