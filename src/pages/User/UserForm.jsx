import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import Button from '../../components/Button/Button';
import { useNavigate, useParams } from 'react-router-dom';
import UserService from '../../services/userService';
import { getErrorMessage } from '../../services/api';
import { mediaUrl } from '../../utils/mediaUrl';
import { toast } from 'react-toastify';
import { markFieldError } from '../../utils/fieldErrors';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';

import './user.css';
import PageTitle from '../../components/PageTitle/PageTitle';

const roleOptions = ['Customer', 'Shop Manager', 'Administrator'];
const statusOptions = ['active', 'inactive'];

const UserForm = () => {
    const { id } = useParams();
    const isEdit = Boolean(id && id !== 'new');
    const [username, setUsername] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [country, setCountry] = useState('');
    const [city, setCity] = useState('');
    const [address, setAddress] = useState('');
    const [postalCode, setPostalCode] = useState('');
    const [role, setRole] = useState('Customer');
    const [status, setStatus] = useState('active');
    const [profilePicture, setProfilePicture] = useState('');
    const [profilePreview, setProfilePreview] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [createdAt, setCreatedAt] = useState('');
    const [originalUser, setOriginalUser] = useState(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchUser = async () => {
            if (isEdit) {
                try {
                    const token = sessionStorage.getItem('authToken')?.replace(/^"|"$/g, '');
                    const resp = await UserService.getUserById(token, id);
                    if (resp?.success && resp.data) {
                        const user = resp.data;
                        setUsername(user.userName || user.username || '');
                        setFirstName(user.firstName || '');
                        setLastName(user.lastName || '');
                        setEmail(user.email || '');
                        setPhone(user.phone || '');
                        setCountry(user.country || '');
                        setCity(user.city || '');
                        setAddress(user.address || '');
                        setPostalCode(user.postalCode || '');
                        setRole(user.role || 'Customer');
                        setStatus(user.status || 'active');
                        setProfilePicture(user.profilePicture || '');
                        setProfilePreview(user.profilePicture || '');
                        setCreatedAt(user.created_at || user.createdAt || '');
                        setOriginalUser(user);
                    } else {
                        toast.error('Failed to fetch user details.');
                    }
                } catch (error) {
                    toast.error('An error occurred while fetching user details.');
                }
            }
        };
        fetchUser();
    }, [id, isEdit]);

    useEffect(() => {
        setError('');
        setSuccess('');
    }, [username, firstName, lastName, email, phone, country, city, address, postalCode, role, status]);



    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setProfilePicture(file);
            // Optional: preview
            const previewUrl = URL.createObjectURL(file);
            setProfilePreview(previewUrl);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        // Required fields: list every empty one and put a red border on it
        const requiredValues = {
            username, firstName, lastName, email, phone, country, city, address, postalCode, role, status,
            ...(isEdit ? {} : { password, confirmPassword }),
        };
        const labels = {
            username: 'Username', firstName: 'First Name', lastName: 'Last Name', email: 'Email', phone: 'Phone',
            password: 'Password', confirmPassword: 'Confirm Password', country: 'Country', city: 'City',
            address: 'Address', postalCode: 'Postal Code', role: 'Role', status: 'Status',
        };
        const missing = Object.keys(requiredValues).filter(k => !String(requiredValues[k] ?? '').trim());
        if (missing.length) {
            missing.forEach(markFieldError);
            const msg = `Please fill the required field${missing.length > 1 ? 's' : ''}: ${missing.map(k => labels[k]).join(', ')}`;
            setError(msg);
            toast.error(msg);
            setLoading(false);
            return;
        }
        if (!isEdit && password !== confirmPassword) {
            setError('Password and Confirm Password do not match.');
            setLoading(false);
            return;
        }

        const name = `${firstName} ${lastName}`;
        const token = sessionStorage.getItem('authToken')?.replace(/^"|"$/g, '');

        const doApi = async () => {
            try {
                const form = new FormData();

                // Append text fields
                form.append('userName', username);
                form.append('firstName', firstName);
                form.append('lastName', lastName);
                form.append('name', name);
                form.append('email', email);
                form.append('phone', phone);
                form.append('country', country);
                form.append('city', city);
                form.append('address', address);
                form.append('postalCode', postalCode);
                form.append('role', role);
                form.append('status', status);
                if (!isEdit) form.append('password', password);

                // Append profile picture if selected
                if (profilePicture instanceof File) {
                    form.append('profilePicture', profilePicture);
                }

                let resp;
                if (isEdit) {
                    resp = await UserService.updateUser(token, form, id);
                } else {
                    resp = await UserService.createUser(token, form);
                }

                if (resp?.success) {
                    setSuccess(isEdit ? 'User updated!' : 'User added!');
                    toast.success(isEdit ? 'User updated!' : 'User added!');
                    setTimeout(() => navigate('/user'), 1200);
                } else {
                    setError(resp?.message || 'Failed to save user.');
                    toast.error(resp?.message || 'Failed to save user.');
                }
            } catch (error) {
                // e.g. 400 "All fields are required" with missingFields, 409 "User name or email already exists"
                const missing = error?.response?.data?.missingFields;
                const message = getErrorMessage(error, 'An error occurred while saving user.')
                    + (missing?.length ? `: ${missing.join(', ')}` : '');
                setError(message);
                toast.error(message);
            } finally {
                setLoading(false);
            }
        };

        doApi();
    };

    return (
        <DashboardLayout>
            <div className="edit-form-card">
                <PageTitle
                    title={isEdit ? 'Edit User' : 'Add User'}
                />
                <form className="edit-form" onSubmit={handleSubmit} noValidate>
                    {error && error !== '' && (
                        <div className="error-banner">{typeof error === 'string' ? error : error.message}</div>
                    )}
                    {success && <div className="success-banner">{success}</div>}

                    <div className="form-row">
                        <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                            <label className="form-label">Profile Picture</label>
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/gif"
                                className="form-input"
                                onChange={handleImageChange}
                            />
                            {profilePreview && (
                                <div className="user-profile-img-preview" style={{ marginTop: '8px' }}>
                                    <img
                                        src={mediaUrl(profilePreview)}
                                        alt="Profile Preview"
                                        className="user-profile-img"
                                        style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: '50%' }}
                                    />
                                </div>
                            )}
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">Username</label>
                            <input name="username" type="text" className="form-input" value={username} onChange={e => setUsername(e.target.value)} disabled={isEdit} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label form-label-required">First Name</label>
                            <input name="firstName" type="text" className="form-input" value={firstName} onChange={e => setFirstName(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">Last Name</label>
                            <input name="lastName" type="text" className="form-input" value={lastName} onChange={e => setLastName(e.target.value)} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label form-label-required">Email</label>
                            <input name="email" type="email" className="form-input" value={email} onChange={e => setEmail(e.target.value)} disabled={isEdit} />
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">Phone</label>
                            <input name="phone" type="text" className="form-input" value={phone} onChange={e => setPhone(e.target.value)} />
                        </div>
                    </div>
                    {!isEdit && (
                        <div className='form-row' >
                            <div className="form-group">
                                <label className="form-label form-label-required">Password{isEdit ? ' (leave blank to keep unchanged)' : ''}</label>
                                <div style={{ position: 'relative' }}>
                                    <input name="password"
                                        type={showPassword ? 'text' : 'password'}
                                        className="form-input"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}

                                        autoComplete="new-password"
                                        style={{ paddingRight: 36 }}
                                    />
                                    <span
                                        onClick={() => setShowPassword(v => !v)}
                                        style={{
                                            position: 'absolute',
                                            right: 10,
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            cursor: 'pointer',
                                            fontSize: 18,
                                            color: '#888'
                                        }}
                                        tabIndex={-1}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <VisibilityOffIcon fontSize='small' /> : <VisibilityIcon fontSize="small" />}
                                    </span>
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label form-label-required">Confirm Password</label>
                                <div style={{ position: 'relative' }}>
                                    <input name="confirmPassword"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        className="form-input"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}

                                        autoComplete="new-password"
                                        style={{ paddingRight: 36 }}
                                    />
                                    <span
                                        onClick={() => setShowConfirmPassword(v => !v)}
                                        style={{
                                            position: 'absolute',
                                            right: 10,
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            cursor: 'pointer',
                                            fontSize: 18,
                                            color: '#888'
                                        }}
                                        tabIndex={-1}
                                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showConfirmPassword ? <VisibilityOffIcon fontSize='small' /> : <VisibilityIcon fontSize="small" />}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label form-label-required">Country</label>
                            <input name="country" type="text" className="form-input" value={country} onChange={e => setCountry(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">City</label>
                            <input name="city" type="text" className="form-input" value={city} onChange={e => setCity(e.target.value)} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label form-label-required">Address</label>
                            <input name="address" type="text" className="form-input" value={address} onChange={e => setAddress(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">Postal Code</label>
                            <input name="postalCode" type="text" className="form-input" value={postalCode} onChange={e => setPostalCode(e.target.value)} />
                        </div>
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label form-label-required">Role</label>
                            <select name="role" className="form-input" value={role} onChange={e => setRole(e.target.value)}>
                                {roleOptions.map(r => (
                                    <option key={r} value={r}>{r}</option>
                                ))}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label form-label-required">Status</label>
                            <select name="status" className="form-input" value={status} onChange={e => setStatus(e.target.value)}>
                                {statusOptions.map(s => (
                                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="form-actions">
                        <Button
                            type="submit"
                            className="btn-add"
                            disabled={loading}
                        >
                            {loading ? (isEdit ? 'Updating...' : 'Adding...') : (isEdit ? 'Update User' : 'Add User')}
                        </Button>
                        <Button
                            type="button"
                            className="btn-secondary"
                            onClick={() => navigate('/user')}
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

export default UserForm;
