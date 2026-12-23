import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { reportMissing } from '../../utils/fieldErrors';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import PageTitle from '../../components/PageTitle/PageTitle';
import Button from '../../components/Button/Button';
import { createSeoPage, getSeoPageById, updateSeoPage } from '../../services/seoService';
import '../GiftCard/EditGiftCard.css';

const emptyForm = {
  slug: '',
  path: '/',
  canonicalUrl: 'https://spaalita.ca/',
  title: '',
  description: '',
  keywords: '',
  h1: '',
  aiOverview: '',
  sections: [],
  faqs: [],
  jsonLd: {},
  ogTitle: '',
  ogDescription: '',
  ogImage: '',
  robots: 'index, follow',
  status: 'active',
};

const SeoForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id && id !== 'new');
  const [form, setForm] = useState(emptyForm);
  const [sectionsText, setSectionsText] = useState('[]');
  const [faqsText, setFaqsText] = useState('[]');
  const [jsonLdText, setJsonLdText] = useState('{}');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      setLoading(true);
      const response = await getSeoPageById(id);
      if (response.success && response.data) {
        const data = response.data;
        setForm({
          slug: data.slug || '',
          path: data.path || '/',
          canonicalUrl: data.canonicalUrl || '',
          title: data.title || '',
          description: data.description || '',
          keywords: data.keywords || '',
          h1: data.h1 || '',
          aiOverview: data.aiOverview || '',
          sections: data.sections || [],
          faqs: data.faqs || [],
          jsonLd: data.jsonLd || {},
          ogTitle: data.ogTitle || '',
          ogDescription: data.ogDescription || '',
          ogImage: data.ogImage || '',
          robots: data.robots || 'index, follow',
          status: data.status || 'active',
        });
        setSectionsText(JSON.stringify(data.sections || [], null, 2));
        setFaqsText(JSON.stringify(data.faqs || [], null, 2));
        setJsonLdText(JSON.stringify(data.jsonLd || {}, null, 2));
      } else {
        setError(response.error || 'Failed to fetch SEO page');
      }
      setLoading(false);
    })();
  }, [id, isEdit]);

  const setField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const parseJson = (text, fieldName) => {
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${fieldName} must be valid JSON`);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const requiredSeo = [['slug', 'Page slug'], ['path', 'Page path'], ['canonicalUrl', 'Canonical URL'], ['title', 'Meta title'], ['description', 'Meta description'], ['h1', 'H1 heading']];
    const msg = reportMissing(requiredSeo.filter(([k]) => !String(form[k] ?? '').trim()).map(([name, label]) => ({ name, label })));
    if (msg) {
      setError(msg);
      toast.error(msg);
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        sections: parseJson(sectionsText, 'Sections'),
        faqs: parseJson(faqsText, 'FAQs'),
        jsonLd: parseJson(jsonLdText, 'JSON-LD'),
      };
      const response = isEdit ? await updateSeoPage(id, payload) : await createSeoPage(payload);
      if (response.success) {
        toast.success(isEdit ? 'SEO page updated successfully' : 'SEO page created successfully');
        navigate('/seo');
      } else {
        setError(response.message || response.error || 'Failed to save SEO page');
      }
    } catch (exception) {
      setError(exception.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="edit-product-page">
        <div className="edit-form-card">
          <PageTitle
            title={isEdit ? 'Edit SEO Page' : 'Add SEO Page'}
            subTitle="Control search, social, heading, FAQ, and structured-data settings."
            button={false}
          />
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={handleSubmit} className="edit-form" noValidate>
            {[
              ['slug', 'Page slug', 'text'],
              ['path', 'Page path', 'text'],
              ['canonicalUrl', 'Canonical URL', 'url'],
              ['title', 'Meta title', 'text'],
              ['description', 'Meta description', 'text'],
              ['keywords', 'Meta keywords', 'text'],
              ['h1', 'H1 heading', 'text'],
              ['ogTitle', 'Open Graph title', 'text'],
              ['ogDescription', 'Open Graph description', 'text'],
              ['ogImage', 'Open Graph image URL', 'url'],
              ['robots', 'Robots directive', 'text'],
            ].map(([name, label, type]) => (
              <div className="form-row" key={name}>
                <div className="form-group form-group-full">
                  <label className="form-label">{label}</label>
                  <input
                    name={name}
                    type={type}
                    value={form[name]}
                    onChange={setField}
                    className="form-input"
                  />
                </div>
              </div>
            ))}
            <div className="form-row">
              <div className="form-group form-group-full">
                <label className="form-label">Status</label>
                <select name="status" value={form.status} onChange={setField} className="form-input">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group form-group-full">
                <label className="form-label">AI Overview</label>
                <textarea name="aiOverview" value={form.aiOverview} onChange={setField} className="form-input" rows="4" />
              </div>
            </div>
            {[
              ['Sections JSON', sectionsText, setSectionsText],
              ['FAQs JSON', faqsText, setFaqsText],
              ['JSON-LD schema', jsonLdText, setJsonLdText],
            ].map(([label, value, setter]) => (
              <div className="form-row" key={label}>
                <div className="form-group form-group-full">
                  <label className="form-label">{label}</label>
                  <textarea value={value} onChange={(event) => setter(event.target.value)} className="form-input" rows="8" />
                </div>
              </div>
            ))}
            <div className="form-actions">
              <Button type="submit" className="btn-add" disabled={loading}>
                {loading ? 'Saving...' : 'Save SEO Page'}
              </Button>
              <Button type="button" className="btn-secondary" onClick={() => navigate('/seo')} variant="secondary">
                Cancel
              </Button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SeoForm;
