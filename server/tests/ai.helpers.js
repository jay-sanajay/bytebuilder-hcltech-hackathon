// User 5: shared helpers for the AI tests. No network, no real key.
import fs from 'node:fs';
import path from 'node:path';
import { SYNTHETIC_DIR } from '../src/ai/mockExtractor.js';

export const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(SYNTHETIC_DIR, relative), 'utf8'));
export const readCard = (relative) => fs.readFileSync(path.join(SYNTHETIC_DIR, relative));
export const scenarios = readJson('scenarios.json');

export const geminiConfig = Object.freeze({
  aiMode: 'gemini', geminiApiKey: 'unit-test-key', geminiModel: 'unit-test-model', aiTimeoutMs: 1000
});

/** A valid model answer (an ExtractionSchema object) that tests can alter. */
export const goodAnswer = () => readJson('expected/01-clear-priya.json');

/** What the SDK returns for a finished generation. */
export const reply = (body, finishReason = 'STOP') => ({
  text: typeof body === 'string' ? body : JSON.stringify(body),
  candidates: [{ finishReason }]
});

/** An error shaped like the SDK's ApiError. */
export const apiError = (status) => Object.assign(new Error(`provider said ${status}`), { name: 'ApiError', status });

/**
 * Stand-in for the SDK client. Each step is a response, an Error to throw, or a function(request).
 * The last step repeats. `calls` records every request.
 */
export function fakeClient(...steps) {
  const calls = [];
  return {
    calls,
    models: {
      async generateContent(request) {
        calls.push(request);
        const step = steps[Math.min(calls.length, steps.length) - 1];
        if (step instanceof Error) throw step;
        return typeof step === 'function' ? step(request) : step;
      }
    }
  };
}

/** Collects log lines so tests can prove nothing sensitive is written. */
export function memoryLogger() {
  const lines = [];
  return { lines, warn: (...args) => lines.push(args.join(' ')) };
}
