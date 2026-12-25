import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useShareLink } from '@/hooks/useShareLink';

const link = { title: '', text: '', url: 'https://example.com/?code=WOLF' };
const refuse = () => vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });

beforeEach(refuse);
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'execCommand');
  document.body.replaceChildren();
});

/** jsdom has no execCommand. This one notes what is selected, and where. */
function allowOldCopy(works: boolean) {
  const copied: { text: string; inDialog: boolean }[] = [];
  document.execCommand = () => {
    const field = document.activeElement as HTMLTextAreaElement;
    copied.push({ text: field.value, inDialog: field.closest('dialog') !== null });
    return works;
  };
  return copied;
}

it('copies the link the old way, inside the open dialog, when the clipboard is refused', async () => {
  const copied = allowOldCopy(true);
  document.body.innerHTML = '<dialog open><button>Copy</button></dialog>';
  const button = document.querySelector('button')!;
  button.focus();
  const { result } = renderHook(() => useShareLink(link));
  await act(() => result.current.copy());
  expect(copied).toEqual([{ text: link.url, inDialog: true }]);
  expect(result.current.copied).toBe(true);
  expect(document.activeElement).toBe(button);
  expect(document.querySelector('textarea')).toBeNull();
});

it('does not claim to have copied when that fails too', async () => {
  allowOldCopy(false);
  const { result } = renderHook(() => useShareLink(link));
  await act(() => result.current.copy());
  expect(result.current.copied).toBe(false);
});
