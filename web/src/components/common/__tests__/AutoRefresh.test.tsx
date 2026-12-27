import { act, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoRefresh } from '@/components/common/AutoRefresh';

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/en/computers',
  useRouter: () => router,
}));

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(state === 'hidden');
}

function turn(state: DocumentVisibilityState) {
  setVisibility(state);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
}

function pass(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

function goOffline() {
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  return () => {
    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
  };
}

function addDialog(open: boolean) {
  const dialog = document.createElement('dialog');
  dialog.open = open;
  document.body.append(dialog);
  return () => {
    dialog.open = false;
  };
}

const renderAutoRefresh = () =>
  render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <AutoRefresh />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.useFakeTimers();
  router.refresh.mockReset();
  setVisibility('visible');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.querySelectorAll('dialog').forEach((dialog) => dialog.remove());
});

describe('AutoRefresh', () => {
  it('renders nothing', () => {
    const { container } = renderAutoRefresh();

    expect(container).toBeEmptyDOMElement();
  });

  it('refreshes a visible page every 30 seconds', () => {
    renderAutoRefresh();

    pass(29);
    expect(router.refresh).not.toHaveBeenCalled();
    pass(1);
    expect(router.refresh).toHaveBeenCalledTimes(1);
    pass(60);
    expect(router.refresh).toHaveBeenCalledTimes(3);
  });

  it('does not refresh while the page is hidden', () => {
    renderAutoRefresh();
    pass(10);

    turn('hidden');
    pass(90);

    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('refreshes once when the page is visible again, then every 30 seconds', () => {
    renderAutoRefresh();
    pass(10);
    turn('hidden');
    pass(90);

    turn('visible');
    expect(router.refresh).toHaveBeenCalledTimes(1);

    pass(30);
    expect(router.refresh).toHaveBeenCalledTimes(2);
  });

  it('waits for a page that was opened in the background', () => {
    setVisibility('hidden');
    renderAutoRefresh();

    pass(90);
    expect(router.refresh).not.toHaveBeenCalled();

    turn('visible');
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('never refreshes after it is removed', () => {
    const { unmount } = renderAutoRefresh();
    pass(30);
    expect(router.refresh).toHaveBeenCalledTimes(1);

    unmount();
    pass(90);
    turn('hidden');
    turn('visible');

    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  { condition: 'the browser is offline', begin: goOffline },
  { condition: 'a dialog is open', begin: () => addDialog(true) },
])('AutoRefresh while $condition', ({ begin }) => {
  it('skips the interval and refreshes once at the next one afterwards', () => {
    renderAutoRefresh();
    const end = begin();

    pass(60);
    expect(router.refresh).not.toHaveBeenCalled();

    end();
    expect(router.refresh).not.toHaveBeenCalled();
    pass(30);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not refresh when the page becomes visible again', () => {
    renderAutoRefresh();
    const end = begin();
    turn('hidden');

    turn('visible');
    expect(router.refresh).not.toHaveBeenCalled();

    end();
    expect(router.refresh).not.toHaveBeenCalled();
    pass(30);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});

describe('AutoRefresh next to a closed dialog', () => {
  it('refreshes as usual', () => {
    addDialog(false);
    renderAutoRefresh();

    pass(30);

    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});
