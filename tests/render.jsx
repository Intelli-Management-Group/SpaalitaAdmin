import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext';

const Location = () => <div data-testid="location">{useLocation().pathname}</div>;

/** Renders a page at `url`, matched by `path`, inside the router and auth provider. */
export function renderPage(element, { url = '/', path = url, state } = {}) {
  const user = userEvent.setup();
  const view = render(
    <AuthProvider>
      <MemoryRouter initialEntries={[{ pathname: url, state }]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={null} />
        </Routes>
        <Location />
      </MemoryRouter>
    </AuthProvider>
  );
  return { user, ...view };
}

/** The control that follows a <label> with this text (the app's labels have no htmlFor). */
export function field(container, label) {
  const el = [...container.querySelectorAll('label')].find((l) => l.textContent.trim() === label);
  if (!el) throw new Error(`No label "${label}"`);
  return el.parentElement.querySelector('input, select, textarea');
}

export const byName = (container, name) => container.querySelector(`[name="${name}"]`);
