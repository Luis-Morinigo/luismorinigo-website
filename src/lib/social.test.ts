import { describe, expect, it } from 'vitest';
import { socialLinks } from './social';

describe('socialLinks', () => {
  it('returns every network in a fixed order', () => {
    expect(
      socialLinks({
        instagram: 'https://instagram.com/luis',
        linkedin: 'https://www.linkedin.com/in/luis',
        x: 'https://x.com/luis',
        github: 'https://github.com/luis',
      }),
    ).toEqual([
      { network: 'linkedin', href: 'https://www.linkedin.com/in/luis' },
      { network: 'github', href: 'https://github.com/luis' },
      { network: 'x', href: 'https://x.com/luis' },
      { network: 'instagram', href: 'https://instagram.com/luis' },
    ]);
  });

  it('keeps a network without URL, with a null href', () => {
    expect(socialLinks({ github: '', x: '   ', linkedin: undefined })).toEqual([
      { network: 'linkedin', href: null },
      { network: 'github', href: null },
      { network: 'x', href: null },
      { network: 'instagram', href: null },
    ]);
  });

  it('rejects values that are not https URLs', () => {
    expect(() => socialLinks({ x: 'x.com/luis' })).toThrow(/https URL/);
    expect(() => socialLinks({ x: 'http://x.com/luis' })).toThrow(/https URL/);
  });
});
