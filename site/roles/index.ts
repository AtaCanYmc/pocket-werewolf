import { LanguageCode, RoleId } from '@/types/game';
import de from './de';
import en from './en';
import fr from './fr';
import tr from './tr';

/** What the page of a role says besides its description in the game. docs/ROLES.md has the exact rules. */
export interface RolePageText {
  /** Title of the browser tab and of search results, with {name} */
  title: string;
  back: string;
  rules: string;
  tips: string;
  figures: string;
  roles: Record<RoleId, { rules: string; tips: string[] }>;
}

export const ROLE_PAGES: Record<LanguageCode, RolePageText> = { tr, en, de, fr };
