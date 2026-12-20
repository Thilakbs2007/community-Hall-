import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Shield, User, Wrench, AlertCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { roleDashboardPath } from '@/lib/utils';
import { Button, Card, CardContent, Input, Label, Badge } from '@/components/ui';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, mode } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const from = (location.state as { from?: string } | null)?.from;

  const onSubmit = async (values: LoginForm) => {
    setServerError('');
    try {
      const user = await login(values.email, values.password);
      toast({ title: `Welcome back, ${user.full_name}`, kind: 'success' });
      if (from && !from.startsWith('/login')) {
        navigate(from, { replace: true });
      } else {
        navigate(roleDashboardPath(user.role), { replace: true });
      }
    } catch (err: any) {
      setServerError(err.message || 'Invalid credentials. Please try again.');
    }
  };

  const quickFill = (email: string, password: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
    setServerError('');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-navy-100 px-3 py-1 text-xs font-semibold text-navy-900">
            <Building2 className="h-3.5 w-3.5" />
            Role-Based Access Control
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900">
            Sign in to CivicHall
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Access your community member reservations, administrator controls, or maintenance task
            schedule securely.
          </p>

          {mode === 'demo' && (
            <Card className="mt-6 border-amber-200 bg-amber-50/70">
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Demo Accounts (Click to Autofill)
                  </span>
                  <Badge tone="amber">Demo Mode</Badge>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => quickFill('admin@civichall.local', 'Admin@123')}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-200 bg-white px-3 py-2 text-left transition-colors hover:border-[#1d63b8]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-navy-900" />
                      <span>
                        <span className="block text-xs font-bold text-navy-900">Administrator</span>
                        <span className="block text-[11px] text-slate-500">admin@civichall.local</span>
                      </span>
                    </span>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      Admin@123
                    </code>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickFill('maya.patel@civichall.local', 'Member@123')}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-200 bg-white px-3 py-2 text-left transition-colors hover:border-[#1d63b8]"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="h-4 w-4 text-[#1d63b8]" />
                      <span>
                        <span className="block text-xs font-bold text-navy-900">Community Member</span>
                        <span className="block text-[11px] text-slate-500">maya.patel@civichall.local</span>
                      </span>
                    </span>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      Member@123
                    </code>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickFill('carlos.reyes@civichall.local', 'Staff@123')}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-200 bg-white px-3 py-2 text-left transition-colors hover:border-[#1d63b8]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Wrench className="h-4 w-4 text-emerald-700" />
                      <span>
                        <span className="block text-xs font-bold text-navy-900">Maintenance Staff</span>
                        <span className="block text-[11px] text-slate-500">carlos.reyes@civichall.local</span>
                      </span>
                    </span>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      Staff@123
                    </code>
                  </button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="lg:col-span-6">
          <CardContent className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-navy-900">Account Sign In</h2>
            <p className="mt-1 text-xs text-slate-500">Enter your registered email and password.</p>

            {serverError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" placeholder="Enter your password" {...register('password')} />
                {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
              </div>

              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                Sign In
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-600">
              Don&apos;t have a community member account?{' '}
              <Link to="/register" className="font-semibold text-[#1d63b8] hover:underline">
                Register here
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
