import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api } from '@/services/api';
import { PageHeader, Card, CardHeader, CardTitle, CardContent, Label, Input, Button, Badge } from '@/components/ui';

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  phone: z.string().trim().max(30).optional().default(''),
});

type ProfileForm = z.infer<typeof profileSchema>;

export function MemberProfilePage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user?.full_name || '',
      phone: user?.phone || '',
    },
  });

  const onSubmit = async (values: ProfileForm) => {
    try {
      await api.updateProfile(values);
      await refreshUser();
      toast({ title: 'Profile updated', kind: 'success' });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, kind: 'error' });
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="My Profile" description="Update your personal contact details used for booking requests." />
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Account Information</CardTitle>
            <Badge tone="blue" className="capitalize">
              <Shield className="h-3 w-3" />
              {user?.role}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="full_name">Full Name</Label>
              <Input id="full_name" {...register('full_name')} />
              {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
            </div>
            <div>
              <Label htmlFor="email">Email Address (Read-only)</Label>
              <Input id="email" value={user?.email || ''} disabled />
            </div>
            <div>
              <Label htmlFor="phone">Contact Phone</Label>
              <Input id="phone" placeholder="+1 (555) 123-4567" {...register('phone')} />
            </div>
            <div className="pt-2">
              <Button type="submit" loading={isSubmitting}>
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
