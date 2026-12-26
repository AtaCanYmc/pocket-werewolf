import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ProfileFields from '@/components/home/ProfileFields';
import { LanguageProvider } from '@/context/LanguageContext';
import { AVATARS } from '@/utils/session';

it('saves a name when the field is left, and a head at once', () => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  const onChange = vi.fn();
  const onSave = vi.fn();
  const profile = { name: 'Ada', avatar: AVATARS[0] };
  render(<LanguageProvider><ProfileFields profile={profile} onChange={onChange} onSave={onSave} /></LanguageProvider>);

  const name = screen.getByLabelText('Player Name');
  fireEvent.change(name, { target: { value: 'Bora' } });
  expect(onChange).toHaveBeenLastCalledWith({ ...profile, name: 'Bora' });
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.blur(name);
  expect(onSave).toHaveBeenLastCalledWith(profile);

  fireEvent.click(screen.getByRole('button', { name: 'Change Avatar' }));
  expect(screen.getByRole('button', { name: `1 / ${AVATARS.length}` })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: `3 / ${AVATARS.length}` }));
  expect(onSave).toHaveBeenLastCalledWith({ ...profile, avatar: AVATARS[2] });
  expect(screen.queryByRole('group')).toBeNull();
});
