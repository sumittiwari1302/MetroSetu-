import { lazy } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/context/LanguageContext';
import { Dashboard } from '@/pages/Dashboard';

function setNavigatorOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
}

describe('AppShell & Dashboard', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    document.documentElement.lang = 'en';
    setNavigatorOnline(true);
  });

  afterEach(() => {
    cleanup();
    setNavigatorOnline(true);
    window.localStorage?.clear?.();
  });

  it('switches between all five commuter tabs and updates active tabpanel', () => {
    render(
      <LanguageProvider>
        <Dashboard />
      </LanguageProvider>,
    );

    const stationsTab = screen.getByRole('tab', { name: 'Stations' });
    expect(stationsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Pink Line Station Intelligence');

    const tabExpectations = [
      { tab: 'Interchange', heading: 'District Court Interchange Guide' },
      { tab: 'Shuttles', heading: 'Last-Mile Shuttle Discovery' },
      { tab: 'Auto Fare', heading: 'Auto Fare Shield' },
      { tab: 'Assistant', heading: 'Multilingual Gemini Assistant' },
      { tab: 'Stations', heading: 'Pink Line Station Intelligence' },
    ];

    for (const { tab, heading } of tabExpectations) {
      const targetTab = screen.getByRole('tab', { name: tab });
      fireEvent.click(targetTab);
      expect(targetTab).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel')).toHaveTextContent(heading);
    }
  });

  it('supports keyboard navigation across tabs with ArrowRight, ArrowLeft, Home, and End', () => {
    render(
      <LanguageProvider>
        <Dashboard />
      </LanguageProvider>,
    );

    const stationsTab = screen.getByRole('tab', { name: 'Stations' });
    stationsTab.focus();
    expect(stationsTab).toHaveFocus();

    fireEvent.keyDown(stationsTab, { key: 'ArrowRight' });
    const interchangeTab = screen.getByRole('tab', { name: 'Interchange' });
    expect(interchangeTab).toHaveAttribute('aria-selected', 'true');
    expect(interchangeTab).toHaveFocus();

    fireEvent.keyDown(interchangeTab, { key: 'End' });
    const assistantTab = screen.getByRole('tab', { name: 'Assistant' });
    expect(assistantTab).toHaveAttribute('aria-selected', 'true');
    expect(assistantTab).toHaveFocus();

    fireEvent.keyDown(assistantTab, { key: 'ArrowLeft' });
    const fareTab = screen.getByRole('tab', { name: 'Auto Fare' });
    expect(fareTab).toHaveAttribute('aria-selected', 'true');
    expect(fareTab).toHaveFocus();

    fireEvent.keyDown(fareTab, { key: 'Home' });
    expect(stationsTab).toHaveAttribute('aria-selected', 'true');
    expect(stationsTab).toHaveFocus();
  });

  it('toggles UI chrome between English, Marathi, and Hindi', () => {
    render(
      <LanguageProvider>
        <Dashboard />
      </LanguageProvider>,
    );

    const enButton = screen.getByRole('button', { name: 'Switch language to English' });
    const mrButton = screen.getByRole('button', { name: 'भाषा मराठी निवडा' });
    const hiButton = screen.getByRole('button', { name: 'भाषा हिन्दी चुनें' });

    expect(enButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.lang).toBe('en');

    fireEvent.click(mrButton);
    expect(mrButton).toHaveAttribute('aria-pressed', 'true');
    expect(enButton).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.lang).toBe('mr');
    expect(screen.getByRole('tab', { name: 'स्थानके' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'प्रवासी कृती केंद्र' })).toBeInTheDocument();

    fireEvent.click(hiButton);
    expect(hiButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.lang).toBe('hi');
    expect(screen.getByRole('tab', { name: 'स्टेशन' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'यात्री एक्शन हब' })).toBeInTheDocument();
  });

  it('updates online/offline indicator dynamically when network state changes', () => {
    render(
      <LanguageProvider>
        <Dashboard />
      </LanguageProvider>,
    );

    const statusPill = screen.getByRole('status', { name: /Network status:/i });
    expect(statusPill).toHaveTextContent('Online');
    expect(statusPill).toHaveAttribute('data-online', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    act(() => {
      setNavigatorOnline(false);
      window.dispatchEvent(new Event('offline'));
    });

    expect(statusPill).toHaveTextContent('Offline');
    expect(statusPill).toHaveAttribute('data-online', 'false');
    expect(screen.getByRole('alert')).toHaveTextContent('Offline Mode');

    act(() => {
      setNavigatorOnline(true);
      window.dispatchEvent(new Event('online'));
    });

    expect(statusPill).toHaveTextContent('Online');
    expect(statusPill).toHaveAttribute('data-online', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('supports modular lazy feature panels plugged into Dashboard slots', async () => {
    const LazyCustomStations = lazy(async () => ({
      default: function CustomStationsPanel() {
        return <div>Custom Pink Line Panel Loaded</div>;
      },
    }));

    render(
      <LanguageProvider>
        <Dashboard panels={{ stations: LazyCustomStations }} />
      </LanguageProvider>,
    );

    expect(await screen.findByText('Custom Pink Line Panel Loaded')).toBeInTheDocument();
  });

  it('switches tabs via Quick Action Cards and syncs navigation active state', () => {
    render(
      <LanguageProvider initialLanguage="en">
        <Dashboard />
      </LanguageProvider>,
    );

    const openButtons = screen.getAllByRole('button', { name: 'Open module' });
    expect(openButtons).toHaveLength(5);

    // Click the Shuttles quick action card (index 2)
    fireEvent.click(openButtons[2]);
    expect(screen.getByRole('tab', { name: 'Shuttles' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Last-Mile Shuttle Discovery');
  });

  it('renders offline indicator immediately if mounted while offline', () => {
    setNavigatorOnline(false);

    render(
      <LanguageProvider initialLanguage="en">
        <Dashboard />
      </LanguageProvider>,
    );

    const statusPill = screen.getByRole('status', { name: /Network status:/i });
    expect(statusPill).toHaveTextContent('Offline');
    expect(statusPill).toHaveAttribute('data-online', 'false');
    expect(screen.getByRole('alert')).toHaveTextContent('Offline Mode');
  });
});
