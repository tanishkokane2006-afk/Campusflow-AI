import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  Filter,
  Building2,
  MapPin,
  IndianRupee,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { jobAPI, eligibilityAPI, applicationAPI, extractList } from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import Button from '../../components/common/Button';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import Toast from '../../components/common/Toast';
import Pagination from '../../components/common/Pagination';

const PlacementDrives = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const selectedParam = searchParams.get('selected');

  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('open');

  const [selectedJob, setSelectedJob] = useState(null);
  const [eligibilityResult, setEligibilityResult] = useState(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [toast, setToast] = useState(null);

  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [nowMs] = useState(() => Date.now());

  const handleViewDetails = useCallback(async (job) => {
    setSelectedJob(job);
    setEligibilityLoading(true);
    setEligibilityResult(null);
    try {
      const result = await eligibilityAPI.check(job._id);
      setEligibilityResult(result);
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to check eligibility.',
        type: 'error',
      });
    } finally {
      setEligibilityLoading(false);
    }
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 8,
      };
      if (searchQuery) params.search = searchQuery;
      if (selectedBranch !== 'ALL') params.branch = selectedBranch;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;

      const jobsRes = await jobAPI.getAll(params);
      setJobs(extractList(jobsRes));
      setPagination(jobsRes.pagination || null);
    } catch {
      setToast({ message: 'Failed to load placement drives.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, selectedBranch, selectedStatus]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    applicationAPI
      .getMyApplications({ limit: 100 })
      .then((res) => {
        const list = extractList(res);
        setAppliedJobIds(
          new Set(list.map((a) => (typeof a.jobId === 'object' ? a.jobId?._id : a.jobId)))
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (selectedParam && jobs.length > 0) {
      const found = jobs.find((j) => j._id === selectedParam);
      if (found) handleViewDetails(found);
    }
  }, [selectedParam, jobs, handleViewDetails]);

  const handleApply = async (jobId) => {
    setApplying(true);
    try {
      await applicationAPI.apply(jobId);
      setToast({ message: 'Application submitted successfully!', type: 'success' });
      setAppliedJobIds((prev) => new Set([...prev, jobId]));
      setSelectedJob(null);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to submit application.';
      setToast({ message: msg, type: 'error' });
    } finally {
      setApplying(false);
    }
  };

  const isLocallyEligible = (job) => {
    if (!user) return false;
    if (job.status === 'closed') return false;
    if (new Date(job.deadline).getTime() < nowMs) return false;
    if (!job.allowPlacedStudents && user.placementStatus === 'Placed') return false;
    if ((user.cgpa || 0) < (job.minimumCGPA || 0)) return false;
    if (job.requireVerifiedCGPA && !user.cgpaVerified) return false;
    const branchOk = job.eligibleBranches?.some(
      (b) => b.toLowerCase() === (user.branch || '').toLowerCase()
    );
    if (!branchOk) return false;
    const userSkills = new Set((user.skills || []).map((s) => s.toLowerCase()));
    const skillsOk = (job.skills || []).every((s) => userSkills.has(s.toLowerCase()));
    return skillsOk;
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Placement Drives</h1>
        <p className="text-sm text-slate-500 mt-1">
          Explore company drives with live server-side eligibility checks across CGPA, branch, skills, placement status, and deadline.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search role, company, skill, location..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedBranch}
              onChange={(e) => {
                setPage(1);
                setSelectedBranch(e.target.value);
              }}
              className="bg-slate-50 border border-slate-200 rounded-lg text-xs py-2 px-3 text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Branches</option>
              <option value="CSE">CSE</option>
              <option value="IT">IT</option>
              <option value="ENTC">ENTC</option>
              <option value="ECE">ECE</option>
              <option value="MECH">MECH</option>
              <option value="CIVIL">CIVIL</option>
              <option value="EE">EE</option>
              <option value="AIDS">AIDS</option>
            </select>
          </div>

          <select
            value={selectedStatus}
            onChange={(e) => {
              setPage(1);
              setSelectedStatus(e.target.value);
            }}
            className="bg-slate-50 border border-slate-200 rounded-lg text-xs py-2 px-3 text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="open">Open Drives</option>
            <option value="closed">Closed Drives</option>
            <option value="ALL">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <LoadingSkeleton type="card" count={4} />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No Placement Drives Found"
          description="Try adjusting your search query or filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {jobs.map((job) => {
              const eligible = isLocallyEligible(job);
              const isApplied = appliedJobIds.has(job._id);
              const companyName = job.companyId?.name || 'Recruiter';

              return (
                <div
                  key={job._id}
                  className="bg-white rounded-xl border border-slate-200 hover:border-blue-200 hover:shadow-md transition-all p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <span className="text-xs font-semibold text-blue-600 flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" /> {companyName}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900 mt-0.5">{job.title}</h3>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={eligible ? 'Eligible' : 'Not Eligible'} size="sm" />
                        {job.status === 'closed' && <StatusBadge status="closed" size="sm" />}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                      {job.description}
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{job.location}</span>
                      </div>
                      {job.salary && (
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                          <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{job.salary}</span>
                        </div>
                      )}
                      <div><span className="font-semibold text-slate-700">Min CGPA:</span> {job.minimumCGPA}</div>
                      <div><span className="font-semibold text-slate-700">Deadline:</span> {new Date(job.deadline).toLocaleDateString()}</div>
                    </div>

                    {job.skills && job.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-5">
                        {job.skills.map((skill, idx) => (
                          <span key={idx} className="bg-slate-100 text-slate-700 text-[11px] px-2 py-0.5 rounded font-medium">
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleViewDetails(job)}>
                      View & Check Eligibility
                    </Button>

                    {isApplied ? (
                      <Button variant="secondary" size="sm" disabled icon={CheckCircle2}>
                        Applied
                      </Button>
                    ) : (
                      <Link to={`/student/drives/${job._id}`}>
                        <Button variant="primary" size="sm">
                          Open
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      {/* Detail Modal */}
      <Modal
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        title={selectedJob?.title || 'Job Details'}
        subtitle={selectedJob?.companyId?.name || 'Recruiting Company'}
        maxWidth="max-w-2xl"
      >
        {selectedJob && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-400 font-semibold uppercase">Location</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">{selectedJob.location}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase">Salary</p>
                <p className="font-bold text-emerald-700 text-sm mt-0.5">{selectedJob.salary || 'N/A'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase">Deadline</p>
                <p className="font-bold text-slate-800 text-sm mt-0.5">{new Date(selectedJob.deadline).toLocaleDateString()}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Job Description</h4>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{selectedJob.description}</p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-white">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>Server Eligibility Check</span>
                {eligibilityLoading && <span className="text-blue-600 animate-pulse text-[11px]">Checking...</span>}
              </h4>

              {eligibilityResult ? (
                <div className="space-y-3">
                  <div
                    className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                      eligibilityResult.eligible
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {eligibilityResult.eligible ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>All eligibility requirements met.</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Not eligible based on the rules below.</span>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {Object.entries({
                      'Drive Open': eligibilityResult.checks.driveOpen.passed,
                      'Before Deadline': eligibilityResult.checks.deadline.passed,
                      'Placement Status': eligibilityResult.checks.placementStatus.passed,
                      'CGPA Rule': eligibilityResult.checks.cgpa.passed,
                      'Branch Rule': eligibilityResult.checks.branch.passed,
                      [`Skills (${eligibilityResult.checks.skills.matchPercent}%)`]:
                        eligibilityResult.checks.skills.passed,
                    }).map(([label, passed]) => (
                      <div key={label} className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100">
                        {passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        )}
                        <span className="font-semibold text-slate-700">{label}</span>
                      </div>
                    ))}
                  </div>

                  {eligibilityResult.reasons?.length > 0 && (
                    <ul className="list-disc list-inside text-xs text-rose-700 bg-rose-50/60 p-3 rounded-lg space-y-1">
                      {eligibilityResult.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Loading eligibility requirements...</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <Button variant="outline" onClick={() => setSelectedJob(null)}>
                Close
              </Button>
              {appliedJobIds.has(selectedJob._id) ? (
                <Button variant="secondary" disabled icon={CheckCircle2}>
                  Already Applied
                </Button>
              ) : eligibilityResult?.eligible ? (
                <Button variant="primary" onClick={() => handleApply(selectedJob._id)} isLoading={applying}>
                  Confirm & Apply
                </Button>
              ) : (
                <Button variant="secondary" disabled>
                  Cannot Apply
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PlacementDrives;
