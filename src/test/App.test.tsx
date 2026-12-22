import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { AdSlot } from '../components/AdSlot';

describe('CardMint Studio App', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    delete window.__CARDMINT_INITIAL_MODE__;
  });

  it('switches modes and toggles KO/EN locale', () => {
    render(<App />);
    const toggleBtn = screen.getByRole('button', { name: 'Switch language' });
    const startedInEn = toggleBtn.textContent?.includes('EN');

    fireEvent.click(toggleBtn);
    if (startedInEn) {
      expect(screen.getAllByText('카드뉴스').length).toBeGreaterThan(0);
      fireEvent.click(screen.getAllByRole('button', { name: '앱·웹 목업' })[0]!);
      expect(screen.getByText(/스크린샷 이미지/)).toBeInTheDocument();
    } else {
      expect(screen.getAllByText('Carousel').length).toBeGreaterThan(0);
      fireEvent.click(screen.getAllByRole('button', { name: 'Mockup' })[0]!);
      expect(screen.getByText(/Screenshot Image/i)).toBeInTheDocument();
    }
  });

  it('opens UpgradeModal when exceeding Free 3-slide carousel cap and validates invalid keys', async () => {
    render(<App />);
    // Default carousel already has 3 slides (at Free cap), clicking Add Slide opens UpgradeModal
    const addSlideBtn = screen.getByRole('button', { name: /슬라이드 추가|Add Slide/i });
    fireEvent.click(addSlideBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/CMPRO1/i);
    fireEvent.change(input, { target: { value: 'NOT-A-REAL-KEY' } });
    fireEvent.click(screen.getByRole('button', { name: /키 인증|Verify/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  it('hides AdSlot completely for Pro users', () => {
    const { container, rerender } = render(
      <AdSlot locale="en" isPro={false} onOpenUpgrade={() => undefined} />,
    );
    expect(container.firstChild).not.toBeNull();

    rerender(<AdSlot locale="en" isPro={true} onOpenUpgrade={() => undefined} />);
    expect(container.firstChild).toBeNull();
  });
});
