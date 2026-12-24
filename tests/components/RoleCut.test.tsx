import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ROLES } from '@/config/roles';
import RoleCut from '@/woodcut/RoleCut';

// Someone who glimpses the page of a neighbor must not learn a side from the color
it.each(Object.values(ROLES).map(role => role.id))('has red in the picture of %s', role => {
  const { container } = render(<RoleCut role={role} />);
  expect(container.querySelector('.cut-red')).not.toBeNull();
});
