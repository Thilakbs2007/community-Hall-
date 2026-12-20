import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save } from 'lucide-react';
import { api } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { PageHeader, Card, CardContent, Label, Input, Textarea, Button, PageLoader } from '@/components/ui';

const IMAGE_PRESETS = [
  { label: 'Grand Heritage Hall', url: '/images/grand-heritage-hall.jpg' },
  { label: 'Maple Garden Pavilion', url: '/images/maple-garden-pavilion.jpg' },
  { label: 'Oakwood Seminar Room', url: '/images/oakwood-seminar-room.jpg' },
  { label: 'Civic Arena', url: '/images/civic-multipurpose-arena.jpg' },
  { label: 'Lakeside Banquet', url: '/images/lakeside-banquet-hall.jpg' },
  { label: 'Cedar Arts Studio', url: '/images/cedar-arts-studio.jpg' },
];

const hallSchema = z.object({
  name: z.string().trim().min(3, 'Hall name must be at least 3 characters.'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.'),
  location: z.string().trim().min(3, 'Location is required.'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1.').max(10000),
  hourly_price: z.coerce.number().min(0, 'Hourly price cannot be negative.'),
  image_url: z.string().trim().min(1, 'Image URL is required.'),
  facilitiesText: z.string().default(''),
  is_active: z.boolean().default(true),
});

type HallFormValues = z.infer<typeof hallSchema>;

export function HallFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(isEdit);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<HallFormValues>({
    resolver: zodResolver(hallSchema),
    defaultValues: {
      name: '',
      description: '',
      location: '',
      capacity: 100,
      hourly_price: 75,
      image_url: '/images/grand-heritage-hall.jpg',
      facilitiesText: 'Wi-Fi, Projector, Central AC, Wheelchair Access',
      is_active: true,
    },
  });

  useEffect(() => {
    if (!id) return;
    api
      .getHall(id)
      .then((res) => {
        const h = res.hall;
        reset({
          name: h.name,
          description: h.description,
          location: h.location,
          capacity: h.capacity,
          hourly_price: h.hourly_price,
          image_url: h.image_url,
          facilitiesText: h.facilities.join(', '),
          is_active: h.is_active,
        });
      })
      .catch((err) => {
        toast({ title: 'Could not load hall', description: err.message, kind: 'error' });
        navigate('/admin/halls');
      })
      .finally(() => setLoading(false));
  }, [id, reset, navigate, toast]);

  const previewUrl = watch('image_url');

  const onSubmit = async (values: HallFormValues) => {
    const facilities = values.facilitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: values.name,
      description: values.description,
      location: values.location,
      capacity: values.capacity,
      hourly_price: values.hourly_price,
      image_url: values.image_url,
      facilities,
      is_active: values.is_active,
    };

    try {
      if (isEdit && id) {
        await api.updateHall(id, payload);
        toast({ title: 'Hall updated successfully', kind: 'success' });
      } else {
        await api.createHall(payload);
        toast({ title: 'New community hall created', kind: 'success' });
      }
      navigate('/admin/halls');
    } catch (err: any) {
      toast({ title: 'Save failed', description: err.message, kind: 'error' });
    }
  };

  if (loading) return <PageLoader message="Loading hall record..." />;

  return (
    <div className="max-w-4xl">
      <Link
        to="/admin/halls"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Hall Management
      </Link>

      <PageHeader
        title={isEdit ? 'Edit Community Hall' : 'Add New Community Hall'}
        description="Provide venue details, capacity limits, pricing, facilities, and a photograph."
      />

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">Hall Name</Label>
                <Input id="name" placeholder="e.g., Sunset Community Auditorium" {...register('name')} />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <Label htmlFor="location">Location</Label>
                <Input id="location" placeholder="e.g., South Civic Wing, Level 1" {...register('location')} />
                {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location.message}</p>}
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" placeholder="Describe the space, acoustics, ideal events..." {...register('description')} />
              {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="capacity">Maximum Guest Capacity</Label>
                <Input id="capacity" type="number" min={1} {...register('capacity')} />
                {errors.capacity && <p className="mt-1 text-xs text-red-600">{errors.capacity.message}</p>}
              </div>
              <div>
                <Label htmlFor="hourly_price">Hourly Price (USD, 0 for free)</Label>
                <Input id="hourly_price" type="number" step="0.01" min={0} {...register('hourly_price')} />
                {errors.hourly_price && <p className="mt-1 text-xs text-red-600">{errors.hourly_price.message}</p>}
              </div>
            </div>

            <div>
              <Label htmlFor="facilitiesText">Facilities (comma-separated)</Label>
              <Input
                id="facilitiesText"
                placeholder="Main Stage, PA System, 4K Projector, High-Speed Wi-Fi, Parking"
                {...register('facilitiesText')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <Label htmlFor="image_url">Hall Photograph URL</Label>
                <Input id="image_url" {...register('image_url')} />
                {errors.image_url && <p className="mt-1 text-xs text-red-600">{errors.image_url.message}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {IMAGE_PRESETS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setValue('image_url', p.url)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#1d63b8] hover:text-[#1d63b8]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-5">
                <Label>Preview</Label>
                <img
                  src={previewUrl || '/images/grand-heritage-hall.jpg'}
                  alt="Hall preview"
                  className="aspect-[16/10] w-full rounded-lg border border-slate-200 object-cover bg-slate-100"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 text-navy-900 focus:ring-[#1d63b8]"
                {...register('is_active')}
              />
              Hall is active and open for community booking requests
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Link to="/admin/halls">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={isSubmitting}>
                <Save className="h-4 w-4" />
                {isEdit ? 'Save Changes' : 'Create Hall'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
