import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { generateMock } = vi.hoisted(() => ({ generateMock: vi.fn() }));
vi.mock('../utils/generateUserGuidePdf.js', () => ({ generateUserGuidePdf: generateMock }));
vi.mock('../auth/AuthContext.jsx', () => ({
  useAuth: () => ({ status: 'anon', message: null, retry: vi.fn() }),
}));

import DemoBar from '../demo/DemoBar.jsx';
import Landing from './Landing.jsx';

describe('Landing user guide download', () => {
  beforeEach(() => {
    generateMock.mockReset();
  });

  it('shows a loading state while the guide is being generated', async () => {
    let finishGeneration;
    generateMock.mockReturnValue(new Promise((resolve) => { finishGeneration = resolve; }));
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);

    expect(screen.getByRole('link', { name: 'TindaFlow home' })).toBeInTheDocument();
    expect(screen.queryByText('Che’s Tindahan')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gabay sa Tindahan (PDF)' }));

    const loadingButton = screen.getByRole('button', { name: /Preparing/ });
    expect(loadingButton).toBeDisabled();
    finishGeneration();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Gabay sa Tindahan (PDF)' })).toBeEnabled());
  });

  it('shows a clear error if generating the guide fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    generateMock.mockRejectedValue(new Error('PDF generation failed'));
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'Gabay sa Tindahan (PDF)' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The user guide could not be downloaded. Please try again.');
    vi.restoreAllMocks();
  });

  it('updates the sample checkout and change without submitting a real sale', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);

    await user.click(screen.getByRole('button', { name: 'Add Alaska Evap, ₱40.00' }));
    await user.type(screen.getByRole('spinbutton', { name: 'Cash received' }), '50');

    expect(screen.getByText('₱10.00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Complete sale' }));
    expect(screen.getByRole('status')).toHaveTextContent('Tapos na ang benta. Salamat!');
  });

  it('offers the demo as an owner or a cashier, without an account', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Try the demo' }));
    expect(screen.getByRole('link', { name: /View as owner/ })).toHaveAttribute('href', '/?demo=owner');
    expect(screen.getByRole('link', { name: /View as cashier/ })).toHaveAttribute('href', '/?demo=cashier');
  });

  it('opens the same demo choice from the sample checkout', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'try the demo' }));
    expect(screen.getByRole('link', { name: /View as owner/ })).toBeInTheDocument();
  });

  it('scrolls to landing sections without changing the HashRouter route', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Landing /></MemoryRouter>);
    const featureSection = document.getElementById('features');
    featureSection.scrollIntoView = vi.fn();
    const currentHash = window.location.hash;

    await user.click(screen.getAllByRole('link', { name: 'Features' })[0]);

    expect(featureSection.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(window.location.hash).toBe(currentHash);
  });
});

describe('inquiries from other stores', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('lets a visitor message or email when the contact settings are set', () => {
    vi.stubEnv('VITE_CONTACT_MESSENGER', 'sample.page');
    vi.stubEnv('VITE_CONTACT_EMAIL', 'hello@example.com');
    render(<MemoryRouter><Landing /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Gusto ko nito sa tindahan ko' })).toHaveAttribute('href', 'https://m.me/sample.page');
    expect(screen.getByRole('link', { name: 'O mag-email' }).getAttribute('href')).toMatch(/^mailto:hello@example\.com/);
  });

  it('works with only an email, and shows the address for computers without an email app', () => {
    vi.stubEnv('VITE_CONTACT_MESSENGER', '');
    vi.stubEnv('VITE_CONTACT_EMAIL', 'hello@example.com');
    render(<MemoryRouter><Landing /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Gusto ko nito sa tindahan ko' }).getAttribute('href')).toMatch(/^mailto:hello@example\.com/);
    expect(screen.getByText('hello@example.com')).toBeInTheDocument();
  });

  it('shows the same button in the demo', () => {
    vi.stubEnv('VITE_CONTACT_MESSENGER', 'sample.page');
    render(<DemoBar />);
    expect(screen.getByRole('link', { name: 'Gusto ko nito sa tindahan ko' })).toHaveAttribute('href', 'https://m.me/sample.page');
  });

  it('shows only sign-in on the website of a store that already uses the app', () => {
    vi.stubEnv('VITE_CONTACT_MESSENGER', '');
    vi.stubEnv('VITE_CONTACT_EMAIL', '');
    render(<MemoryRouter><Landing /></MemoryRouter>);
    expect(screen.queryByText('Gusto ko nito sa tindahan ko')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Magsimula na' })).toBeInTheDocument();
  });
});
