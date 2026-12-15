import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Fingerprint, LogIn, MapPin, ScanFace, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/shared/auth/AuthContext';
import { homePathFor } from '@/shared/auth/roles';
import { getErrorMessage } from '@/shared/api/apiUtils';
import { Input } from '@/shared/forms/Fields';
import { Button } from '@/shared/ui/Button';

const schema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

const FEATURES = [
  { icon: ScanFace, text: 'Face-verified check-in and check-out from mobile and tablet' },
  { icon: MapPin, text: 'Location-stamped records with mock-GPS detection' },
  { icon: ShieldCheck, text: 'HR approvals, manual corrections and a full audit trail' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } });

  const onSubmit = async (values) => {
    try {
      const user = await login(values);
      toast.success(`Welcome back${user?.fullName ? `, ${user.fullName}` : ''}`);
      const from = location.state?.from?.pathname;
      navigate(from && from !== '/login' ? from : homePathFor(user), { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid username or password'));
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-sidebar p-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-brand-600/25 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:44px_44px]"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-600">
            <ScanFace className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-base font-semibold">Falcon Biometrics</p>
            <p className="font-mono text-[10px] tracking-widest text-zinc-500 uppercase">Attendance platform</p>
          </div>
        </div>

        <div className="relative mt-auto max-w-md">
          <Fingerprint className="mb-6 size-10 text-brand-500" aria-hidden="true" />
          <h1 className="font-display text-4xl leading-tight font-semibold tracking-tight">
            Every check-in,
            <br />
            <span className="text-brand-500">verified by face.</span>
          </h1>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-zinc-400">
                <Icon className="mt-0.5 size-4 shrink-0 text-brand-500" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 font-mono text-[11px] text-zinc-600">Falcon Group · HR console</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-sm"
        >
          <div className="mb-8 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white">
              <ScanFace className="size-5" aria-hidden="true" />
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-ink-muted">Use your Falcon Biometrics account.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
            <Input
              label="Username"
              autoComplete="username"
              autoFocus
              error={errors.username?.message}
              {...register('username')}
            />
            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="pr-10"
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute top-[30px] right-2 rounded p-1.5 text-ink-faint hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <Button type="submit" size="lg" className="w-full justify-center" loading={isSubmitting} icon={LogIn}>
              Sign in
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
