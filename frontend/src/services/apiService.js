import axios from 'axios';
import { API_BASE_URL } from '../shared/api/runtimeConfig';
import { clearAllAuth } from '../shared/auth/clearAllAuth';

// Base URL configuration
const API_URL = API_BASE_URL;

export const api = axios.create({
  baseURL: API_URL,
  timeout: 60000, // 60 seconds timeout
});

// Interceptor to add Token and Log
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const adminToken = localStorage.getItem('adminToken');
  const vendorToken = localStorage.getItem('vendor_token');
  const partnerToken = localStorage.getItem('partner_token');
  const adminWeddingToken = localStorage.getItem('admin_token');

  let effectiveToken;
  const path = window.location.pathname;

  if (path.startsWith('/wedding/vendor')) {
    effectiveToken = vendorToken || token;
  } else if (path.startsWith('/wedding/admin')) {
    effectiveToken = adminWeddingToken || adminToken || token;
  } else if (path.startsWith('/wedding')) {
    // For general wedding pages like /settings or /my-enquiries
    effectiveToken = token || vendorToken || adminWeddingToken || adminToken;
  } else if (path.startsWith('/hotel')) {
    // Partner panel: sign as the partner. Their credential lives in its own key
    // so it neither overwrites nor is overwritten by the customer session.
    effectiveToken = partnerToken || token;
  } else if (path.startsWith('/admin') || path.startsWith('/cms-admin')) {
    effectiveToken = localStorage.getItem('cmsToken') || adminToken || token;
  } else {
    // Never fall back to an admin token on a user-facing path: after
    // authService.logout() that made a "logged out" browser keep signing
    // every request as the admin.
    effectiveToken = token;
  }

  if (effectiveToken) {
    config.headers.Authorization = `Bearer ${effectiveToken}`;
  }
  console.log(`API Request: ${config.method.toUpperCase()} ${config.baseURL}${config.url}`);
  return config;
}, (error) => Promise.reject(error));

// Interceptor to handle account blocked (403 isBlocked) — tokens never expire so 401 does NOT auto-logout
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Callers throw `error.response?.data || error.message`. When a request
    // never reaches the API there is no response, so that throws a bare string
    // whose `.message` is undefined -- every caller then fell back to its own
    // generic text, and a connectivity failure surfaced as "Failed to send
    // OTP", pointing at SMS instead of the network. Give those errors a
    // response-shaped body so the real cause reaches the UI.
    if (!error.response) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const timedOut = error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '');
      error.response = {
        status: 0,
        data: {
          isNetworkError: true,
          message: offline
            ? 'You appear to be offline. Check your internet connection and try again.'
            : timedOut
              ? 'The server took too long to respond. Please try again.'
              : 'Could not reach the server. Check your connection, or try a different network.',
        },
      };
    }

    const status = error.response ? error.response.status : null;
    const isBlocked = error.response?.data?.isBlocked;

    // Only force-logout if account is explicitly blocked by admin
    if (status === 403 && isBlocked) {
      const isAdminPath = window.location.pathname.startsWith('/admin');

      if (isAdminPath) {
        localStorage.removeItem('adminToken');
        if (!window.location.pathname.includes('/login')) {
          console.warn("Admin account blocked. Redirecting to admin login...");
          window.location.href = '/admin/login';
        }
      } else {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/otp')) {
          console.warn("Account blocked by admin. Redirecting to login...");
          if (window.location.pathname.includes('/hotel/')) {
            window.location.href = '/hotel/login';
          } else {
            window.location.href = '/';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

// User Auth Services
export const authService = {
  // Check if phone or email exists
  checkExists: async (phone, email, role = 'user') => {
    try {
      const response = await api.post('/auth/validate-exists', { phone, email, role });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Validate Referral Code
  validateReferral: async (referralCode) => {
    try {
      const response = await api.post('/auth/validate-referral', { referralCode });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Send OTP
  sendOtp: async (phone, type = 'login', role = 'user', email = '') => {
    try {
      const response = await api.post('/auth/send-otp', { phone, type, role, email });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Verify OTP & Login/Register
  verifyOtp: async (data) => {
    try {
      const { verifyOnly, ...payload } = data;
      const url = verifyOnly ? '/auth/verify-otp?verifyOnly=true' : '/auth/verify-otp';
      const response = await api.post(url, payload);
      if (response.data.token) {
        // A hotel partner signs in through this same endpoint, but a partner is
        // a separate Partner record -- not the customer account. Writing it into
        // the shared 'token'/'user' slots overwrote the customer session, which
        // is how visiting the hotel module broke taxi and bounced people to the
        // hotel dashboard from customer routes. Partners get their own keys.
        const isPartnerLogin = String(response.data.user?.role || '').toLowerCase() === 'partner';

        if (isPartnerLogin) {
          localStorage.setItem('partner_token', response.data.token);
          localStorage.setItem('partner_user', JSON.stringify(response.data.user));
        } else {
          localStorage.setItem('token', response.data.token);
          localStorage.setItem('user', JSON.stringify(response.data.user));
        }

        // Clear any stale admin tokens to prevent cross-panel contamination.
        // Without this, a previously logged-in admin session could cause the
        // user app to redirect into admin panels (e.g., wedding admin).
        ['adminToken', 'cmsToken', 'admin_token', 'taxiAdminToken', 'adminInfo', 'admin_user'].forEach(key => {
          try { localStorage.removeItem(key); } catch {}
        });
      }
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // OTP to a new phone number, required before the profile phone can change
  sendPhoneChangeOtp: async (phone) => {
    try {
      const response = await api.post('/auth/phone-change/send-otp', { phone });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Verify Partner OTP & Register
  verifyPartnerOtp: async (data) => {
    try {
      const response = await api.post('/auth/partner/verify-otp', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Initiate Partner Registration (Step 1 & 2)
  registerPartner: async (data) => {
    try {
      const response = await api.post('/auth/partner/register', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Upload Partner Docs
  uploadDocs: async (formData) => {
    try {
      const response = await api.post('/auth/partner/upload-docs', formData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Delete Partner Doc
  deleteDoc: async (publicId) => {
    try {
      const response = await api.post('/auth/partner/delete-doc', { publicId });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Upload Partner Docs via Base64 (Flutter Camera)
  uploadDocsBase64: async (images) => {
    try {
      const response = await api.post('/auth/partner/upload-docs-base64', { images });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Update Profile
  updateProfile: async (data) => {
    try {
      const response = await api.put('/auth/update-profile', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Get Current User Profile
  getMe: async () => {
    try {
      const response = await api.get('/auth/me');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Logout
  logout: () => {
    clearAllAuth();
  }
};



// Booking Services
export const bookingService = {
  create: async (bookingData) => {
    try {
      const response = await api.post('/bookings', bookingData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getMyBookings: async (type) => {
    try {
      const url = type ? `/bookings/my?type=${type}` : '/bookings/my';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPartnerBookings: async (status) => {
    try {
      const url = status ? `/bookings/partner?status=${status}` : '/bookings/partner';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getBookingDetail: async (id) => {
    try {
      const response = await api.get(`/bookings/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPartnerBookingDetail: async (id) => {
    try {
      const response = await api.get(`/bookings/${id}/partner-detail`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  markAsPaid: async (id) => {
    try {
      const response = await api.put(`/bookings/${id}/mark-paid`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  markNoShow: async (id) => {
    try {
      const response = await api.put(`/bookings/${id}/no-show`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  checkIn: async (id) => {
    try {
      const response = await api.put(`/bookings/${id}/check-in`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  checkOut: async (id, force = false) => {
    try {
      const url = force ? `/bookings/${id}/check-out?force=true` : `/bookings/${id}/check-out`;
      const response = await api.put(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  cancel: async (bookingId, reason) => {
    try {
      const response = await api.post(`/bookings/${bookingId}/cancel`, { reason });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },


};

// Property Services (New)
export const propertyService = {
  create: async (data) => {
    try {
      const response = await api.post('/properties', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  upsertDocuments: async (propertyId, documents) => {
    try {
      const response = await api.post(`/properties/${propertyId}/documents`, { documents });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  update: async (id, data) => {
    try {
      const response = await api.put(`/properties/${id}`, data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  delete: async (id) => {
    try {
      const response = await api.delete(`/properties/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  addRoomType: async (propertyId, data) => {
    try {
      const response = await api.post(`/properties/${propertyId}/room-types`, data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updateRoomType: async (propertyId, roomTypeId, data) => {
    try {
      const response = await api.put(`/properties/${propertyId}/room-types/${roomTypeId}`, data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  deleteRoomType: async (propertyId, roomTypeId) => {
    try {
      const response = await api.delete(`/properties/${propertyId}/room-types/${roomTypeId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getMy: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/properties/my?${params}` : '/properties/my';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPublic: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/properties?${params}` : '/properties';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getDetails: async (id) => {
    try {
      const response = await api.get(`/properties/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
};

// Hotel Services (Updated)
export const hotelService = {
  getAll: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/properties?${params}` : '/properties';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getById: async (id) => {
    try {
      const response = await api.get(`/properties/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getMyHotels: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/properties/my?${params}` : '/properties/my';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getCurrentLocation: async () => {
    try {
      const response = await api.get('/hotels/location/current');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  uploadImages: async (formData) => {
    try {
      const response = await api.post('/hotels/upload', formData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  uploadImagesBase64: async (images) => {
    try {
      const response = await api.post('/hotels/upload-base64', { images });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getAddressFromCoordinates: async (lat, lng) => {
    try {
      const response = await api.post('/hotels/location/address', { lat, lng });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  saveOnboardingStep: async (data) => {
    try {
      const response = await api.post('/hotels/onboarding/save-step', data);
      return response.data;
    } catch (error) {
      console.warn("Draft Save Error:", error);
      if (error.response && error.response.status === 404) {
        const errObj = typeof error.response.data === 'object' ? { ...error.response.data } : { message: error.response.data };
        errObj.status = 404;
        throw errObj;
      }
      throw error.response?.data || error.message;
    }
  },
  searchLocation: async (query) => {
    try {
      const response = await api.get(`/hotels/location/search?query=${encodeURIComponent(query)}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  calculateDistance: async (originLat, originLng, destLat, destLng) => {
    try {
      const response = await api.get(`/hotels/location/distance?originLat=${originLat}&originLng=${originLng}&destLat=${destLat}&destLng=${destLng}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  deleteHotel: async (id) => {
    try {
      const response = await api.delete(`/hotels/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Notification Methods for Partners
  getNotifications: async (page = 1, limit = 20) => {
    try {
      const response = await api.get(`/hotels/notifications?page=${page}&limit=${limit}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  markAllNotificationsRead: async () => {
    try {
      const response = await api.put('/hotels/notifications/read-all');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  deleteNotifications: async (ids) => {
    try {
      const response = await api.delete('/hotels/notifications', { data: { ids } });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  deleteImage: async (url, publicId) => {
    try {
      const response = await api.post('/hotels/delete-image', { url, publicId });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Update FCM Token for Partner
  updateFcmToken: async (fcmToken, platform = 'web') => {
    try {
      const response = await api.put('/partners/fcm-token', { fcmToken, platform });
      return response.data;
    } catch (error) {
      console.warn('Partner FCM Token Update Failed:', error);
      return null;
    }
  },
  deletePartnerAccount: async () => {
    try {
      const response = await api.delete('/partners/profile');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// User Profile Services
export const userService = {
  getProfile: async () => {
    try {
      const response = await api.get('/users/profile');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updateProfile: async (data) => {
    try {
      const response = await api.put('/users/profile', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Get Saved Hotels
  getSavedHotels: async () => {
    try {
      const response = await api.get('/users/saved-hotels');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Toggle Saved Hotel
  toggleSavedHotel: async (hotelId) => {
    try {
      const response = await api.post(`/users/saved-hotels/${hotelId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Update FCM Token
  updateFcmToken: async (fcmToken, platform = 'web') => {
    try {
      const response = await api.put('/users/fcm-token', { fcmToken, platform });
      return response.data;
    } catch (error) {
      console.warn('FCM Token Update Failed:', error);
      return null;
    }
  },

  // Get Notifications
  getNotifications: async (page = 1, limit = 20) => {
    try {
      const response = await api.get(`/users/notifications?page=${page}&limit=${limit}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Delete Notifications (Bulk)
  deleteNotifications: async (ids) => {
    try {
      // Use DELETE method with data body (supported by Axios)
      const response = await api.delete('/users/notifications', { data: { ids } });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Mark All Notifications Read
  markAllNotificationsRead: async () => {
    try {
      const response = await api.put('/users/notifications/read-all');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  deleteAccount: async () => {
    try {
      const response = await api.delete('/users/profile');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Offer & Coupon Services
export const offerService = {
  // Use by users to see available coupons
  getActive: async () => {
    try {
      const response = await api.get('/offers');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Validate coupon before booking
  validate: async (code, bookingAmount) => {
    try {
      const response = await api.post('/offers/validate', { code, bookingAmount });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Get all for admin management
  getAll: async () => {
    try {
      const response = await api.get('/offers/all');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Create new (Admin)
  create: async (offerData) => {
    try {
      const response = await api.post('/offers', offerData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};



export const paymentService = {
  createOrder: async (bookingId) => {
    try {
      const response = await api.post('/payments/create-order', { bookingId });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  verifyPayment: async (paymentData) => {
    try {
      const response = await api.post('/payments/verify', paymentData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const legalService = {
  getPage: async (audience, slug) => {
    try {
      const response = await api.get(`/info/${audience}/${slug}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPlatformStatus: async () => {
    try {
      const response = await api.get('/info/platform/status');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getFinancialSettings: async () => {
    try {
      const response = await api.get('/info/platform/financials');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  submitContact: async (audience, payload) => {
    try {
      const response = await api.post(`/contact/${audience}`, payload);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Availability & Inventory Services
export const availabilityService = {
  check: async (params) => {
    try {
      const response = await api.get('/availability/check', { params });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  createWalkIn: async (data) => {
    try {
      const response = await api.post('/availability/partner/walkin', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  createExternal: async (data) => {
    try {
      const response = await api.post('/availability/partner/external-booking', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  blockDates: async (data) => {
    try {
      const response = await api.post('/availability/partner/block-inventory', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getLedger: async (params) => {
    try {
      const response = await api.get('/availability/partner/ledger', { params });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const reviewService = {
  getPropertyReviews: async (propertyId) => {
    try {
      const response = await api.get(`/reviews/${propertyId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  createReview: async (reviewData) => {
    try {
      const response = await api.post('/reviews', reviewData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPartnerStats: async () => {
    try {
      const response = await api.get('/reviews/partner/stats');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getAllPartnerReviews: async (status) => {
    try {
      const url = status ? `/reviews/partner/all?status=${status}` : '/reviews/partner/all';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  reply: async (reviewId, reply) => {
    try {
      const response = await api.post(`/reviews/${reviewId}/reply`, { reply });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  toggleHelpful: async (reviewId) => {
    try {
      const response = await api.post(`/reviews/${reviewId}/helpful`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const referralService = {
  getMyStats: async () => {
    try {
      const response = await api.get('/referrals/my-stats');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getActiveProgram: async () => {
    try {
      const response = await api.get('/referrals/program/active');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const handleResponse = (response) => response.data;

export const handleError = (error) => {
  throw error.response?.data || error.message;
};

/* --- FAQ SERVICES --- */
// Wedding Vendor Services
export const weddingVendorService = {
  getLeads: async () => {
    try {
      const response = await api.get('/wedding/vendor/leads');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updateLeadStatus: async (id, status) => {
    try {
      const response = await api.patch(`/wedding/vendor/leads/${id}/status`, { status });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  markPaymentReceived: async (id) => {
    try {
      const response = await api.patch(`/wedding/vendor/leads/${id}/payment-status`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getReviews: async () => {
    try {
      const response = await api.get('/wedding/vendor/reviews');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  replyToReview: async (id, reply) => {
    try {
      const response = await api.patch(`/wedding/vendor/reviews/${id}/reply`, { reply });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getProfile: async () => {
    try {
      const response = await api.get('/wedding/vendor/profile');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updateProfile: async (data) => {
    try {
      const response = await api.post('/wedding/vendor/profile', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updatePassword: async (currentPassword, newPassword) => {
    try {
      const response = await api.patch('/wedding/vendor/password', { currentPassword, newPassword });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPublicVendors: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/wedding/vendors?${params}` : '/wedding/vendors';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPublicVendorDetail: async (id) => {
    try {
      const response = await api.get(`/wedding/vendors/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Wedding Destination Service
export const weddingDestinationService = {
  getAll: async () => {
    try {
      const response = await api.get('/wedding/destinations');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getById: async (id) => {
    try {
      const response = await api.get(`/wedding/destinations/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getCategories: async () => {
    try {
      const response = await api.get('/wedding/categories');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Wedding Venue Service
export const weddingVenueService = {
  getPublicVenues: async (filters = {}) => {
    try {
      const params = new URLSearchParams(filters).toString();
      const url = params ? `/wedding/venues?${params}` : '/wedding/venues';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getPublicVenueDetail: async (id) => {
    try {
      const response = await api.get(`/wedding/venues/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Wedding Review Service (User/Public Side)
export const weddingReviewService = {
  getPublicReviews: async (targetId) => {
    try {
      const response = await api.get(`/wedding/reviews/${targetId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  createReview: async (data) => {
    try {
      const response = await api.post('/wedding/reviews', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

// Wedding Enquiry Service (User Side)
export const weddingEnquiryService = {
  createEnquiry: async (data) => {
    try {
      const response = await api.post('/wedding/enquiry', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  getMyEnquiries: async () => {
    try {
      const response = await api.get('/wedding/my-enquiries');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Vendor: get single lead by ID
  getLeadById: async (id) => {
    try {
      const response = await api.get(`/wedding/vendor/leads/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  // Vendor: update lead status (New→Contacted→Accepted→Booked→Completed)
  updateLeadStatus: async (id, status) => {
    try {
      const response = await api.patch(`/wedding/vendor/leads/${id}/status`, { status });
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  confirmBooking: async (id, payload = {}) => {
    try {
      const response = await api.post(`/wedding/enquiries/${id}/pay-and-book`, payload);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  payAndBookEnquiry: async (enquiryId) => {
    try {
      const response = await api.post(`/wedding/payment/booking/${enquiryId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const faqService = {
  // Public - Get active FAQs for an audience
  getFaqs: async (audience) => {
    try {
      const response = await api.get(`/faqs?audience=${audience}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  // Admin - Get all FAQs
  getAllFaqsAdmin: async (audience) => {
    try {
      const response = await api.get(`/faqs/admin?audience=${audience}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  createFaq: async (faqData) => {
    try {
      const response = await api.post('/faqs', faqData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  updateFaq: async (id, faqData) => {
    try {
      const response = await api.put(`/faqs/${id}`, faqData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },

  deleteFaq: async (id) => {
    try {
      const response = await api.delete(`/faqs/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export const platformSettingsService = {
  getSettings: async () => {
    try {
      const response = await api.get('/wedding/settings/financial');
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  },
  updateSettings: async (data) => {
    try {
      const response = await api.patch('/wedding/admin/settings/financial', data);
      return response.data;
    } catch (error) {
      throw error.response?.data || error.message;
    }
  }
};

export default api;

