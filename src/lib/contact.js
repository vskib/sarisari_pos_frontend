// How another store's owner can ask for the app. Set these only on the main website: without them no inquiry button shows,
// so the website of a store that already uses the app does not advertise to its own cashiers.
export const INQUIRY = 'Gusto ko nito sa tindahan ko';

const SUBJECT = 'Inquiry: TindaFlow para sa tindahan ko';
const BODY = [
  'Hi! Interesado akong gamitin ang TindaFlow sa tindahan ko.',
  '',
  'Pakisagutan ang mga ito bago i-send:',
  '',
  '1. Pangalan mo: ',
  '2. Pangalan ng tindahan: ',
  '3. Lugar (barangay at bayan o lungsod): ',
  '4. Cellphone number: ',
  '5. Ilan ang gagamit (may-ari at mga tindera): ',
  '6. Gagamitin sa (phone, tablet, o laptop): ',
  '7. Mga tanong mo: ',
  '',
  'Salamat!',
].join('\r\n');   // email links need this kind of line break

/** The ways to send an inquiry, the preferred one first. Empty when none is set, or when a value is not valid. */
export function contactLinks(env = import.meta.env) {
  const messenger = (env.VITE_CONTACT_MESSENGER ?? '').trim();
  const email = (env.VITE_CONTACT_EMAIL ?? '').trim();
  const links = [];
  if (/^[A-Za-z0-9.]+$/.test(messenger)) links.push({ type: 'messenger', href: `https://m.me/${messenger}`, target: '_blank', rel: 'noopener noreferrer' });
  if (/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email)) links.push({ type: 'email', address: email, href: `mailto:${email}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(BODY)}` });
  return links;
}
