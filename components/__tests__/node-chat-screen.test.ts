// components/__tests__/node-chat-screen.test.ts
//
// TDD RED phase: structural contract tests for NodeChatScreen.
// Verifies the module exists, exports correctly, and contains
// critical implementation patterns per 02-03-PLAN behavioral contract.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const SOURCE_PATH = resolve(__dirname, '../node-chat-screen.tsx');

function readSource(): string {
  return readFileSync(SOURCE_PATH, 'utf-8');
}

describe('NodeChatScreen module contract', () => {
  it('exports NodeChatScreen as a named export', () => {
    const source = readSource();
    expect(source).toContain('export function NodeChatScreen()');
  });

  it('starts with use client directive', () => {
    const source = readSource();
    expect(source.startsWith("'use client'")).toBe(true);
  });

  it('uses useChat from @ai-sdk/react', () => {
    const source = readSource();
    expect(source).toContain("import { useChat } from '@ai-sdk/react'");
  });

  it('uses DefaultChatTransport from ai', () => {
    const source = readSource();
    expect(source).toContain("import { DefaultChatTransport } from 'ai'");
  });

  it('uses h-[100dvh] layout (not 100vh)', () => {
    const source = readSource();
    expect(source).toContain('h-[100dvh]');
    expect(source).not.toContain('h-[100vh]');
  });

  it('uses sticky bottom-0 input bar (not position:fixed)', () => {
    const source = readSource();
    expect(source).toContain('sticky bottom-0');
    expect(source).not.toContain('position: fixed');
    expect(source).not.toContain('fixed bottom-0');
  });

  it('checks both submitted and streaming status for typing indicator', () => {
    const source = readSource();
    expect(source).toContain("status === 'submitted'");
    expect(source).toContain("status === 'streaming'");
  });

  it('accesses data-node-status via .data.status (not .status directly)', () => {
    const source = readSource();
    expect(source).toContain(".data.status === 'complete'");
  });

  it('uses getOpeningQuestion from lib/opening-questions', () => {
    const source = readSource();
    expect(source).toContain('getOpeningQuestion');
  });

  it('never sends newSession: true as a property value', () => {
    const source = readSource();
    // Strip comments before checking — the comment documenting the constraint
    // contains the literal string but that is not an actual property assignment.
    const codeOnly = source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(codeOnly).not.toMatch(/newSession\s*:\s*true/);
  });

  it('uses chat-typing-dot CSS class for three dots', () => {
    const source = readSource();
    const dotCount = (source.match(/chat-typing-dot/g) || []).length;
    expect(dotCount).toBeGreaterThanOrEqual(3);
  });

  it('navigates to timetable on Done and Back', () => {
    const source = readSource();
    const navCount = (source.match(/navigateTo\('timetable'\)/g) || []).length;
    expect(navCount).toBeGreaterThanOrEqual(2);
  });

  it('sets node status to complete on Done', () => {
    const source = readSource();
    expect(source).toContain("setNodeStatus(activeNodeId, 'complete')");
  });

  it('sets conditional status on Back (in-progress or incomplete)', () => {
    const source = readSource();
    expect(source).toContain("hasUserMessage ? 'in-progress' : 'incomplete'");
  });
});
