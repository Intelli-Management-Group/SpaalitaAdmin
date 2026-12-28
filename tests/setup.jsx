import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import axios from 'axios';
import { fakeAdapter, resetApi } from './fakeApi';

// Every request goes to the in-memory fake API. This must run before
// src/services/api.js creates its axios instance.
axios.defaults.adapter = fakeAdapter;

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
  ToastContainer: () => null,
}));

// Quill needs real browser layout; a textarea is enough to test form behaviour
vi.mock('react-quill', () => ({
  default: ({ value, onChange }) => (
    <div className="ql-container">
      <textarea aria-label="Rich text editor" value={value || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  ),
}));

// The icon barrel opens thousands of files (EMFILE on Windows); Login only needs these two
vi.mock('@mui/icons-material', () => ({ Visibility: () => null, VisibilityOff: () => null }));

window.scrollTo = vi.fn();
URL.createObjectURL = vi.fn(() => 'blob:preview');
URL.revokeObjectURL = vi.fn();

beforeEach(() => {
  resetApi();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  vi.useRealTimers();
  vi.clearAllMocks();
});
