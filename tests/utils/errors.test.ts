import { expect, it } from 'vitest';
import { errorTexts } from '@/i18n/errorTexts';
import { formatErrorMessage, isNotInRoom, isServerFull, needsRoomPassword, translateError } from '@/utils/errors';

it.each([
  ['TypeError: Failed to fetch'], ['Load failed'], ['NetworkError when attempting to fetch resource.'], ['Request timed out'],
  ['Response to preflight request does not pass access control check']
])('explains what a browser calls "%s"', text => {
  expect(formatErrorMessage(new Error(text))).toBe(errorTexts.unreachable);
  expect(formatErrorMessage(text)).toBe(errorTexts.unreachable);
});

it('shows what the database says, in whatever shape it arrives, and never an object', () => {
  expect(formatErrorMessage(new Error('Room not found.'))).toBe('Room not found.');
  expect(formatErrorMessage({ message: 'Room not found.', code: 'P0001' })).toBe('Room not found.');
  for (const nothing of [null, undefined, '', 7, {}, { message: 7 }]) expect(formatErrorMessage(nothing)).toBe(errorTexts.unknown);
});

it('knows the errors that the app answers by itself', () => {
  expect(isNotInRoom(new Error(errorTexts.notInRoom))).toBe(true);
  expect(isServerFull(new Error(errorTexts.serverFull))).toBe(true);
  expect(needsRoomPassword(new Error(errorTexts.roomPasswordNeeded))).toBe(true);
  expect(needsRoomPassword(new Error(errorTexts.roomPasswordWrong))).toBe(true);
  for (const is of [isNotInRoom, isServerFull, needsRoomPassword]) {
    expect(is(new Error('Something else'))).toBe(false);
    expect(is('text')).toBe(false);
  }
});

it('translates the errors it knows and leaves the others as they are', () => {
  const t = (key: string) => `<${key}>`;
  expect(translateError(errorTexts.serverFull, t)).toBe('<errors.serverFull>');
  expect(translateError('Teapot', t)).toBe('Teapot');
});
