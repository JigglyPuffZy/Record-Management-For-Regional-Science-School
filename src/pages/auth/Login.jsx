import { lazy, Suspense, useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import {
  UserRound,
  Users,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Lock,
  KeyRound,
  AtSign,
  ArrowBigUpDash,
  Info,
  CircleAlert,
  Check,
  MoveHorizontal,
} from 'lucide-react';
import AppLogo from '../../components/ui/AppLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../lib/utils.js';
import { SCHOOL, ACTIVE_SCHOOL_YEAR } from '../../data/schools.js';
import { dashboardFor } from '../../lib/api.js';

const RecordCarouselScene = lazy(() => import('../../components/login/RecordCarouselScene.jsx'));

const ROLES = [
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
  { key: 'student', label: 'Student', icon: UserRound },
  { key: 'teacher', label: 'Teacher', icon: Users },
];

const ID_COPY = {
  admin: { label: 'Admin ID or email', placeholder: 'e.g. admin@school.edu.ph' },
  student: { label: 'LRN or email', placeholder: '12-digit learner reference number' },
  teacher: { label: 'Teacher ID or email', placeholder: 'e.g. juan.delacruz@deped.gov.ph' },
};

export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('teacher');
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [keyPulse, setKeyPulse] = useState(0);
  const [signedIn, setSignedIn] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [showResetHint, setShowResetHint] = useState(false);

  if (user) {
    return <Navigate to={dashboardFor(user.role)} replace />;
  }

  const roleIndex = ROLES.findIndex((r) => r.key === role);
  const sceneStatus = signedIn ? 'success' : submitting ? 'submitting' : error ? 'error' : 'idle';
  const bump = () => setKeyPulse((n) => n + 1);

  const switchRole = (next) => {
    setRole(next);
    setError('');
    setId('');
    setPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!id.trim() || !password) {
      setError('Please enter your ID and password.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await login({ role, id, password });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSignedIn(true);
      toast.success('Welcome back!');
      // let the front record fly out before leaving the page
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await new Promise((r) => setTimeout(r, 800));
      }
      navigate(dashboardFor(result.role), { replace: true });
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="lx-page">
      <aside className="lx-showcase">
        <div className="lx-showcase-head">
          <span className="lx-logo">
            <AppLogo className="h-10 w-10" />
          </span>
          <div>
            <p className="lx-school">{SCHOOL.name}</p>
            <p className="lx-school-sub">{SCHOOL.division} &middot; {SCHOOL.region}</p>
          </div>
        </div>

        <div className="lx-stage">
          <Suspense fallback={null}>
            <RecordCarouselScene className="lx-canvas" pulse={keyPulse} status={sceneStatus} />
          </Suspense>
          <span className="lx-drag-hint">
            <MoveHorizontal className="h-3.5 w-3.5" />
            Drag to browse records
          </span>
        </div>

        <div className="lx-showcase-copy">
          <p className="lx-kicker">SF10 &amp; Class Record Management</p>
          <h1 className="lx-headline">
            Every learner&rsquo;s record,
            <span>organized and in reach.</span>
          </h1>
          <p className="lx-lede">
            Permanent records, quarterly grades, and eligibility — kept in one
            secure archive for administrators, teachers, and students.
          </p>

          <dl className="lx-metrics">
            <div>
              <dt>School year</dt>
              <dd>{ACTIVE_SCHOOL_YEAR.replace('-', '–')}</dd>
            </div>
            <div>
              <dt>School ID</dt>
              <dd>{SCHOOL.schoolId}</dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd>Role-based</dd>
            </div>
          </dl>
        </div>
      </aside>

      <main className="lx-main">
        <div className="lx-form-wrap">
          <header className="lx-head">
            <h2 className="lx-title">Welcome back</h2>
            <p className="lx-subtitle">Sign in to the school records portal.</p>
          </header>

          <div className="lx-roles" role="tablist" aria-label="Sign in as">
            <span
              className="lx-role-pill"
              style={{ transform: `translateX(${roleIndex * 100}%)` }}
              aria-hidden="true"
            />
            {ROLES.map(({ key, label, icon: Icon }) => {
              const active = role === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchRole(key)}
                  className={cn('lx-role', active && 'lx-role--on')}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="lx-form" noValidate>
            <label className="lx-field">
              <span className="lx-label">{ID_COPY[role].label}</span>
              <span className="lx-input-wrap">
                <AtSign className="lx-input-icon" />
                <input
                  type="text"
                  autoComplete="username"
                  autoFocus
                  placeholder={ID_COPY[role].placeholder}
                  value={id}
                  onChange={(e) => { setId(e.target.value); bump(); }}
                  className="lx-input"
                />
              </span>
            </label>

            <div className="lx-field">
              <div className="lx-label-row">
                <label htmlFor="lx-password" className="lx-label">Password</label>
                <button
                  type="button"
                  className="lx-link"
                  aria-expanded={showResetHint}
                  aria-controls="lx-reset-hint"
                  onClick={() => setShowResetHint((v) => !v)}
                >
                  Forgot password?
                </button>
              </div>
              <span className="lx-input-wrap">
                <KeyRound className="lx-input-icon" />
                <input
                  id="lx-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); bump(); }}
                  onKeyDown={(e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)}
                  onKeyUp={(e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)}
                  onBlur={() => setCapsLock(false)}
                  className="lx-input lx-input--pass"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="lx-eye"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              {capsLock ? (
                <p className="lx-hint lx-hint--warn">
                  <ArrowBigUpDash className="h-3.5 w-3.5" />
                  Caps Lock is on
                </p>
              ) : null}
              <div id="lx-reset-hint" className={cn('lx-reveal', showResetHint && 'lx-reveal--open')}>
                <div>
                  <p className="lx-reset">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>
                      Passwords can&rsquo;t be reset from this page. Contact your school&rsquo;s
                      records administrator to restore access to your account.
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {error ? (
              <p className="lx-error" role="alert">
                <CircleAlert className="h-4 w-4 shrink-0" />
                {error}
              </p>
            ) : null}

            <button type="submit" disabled={submitting || signedIn} className={cn('lx-btn group', signedIn && 'lx-btn--done')}>
              {signedIn ? (
                <>
                  <Check className="h-4 w-4" />
                  Opening your portal&hellip;
                </>
              ) : submitting ? (
                <>
                  <span className="lx-spinner" />
                  Verifying&hellip;
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <div className="lx-divider"><span>New to the portal?</span></div>

          <Link to="/register" className="lx-secondary">
            Register for approval
          </Link>

          <p className="lx-secure">
            <Lock className="h-3.5 w-3.5" />
            For authorized school personnel and learners only
          </p>
        </div>

        <footer className="lx-footer">
          &copy; {new Date().getFullYear()} {SCHOOL.name}
        </footer>
      </main>
    </div>
  );
}
