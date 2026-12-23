// Shows a red border on required fields that are empty when a form is saved,
// for every form in the app.
const CLS = 'field-error';


// Native `required` check failed (fires for every invalid field, not just the first).
document.addEventListener('invalid', (e) => {
  e.target.classList?.add(CLS);
}, true);

// Clear the red border as soon as the user edits the field.
const clear = (e) => {
  const el = e.target;
  if (!el || !el.classList) return;
  el.classList.remove(CLS);
  const quill = el.closest && el.closest('.ql-container');
  if (quill) quill.classList.remove(CLS);
};
document.addEventListener('input', clear, true);
document.addEventListener('change', clear, true);

// Used by validation code that checks fields itself (not the browser).
export const markFieldError = (name) => {
  document.querySelectorAll(`form [name="${name}"]`).forEach((el) => el.classList.add(CLS));
};
export const markEditorError = () => {
  document.querySelectorAll('form .ql-container').forEach((el) => el.classList.add(CLS));
};

// Marks every empty required field and returns one message listing them all, or '' if none.
// missing: [{ name, label, editor? }]
export const reportMissing = (missing) => {
  if (!missing.length) return '';
  missing.forEach(m => (m.editor ? markEditorError() : markFieldError(m.name)));
  return `Please fill the required field${missing.length > 1 ? 's' : ''}: ${missing.map(m => m.label).join(', ')}`;
};
