import React, { useState, useEffect, useCallback } from 'react';
import { Building2, Plus, Globe, ExternalLink, Search, Pencil, Trash2 } from 'lucide-react';
import { companyAPI, extractList } from '../../services/api';
import Button from '../../components/common/Button';
import { Input, Textarea } from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import Pagination from '../../components/common/Pagination';

const emptyForm = { name: '', industry: '', website: '', description: '' };

const Companies = () => {
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [toast, setToast] = useState(null);

  const fetchCompanies = useCallback(async () => {
    try {
      setLoading(true);
      const res = await companyAPI.getAll({
        page,
        limit: 9,
        ...(searchQuery ? { search: searchQuery } : {}),
      });
      setCompanies(extractList(res));
      setPagination(res.pagination || null);
    } catch {
      setToast({ message: 'Failed to load companies.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery]);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const openCreateModal = () => {
    setEditingCompany(null);
    setFormData(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (company) => {
    setEditingCompany(company);
    setFormData({
      name: company.name || '',
      industry: company.industry || '',
      website: company.website || '',
      description: company.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        industry: formData.industry.trim(),
        website: formData.website.trim() || undefined,
        description: formData.description.trim(),
      };

      if (editingCompany) {
        await companyAPI.update(editingCompany._id, payload);
        setToast({ message: `Updated '${payload.name}'.`, type: 'success' });
      } else {
        await companyAPI.create(payload);
        setToast({ message: `Created '${payload.name}'.`, type: 'success' });
      }
      setIsModalOpen(false);
      fetchCompanies();
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to save company.',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (company) => {
    if (!window.confirm(`Delete '${company.name}'? Companies with linked drives cannot be deleted.`)) {
      return;
    }

    try {
      await companyAPI.remove(company._id);
      setToast({ message: `Deleted '${company.name}'.`, type: 'success' });
      fetchCompanies();
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to delete company.',
        type: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Company Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, edit, search, and remove recruiting partners.
          </p>
        </div>

        <Button variant="primary" size="md" icon={Plus} onClick={openCreateModal}>
          Add New Company
        </Button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search company by name or industry..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>
        <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
          Total: {pagination?.total ?? companies.length}
        </span>
      </div>

      {loading ? (
        <LoadingSkeleton type="card" count={3} />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No Companies Found"
          description="Add a recruiting partner or adjust your search query."
          actionLabel="Add New Company"
          onAction={openCreateModal}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {companies.map((comp) => (
              <div
                key={comp._id}
                className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="truncate">
                        <h3 className="text-base font-bold text-slate-900 truncate">{comp.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{comp.industry || 'Tech & IT Services'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(comp)}
                        title="Edit company"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(comp)}
                        title="Delete company"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {comp.description && (
                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                      {comp.description}
                    </p>
                  )}
                </div>

                {comp.website && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5" /> Website
                    </span>
                    <a
                      href={comp.website.startsWith('http') ? comp.website : `https://${comp.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-blue-600 hover:underline flex items-center gap-1 truncate max-w-[160px]"
                    >
                      {comp.website.replace(/^https?:\/\//, '')} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCompany ? 'Edit Company' : 'Add New Recruiting Company'}
        subtitle="Manage partner organization details"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Company Name"
            placeholder="e.g. TCS Digital"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Industry Domain"
            placeholder="e.g. IT Services / Fintech"
            value={formData.industry}
            onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
          />
          <Input
            label="Website URL"
            placeholder="e.g. https://www.tcs.com"
            value={formData.website}
            onChange={(e) => setFormData({ ...formData, website: e.target.value })}
          />
          <Textarea
            label="Company Description"
            placeholder="Brief description of the recruiting organization..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={3}
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingCompany ? 'Save Changes' : 'Save Company'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Companies;
