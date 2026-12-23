import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import PageTitle from '../../components/PageTitle/PageTitle';
import SearchAndFilter from '../../components/SearchAndFilter/SearchAndFilter';
import Card from '../../components/Card/Card';
import Button from '../../components/Button/Button';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SearchIcon from '@mui/icons-material/Search';
import { toast } from 'react-toastify';
import { deleteSeoPage, getAllSeoPages } from '../../services/seoService';

const SeoPages = () => {
  const navigate = useNavigate();
  const [pages, setPages] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, itemId: null, itemName: '' });

  const fetchPages = async () => {
    setLoading(true);
    const response = await getAllSeoPages(searchTerm);
    if (response.success && Array.isArray(response.data)) setPages(response.data);
    setLoading(false);
  };

  useEffect(() => { fetchPages(); }, [searchTerm]);

  const confirmDelete = async () => {
    if (!confirmDialog.itemId) return;
    const response = await deleteSeoPage(confirmDialog.itemId);
    if (response.success) {
      setPages((current) => current.filter((page) => page._id !== confirmDialog.itemId));
      toast.success('SEO page deleted successfully');
    } else {
      toast.error(response.error || 'Failed to delete SEO page');
    }
    setConfirmDialog({ isOpen: false, itemId: null, itemName: '' });
  };

  return (
    <DashboardLayout>
      <div className="news-page">
        <PageTitle
          title="SEO Management"
          subTitle="Manage titles, descriptions, keywords, social metadata, H1, FAQs, and JSON-LD."
          button
          buttonLabel="Add SEO Page"
          onButtonClick={() => navigate('/seo/edit/new')}
        />
        <div className="search-bar">
          <SearchAndFilter
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            showFilter={false}
          />
        </div>
        {loading ? (
          <div className="text-center py-5">Loading SEO pages...</div>
        ) : pages.length === 0 ? (
          <EmptyState icon={<SearchIcon />} title="No SEO pages found" message="Add a page or search for another page." />
        ) : pages.map((page) => (
          <Card key={page._id} style={{ margin: 10 }}>
            <div className="news-item-header">
              <div className="news-item-info">
                <div className="news-item-title">{page.title}</div>
                <div style={{ marginTop: 6, color: '#666' }}>{page.path} - {page.status}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button type="button" className="btn-icon edit" onClick={() => navigate(`/seo/edit/${page._id}`)}>
                  <EditIcon />
                </Button>
                <Button
                  type="button"
                  className="btn-icon delete"
                  onClick={() => setConfirmDialog({ isOpen: true, itemId: page._id, itemName: page.path })}
                >
                  <DeleteIcon />
                </Button>
              </div>
            </div>
          </Card>
        ))}
        <ConfirmDialog
          isOpen={confirmDialog.isOpen}
          title="Delete SEO page"
          message={`Are you sure you want to delete SEO settings for ${confirmDialog.itemName}?`}
          onConfirm={confirmDelete}
          onClose={() => setConfirmDialog({ isOpen: false, itemId: null, itemName: '' })}
          confirmText="Delete"
          cancelText="Cancel"
          type="danger"
        />
      </div>
    </DashboardLayout>
  );
};

export default SeoPages;
