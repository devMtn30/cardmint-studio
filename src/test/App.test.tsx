import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { AdSlot } from '../components/AdSlot';
import { createInitialState } from '../data/presets';
import { encodeStudioState } from '../lib/stateCodec';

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

  it('normalizes a Pro share link (#state=) for Free users so export never deadlocks', () => {
    const proShared = createInitialState('en', 'quote');
    proShared.showWatermark = false;
    proShared.exportScale = 4;
    const { hash } = encodeStudioState(proShared);
    window.history.replaceState(null, '', `/${hash}`);

    render(<App />);
    expect(screen.getByRole('button', { name: /Export PNG|PNG 다운로드/i })).toBeInTheDocument();
  });

  it('resets templateId to Free template when switching modes away from a Pro template', () => {
    render(<App />);
    // Click the PRO carousel template, then switch to Quote mode
    const proCard = screen.getByText(/Founder Gold Deck|파운더 골드 덱/i).closest('button');
    expect(proCard).not.toBeNull();
    fireEvent.click(proCard!);
    expect(screen.getByRole('button', { name: /Unlock with Pro|Pro에서 해제/i })).toBeInTheDocument();

    const quoteTab = screen.getAllByRole('button', { name: /Quote Card|인용 카드/i })[0]!;
    fireEvent.click(quoteTab);
    expect(screen.getByRole('button', { name: /Export PNG|PNG 다운로드/i })).toBeInTheDocument();
  });

  it('preserves user-edited copy when toggling KO/EN locale', () => {
    render(<App />);
    const quoteTab = screen.getAllByRole('button', { name: /Quote Card|인용 카드/i })[0]!;
    fireEvent.click(quoteTab);

    const textarea = screen.getByLabelText(/Quote Text|인용 문구/i);
    fireEvent.change(textarea, { target: { value: 'My custom unedited quote text' } });

    const toggleBtn = screen.getByRole('button', { name: 'Switch language' });
    fireEvent.click(toggleBtn);
    expect(screen.getByDisplayValue('My custom unedited quote text')).toBeInTheDocument();
  });

  it('closes UpgradeModal on Escape and hides internal docs paths from end users', async () => {
    render(<App />);
    const upgradeBtn = screen.getAllByRole('button', { name: /Upgrade Pro|Pro 업그레이드/i })[0]!;
    fireEvent.click(upgradeBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).not.toContain('docs/REVENUE_ACTIVATION.md');

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
