import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Button, Card, CardContent, Input, Label } from '@/components/ui';

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    phone: z.string().trim().min(7, 'Please enter a valid contact number.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterForm) => {
    setServerError('');
    try {
      await registerUser({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      toast({ title: 'Account created successfully', description: 'Welcome to CivicHall!', kind: 'success' });
      navigate('/member', { replace: true });
    } catch (err: any) {
      setServerError(err.message || 'Registration failed.');
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-4xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">Create Member Account</h1>
          <p className="mt-2 text-sm text-slate-600">
            Join CivicHall to check live availability, request community hall bookings, and track approval
            updates from one dashboard.
          </p>
          <ul className="mt-6 space-y-3 text-xs text-slate-600">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Real-time FullCalendar availability lookup
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Instant double-booking &amp; maintenance checks
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Track pending, approved, and past reservations
            </li>
          </ul>
        </div>

        <Card className="lg:col-span-7">
          <CardContent className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-navy-900">Community Member Registration</h2>
            <p className="mt-1 text-xs text-slate-500">All public registrations receive the Member role.</p>

            {serverError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <Input id="full_name" placeholder="e.g., Jordan Lee" {...register('full_name')} />
                {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input id="email" type="email" placeholder="jordan@example.com" {...register('email')} />
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
                </div>
                <div>
                  <Label htmlFor="phone">Contact Number</Label>
                  <Input id="phone" placeholder="+1 (555) 123-4567" {...register('phone')} />
                  {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" placeholder="At least 6 characters" {...register('password')} />
                  {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
                </div>
                <div>
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Re-enter password"
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
                  )}
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
                Create Account
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-600">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#1d63b8] hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
