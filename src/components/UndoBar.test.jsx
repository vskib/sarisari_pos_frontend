import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import UndoBar from './UndoBar.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const wait = (ms) => act(() => vi.advanceTimersByTime(ms));
const show = () => { const onExpire = vi.fn(); render(<UndoBar text="Removed Ice" onUndo={() => {}} onExpire={onExpire} />); return onExpire; };

it('expires after 6 seconds', () => {
  const onExpire = show();
  wait(5999); expect(onExpire).not.toHaveBeenCalled();
  wait(1); expect(onExpire).toHaveBeenCalledTimes(1);
});

it.each([
  ['hovered', (bar) => fireEvent.pointerEnter(bar), (bar) => fireEvent.pointerLeave(bar)],
  ['focused', () => act(() => screen.getByRole('button').focus()), () => act(() => screen.getByRole('button').blur())],
])('waits while %s', (_, start, stop) => {
  const onExpire = show(); const bar = screen.getByText('Removed Ice').parentElement;
  wait(4000); start(bar); wait(10_000);
  expect(onExpire).not.toHaveBeenCalled();
  stop(bar);
  wait(1999); expect(onExpire).not.toHaveBeenCalled();
  wait(1); expect(onExpire).toHaveBeenCalledTimes(1);
});
