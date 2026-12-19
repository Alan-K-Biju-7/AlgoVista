import { parseNumberInput } from './parseNumberInput';

describe('parseNumberInput', () => {
  it('accepts finite numbers', () => {
    expect(parseNumberInput(' 42 ')).toEqual({ value: 42 });
    expect(parseNumberInput('-3.5')).toEqual({ value: -3.5 });
  });
  it('rejects empty, NaN, Infinity and huge values', () => {
    for (const raw of ['', '   ', 'abc', '1e999', 'Infinity', '5000000']) {
      expect(parseNumberInput(raw).error).toBeTruthy();
    }
  });
  it('enforces integers when asked', () => {
    expect(parseNumberInput('3.5', { integer: true }).error).toMatch(/whole number/);
    expect(parseNumberInput('7', { integer: true })).toEqual({ value: 7 });
  });
});
