import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  Mail,
  Lock,
  ArrowRight,
  ShieldCheck,
  Building2,
  Briefcase,
  Users,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatApiError } from '../../services/api';
import Button from '../../components/common/Button';
import { Input } from '../../components/common/Input';

const Login = () => {
  const [portalMode, setPortalMode] = useState('student'); // 'student' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setError('');
    setIsLoading(true);

    try {
      const res = await login(email, password);
      const userRole = res.user?.role;

      if (portalMode === 'admin' && userRole !== 'admin') {
        logout();
        setError(
          'This account is a Student account. Switch to the Student tab or sign in with an Administrator account.'
        );
        return;
      }

      const defaultPath = userRole === 'admin' ? '/admin/dashboard' : '/student/dashboard';
      const requested = location.state?.from?.pathname;
      const safeRedirect =
        requested &&
        ((userRole === 'admin' && requested.startsWith('/admin')) ||
          (userRole === 'student' && requested.startsWith('/student')))
          ? requested
          : defaultPath;

      navigate(safeRedirect, { replace: true });
    } catch (err) {
      setError(
        formatApiError(
          err,
          portalMode === 'admin'
            ? 'Invalid administrator credentials.'
            : 'Invalid email or password. If you are new, please create a student account below.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const switchPortal = (mode) => {
    setPortalMode(mode);
    setError('');
  };

  const isAdminMode = portalMode === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg transition-colors ${
              isAdminMode
                ? 'bg-purple-600 shadow-purple-500/30'
                : 'bg-blue-600 shadow-blue-500/30'
            }`}
          >
            {isAdminMode ? (
              <ShieldCheck className="w-7 h-7" />
            ) : (
              <GraduationCap className="w-7 h-7" />
            )}
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-extrabold text-slate-900 tracking-tight">
          CampusFlow{' '}
          <span className={isAdminMode ? 'text-purple-600' : 'text-blue-600'}>AI</span>
        </h2>
        <p className="mt-1 text-center text-sm text-slate-600">
          {isAdminMode
            ? 'Placement Officer & Admin Console'
            : 'Sign in to access your student placement dashboard'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 px-4 shadow-sm border border-slate-200 sm:rounded-xl sm:px-10">
          {/* Student / Admin Portal Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => switchPortal('student')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                !isAdminMode
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => switchPortal('admin')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                isAdminMode
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Portal
            </button>
          </div>

          {error && (
            <div className="mb-5 bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {location.state?.registered && !isAdminMode && (
            <div className="mb-5 bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-700 font-medium">
              Account created successfully. Sign in with your email and password.
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <Input
              label={isAdminMode ? 'Admin Email Address' : 'Email Address'}
              type="email"
              placeholder={isAdminMode ? 'admin@college.edu' : 'you@college.edu'}
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              icon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className={`w-full ${isAdminMode ? 'bg-purple-600 hover:bg-purple-700 focus:ring-purple-500' : ''}`}
              isLoading={isLoading}
              icon={ArrowRight}
            >
              {isAdminMode ? 'Sign In to Admin Console' : 'Sign In as Student'}
            </Button>
          </form>

          {isAdminMode ? (
            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Admin Portal Includes
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-purple-600" /> Companies CRUD
                </span>
                <span className="flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-purple-600" /> Placement Drives
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-purple-600" /> CGPA Verification
                </span>
                <span className="flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-purple-600" /> Live Analytics
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Admin accounts are created securely via server environment variables (<code className="font-mono">SEED_ADMIN_EMAIL</code> / <code className="font-mono">SEED_ADMIN_PASSWORD</code>) — no default public password is shipped.
              </p>
            </div>
          ) : (
            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600">
              Don't have a student account?{' '}
              <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-500">
                Create an account
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
