import React, { useState, useEffect } from 'react';
import { BarChart3 } from 'lucide-react';
import { jobAPI } from '../../services/api';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';

const AnalyticsAdmin = () => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        setLoading(true);
        const data = await jobAPI.getAnalyticsSummary();
        setSummary(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load placement analytics.');
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  if (loading) {
    return <LoadingSkeleton type="stats" />;
  }

  if (error || !summary) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm text-rose-800">
        {error || 'No analytics data available.'}
      </div>
    );
  }

  const { overview, applicationsByStatus, branchMetrics } = summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Placement Analytics</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live metrics computed directly from MongoDB.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Registered Students</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{overview.totalStudents}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {overview.verifiedStudents} CGPA verified
          </span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Placed Students</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{overview.placedStudents}</p>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            {overview.totalCompanies} companies
          </span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Placement Rate</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{overview.placementRate}%</p>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            {overview.openDrives} open / {overview.closedDrives} closed drives
          </span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Applications</p>
          <p className="text-2xl font-bold text-purple-700 mt-1">{overview.totalApplications}</p>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            {applicationsByStatus.Selected || 0} selected
          </span>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-600" /> Branch-wise Placement Breakdown
        </h2>

        {branchMetrics.length === 0 ? (
          <p className="text-xs text-slate-500">No student records yet.</p>
        ) : (
          <div className="space-y-4">
            {branchMetrics.map((item) => (
              <div key={item.branch} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-800">{item.branch}</span>
                  <span className="text-slate-600">
                    {item.placed} / {item.total} Students ({item.rate})
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: item.rate }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">Application Funnel</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          {['Applied', 'Shortlisted', 'Interview', 'Selected', 'Rejected'].map((stage) => (
            <div key={stage} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">{stage}</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {applicationsByStatus[stage] || 0}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsAdmin;
