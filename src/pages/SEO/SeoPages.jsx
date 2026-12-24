import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/Layout/DashboardLayout';
import PageTitle from '../../components/PageTitle/PageTitle';
import SearchAndFilter from '../../components/SearchAndFilter/SearchAndFilter';
import Table from '../../components/Table/Table';
import Pagination from '../../components/Pagination/Pagination';
import GlobalLoader from '../../components/Loader/GlobalLoader';
import Button from '../../components/Button/Button';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SearchIcon from '@mui/icons-material/Search';
import { toast } from 'react-toastify';
import { deleteSeoPage, getAllSeoPages } from '../../services/seoService';

const ITEMS_PER_PAGE = 10;

const SeoPages = () => {
  const navigate = useNavigate();
  const [pages, setPages] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, itemId: null, itemName: '' });

  const fetchPages = async () => {
    setLoading(true);
    setError(null);
    const response = await getAllSeoPages(searchTerm);
    if (response.success && Array.isArray(response.data)) setPages(response.data);
    else setError('Failed to load SEO pages.');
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

  // The SEO API returns the full list, so paginate it here
  const totalPages = Math.max(1, Math.ceil(pages.length / ITEMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visiblePages = pages.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const handlePageChange = (value) => {
    setPage(value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const columns = [
    { key: 'title', label: 'Title' },
    { key: 'path', label: 'Path' },
    {
      key: 'status',
      label: 'Status',
      render: (value = '') => value.charAt(0).toUpperCase() + value.slice(1),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (value, item) => (
        <>
          <Button className="btn-icon edit" onClick={() => navigate(`/seo/edit/${item._id}`)} title={`Edit ${item.path}`} aria-label={`Edit ${item.path}`} variant="icon">
            <EditIcon />
          </Button>
          <Button className="btn-icon delete" onClick={() => setConfirmDialog({ isOpen: true, itemId: item._id, itemName: item.path })} title={`Delete ${item.path}`} aria-label={`Delete ${item.path}`} variant="danger">
            <DeleteIcon />
          </Button>
        </>
      ),
    },
  ];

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
            onSearchChange={(value) => {
              setSearchTerm(value);
              setPage(1);
            }}
            showFilter={false}
            placeholder="Search SEO pages..."
          />
          <div className="product-table-wrapper order-list__table-container">
            {loading ? (
              <GlobalLoader text="Loading SEO pages..." />
            ) : error ? (
              <div className="empty-state">{error}</div>
            ) : pages.length > 0 ? (
              <Table tableClassName="product-table" columns={columns} data={visiblePages} />
            ) : (
              <EmptyState
                icon={<SearchIcon style={{ fontSize: 48 }} />}
                title="No SEO Pages Found"
                description={searchTerm ? 'No SEO pages found' : 'No SEO pages yet'}
              />
            )}
          </div>
        </div>
        {totalPages > 1 && !loading && !error && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            showInfo={true}
            showJumper={totalPages > 10}
          />
        )}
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
