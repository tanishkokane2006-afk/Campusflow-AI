import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Bot,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MessageSquareCode,
  Lightbulb,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { jobAPI, eligibilityAPI, aiAPI, extractList } from '../../services/api';
import Button from '../../components/common/Button';
import { Input, Select, Textarea } from '../../components/common/Input';

const difficultyColors = {
  Easy: 'bg-emerald-100 text-emerald-800',
  Medium: 'bg-amber-100 text-amber-800',
  Hard: 'bg-rose-100 text-rose-800',
};

const AIAssistant = () => {
  const { user } = useAuth();

  const [copilotMode, setCopilotMode] = useState('interview'); // 'interview' | 'eligibility'
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');

  // Eligibility state
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibilityError, setEligibilityError] = useState('');
  const [eligibilityResult, setEligibilityResult] = useState(null);

  // Interview question generator state
  const [useCustomJob, setUseCustomJob] = useState(false);
  const [targetRole, setTargetRole] = useState('');
  const [targetCompany, setTargetCompany] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    const loadJobs = async () => {
      try {
        const res = await jobAPI.getAll({ limit: 50 });
        const list = extractList(res);
        setJobs(list);
        if (list.length > 0) {
          setSelectedJobId(list[0]._id);
        } else {
          setUseCustomJob(true);
        }
      } catch {
        setUseCustomJob(true);
      }
    };
    loadJobs();
  }, []);

  useEffect(() => {
    if (copilotMode !== 'eligibility' || !selectedJobId) return;

    const loadEligibility = async () => {
      setEligibilityLoading(true);
      setEligibilityError('');
      try {
        const data = await eligibilityAPI.check(selectedJobId);
        setEligibilityResult(data);
      } catch (err) {
        setEligibilityResult(null);
        setEligibilityError(
          err.response?.data?.message || 'Unable to run eligibility analysis for this drive.'
        );
      } finally {
        setEligibilityLoading(false);
      }
    };

    loadEligibility();
  }, [copilotMode, selectedJobId]);

  const handleGenerateQuestions = async (e) => {
    e.preventDefault();
    setAiError('');
    setAiResult(null);

    const payload = useCustomJob
      ? {
          role: targetRole.trim(),
          company: targetCompany.trim() || undefined,
          jobDescription: jobDescription.trim(),
          requiredSkills: requiredSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }
      : { jobId: selectedJobId };

    if (!useCustomJob && !selectedJobId) {
      setAiError('Please select a placement drive or switch to custom job description.');
      return;
    }

    setIsGenerating(true);
    try {
      const data = await aiAPI.generateInterviewQuestions(payload);
      setAiResult(data);
    } catch (err) {
      setAiError(
        err.response?.data?.message ||
          'Failed to generate interview questions. Please check the AI service configuration and try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const renderCheckRow = (label, passed, detail) => (
    <div
      className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
        passed
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
          : 'bg-rose-50/70 border-rose-200 text-rose-900'
      }`}
    >
      {passed ? (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
      ) : (
        <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
      )}
      <div>
        <p className="font-bold">{label}</p>
        <p className="opacity-90 mt-0.5">{detail}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5" /> Powered by Backend LLM Integration
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">Placement AI Copilot</h1>
        <p className="mt-1 text-sm text-slate-300">
          Live interview questions generated from the job description and your profile skills ({user?.skills?.join(', ') || 'add skills in Profile'}).
        </p>

        {/* Mode Switcher */}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setCopilotMode('interview')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              copilotMode === 'interview'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            AI Interview Copilot
          </button>
          <button
            type="button"
            onClick={() => setCopilotMode('eligibility')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              copilotMode === 'eligibility'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            Live Eligibility Breakdown
          </button>
        </div>
      </div>

      {/* Mode 1: Real AI Interview Question Generator */}
      {copilotMode === 'interview' && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquareCode className="w-5 h-5 text-blue-600" /> Tailored Interview Question Generator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calls the backend LLM API using the selected job description and your saved skills. Rate limited to keep usage fair.
              </p>
            </div>

            {jobs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setUseCustomJob((prev) => !prev);
                  setAiError('');
                }}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 shrink-0"
              >
                {useCustomJob ? 'Select an existing drive' : 'Paste custom job description'}
              </button>
            )}
          </div>

          <form onSubmit={handleGenerateQuestions} className="space-y-4">
            {!useCustomJob && jobs.length > 0 ? (
              <Select
                label="Target Placement Drive"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                options={jobs.map((job) => ({
                  value: job._id,
                  label: `${job.title} — ${job.companyId?.name || 'Recruiter'}`,
                }))}
                required
              />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Target Job Role"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g. Backend Software Engineer"
                    required
                  />
                  <Input
                    label="Company Name (Optional)"
                    value={targetCompany}
                    onChange={(e) => setTargetCompany(e.target.value)}
                    placeholder="e.g. FinCore Systems"
                  />
                </div>

                <Input
                  label="Required Skills (Comma separated)"
                  value={requiredSkills}
                  onChange={(e) => setRequiredSkills(e.target.value)}
                  placeholder="e.g. Node.js, MongoDB, Docker, REST APIs"
                />

                <Textarea
                  label="Job Description"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description so questions match the actual role requirements..."
                  rows={4}
                  required
                />
              </>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isGenerating}
              icon={Sparkles}
            >
              Generate Interview Questions
            </Button>
          </form>

          {/* Error Display (no fake fallback!) */}
          {aiError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Could not generate questions</p>
                <p className="mt-0.5">{aiError}</p>
              </div>
            </div>
          )}

          {/* Validated AI Results */}
          {aiResult && (
            <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Generated for {aiResult.role} at {aiResult.company}
                </h3>
                <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  {aiResult.provider} · {aiResult.model}
                </span>
              </div>

              <div className="space-y-3">
                {aiResult.questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded text-[10px]">
                        {q.topic}
                      </span>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                          difficultyColors[q.difficulty] || 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 text-sm leading-snug">{q.question}</p>
                    <p className="text-slate-600 flex items-start gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>{q.tip}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Real Eligibility Analysis */}
      {copilotMode === 'eligibility' && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bot className="w-5 h-5 text-blue-600" /> Why Am I Eligible (or Not)?
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Uses the exact same server-side eligibility service that enforces applications.
            </p>
          </div>

          {jobs.length > 0 && (
            <Select
              label="Select Placement Drive"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              options={jobs.map((job) => ({
                value: job._id,
                label: `${job.title} — ${job.companyId?.name || 'Recruiter'}`,
              }))}
            />
          )}

          {eligibilityLoading && (
            <p className="text-xs text-slate-500">Checking eligibility rules...</p>
          )}

          {eligibilityError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
              {eligibilityError}
            </div>
          )}

          {eligibilityResult && !eligibilityLoading && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border text-sm font-bold flex items-center gap-2 ${
                  eligibilityResult.eligible
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {eligibilityResult.eligible ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Eligible to apply for {eligibilityResult.job.title}
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-600" />
                    Not currently eligible for {eligibilityResult.job.title}
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {renderCheckRow(
                  'Drive Status',
                  eligibilityResult.checks.driveOpen.passed,
                  `Status: ${eligibilityResult.checks.driveOpen.status}`
                )}
                {renderCheckRow(
                  'Application Deadline',
                  eligibilityResult.checks.deadline.passed,
                  eligibilityResult.checks.deadline.deadline
                    ? `Closes on ${new Date(eligibilityResult.checks.deadline.deadline).toLocaleDateString()}`
                    : 'Invalid deadline'
                )}
                {renderCheckRow(
                  'Placement Status',
                  eligibilityResult.checks.placementStatus.passed,
                  `Your status: ${eligibilityResult.checks.placementStatus.current}`
                )}
                {renderCheckRow(
                  'CGPA & Verification',
                  eligibilityResult.checks.cgpa.passed,
                  `Yours: ${eligibilityResult.checks.cgpa.current ?? 'N/A'} / Min: ${eligibilityResult.checks.cgpa.required} (${eligibilityResult.checks.cgpa.verified ? 'Verified' : 'Unverified'})`
                )}
                {renderCheckRow(
                  'Branch',
                  eligibilityResult.checks.branch.passed,
                  `Yours: ${eligibilityResult.checks.branch.current || 'Unset'} | Allowed: ${eligibilityResult.checks.branch.eligibleBranches.join(', ')}`
                )}
                {renderCheckRow(
                  `Required Skills (${eligibilityResult.checks.skills.matchPercent}% match)`,
                  eligibilityResult.checks.skills.passed,
                  eligibilityResult.checks.skills.missing.length > 0
                    ? `Missing: ${eligibilityResult.checks.skills.missing.join(', ')}`
                    : eligibilityResult.checks.skills.required.length > 0
                    ? `Matched: ${eligibilityResult.checks.skills.matched.join(', ')}`
                    : 'No specific skills required'
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIAssistant;
