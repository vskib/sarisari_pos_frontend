import { describe, expect, it } from 'vitest';
import { contactLinks } from './contact.js';

describe('inquiry links', () => {
  it('has none when nothing is set', () => {
    expect(contactLinks({})).toEqual([]);
    expect(contactLinks({ VITE_CONTACT_MESSENGER: ' ', VITE_CONTACT_EMAIL: '' })).toEqual([]);
  });
  it('puts Messenger first, then email', () => {
    const links = contactLinks({ VITE_CONTACT_MESSENGER: 'sample.page', VITE_CONTACT_EMAIL: 'hello@example.com' });
    expect(links.map((link) => link.type)).toEqual(['messenger', 'email']);
    expect(links[0].href).toBe('https://m.me/sample.page');
    expect(links[1].href).toMatch(/^mailto:hello@example\.com\?subject=Inquiry/);
    const body = new URL(links[1].href).searchParams.get('body');
    expect(body).toContain('\r\n2. Pangalan ng tindahan: \r\n');
    expect(body).toContain('4. Cellphone number: ');
  });
  it('ignores values that are not a username or an email address', () => {
    expect(contactLinks({ VITE_CONTACT_MESSENGER: 'https://facebook.com/page', VITE_CONTACT_EMAIL: 'not an email' })).toEqual([]);
  });
});
