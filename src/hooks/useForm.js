import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { markFieldError, markEditorError } from '../utils/fieldErrors';

/**
 * useForm - A reusable form hook for CRUD forms with image and description support.
 * @param {object} options
 *   - initialForm: initial form state object
 *   - data: array of items (for edit mode lookup)
 *   - id: current id (from params)
 *   - isEdit: boolean
 *   - fields: array of required field names (for validation)
 *   - onSubmit: function to call with form data
 *   - imageField: string (optional, e.g. 'image')
 *   - descriptionField: string (optional, e.g. 'description')
 */
export default function useForm({
  initialForm,
  data,
  id,
  isEdit,
  fields,
  onSubmit,
  imageField = 'image',
  descriptionField = 'description',
}) {
  const [form, setForm] = useState(initialForm);
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState([]);

  useEffect(() => {
    if (isEdit && data) {
      const item = data.find(g => g.id === id);
      if (item) {
        setForm({
          ...item,
          ...(item.value !== undefined ? { value: String(item.value) } : {}),
          ...(item.qty !== undefined ? { qty: String(item.qty) } : {}),
        });
        if (item[imageField]) setImagePreview(item[imageField]);
      }
    }
    // eslint-disable-next-line
  }, [id, isEdit, data]);

  const handleChange = e => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    setFieldErrors(fe => fe.filter(n => n !== name));
    setError('');
    setSuccess('');
  };

  // const handleImageChange = (e) => {
  //   const files = Array.from(e.target.files);

  //   setForm(prev => ({
  //     ...prev,
  //     images: files,
  //     imagePreviews: files.map(file => URL.createObjectURL(file))
  //   }));
  // };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    setForm(prev => ({
      ...prev,
      newImages: [...prev.newImages, ...files],
      imagePreviews: [
        ...prev.imagePreviews,
        ...files.map(file => URL.createObjectURL(file))
      ]
    }));
  };

  const handleDescriptionChange = useCallback((value) => {
    setForm(f => ({ ...f, [descriptionField]: value }));
    setFieldErrors(fe => fe.filter(n => n !== descriptionField));
    setError('');
    setSuccess('');
  }, [descriptionField]);

  const validate = () => {
    const missingKeys = fields.filter(field => !form[field]);
    setFieldErrors(missingKeys);
    missingKeys.forEach(k => (k === descriptionField ? markEditorError() : markFieldError(k)));
    const missing = missingKeys
      .map(field => field.charAt(0).toUpperCase() + field.slice(1));
    if (missing.length) {
      const msg = `Please fill the required field${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}`;
      setError(msg);
      toast.error(msg);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    console.log('handleSubmit called');
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    if (!validate()) {
      console.log("validation Faild")
      setLoading(false);
      return;
    }
    await onSubmit(form, { setError, setSuccess, setLoading });
    setLoading(false);
  };

  return {
    form,
    setForm,
    imagePreview,
    setImagePreview,
    loading,
    error,
    success,
    fieldErrors,
    setFieldErrors,
    handleChange,
    handleImageChange,
    handleDescriptionChange,
    handleSubmit,
    setError,
    setSuccess,
  };
}
