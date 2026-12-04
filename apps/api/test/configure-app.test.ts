import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, TestApp } from './support/test-app';

describe('configureApp', () => {
  let ta: TestApp;

  beforeEach(async () => {
    ta = await createTestApp();
  });

  afterEach(async () => {
    await ta.close();
  });

  it('trusts the first proxy (Caddy / Railway) for secure cookies and client IPs', () => {
    const express = ta.app.getHttpAdapter().getInstance() as { get(k: string): unknown };
    expect(express.get('trust proxy')).toBe(1);
  });
});
