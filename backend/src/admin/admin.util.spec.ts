import { UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseDateRange, parseOptionalRange } from './admin.util';

describe('parseDateRange', () => {
  it('returns [from, toExclusive) in Vietnam time', () => {
    const { from, to } = parseDateRange('2026-11-01', '2026-11-03');
    expect(from.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(to.toISOString()).toBe('2026-11-03T17:00:00.000Z');
  });

  it.each(['2026-13-01', '2026-02-31', '2026-00-10', 'abcd-ef-gh', '2026-1-1'])('rejects %s', (bad) => {
    expect(() => parseDateRange(bad, undefined)).toThrow(UnprocessableEntityException);
    expect(() => parseDateRange(undefined, bad)).toThrow(UnprocessableEntityException);
  });

  it('accepts a leap day only in leap years', () => {
    expect(() => parseDateRange('2028-02-29', '2028-03-01')).not.toThrow();
    expect(() => parseDateRange('2027-02-29', '2027-03-01')).toThrow(UnprocessableEntityException);
  });

  it('rejects from after to', () => {
    expect(() => parseDateRange('2026-11-05', '2026-11-01')).toThrow(UnprocessableEntityException);
  });
});

describe('parseOptionalRange', () => {
  it('leaves a missing end open instead of filling a default window', () => {
    expect(parseOptionalRange(undefined, undefined)).toEqual({ from: undefined, to: undefined });
    const onlyFrom = parseOptionalRange('2026-11-01', undefined);
    expect(onlyFrom.from?.toISOString()).toBe('2026-10-31T17:00:00.000Z');
    expect(onlyFrom.to).toBeUndefined();
    const onlyTo = parseOptionalRange(undefined, '2026-11-01');
    expect(onlyTo.from).toBeUndefined();
    expect(onlyTo.to?.toISOString()).toBe('2026-11-01T17:00:00.000Z');
  });

  it('validates real dates and ordering', () => {
    expect(() => parseOptionalRange('2026-02-31', undefined)).toThrow(UnprocessableEntityException);
    expect(() => parseOptionalRange('2026-11-05', '2026-11-01')).toThrow(UnprocessableEntityException);
  });
});
