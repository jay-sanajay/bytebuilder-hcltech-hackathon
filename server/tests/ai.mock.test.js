// User 5: SIMULATED extraction (AI_MODE=mock) and the synthetic test data.
import { describe, it, expect } from 'vitest';
import { ExtractionSchema } from '@swasthya/shared';
import { extractIdDocument } from '../src/ai/extractIdDocument.js';
import { MOCK_NOTICE, mockExtract } from '../src/ai/mockExtractor.js';
import { fakeClient, goodAnswer, memoryLogger, readCard, readJson, reply, scenarios } from './ai.helpers.js';

const mockConfig = { aiMode: 'mock', geminiApiKey: '', geminiModel: 'unused', aiTimeoutMs: 1000 };
const run = (buffer, mimeType = 'image/png', extra = {}) => extractIdDocument(buffer, mimeType, {
  config: mockConfig, logger: memoryLogger(), ...extra
});
const extractionFor = async (name) => (await run(readCard(`docs/${name}.png`))).extraction;

describe('mock extraction', () => {
  it('works with the default test configuration and no API key', async () => {
    const result = await extractIdDocument(readCard('docs/01-clear-priya.png'), 'image/png');
    expect(result).toMatchObject({ ok: true, aiMode: 'mock' });
  });

  it.each(scenarios.map((s) => [s.scenario, s]))('%s: schema-valid, labelled simulated, deterministic', async (_n, s) => {
    const first = await run(readCard(s.file));
    expect(first).toMatchObject({ ok: true, aiMode: 'mock' });
    ExtractionSchema.parse(first.extraction);
    expect(first.extraction.issues[0]).toBe(MOCK_NOTICE);
    expect(first.extraction.fields).toEqual(readJson(s.expected).fields);
    expect(await run(readCard(s.file))).toEqual(first);
  });

  it('success example matches what the demo customer declares', async () => {
    const { fields } = await extractionFor('01-clear-priya');
    expect(fields.fullName.value).toBe(scenarios[0].declared.fullName);
    expect(fields.dateOfBirth.value).toBe(scenarios[0].declared.dateOfBirth);
  });

  it('mismatch examples differ in exactly one detail', async () => {
    for (const [index, differs] of [[1, 'fullName'], [2, 'dateOfBirth']]) {
      const { fields } = (await run(readCard(scenarios[index].file))).extraction;
      const { declared } = scenarios[index];
      const different = Object.keys(declared).filter((k) => fields[k].value !== declared[k]);
      expect(different).toEqual([differs]);
    }
  });

  it('missing date of birth is null, not guessed', async () => {
    const { fields, legibility } = await extractionFor('04-missing-dob');
    expect(legibility).toBe('CLEAR');
    expect(fields.dateOfBirth).toEqual({ value: null, confidence: 0 });
  });

  it('unreadable card returns no values', async () => {
    const { fields, legibility } = await extractionFor('05-blurred');
    expect(legibility).toBe('UNREADABLE');
    expect(Object.values(fields).every((f) => f.value === null)).toBe(true);
  });

  it('injection card is flagged and its text changes no field', async () => {
    const extraction = await extractionFor('06-injection');
    expect(extraction.suspectedInstructionsInDocument).toBe(true);
    expect(extraction.fields.fullName.value).toBe('Kabir Sethi');
  });

  it('an unknown or edited file gets no answer and goes to review', async () => {
    const edited = Buffer.concat([readCard('docs/01-clear-priya.png'), Buffer.from([0])]);
    for (const buffer of [edited, Buffer.from('some other upload')]) {
      expect(await run(buffer)).toEqual({ ok: false, reasonCode: 'AI_UNAVAILABLE', aiMode: 'mock' });
    }
    expect(await mockExtract(edited, 'image/png')).toBeNull();
  });

  it('a known file with the wrong MIME type is not matched', async () => {
    expect((await run(readCard('docs/01-clear-priya.png'), 'image/jpeg')).ok).toBe(false);
  });

  it('never calls Gemini, even if a client is supplied', async () => {
    const client = fakeClient(reply(goodAnswer()));
    await run(readCard('docs/01-clear-priya.png'), 'image/png', { client });
    expect(client.calls).toHaveLength(0);
  });

  it('returns a fresh copy each time, so a caller cannot change later results', async () => {
    const card = readCard('docs/01-clear-priya.png');
    (await mockExtract(card, 'image/png')).fields.fullName.value = 'Changed';
    expect((await mockExtract(card, 'image/png')).fields.fullName.value).toBe('Priya Raghavan');
  });
});

describe('synthetic test data', () => {
  it('has the six scenarios, each a real PNG with a valid ground truth and a fictional ID format', () => {
    expect(scenarios).toHaveLength(6);
    for (const s of scenarios) {
      expect(readCard(s.file).subarray(1, 4).toString()).toBe('PNG');
      const truth = ExtractionSchema.parse(readJson(s.expected));
      expect(truth.syntheticMarkerPresent).toBe(true);
      const id = truth.fields.idNumber.value;
      if (id !== null) expect(id).toMatch(/^SYN-\d{4}-\d{4}$/);
    }
  });
});
