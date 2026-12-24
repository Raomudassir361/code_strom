import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../auth/AuthContext.jsx';
import { BrandMark } from '../components/BrandMark.jsx';
import { useToast } from '../components/Toast.jsx';
import { Button, Input, SafeImage } from '../components/ui.jsx';
import { extractErrorMessage } from '../constants.js';

const HERO_IMAGE = '/src/assets/images/karachi_hero_civic_1798150462022.jpg';

export default function LoginPage({ heading = 'Welcome back' }) {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.fullName}.`);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] grid grid-cols-1 lg:grid-cols-12">
      {/* Left atmospheric civic panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#14532D] text-white overflow-hidden flex-col justify-between p-10">
        <SafeImage
          src={HERO_IMAGE}
          alt="Sunlit Karachi boulevard"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#14532D]/85 via-[#14532D]/75 to-[#0E3B20]/95" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3">
            <BrandMark className="w-9 h-9" tone="light" />
            <span className="font-display font-bold text-xl tracking-tight">Saaf Karachi</span>
          </Link>
        </div>

        <div className="relative z-10 space-y-4">
          <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">
            Report it. Prioritize it. Assign it. Verify it.
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed max-w-sm">
            One secure sign-in for citizens, operations administrators, and field workers. You are
            automatically directed to your role workspace after authentication.
          </p>
        </div>

        <p className="relative z-10 text-xs text-emerald-100/70">
          Not an official municipal service.
        </p>
      </div>

      {/* Right form panel */}
      <div className="lg:col-span-7 flex flex-col">
        <header className="px-5 sm:px-8 h-16 flex items-center justify-between border-b border-[#E2E8E5] bg-white lg:bg-transparent lg:border-0">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#14532D]">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Home
          </Link>
          <Link to="/register" className="text-sm font-medium text-[#15803D] hover:underline">
            Create citizen account
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md surface-card rounded-2xl p-6 sm:p-9">
            <div className="lg:hidden flex items-center gap-2.5 mb-6">
              <BrandMark className="w-8 h-8" />
              <span className="font-display font-bold text-lg text-[#14532D]">Saaf Karachi</span>
            </div>

            <h1 className="font-display text-2xl font-bold text-[#14532D] tracking-tight">
              {heading}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in with your email and password to continue.
            </p>

            {error && (
              <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Email address"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
              />

              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />

              <Button type="submit" size="lg" className="w-full mt-2" loading={submitting}>
                Sign in
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              New citizen reporter?{' '}
              <Link to="/register" className="font-medium text-[#15803D] hover:underline">
                Register here
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
