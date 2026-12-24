import { afterEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ToastContainer from '@/components/common/ToastContainer';
import { LanguageProvider } from '@/context/LanguageContext';
import { ToastProvider, useToast } from '@/context/ToastContext';

afterEach(() => { delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover; });

it('goes on top again for each new message, and can be closed', () => {
  // jsdom has no popovers
  const showPopover = vi.fn();
  Object.assign(HTMLElement.prototype, { showPopover });
  localStorage.setItem('PW_LANGUAGE', 'en');
  let toast!: ReturnType<typeof useToast>;
  const Sender = () => { toast = useToast(); return null; };
  // The box is never "open" here, so hidePopover is not needed
  vi.spyOn(HTMLElement.prototype, 'matches').mockReturnValue(false);
  render(<LanguageProvider><ToastProvider><Sender /><ToastContainer /></ToastProvider></LanguageProvider>);

  act(() => toast.showError('First'));
  act(() => toast.showError('Second'));
  expect(showPopover).toHaveBeenCalledTimes(2);
  vi.restoreAllMocks();

  fireEvent.click(screen.getAllByRole('button', { name: 'Close', hidden: true })[0]);
  expect(screen.getAllByRole('alert', { hidden: true })).toHaveLength(1);
});
