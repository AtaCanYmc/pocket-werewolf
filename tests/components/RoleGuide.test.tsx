import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import RoleGuideModal from '@/components/modals/RoleGuideModal';
import { ROLE_FIGURES } from '@/config/roleFigures';
import { ROLES } from '@/config/roles';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: () => ({ room: null }) }));

it('says how each role fared in the simulation', () => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  expect(Object.keys(ROLE_FIGURES).sort()).toEqual(Object.keys(ROLES).sort());
  render(<LanguageProvider><RoleGuideModal onClose={vi.fn()} /></LanguageProvider>);
  const witch = screen.getByRole('heading', { name: 'Witch' }).closest('li')!;
  const { wins, survives, firstNight } = ROLE_FIGURES.Witch;
  expect(within(witch).getByText(`Wins ${wins}%. Alive at the end ${survives}%, killed in the first night ${firstNight}%.`)).toBeInTheDocument();
});
