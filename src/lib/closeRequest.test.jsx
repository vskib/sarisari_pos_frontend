import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('./api.js', () => ({ api: vi.fn(async () => ({ data: [], now: '2026-12-28T00:00:00Z' })) }));
const profile = { id: 'me', role: 'owner', full_name: 'Ana', store_name: 'Store' };
vi.mock('../auth/AuthContext.jsx', () => ({ useAuth: () => ({ profile, isOwner: true }) }));

import Layout from '../components/Layout.jsx';
import Modal from '../components/Modal.jsx';
import NotificationBell from '../components/NotificationBell.jsx';

/** Like the browser's own: used up once it closes, and only the newest one hears Back. */
class FakeCloseWatcher {
  static all = [];
  static get live() { return FakeCloseWatcher.all.filter((watcher) => !watcher.done); }
  constructor() { this.done = false; FakeCloseWatcher.all.push(this); }
  destroy() { this.done = true; }
}
const back = () => act(() => { const top = FakeCloseWatcher.live.at(-1); top.done = true; top.onclose(); });

describe('Back, where the browser reports it', () => {
  beforeEach(() => { FakeCloseWatcher.all = []; vi.stubGlobal('CloseWatcher', FakeCloseWatcher); });
  afterEach(() => vi.unstubAllGlobals());

  it('closes only the top dialog', () => {
    const [under, top] = [vi.fn(), vi.fn()];
    render(<><Modal title="Under" onClose={under} /><Modal title="Top" onClose={top} /></>);
    back();
    expect([under.mock.calls.length, top.mock.calls.length]).toEqual([0, 1]);
  });

  it('keeps a dialog that is saving, and closes it on a later Back', () => {
    let finish;
    function Saving() {
      const [busy, setBusy] = useState(true); const [open, setOpen] = useState(true);
      finish = () => setBusy(false);
      return open && <Modal title="Saving" onClose={() => { if (!busy) setOpen(false); }} />;
    }
    render(<Saving />);
    back();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(FakeCloseWatcher.live).toHaveLength(1);
    act(() => finish());
    back();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(FakeCloseWatcher.live).toHaveLength(0);
  });

  it('does not close a dialog that cannot be dismissed', () => {
    const onClose = vi.fn();
    render(<Modal title="Sale complete" dismissible={false} onClose={onClose} />);
    back(); back();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('uses the newest onClose without making a new watcher', () => {
    const [first, second] = [vi.fn(), vi.fn()];
    const { rerender } = render(<Modal title="T" onClose={first} />);
    rerender(<Modal title="T" onClose={second} />);
    expect(FakeCloseWatcher.all).toHaveLength(1);
    back();
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
  });

  it('cleans up when closed', () => {
    render(<Modal title="T" onClose={() => {}} />).unmount();
    expect([FakeCloseWatcher.all.length, FakeCloseWatcher.live.length]).toEqual([1, 0]);
  });

  it('closes the notification list', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><NotificationBell profile={profile} /></MemoryRouter>);
    expect(FakeCloseWatcher.live).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /^Notifications/ }));
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();
    back();
    expect(screen.queryByRole('region', { name: 'Notifications' })).not.toBeInTheDocument();
  });

  it('closes the More menu', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Layout /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'More navigation' }));
    expect(screen.getByRole('navigation', { name: 'More navigation' })).toBeInTheDocument();
    back();
    expect(screen.queryByRole('navigation', { name: 'More navigation' })).not.toBeInTheDocument();
  });
});

it('without CloseWatcher, Esc closes only the top dialog', async () => {
  const user = userEvent.setup(); const under = vi.fn();
  function Two() {
    const [open, setOpen] = useState(true);
    return <><Modal title="Under" onClose={under} />{open && <Modal title="Top" onClose={() => setOpen(false)} />}</>;
  }
  render(<Two />);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: 'Top' })).not.toBeInTheDocument();
  expect(under).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  expect(under).toHaveBeenCalledTimes(1);
});
