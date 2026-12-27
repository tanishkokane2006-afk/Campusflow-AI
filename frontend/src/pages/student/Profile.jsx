import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  Award,
  BookOpen,
  Calendar,
  Plus,
  X,
  Upload,
  FileText,
  Download,
  Save,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { userAPI } from '../../services/api';
import Button from '../../components/common/Button';
import { Input, Select } from '../../components/common/Input';
import StatusBadge from '../../components/common/StatusBadge';
import Toast from '../../components/common/Toast';

const branchOptions = [
  { value: 'CSE', label: 'Computer Science (CSE)' },
  { value: 'IT', label: 'Information Technology (IT)' },
  { value: 'ENTC', label: 'Electronics & Telecom (ENTC)' },
  { value: 'ECE', label: 'Electronics & Comm (ECE)' },
  { value: 'MECH', label: 'Mechanical (MECH)' },
  { value: 'CIVIL', label: 'Civil (CIVIL)' },
  { value: 'EE', label: 'Electrical (EE)' },
  { value: 'AIDS', label: 'AI & Data Science (AIDS)' },
];

const Profile = () => {
  const { user, setUser } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    branch: user?.branch || 'CSE',
    cgpa: user?.cgpa ?? '',
    graduationYear: user?.graduationYear ?? '',
    education: user?.education || '',
  });
  const [skills, setSkills] = useState(user?.skills || []);
  const [newSkill, setNewSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const refreshProfile = async () => {
      try {
        const res = await userAPI.getProfile();
        if (res.user) {
          setUser(res.user);
          setFormData({
            name: res.user.name || '',
            phone: res.user.phone || '',
            branch: res.user.branch || 'CSE',
            cgpa: res.user.cgpa ?? '',
            graduationYear: res.user.graduationYear ?? '',
            education: res.user.education || '',
          });
          setSkills(res.user.skills || []);
        }
      } catch {
        // handled by global interceptor if 401
      }
    };
    refreshProfile();
  }, [setUser]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const numericCgpa = Number(formData.cgpa);
    if (Number.isNaN(numericCgpa) || numericCgpa < 0 || numericCgpa > 10) {
      setToast({ message: 'CGPA must be between 0 and 10.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        branch: formData.branch,
        cgpa: numericCgpa,
        graduationYear: Number(formData.graduationYear),
        education: formData.education.trim(),
        skills,
      };
      const res = await userAPI.updateProfile(payload);
      setUser(res.user);
      setToast({ message: res.message || 'Profile saved successfully!', type: 'success' });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update profile.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSkill = (e) => {
    e.preventDefault();
    const cleaned = newSkill.trim();
    if (!cleaned) return;
    if (skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setToast({ message: 'Skill already added.', type: 'info' });
      return;
    }
    setSkills((prev) => [...prev, cleaned]);
    setNewSkill('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setToast({ message: 'Only PDF resume files are allowed.', type: 'error' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: 'Resume must be 5MB or smaller.', type: 'error' });
      return;
    }

    setUploading(true);
    try {
      const res = await userAPI.uploadResume(file);
      setUser(res.user);
      setToast({ message: 'Resume uploaded successfully!', type: 'success' });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to upload resume.',
        type: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleViewResume = async () => {
    try {
      const blob = await userAPI.fetchResumeBlob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Unable to download resume.',
        type: 'error',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Student Profile</h1>
        <p className="text-sm text-slate-500 mt-1">
          Update your academic details, skills, and PDF resume. Editing your CGPA resets admin verification until reviewed again.
        </p>
      </div>

      {/* Summary Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-blue-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
          {user?.name ? user.name.substring(0, 2).toUpperCase() : 'ST'}
        </div>
        <div className="text-center sm:text-left flex-1">
          <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
          <p className="text-xs font-medium text-slate-500 mt-0.5">{user?.email}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <StatusBadge status={user?.cgpaVerified ? 'Verified' : 'Unverified'} size="sm" />
            <StatusBadge status={user?.placementStatus || 'Not Placed'} size="sm" />
            <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs px-2.5 py-0.5 rounded-full font-semibold">
              Branch: {user?.branch || 'Unset'}
            </span>
          </div>
        </div>
      </div>

      {/* Editable Form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Personal & Academic Details
            </h3>
            <span className="text-[11px] flex items-center gap-1 font-medium text-slate-500">
              {user?.cgpaVerified ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified by Admin
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" /> Awaiting Admin Verification
                </>
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              icon={User}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input label="Email Address" icon={Mail} value={user?.email || ''} readOnly disabled />
            <Input
              label="Phone Number"
              icon={Phone}
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
            <Select
              label="Academic Branch"
              value={formData.branch}
              onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
              options={branchOptions}
              required
            />
            <Input
              label="Current CGPA (0 – 10)"
              type="number"
              step="0.01"
              min="0"
              max="10"
              icon={Award}
              value={formData.cgpa}
              onChange={(e) => setFormData({ ...formData, cgpa: e.target.value })}
              required
            />
            <Input
              label="Graduation Year"
              type="number"
              min="2000"
              max="2100"
              icon={Calendar}
              value={formData.graduationYear}
              onChange={(e) => setFormData({ ...formData, graduationYear: e.target.value })}
              required
            />
          </div>

          <Input
            label="Degree / Education"
            icon={BookOpen}
            value={formData.education}
            onChange={(e) => setFormData({ ...formData, education: e.target.value })}
            placeholder="B.Tech Computer Science"
          />
        </div>

        {/* Technical Skills */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Technical Skills</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Skills are enforced during eligibility checks and sent to the AI interview generator. Click "Save Profile Changes" to persist.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {skills.length === 0 ? (
              <span className="text-xs text-slate-400">No skills added yet.</span>
            ) : (
              skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-lg"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill)}
                    className="text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex gap-3 max-w-md">
            <Input
              placeholder="Add a skill (e.g. Docker, Python)"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleAddSkill(e);
                }
              }}
            />
            <Button type="button" variant="outline" icon={Plus} onClick={handleAddSkill}>
              Add
            </Button>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <Button type="submit" variant="primary" size="md" isLoading={saving} icon={Save}>
              Save Profile Changes
            </Button>
          </div>
        </div>
      </form>

      {/* PDF Resume Upload */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Placement Resume (PDF)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Server validates PDF MIME type, extension, magic bytes, and 5MB max size.
          </p>
        </div>

        <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors">
          <FileText className="w-8 h-8 text-blue-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">
            {user?.resume || 'No resume uploaded yet'}
          </p>
          <p className="text-xs text-slate-400 mt-1 mb-4">PDF format · Max size 5MB</p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center justify-center px-4 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer gap-2 transition-colors">
              <Upload className="w-4 h-4 text-slate-500" />
              {uploading ? 'Uploading...' : 'Upload PDF Resume'}
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                disabled={uploading}
                onChange={handleFileUpload}
              />
            </label>

            {user?.resume && (
              <Button variant="outline" size="sm" icon={Download} onClick={handleViewResume}>
                View Current PDF
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
