import React, { useState, useEffect, useCallback } from 'react';
import { Users, Search, ShieldCheck, ShieldAlert, FileText } from 'lucide-react';
import { userAPI, extractList } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import Toast from '../../components/common/Toast';
import Pagination from '../../components/common/Pagination';

const StudentsAdmin = () => {
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [verifiedFilter, setVerifiedFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 12,
        ...(searchQuery ? { search: searchQuery } : {}),
        ...(verifiedFilter !== 'ALL' ? { verified: verifiedFilter } : {}),
      };
      const res = await userAPI.getStudents(params);
      setStudents(extractList(res));
      setPagination(res.pagination || null);
    } catch {
      setToast({ message: 'Failed to load students.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, verifiedFilter]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleVerifyToggle = async (student) => {
    const nextVerified = !student.cgpaVerified;
    setBusyId(student._id);
    try {
      const res = await userAPI.verifyStudentCgpa(student._id, {
        verified: nextVerified,
      });
      setStudents((prev) =>
        prev.map((s) => (s._id === student._id ? res.user : s))
      );
      setToast({ message: res.message, type: 'success' });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update verification.',
        type: 'error',
      });
    } finally {
      setBusyId(null);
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

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Student Directory & CGPA Verification</h1>
        <p className="text-sm text-slate-500 mt-1">
          Verify self-reported student CGPAs against official transcripts and review uploaded PDF resumes.
        </p>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search student by name, email, or branch..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        <select
          value={verifiedFilter}
          onChange={(e) => {
            setPage(1);
            setVerifiedFilter(e.target.value);
          }}
          className="bg-slate-50 border border-slate-200 rounded-lg text-xs py-2 px-3 text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">All Students</option>
          <option value="false">Pending Verification</option>
          <option value="true">CGPA Verified</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton type="table" count={5} />
      ) : students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Students Found"
          description="Try clearing your search or verification filter."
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
                    <th className="px-6 py-3">Placement</th>
                    <th className="px-6 py-3">Resume</th>
                    <th className="px-6 py-3">Verification</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {students.map((student) => (
                    <tr key={student._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 text-sm">{student.name}</div>
                        <div className="text-slate-500 text-[11px]">{student.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-800">{student.branch || 'N/A'}</div>
                        <div className="text-slate-900 font-bold">CGPA: {student.cgpa ?? 'N/A'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={student.placementStatus || 'Not Placed'} size="sm" />
                      </td>
                      <td className="px-6 py-4">
                        {student.resume ? (
                          <button
                            type="button"
                            onClick={() => handleViewResume(student._id)}
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5" /> View PDF
                          </button>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={student.cgpaVerified ? 'Verified' : 'Unverified'} size="sm" />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          disabled={busyId === student._id}
                          onClick={() => handleVerifyToggle(student)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            student.cgpaVerified
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {student.cgpaVerified ? (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" /> Revoke
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" /> Verify CGPA
                            </>
                          )}
                        </button>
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
    </div>
  );
};

export default StudentsAdmin;
