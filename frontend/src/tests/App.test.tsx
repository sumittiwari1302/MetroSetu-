import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App';

describe('App multi-page navigation', () => {
  afterEach(() => {
    cleanup();
    window.history.pushState({}, '', '/');
  });

  it('renders Home hero heading and navigates across pages', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Your Journey\. Smarter with MetroSetu\./i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Fare Shield' }));
    expect(screen.getByRole('heading', { name: 'Auto Fare Shield' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'About' }));
    expect(
      screen.getByRole('heading', { name: /Your Intelligent Companion for Smarter Metro Travel/i }),
    ).toBeInTheDocument();
  });
});
