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
      "Walk me through Sarah's personal care — what did you help with and how were they when you started?"
    );
  });

  it('returns the correct question for meals with Sarah', () => {
    expect(getOpeningQuestion('meals', 'Sarah')).toBe(
      'Walk me through mealtimes with Sarah — what did they have, and how were they with eating?'
    );
  });

  it('returns the correct question for activities with Sarah', () => {
    expect(getOpeningQuestion('activities', 'Sarah')).toBe(
      'Walk me through what Sarah got up to today — what were they doing and where were they based?'
    );
  });

  it('interpolates a different name correctly (Mohammed)', () => {
    expect(getOpeningQuestion('personal-care', 'Mohammed')).toBe(
      "Walk me through Mohammed's personal care — what did you help with and how were they when you started?"
    );
  });

  it('interpolates a name with spaces correctly', () => {
    expect(getOpeningQuestion('meals', 'Mary Jane')).toBe(
      'Walk me through mealtimes with Mary Jane — what did they have, and how were they with eating?'
    );
  });
});
