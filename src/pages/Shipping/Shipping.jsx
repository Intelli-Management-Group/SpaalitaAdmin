import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import PageTitle from '../../components/PageTitle/PageTitle';
import Button from '../../components/Button/Button';
import GlobalLoader from '../../components/Loader/GlobalLoader';
import '../GiftCard/EditGiftCard.css';
import { reportMissing, markFieldError } from '../../utils/fieldErrors';
import { getShippingSettings, updateShippingSettings } from '../../services/shippingService';

const Shipping = () => {
    const [flatRate, setFlatRate] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getShippingSettings().then(resp => {
            if (resp?.success) {
                setFlatRate(String(resp.data.flatRate));
            } else {
                setLoadError(resp?.error || 'Failed to fetch shipping settings');
            }
            setLoading(false);
        });
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const msg = reportMissing(flatRate.trim() ? [] : [{ name: 'flatRate', label: 'Flat shipping rate' }]);
        if (msg) {
            setError(msg);
            return;
        }
        const rate = Number(flatRate);
        if (!(rate >= 0 && rate <= 10000)) {
            markFieldError('flatRate');
            setError('Flat shipping rate must be between 0 and 10000');
            return;
        }

        setSaving(true);
        const resp = await updateShippingSettings(rate);

        if (resp?.success) {
            setFlatRate(String(resp.data.flatRate));
            toast.success(resp.message);
        } else {
            setError(resp?.error || 'Failed to update shipping rate');
        }
        setSaving(false);
    };

    return (
        <DashboardLayout>
            <div className="edit-product-page">
                <div className="edit-form-card">
                    <PageTitle
                        title="Shipping"
                        subTitle="Set the flat shipping rate charged at checkout."
                        button={false}
                    />
                    {error && <div className="error-banner">{error}</div>}

                    {loading ? (
                        <GlobalLoader text="Loading shipping settings..." />
                    ) : loadError ? (
                        <div className="empty-state">{loadError}</div>
                    ) : (
                        <form className="edit-form" onSubmit={handleSubmit} noValidate>
                            <div className="form-row">
                                <div className="form-group form-group-full">
                                    <label htmlFor="flatRate" className="form-label form-label-required">Flat shipping rate ($)</label>
                                    <input
                                        type="number"
                                        id="flatRate"
                                        name="flatRate"
                                        className="form-input"
                                        value={flatRate}
                                        onChange={e => setFlatRate(e.target.value)}
                                        min="0"
                                        max="10000"
                                        step="0.01"
                                        required
                                    />
                                    <p className="form-help-text">
                                        Charged once per order that has at least one item with &quot;Shipping Required&quot;.
                                        Use 0 for free shipping. Coupons with &quot;Allow Free Shipping&quot; waive it.
                                    </p>
                                </div>
                            </div>
                            <div className="form-actions">
                                <Button type="submit" className="btn-add" disabled={saving}>
                                    {saving ? 'Saving...' : 'Save Shipping Rate'}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
};

export default Shipping;
