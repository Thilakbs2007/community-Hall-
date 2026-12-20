import express from 'express';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, asyncHandler } from '../middleware/validate.js';
import * as auth from '../controllers/authController.js';
import * as halls from '../controllers/hallController.js';
import * as bookings from '../controllers/bookingController.js';
import * as maintenance from '../controllers/maintenanceController.js';
import * as places from '../controllers/placesController.js';
import * as sys from '../controllers/systemController.js';

export const apiRouter = express.Router();

// Health & mode status
apiRouter.get('/status', asyncHandler(auth.getSystemStatus));

// Auth routes
apiRouter.post('/auth/register', validateBody(auth.registerSchema), asyncHandler(auth.register));
apiRouter.post('/auth/login', validateBody(auth.loginSchema), asyncHandler(auth.login));
apiRouter.post('/auth/logout', asyncHandler(auth.logout));
apiRouter.get('/auth/me', requireAuth, asyncHandler(auth.me));
apiRouter.patch('/auth/profile', requireAuth, validateBody(auth.updateProfileSchema), asyncHandler(auth.updateProfile));

// Halls routes
apiRouter.get('/halls', optionalAuth, asyncHandler(halls.listHalls));
apiRouter.get('/halls/:id', optionalAuth, asyncHandler(halls.getHall));
apiRouter.get('/halls/:id/availability', optionalAuth, asyncHandler(halls.getHallAvailability));
apiRouter.post('/halls', requireAuth, requireRole('admin'), validateBody(halls.hallSchema), asyncHandler(halls.createHall));
apiRouter.put('/halls/:id', requireAuth, requireRole('admin'), validateBody(halls.updateHallSchema), asyncHandler(halls.updateHall));
apiRouter.delete('/halls/:id', requireAuth, requireRole('admin'), asyncHandler(halls.deleteHall));

// Availability & Booking routes
apiRouter.post('/bookings/check-availability', optionalAuth, validateBody(bookings.availabilityCheckSchema), asyncHandler(bookings.checkAvailability));
apiRouter.get('/bookings', requireAuth, asyncHandler(bookings.listBookings));
apiRouter.get('/bookings/:id', requireAuth, asyncHandler(bookings.getBooking));
apiRouter.post('/bookings', requireAuth, requireRole('member', 'admin'), validateBody(bookings.createBookingSchema), asyncHandler(bookings.createBooking));
apiRouter.post('/bookings/:id/approve', requireAuth, requireRole('admin'), validateBody(bookings.reviewBookingSchema), asyncHandler(bookings.approveBooking));
apiRouter.post('/bookings/:id/reject', requireAuth, requireRole('admin'), validateBody(bookings.reviewBookingSchema), asyncHandler(bookings.rejectBooking));
apiRouter.post('/bookings/:id/cancel', requireAuth, requireRole('member', 'admin'), asyncHandler(bookings.cancelBooking));
apiRouter.post('/bookings/:id/complete', requireAuth, requireRole('admin'), asyncHandler(bookings.completeBooking));

// Maintenance routes
apiRouter.get('/maintenance', optionalAuth, asyncHandler(maintenance.listMaintenance));
apiRouter.get('/maintenance/:id', requireAuth, requireRole('admin', 'maintenance'), asyncHandler(maintenance.getMaintenance));
apiRouter.post('/maintenance', requireAuth, requireRole('admin'), validateBody(maintenance.createMaintenanceSchema), asyncHandler(maintenance.createMaintenance));
apiRouter.put('/maintenance/:id', requireAuth, requireRole('admin', 'maintenance'), validateBody(maintenance.updateMaintenanceSchema), asyncHandler(maintenance.updateMaintenance));
apiRouter.delete('/maintenance/:id', requireAuth, requireRole('admin'), asyncHandler(maintenance.deleteMaintenance));

// Calendar feed
apiRouter.get('/calendar/events', optionalAuth, asyncHandler(sys.getCalendarEvents));

// Users & staff routes
apiRouter.get('/users/staff', requireAuth, requireRole('admin'), asyncHandler(sys.listMaintenanceStaff));
apiRouter.get('/users', requireAuth, requireRole('admin'), asyncHandler(sys.listUsers));
apiRouter.patch('/users/:id/role', requireAuth, requireRole('admin'), validateBody(sys.updateRoleSchema), asyncHandler(sys.updateUserRole));
apiRouter.delete('/users/:id', requireAuth, requireRole('admin'), asyncHandler(sys.deleteUser));

// Analytics routes
apiRouter.get('/analytics/admin', requireAuth, requireRole('admin'), asyncHandler(sys.getAdminAnalytics));
apiRouter.get('/analytics/member', requireAuth, requireRole('member', 'admin'), asyncHandler(sys.getMemberAnalytics));
apiRouter.get('/analytics/maintenance', requireAuth, requireRole('maintenance', 'admin'), asyncHandler(sys.getMaintenanceAnalytics));

// Notifications routes
apiRouter.get('/notifications', requireAuth, asyncHandler(sys.listNotifications));
apiRouter.patch('/notifications/read-all', requireAuth, asyncHandler(sys.markAllNotificationsRead));
apiRouter.patch('/notifications/:id/read', requireAuth, asyncHandler(sys.markNotificationRead));

// Settings routes
apiRouter.get('/settings', optionalAuth, asyncHandler(sys.getSettings));
apiRouter.put('/settings', requireAuth, requireRole('admin'), validateBody(sys.updateSettingsSchema), asyncHandler(sys.updateSettings));

// Real-time Nearby Places (Google Maps Places API / OpenStreetMap Fallback)
apiRouter.get('/places/status', asyncHandler(places.getPlacesStatus));
apiRouter.post('/places/test', requireAuth, requireRole('admin'), asyncHandler(places.testPlacesConnection));
apiRouter.get('/places/geocode', asyncHandler(places.geocodeLocation));
apiRouter.get('/places/nearby', optionalAuth, asyncHandler(places.searchNearbyHalls));
apiRouter.get('/places/photo', asyncHandler(places.proxyPlacePhoto));
apiRouter.post('/places/import', requireAuth, requireRole('admin'), validateBody(places.importPlaceSchema), asyncHandler(places.importPlaceAsHall));
apiRouter.post('/places/import-bulk', requireAuth, requireRole('admin'), validateBody(places.importBulkSchema), asyncHandler(places.importBulkPlaces));
