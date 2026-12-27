import { ViewIcon } from '../components/icons.jsx';
import { contactLinks, INQUIRY } from '../lib/contact.js';
import { DEMO, demoLink } from './mode.js';

// Plain links on purpose: each one reloads the page, so nothing from the demo stays behind.
export default function DemoBar() {
  const other = DEMO === 'owner' ? 'cashier' : 'owner';
  const [inquiry] = contactLinks();
  return (
    <div className="demo-bar" role="note" aria-label="Demo">
      <ViewIcon className="size-5" aria-hidden="true" />
      <span><strong>Demo, {DEMO} view.</strong> This is a made-up store. You can look around, but nothing is saved.</span>
      {inquiry && <a href={inquiry.href} target={inquiry.target} rel={inquiry.rel}>{INQUIRY}</a>}
      <a href={demoLink(other)}>View as {other}</a>
      <a href="/">Exit demo</a>
    </div>
  );
}
