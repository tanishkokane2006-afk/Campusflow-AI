import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Plus, Eye, Search, Pencil, Trash2, Lock, Unlock } from 'lucide-react';
import { jobAPI, companyAPI, extractList } from '../../services/api';
import Button from '../../components/common/Button';
import { Input, Select, Textarea } from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import Pagination from '../../components/common/Pagination';

const allBranches = ['CSE', 'IT', 'ENTC', 'ECE', 'MECH', 'CIVIL', 'EE', 'AIDS'];

const defaultForm = {
  companyId: '',
  title: '',
  description: '',
  skillsInput: '',
  location: '',
  salary: '',
  minimumCGPA: '7.0',
  eligibleBranches: ['CSE', 'IT'],
  deadline: '',
  allowPlacedStudents: false,
  requireVerifiedCGPA: false,
};

const PlacementDrivesAdmin = () => {
  const [jobs, setJobs] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [formData, setFormData] = useState(defaultForm);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 10,
        ...(searchQuery ? { search: searchQuery } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      };
      const [jobsRes, compRes] = await Promise.all([
        jobAPI.getAll(params),
        companyAPI.getAll({ limit: 100 }).catch(() => ({ data: [] })),
      ]);
      setJobs(extractList(jobsRes));
      setPagination(jobsRes.pagination || null);
      setCompanies(extractList(compRes));
    } catch {
      setToast({ message: 'Failed to load placement drives.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const openCreateModal = () => {
    setEditingJob(null);
    setFormData(defaultForm);
    setIsModalOpen(true);
  };

  const openEditModal = (job) => {
    setEditingJob(job);
    setFormData({
      companyId: job.companyId?._id || job.companyId || '',
      title: job.title || '',
      description: job.description || '',
      skillsInput: (job.skills || []).join(', '),
      location: job.location || '',
      salary: job.salary || '',
      minimumCGPA: String(job.minimumCGPA ?? '0'),
      eligibleBranches: job.eligibleBranches || [],
      deadline: job.deadline ? new Date(job.deadline).toISOString().split('T')[0] : '',
      allowPlacedStudents: Boolean(job.allowPlacedStudents),
      requireVerifiedCGPA: Boolean(job.requireVerifiedCGPA),
    });
    setIsModalOpen(true);
  };

  const handleBranchToggle = (branch) => {
    setFormData((prev) => {
      const exists = prev.eligibleBranches.includes(branch);
      return {
        ...prev,
        eligibleBranches: exists
          ? prev.eligibleBranches.filter((b) => b !== branch)
          : [...prev.eligibleBranches, branch],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.companyId || !formData.title || !formData.deadline) {
      setToast({ message: 'Please complete all required fields.', type: 'error' });
      return;
    }
    if (formData.eligibleBranches.length === 0) {
      setToast({ message: 'Select at least one eligible branch.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        companyId: formData.companyId,
        title: formData.title.trim(),
        description: formData.description.trim(),
        skills: formData.skillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        location: formData.location.trim(),
        salary: formData.salary.trim(),
        minimumCGPA: parseFloat(formData.minimumCGPA),
        eligibleBranches: formData.eligibleBranches,
        deadline: new Date(formData.deadline).toISOString(),
        allowPlacedStudents: formData.allowPlacedStudents,
        requireVerifiedCGPA: formData.requireVerifiedCGPA,
      };

      if (editingJob) {
        await jobAPI.update(editingJob._id, payload);
        setToast({ message: 'Placement drive updated!', type: 'success' });
      } else {
        await jobAPI.create(payload);
        setToast({ message: 'Placement drive created!', type: 'success' });
      }
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to save placement drive.',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (job) => {
    const nextStatus = job.status === 'closed' ? 'open' : 'closed';
    try {
      await jobAPI.updateStatus(job._id, nextStatus);
      setToast({
        message: `Drive ${nextStatus === 'closed' ? 'closed' : 'reopened'} successfully.`,
        type: 'success',
      });
      fetchData();
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update drive status.',
        type: 'error',
      });
    }
  };

  const handleDelete = async (job) => {
    if (!window.confirm(`Delete '${job.title}' and its applications?`)) return;
    try {
      await jobAPI.remove(job._id);
      setToast({ message: 'Placement drive deleted.', type: 'success' });
      fetchData();
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to delete drive.',
        type: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Placement Drives</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, edit, close/reopen, or delete campus placement drives.
          </p>
        </div>

        <Button variant="primary" size="md" icon={Plus} onClick={openCreateModal}>
          Create Placement Drive
        </Button>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search drive by role, skill, or company..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs py-2 px-3 text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="open">Open Only</option>
          <option value="closed">Closed Only</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton type="table" count={5} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No Placement Drives Found"
          description="Create a placement drive or clear your filters."
          actionLabel="Create Drive"
          onAction={openCreateModal}
        />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3">Company & Role</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Min CGPA</th>
                    <th className="px-6 py-3">Branches</th>
                    <th className="px-6 py-3">Deadline</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {jobs.map((job) => (
                    <tr key={job._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 text-sm">{job.title}</div>
                        <div className="text-blue-600 text-xs font-semibold">{job.companyId?.name || 'Recruiter'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={job.status || 'open'} size="sm" />
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {job.minimumCGPA}
                        {job.requireVerifiedCGPA && (
                          <span className="block text-[10px] text-amber-700 font-semibold">Verified only</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {job.eligibleBranches?.map((b) => (
                            <span key={b} className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                              {b}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4">{new Date(job.deadline).toLocaleDateString()}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link to={`/admin/applicants?jobId=${job._id}`}>
                            <Button variant="outline" size="sm" icon={Eye}>
                              Applicants
                            </Button>
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(job)}
                            title="Edit drive"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(job)}
                            title={job.status === 'closed' ? 'Reopen drive' : 'Close drive'}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                          >
                            {job.status === 'closed' ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(job)}
                            title="Delete drive"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingJob ? 'Edit Placement Drive' : 'Create Placement Drive'}
        subtitle="Configure role details, required skills, and eligibility rules"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Recruiting Company"
            value={formData.companyId}
            onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
            options={companies.map((c) => ({ value: c._id, label: c.name }))}
            required
            placeholder="Select a registered company..."
          />

          <Input
            label="Job Title / Role Name"
            placeholder="e.g. Software Engineer"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Location"
              placeholder="e.g. Pune / Remote"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              required
            />
            <Input
              label="Salary CTC"
              placeholder="e.g. 7.5 LPA"
              value={formData.salary}
              onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Minimum CGPA (0 – 10)"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={formData.minimumCGPA}
              onChange={(e) => setFormData({ ...formData, minimumCGPA: e.target.value })}
              required
            />
            <Input
              label="Application Deadline"
              type="date"
              value={formData.deadline}
              onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Eligible Branches
            </label>
            <div className="flex flex-wrap gap-2">
              {allBranches.map((b) => {
                const checked = formData.eligibleBranches.includes(b);
                return (
                  <label
                    key={b}
                    className={`cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                      checked
                        ? 'bg-blue-50 border-blue-500 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={checked}
                      onChange={() => handleBranchToggle(b)}
                    />
                    {b} {checked && '✓'}
                  </label>
                );
              })}
            </div>
          </div>

          <Input
            label="Required Skills (Comma separated)"
            value={formData.skillsInput}
            onChange={(e) => setFormData({ ...formData, skillsInput: e.target.value })}
            placeholder="e.g. Java, React, Node.js"
          />

          <div className="flex flex-wrap gap-6 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={formData.requireVerifiedCGPA}
                onChange={(e) =>
                  setFormData({ ...formData, requireVerifiedCGPA: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              Require admin-verified CGPA
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={formData.allowPlacedStudents}
                onChange={(e) =>
                  setFormData({ ...formData, allowPlacedStudents: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600"
              />
              Allow already placed students
            </label>
          </div>

          <Textarea
            label="Full Job Description"
            rows={4}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Enter responsibilities and selection process (min 10 characters)..."
            required
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingJob ? 'Save Changes' : 'Publish Drive'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default PlacementDrivesAdmin;
