
import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import Button from '../../components/Button/Button';
import useOrder from '../../hooks/useOrder';
import mockOrders from '../../data/mockOrders';
import { DEFAULT_ORDER, ORDER_STATUS_OPTIONS } from '../../utils/orderConstants';
import HomeIcon from '@mui/icons-material/Home';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import EditIcon from '@mui/icons-material/Edit';
import './OrderForm.css';
import PageTitle from '../../components/PageTitle/PageTitle';
import { mediaUrl } from '../../utils/mediaUrl';
import OrderService from '../../services/orderService';
import { toast } from 'react-toastify';
import { getErrorMessage } from '../../services/api';


const OrderForm = ({ order, onSave, onCancel }) => {
    // Remove useOrder and mockOrders for editing existing orders
    const [form, setForm] = useState(DEFAULT_ORDER);
    const [editBilling, setEditBilling] = useState(false);
    const [editShipping, setEditShipping] = useState(false);
    const [loading, setLoading] = useState(false);

    // Handle input changes for top-level fields
    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    // Handle address field changes for billing and shipping
    const handleAddressChange = (type, field, value) => {
        setForm(prev => ({
            ...prev,
            [type]: {
                ...prev[type],
                [field]: value
            }
        }));
    };


    useEffect(() => {
        if (order && order._id) {
            // Remove customerName, use user object
            const { customerName, ...orderData } = order;
            setForm({
                ...DEFAULT_ORDER,
                ...orderData,
                billingAddress: {
                    ...DEFAULT_ORDER.billingAddress,
                    ...(order.billingAddress || {})
                },
                shippingAddress: {
                    ...DEFAULT_ORDER.shippingAddress,
                    ...(order.shippingAddress || {})
                },
                items: order.items || [],
                totalAmount: order.totalAmount || 0,
                status: order.status || '',
                createdAt: order.createdAt || '',
            });
        } else {
            // New order
            const now = new Date();
            setForm(f => ({
                ...DEFAULT_ORDER,
                id: f.id || `T${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 1000)}`,
                createdAt: now.toISOString(),
            }));
        }
    }, [order]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const token = sessionStorage.getItem('authToken')?.replace(/^"|"$/g, '');
            if (order && order._id) {
                // Update existing order
                // Remove customerName from update payload
                const { customerName, ...updatePayload } = form;
                updatePayload.user = order.user;
                const resp = await OrderService.UpdateOrder(token, updatePayload, updatePayload?._id);
                if (resp?.success) {
                    toast.success(resp?.message, {
                        position: 'top-right',
                        autoClose: 3000,
                    });
                    onSave(updatePayload);
                } else {
                    toast.error("Please try again.");
                }

            } else {
                // Create new order
                const newOrder = {
                    ...form,
                    id: Date.now(),
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    total: form.total || 0
                };
                // const success = await createOrder(newOrder);
                onSave(newOrder);
            }
        } catch (error) {
            console.error('Error saving order:', error);
            toast.error(getErrorMessage(error, 'Failed to update order'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <DashboardLayout>
            <div className="form-card">
                <PageTitle
                    title={order?._id ? 'Edit Order' : 'Create Order'}
                />
                <form onSubmit={handleSubmit} className="order-form">
                    <section className="order-form-section">
                        <h3 className="order-form-section-title">
                            Order #{order?._id ? form?.orderId || order?._id : form?.id || 'New'} details
                            {order?._id && form?.paymentOption && (
                                <div style={{ marginTop: 6, color: '#555', fontSize: 15 }}>
                                    Payment via Credit / Debit Card ({form.paymentOption})
                                </div>
                            )}
                        </h3>
                    </section>
                    {/* Billing & Shipping Address */}
                    <div className="order-form-row">
                        <div className='news-item'>
                            <div className="news-item-header">
                                <span className="news-item-header-title">
                                    <span style={{ fontWeight: 600, fontSize: 18 }}>General</span>
                                </span>
                            </div>
                            <div className="address-fields">
                                <label className="address-label" style={{ marginBottom: 4 }}>Date Created</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    {/* Date input */}
                                    <input
                                        type="date"
                                        value={form.createdAt ? form.createdAt.slice(0, 10) : ''}
                                        onChange={e => {
                                            const date = e.target.value;
                                            let time = form.createdAt ? form.createdAt.slice(11, 16) : '00:00';
                                            setForm(f => ({ ...f, createdAt: date ? `${date}T${time}:00Z` : '' }));
                                        }}
                                        className="address-input"
                                        style={{ fontSize: 16, minWidth: 120 }}
                                    />
                                    <span>@</span>
                                    {/* Time input */}
                                    <input
                                        type="time"
                                        value={form.createdAt ? form.createdAt.slice(11, 16) : ''}
                                        onChange={e => {
                                            const time = e.target.value;
                                            let date = form.createdAt ? form.createdAt.slice(0, 10) : '';
                                            setForm(f => ({ ...f, createdAt: date && time ? `${date}T${time}:00Z` : '' }));
                                        }}
                                        className="address-input"
                                        style={{ fontSize: 16, minWidth: 80 }}
                                    />
                                </div>
                                <label className="address-label" style={{ marginBottom: 4 }}>Status</label>
                                <select
                                    name="status"
                                    value={form.status || ''}
                                    onChange={handleChange}
                                    className="address-input"
                                    style={{ fontSize: 16, minWidth: 120 }}
                                >
                                    <option value="">Select Status</option>
                                    {ORDER_STATUS_OPTIONS.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className='news-item'>
                            <div className="news-item-header">
                                <span className="news-item-header-title">
                                    <HomeIcon style={{ marginRight: 8 }} />
                                    <span style={{ fontWeight: 600, fontSize: 18 }}>Billing Address</span>
                                </span>
                                <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Edit Billing Address" onClick={() => setEditBilling(e => !e)}>
                                    <EditIcon style={{ fontSize: 22 }} />
                                </span>
                            </div>
                            <div className="address-fields">
                                {editBilling ? (
                                    <div className="address-fields-edit">
                                        <div>
                                            <label className="address-label">First Name</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.firstName || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'firstName', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Last Name</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.lastName || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'lastName', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Address</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.address || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'address', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">City</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.city || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'city', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">ZIP</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.zip || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'zip', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Country</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.country || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'country', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">State</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.state || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'state', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Email Address</label>
                                            <input
                                                type="email"
                                                value={form.billingAddress?.email || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'email', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Phone</label>
                                            <input
                                                type="text"
                                                value={form.billingAddress?.phone || ''}
                                                onChange={e => handleAddressChange('billingAddress', 'phone', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {(
                                            !form.billingAddress?.firstName &&
                                            !form.billingAddress?.lastName &&
                                            !form.billingAddress?.address &&
                                            !form.billingAddress?.city &&
                                            !form.billingAddress?.zip &&
                                            !form.billingAddress?.country &&
                                            !form.billingAddress?.state &&
                                            !form.billingAddress?.email
                                        ) ? (
                                            <div style={{ color: '#aaa', marginTop: 5 }}>No billing address set.</div>
                                        ) : (
                                            <>
                                                <div>
                                                    {form.billingAddress?.firstName}  {form.billingAddress?.lastName}<br />
                                                    {form.billingAddress?.address}<br />
                                                    {form.billingAddress?.city} {form.billingAddress?.zip}<br />
                                                    {form.billingAddress?.country} {form.billingAddress?.state}
                                                </div>
                                                <div style={{ marginTop: 5 }}>
                                                    <label className="address-label">Email Address</label> <br />
                                                    {form?.billingAddress?.email}
                                                </div>
                                                {form?.billingAddress?.phone && (
                                                    <div style={{ marginTop: 5 }}>
                                                        <label className="address-label">Phone</label> <br />
                                                        {form?.billingAddress?.phone}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                        <div className='news-item'>
                            <div className="news-item-header">
                                <span className="news-item-header-title">
                                    <LocalShippingIcon style={{ marginRight: 8 }} />
                                    <span style={{ fontWeight: 600, fontSize: 18 }}>Shipping Address</span>
                                </span>
                                <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Edit Shipping Address" onClick={() => setEditShipping(e => !e)}>
                                    <EditIcon style={{ fontSize: 22 }} />
                                </span>
                            </div>
                            <div className="address-fields">
                                {editShipping ? (
                                    <div className="address-fields-edit">
                                        <div>
                                            <label className="address-label">First Name</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.firstName || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'firstName', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Last Name</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.lastName || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'lastName', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Address</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.address || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'address', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">City</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.city || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'city', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">ZIP</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.zip || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'zip', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Country</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.country || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'country', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">State</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.state || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'state', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Email Address</label>
                                            <input
                                                type="email"
                                                value={form.shippingAddress?.email || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'email', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                        <div>
                                            <label className="address-label">Phone</label>
                                            <input
                                                type="text"
                                                value={form.shippingAddress?.phone || ''}
                                                onChange={e => handleAddressChange('shippingAddress', 'phone', e.target.value)}
                                                className="address-input"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {(
                                            !form.shippingAddress?.firstName &&
                                            !form.shippingAddress?.lastName &&
                                            !form.shippingAddress?.address &&
                                            !form.shippingAddress?.city &&
                                            !form.shippingAddress?.zip &&
                                            !form.shippingAddress?.country &&
                                            !form.shippingAddress?.state &&
                                            !form.shippingAddress?.email
                                        ) ? (
                                            <div style={{ color: '#aaa', marginTop: 5 }}>No shipping address set.</div>
                                        ) : (
                                            <>
                                                <div>
                                                    {form.shippingAddress?.firstName}  {form.shippingAddress?.lastName}<br />
                                                    {form.shippingAddress?.address}<br />
                                                    {form.shippingAddress?.city} {form.shippingAddress?.zip}<br />
                                                    {form.shippingAddress?.country} {form.shippingAddress?.state}
                                                </div>
                                                <div style={{ marginTop: 5 }}>
                                                    <label className="address-label">Email Address</label> <br />
                                                    {form?.shippingAddress?.email}
                                                </div>
                                                {form?.shippingAddress?.phone && (
                                                    <div style={{ marginTop: 5 }}>
                                                        <label className="address-label">Phone</label> <br />
                                                        {form?.shippingAddress?.phone}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                    {Array.isArray(form?.items) && form.items.length > 0 && (
                        <div className='order-form-row'>
                            <div className='news-item'>
                                <table style={{ width: '100%', textAlign: 'left' }}>
                                    <thead className="order-items-thead">
                                        <tr>
                                            <th>Image</th>
                                            <th>Name</th>
                                            <th>Qty</th>
                                            <th style={{ textAlign: 'right' }}>Price</th>
                                        </tr>
                                    </thead>
                                    <tbody className="order-items-tbody">
                                        {form.items.map((item, idx) => {
                                            return (
                                                <tr className="order-item-row" key={idx}>
                                                    <td>{item.image && <img src={mediaUrl(item.image, 'products')} alt={item.name} style={{ width: 32, height: 32, borderRadius: 4, objectFit: 'cover', border: '1px solid #eee' }} />}</td>
                                                    <td>{item.name}</td>
                                                    <td>{item.qty ?? item.qty}</td>
                                                    <td className="order-item-price">${(parseFloat(item.price) * ((item.qty ?? item.qty) || 1)).toFixed(2)}</td>
                                                </tr>
                                            )
                                        })}
                                        {/* Subtotal row */}
                                        <tr className="order-summary-row">
                                            <td colSpan={2}></td>
                                            <td className="order-summary-label">Item Subtotal:</td>
                                            <td className="order-summary-value order-item-price">
                                                ${form.items.reduce((sum, item) => sum + (parseFloat(item.price) * (item.qty || 1)), 0).toFixed(2)}
                                            </td>
                                        </tr>
                                        {/* Shipping row */}
                                        <tr className="order-summary-row">
                                            <td colSpan={2}></td>
                                            <td className="order-summary-label">
                                                <LocalShippingIcon style={{ marginRight: 10 }} />
                                                Shipping
                                            </td>
                                            <td className="order-summary-value order-item-price">
                                                ${((form.shippingAmount || 0) - (form.coupon?.freeShippingAmount || 0)).toFixed(2)}
                                            </td>
                                        </tr>
                                        {/* Tax row */}
                                        <tr className="order-summary-row">
                                            <td colSpan={2}></td>
                                            <td className="order-summary-label">
                                                Tax{form.taxRate ? ` (${form.taxRate}%)` : ''}
                                            </td>
                                            <td className="order-summary-value order-item-price">
                                                ${(form.taxAmount || 0).toFixed(2)}
                                            </td>
                                        </tr>
                                        {/* Order Total row */}
                                        <tr className="order-summary-row order-total-row">
                                            <td colSpan={2}></td>
                                            <td className="order-summary-label">Order Total:</td>
                                            <td className="order-summary-value order-item-price">
                                                ${order?.totalAmount}
                                            </td>
                                        </tr>
                                        {/* Paid row */}
                                        {/* <tr className="order-summary-row">
                                            <td colSpan={2}></td>
                                            <td className="order-summary-label">Paid:</td>
                                            <td className="order-summary-value order-item-price">
                                                ${(
                                                    form.paidAmount !== undefined && form.paidAmount !== null
                                                        ? parseFloat(form.paidAmount).toFixed(2)
                                                        : '0.00'
                                                )}
                                            </td>
                                        </tr> */}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                    <div className="form-actions">
                        <Button
                            type="submit"
                            className="btn-add"
                            disabled={loading}
                        >
                            {loading ? (order?._id ? 'Updating...' : 'Creating...') : (order?._id ? 'Update' : 'Create')}
                        </Button>
                        <Button
                            type="button"
                            className="btn-secondary"
                            onClick={onCancel}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
};

export default OrderForm;
