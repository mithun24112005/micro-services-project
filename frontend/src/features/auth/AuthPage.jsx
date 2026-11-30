import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import Brand from '../../components/Brand';
import Notice from '../../components/Notice';
import { Spinner } from '../../components/States';
import { authApi } from '../../lib/api';
import { errorMessage } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';

const loginSchema = z.object({ email: z.string().email('Use a valid email address.'), password: z.string().min(6, 'Password must be at least 6 characters.') });
const registerSchema = loginSchema.extend({ username: z.string().regex(/^[a-zA-Z0-9]+$/, 'Use letters and numbers only.').min(3, 'Username needs 3 characters.').max(30, 'Username is too long.') });

export default function AuthPage({ mode }) {
  const navigate = useNavigate();
  const { accessToken, setSession } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ mode: 'onBlur' });
  if (accessToken) return <Navigate to="/home" replace />;
  const isRegister = mode === 'register';
  const submit = async (values) => {
    setServerError('');
    const parsed = (isRegister ? registerSchema : loginSchema).safeParse(values);
    if (!parsed.success) { setServerError(parsed.error.issues[0].message); return; }
    try {
      const data = isRegister ? await authApi.register(values) : await authApi.login(values);
      setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
      navigate('/home');
    } catch (error) { setServerError(errorMessage(error, 'The service could not complete that request.')); }
  };
  return <div className="auth-layout"><div className="auth-rail"><Brand /><div className="auth-manifest"><p className="eyebrow">A considered social space</p><h1>Make room<br /><em>for the good stuff.</em></h1><p>Share what you’re making, notice what others notice, and keep the conversation close.</p></div><div className="auth-footer"><span>© 2026 Lattice</span><span className="status-line"><i /> systems nominal</span></div></div><main className="auth-panel"><div className="auth-panel-inner"><div className="auth-mobile-brand"><Brand /></div><div className="auth-heading"><p className="eyebrow">{isRegister ? 'Start your account' : 'Welcome back'}</p><h2>{isRegister ? 'A place to think out loud.' : 'Good to see you again.'}</h2><p>{isRegister ? 'Your username is the only profile detail this service currently needs.' : 'Sign in to pick up where you left off.'}</p></div>{serverError && <Notice>{serverError}</Notice>}<form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>{isRegister && <label className="field"><span>Username</span><div className="input-wrap"><UserRound size={17} /><input autoComplete="username" placeholder="yourname" {...register('username')} /></div>{errors.username && <small>{errors.username.message}</small>}</label>}<label className="field"><span>Email address</span><div className="input-wrap"><Mail size={17} /><input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} /></div>{errors.email && <small>{errors.email.message}</small>}</label><label className="field"><span>Password</span><div className="input-wrap"><LockKeyhole size={17} /><input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder="At least 6 characters" {...register('password')} /><button type="button" className="field-action" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>{errors.password && <small>{errors.password.message}</small>}</label><button className="button button-primary button-wide" disabled={isSubmitting}>{isSubmitting ? <Spinner label={isRegister ? 'Creating account' : 'Signing in'} /> : <>{isRegister ? 'Create account' : 'Sign in'} <ArrowUpRight size={17} /></>}</button></form><p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Lattice?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p></div></main></div>;
}
