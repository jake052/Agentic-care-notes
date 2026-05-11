// lib/__tests__/opening-questions.test.ts
//
// Tests for OPENING_QUESTION_TEMPLATES and getOpeningQuestion (NODE-05).
// Follows TDD RED → GREEN → REFACTOR cycle (Plan 02-01, Task 3).

import { describe, it, expect } from 'vitest';
import { OPENING_QUESTION_TEMPLATES, getOpeningQuestion } from '../opening-questions';

describe('OPENING_QUESTION_TEMPLATES', () => {
  it('has an entry for personal-care', () => {
    expect(OPENING_QUESTION_TEMPLATES['personal-care']).toBeDefined();
    expect(typeof OPENING_QUESTION_TEMPLATES['personal-care']).toBe('string');
  });

  it('has an entry for meals', () => {
    expect(OPENING_QUESTION_TEMPLATES['meals']).toBeDefined();
    expect(typeof OPENING_QUESTION_TEMPLATES['meals']).toBe('string');
  });

  it('has an entry for activities', () => {
    expect(OPENING_QUESTION_TEMPLATES['activities']).toBeDefined();
    expect(typeof OPENING_QUESTION_TEMPLATES['activities']).toBe('string');
  });

  it('each template contains the {name} placeholder exactly once', () => {
    for (const [nodeId, template] of Object.entries(OPENING_QUESTION_TEMPLATES)) {
      const matches = template.match(/\{name\}/g) ?? [];
      expect(matches.length, `${nodeId} template should contain {name} exactly once`).toBe(1);
    }
  });
});

describe('getOpeningQuestion', () => {
  it('returns the correct question for personal-care with Sarah', () => {
    expect(getOpeningQuestion('personal-care', 'Sarah')).toBe(
      "How did Sarah's personal care go this morning?"
    );
  });

  it('returns the correct question for meals with Sarah', () => {
    expect(getOpeningQuestion('meals', 'Sarah')).toBe(
      'How did Sarah go with meals today?'
    );
  });

  it('returns the correct question for activities with Sarah', () => {
    expect(getOpeningQuestion('activities', 'Sarah')).toBe(
      'What activities did Sarah take part in this shift?'
    );
  });

  it('interpolates a different name correctly (Mohammed)', () => {
    expect(getOpeningQuestion('personal-care', 'Mohammed')).toBe(
      "How did Mohammed's personal care go this morning?"
    );
  });

  it('interpolates a name with spaces correctly', () => {
    expect(getOpeningQuestion('meals', 'Mary Jane')).toBe(
      'How did Mary Jane go with meals today?'
    );
  });
});
