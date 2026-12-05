import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@/test/render';
import { UpdateNotice } from './UpdateNotice';

// Force the banner-present state deterministically (report §5, defect 1):
// an admin user, production mode, and a version store that already reports a
// newer release. `checked` is mocked false because UpdateNotice seeds its
// `dismissed` state from `checked`; in production the store flips to
// checked=true only after checkVersion() resolves, by which time the
// component has already mounted with dismissed=false.
vi.mock('next/navigation', () => ({
  usePathname: () => '/websites',
}));

vi.mock('@/components/hooks', () => ({
  useMessages: () => ({
    t: (id: string, values?: { version?: string }) =>
      values?.version ? `A new version of Umami ${values.version} is available!` : id,
    labels: { viewDetails: 'View details', dismiss: 'Dismiss' },
    messages: { newVersionAvailable: 'newVersionAvailable' },
  }),
}));

vi.mock('@/store/version', () => ({
  useVersion: () => ({
    latest: '3.5.0',
    checked: false,
    hasUpdate: true,
    releaseUrl: 'https://example.com/releases/v3.5.0',
  }),
  checkVersion: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

test('update notice renders in flow and never overlays the header', () => {
  vi.stubEnv('NODE_ENV', 'production');

  const { container } = render(
    <>
      <div data-test="mobile-nav-standin">MobileNav stand-in</div>
      <UpdateNotice user={{ isAdmin: true }} config={{}} />
    </>,
  );

  // Sanity: the forced state actually produced the banner. Without this the
  // overlay assertions below would pass vacuously on a null render.
  const alert = container.querySelector('[data-slot="alert"]');
  expect(alert).not.toBeNull();
  expect(screen.getByText(/new version of Umami v3\.5\.0 is available/i)).toBeInTheDocument();

  // The defect: the notice was a position:fixed full-width layer painted over
  // the MobileNav row, intercepting its taps. No ancestor of the alert (up to
  // the render root) may be overlay-positioned.
  const overlayAncestors: HTMLElement[] = [];
  let el: HTMLElement | null = alert as HTMLElement;
  while (el && el !== container) {
    if (el.style.position === 'fixed' || el.style.position === 'absolute') {
      overlayAncestors.push(el);
    }
    if (el.classList.contains('fixed') || el.classList.contains('absolute')) {
      overlayAncestors.push(el);
    }
    el = el.parentElement;
  }
  expect(overlayAncestors).toHaveLength(0);
});
