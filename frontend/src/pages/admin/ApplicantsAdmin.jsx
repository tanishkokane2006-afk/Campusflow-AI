import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Search, FileText, ShieldCheck, ShieldAlert } from 'lucide-react';
import { jobAPI, applicationAPI, userAPI, extractList } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import { Select } from '../../components/common/Input';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import Pagination from '../../components/common/Pagination';

const statusButtonStyles = {
  Shortlisted: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200',
  Interview: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200',
  Selected: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200',
};

const ApplicantsAdmin = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlJobId = searchParams.get('jobId');

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(urlJobId || '');
  const [applicants, setApplicants] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const res = await jobAPI.getAll({ limit: 100 });
        const list = extractList(res);
        setJobs(list);
        if (!selectedJobId && list.length > 0) {
          setSelectedJobId(list[0]._id);
        }
      } catch {
        setToast({ message: 'Failed to load placement drives.', type: 'error' });
      }
    };
    fetchJobs();
  }, [selectedJobId]);

  const fetchApplicants = useCallback(async () => {
    if (!selectedJobId) return;
    try {
      setLoading(true);
      const res = await applicationAPI.getJobApplications(selectedJobId, {
        page,
        limit: 15,
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
      });
      setApplicants(extractList(res));
      setPagination(res.pagination || null);
    } catch {
      setToast({ message: 'Failed to load applicants.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [selectedJobId, page, statusFilter]);

  useEffect(() => {
    if (selectedJobId) {
      setSearchParams({ jobId: selectedJobId });
      fetchApplicants();
    }
  }, [selectedJobId, setSearchParams, fetchApplicants]);

  const handleStatusUpdate = async (applicationId, newStatus) => {
    setUpdatingId(applicationId);
    try {
      const res = await applicationAPI.updateStatus(applicationId, newStatus);
      const emailNote = res.emailNotification?.sent
        ? ' (notification email sent)'
        : '';
      setToast({
        message: `Status updated to '${newStatus}'${emailNote}.`,
        type: 'success',
      });
      setApplicants((prev) =>
        prev.map((app) =>
          app._id === applicationId
            ? {
                ...app,
                status: newStatus,
                allowedNextStatuses: res.application?.allowedNextStatuses || [],
              }
            : app
        )
      );
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update status.',
        type: 'error',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleViewResume = async (studentId) => {
    try {
      const blob = await userAPI.fetchResumeBlob(studentId);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Resume unavailable.',
        type: 'error',
      });
    }
  };

  const filteredApplicants = applicants.filter((app) => {
    if (!searchQuery.trim()) return true;
    const student = app.studentId || {};
    const q = searchQuery.toLowerCase();
    return (
      (student.name || '').toLowerCase().includes(q) ||
      (student.email || '').toLowerCase().includes(q) ||
      (student.branch || '').toLowerCase().includes(q)
    );
  });

  const activeJob = jobs.find((j) => j._id === selectedJobId);

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Applicant Management</h1>
        <p className="text-sm text-slate-500 mt-1">
          Only valid workflow transitions are enabled (Applied → Shortlisted → Interview → Selected, or Rejected).
        </p>
      </div>

      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Select Placement Drive"
            value={selectedJobId}
            onChange={(e) => {
              setPage(1);
              setSelectedJobId(e.target.value);
            }}
            options={jobs.map((j) => ({
              value: j._id,
              label: `${j.title} (${j.companyId?.name || 'Recruiter'})`,
            }))}
            placeholder="Choose drive to view applicants..."
          />

          <Select
            label="Filter Status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'Applied', label: 'Applied' },
              { value: 'Shortlisted', label: 'Shortlisted' },
              { value: 'Interview', label: 'Interview' },
              { value: 'Selected', label: 'Selected' },
              { value: 'Rejected', label: 'Rejected' },
            ]}
          />
        </div>

        {activeJob && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-600">
            <div>
              <span className="font-bold text-slate-900">{activeJob.title}</span> · Min CGPA:{' '}
              <strong>{activeJob.minimumCGPA}</strong> · Eligible:{' '}
              <strong>{activeJob.eligibleBranches?.join(', ')}</strong>
            </div>
            <div className="font-semibold text-blue-600">
              Total Applicants: {pagination?.total ?? applicants.length}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter current page by name, email, branch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton type="table" count={5} />
      ) : filteredApplicants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Applicants Found"
          description="No student applications match the selected drive and filter."
        />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3">Student</th>
                    <th className="px-6 py-3">Branch & CGPA</th>
                    <th className="px-6 py-3">Skills</th>
                    <th className="px-6 py-3">Resume</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Next Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredApplicants.map((app) => {
                    const student = app.studentId || {};
                    const isUpdating = updatingId === app._id;
                    const nextStatuses = app.allowedNextStatuses || [];

                    return (
                      <tr key={app._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 text-sm">{student.name || 'Student'}</div>
                          <div className="text-slate-500 text-[11px]">{student.email}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-800">{student.branch || 'N/A'}</div>
                          <div className="flex items-center gap-1 text-emerald-700 font-bold">
                            CGPA: {student.cgpa ?? 'N/A'}
                            {student.cgpaVerified ? (
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" title="CGPA Verified" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" title="Unverified CGPA" />
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {student.skills?.length > 0 ? (
                              student.skills.slice(0, 4).map((s, idx) => (
                                <span key={idx} className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[10px]">
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 font-normal">None</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {student.resume ? (
                            <button
                              type="button"
                              onClick={() => handleViewResume(student._id)}
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5" /> PDF
                            </button>
                          ) : (
                            <span className="text-slate-400">No file</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={app.status} size="sm" />
                        </td>
                        <td className="px-6 py-4 text-right">
                          {nextStatuses.length === 0 ? (
                            <span className="text-[11px] text-slate-400">Final status</span>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {nextStatuses.map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => handleStatusUpdate(app._id, status)}
                                  disabled={isUpdating}
                                  className={`px-2 py-1 font-semibold rounded text-[11px] border transition-colors ${
                                    statusButtonStyles[status] || 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

export default ApplicantsAdmin;
