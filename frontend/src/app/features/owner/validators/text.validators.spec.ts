import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { noWhitespaceOnly } from './text.validators';
import { formatMoneyUsd } from './money.validators';

describe('noWhitespaceOnly', () => {
  const validate = (value: unknown) =>
    noWhitespaceOnly()(new FormControl(value));

  it('rejects null, undefined, empty and whitespace-only text', () => {
    for (const value of [null, undefined, '', '   ', '\t\n']) {
      expect(validate(value), JSON.stringify(value)).toEqual({ required: true });
    }
  });

  it('accepts text with visible characters', () => {
    expect(validate('Gold')).toBeNull();
    expect(validate('  padded  ')).toBeNull();
  });
});

describe('formatMoneyUsd', () => {
  it('formats exact decimal text with grouping and two decimals', () => {
    expect(formatMoneyUsd('25')).toBe('$25.00');
    expect(formatMoneyUsd('99.5')).toBe('$99.50');
    expect(formatMoneyUsd('1000')).toBe('$1,000.00');
    expect(formatMoneyUsd('10.1200')).toBe('$10.12');
    expect(formatMoneyUsd('0007.5')).toBe('$7.50');
    expect(formatMoneyUsd('1234567890123456.78')).toBe('$1,234,567,890,123,456.78');
  });

  it('returns an empty string for text that is not a plain decimal', () => {
    for (const bad of ['', 'abc', '-5', '1e3', '1,000']) {
      expect(formatMoneyUsd(bad), bad).toBe('');
    }
  });
});
