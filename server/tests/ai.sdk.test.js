// User 5: the REAL @google/genai SDK pointed at a local stand-in server (127.0.0.1). This checks the request
// we put on the wire and how real SDK errors are classified. It does not contact Google or test the model.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { GoogleGenAI } from '@google/genai';
import { extractIdDocument } from '../src/ai/extractIdDocument.js';
import { geminiResponseSchema } from '../src/ai/responseSchema.js';
import { geminiConfig, goodAnswer, memoryLogger, readCard } from './ai.helpers.js';

let server; let client; let handler; const requests = [];

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      requests.push({ url: req.url, headers: req.headers, body: JSON.parse(body) });
      handler(res);
    });
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  client = new GoogleGenAI({
    apiKey: 'unit-test-key', httpOptions: { baseUrl: `http://127.0.0.1:${server.address().port}` }
  });
});
afterAll(() => { server.closeAllConnections(); server.close(); });

const send = (status, payload) => (res) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(payload));
};
const generated = (text) => send(200, {
  candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }]
});
async function run(timeoutMs) {
  requests.length = 0;
  const logger = memoryLogger();
  const result = await extractIdDocument(readCard('docs/01-clear-priya.png'), 'image/png',
    { config: geminiConfig, client, logger, timeoutMs });
  return { result, logger };
}

describe('real SDK against a local stand-in', () => {
  it('puts the model, image, instructions and JSON schema on the wire, key in a header only', async () => {
    handler = generated(JSON.stringify(goodAnswer()));
    const { result } = await run();
    expect(result.ok).toBe(true);
    const [{ url, headers, body }] = requests;
    expect(url).toContain('models/unit-test-model:generateContent');
    expect(url).not.toContain('unit-test-key');
    expect(headers['x-goog-api-key']).toBe('unit-test-key');
    expect(body.contents[0].parts[0].inlineData.mimeType).toBe('image/png');
    expect(body.systemInstruction.parts[0].text).toMatch(/untrusted data/);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema).toEqual(geminiResponseSchema);
  });

  it.each([[429, 'rate_limited'], [503, 'unavailable'], [404, 'model_not_found']])(
    'classifies a real SDK %i error as %s and makes exactly one request',
    async (status, kind) => {
      handler = send(status, { error: { code: status, message: 'stand-in error', status: 'ERROR' } });
      const { result, logger } = await run();
      expect(result).toEqual({ ok: false, reasonCode: 'AI_UNAVAILABLE', aiMode: 'gemini' });
      expect(logger.lines[0]).toContain(`kind=${kind} status=${status}`);
      expect(requests).toHaveLength(1);
    }
  );

  it('aborts a server that never answers', async () => {
    handler = () => {};
    const { result, logger } = await run(150);
    expect(result.reasonCode).toBe('AI_UNAVAILABLE');
    expect(logger.lines[0]).toMatch(/kind=timeout/);
  });

  it('reports a non-JSON model answer as invalid after two requests', async () => {
    handler = generated('I cannot help with that.');
    const { result } = await run();
    expect(result.reasonCode).toBe('AI_INVALID_OUTPUT');
    expect(requests).toHaveLength(2);
  });
});
