import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosInstance, AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

// Base URL for the backend API
// For Android emulator use: http://10.0.2.2:8000
// For iOS simulator use: http://localhost:8000
// For physical device use your computer's IP address
const BASE_URL = 'https://cafequeue-p2gg.onrender.com/api/v1';
export const APP_API_BASE_URL = BASE_URL;

// Token storage keys
const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_DATA_KEY = 'user_data';

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    console.log('🔍 DEBUG: API interceptor - token from storage:', token);
    console.log('🔍 DEBUG: API interceptor - request URL:', config.url);
    
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('🔍 DEBUG: API interceptor - set Authorization header:', config.headers.Authorization);
    }
    return config;
  },
  (error: Error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
        if (originalRequest.headers && token) {
          originalRequest.headers.Authorization = `Bearer ${token}`;
        }
        return api(originalRequest);
      }
    }
    
    return Promise.reject(error);
  }
);

// Types
export type User = {
  id: number;
  name: string;
  username: string;
  email?: string;
  phone?: string;
  role: 'admin' | 'student' | 'owner';
  is_guest?: boolean;
  college?: College;
  is_email_verified: boolean;
  is_phone_verified: boolean;
};

export type College = {
  id: number;
  name: string;
  latitude?: number;
  longitude?: number;
  boundary_points?: BoundaryPoint[];
  allowed_radius_meters?: number;
};

export type BoundaryPoint = {
  latitude: number;
  longitude: number;
};

export type Shop = {
  id: number;
  name: string;
  description?: string;
  code?: string;
  owner_display_name?: string;
  owner_phone?: string;
  is_active: boolean;
  is_holiday_mode: boolean;
  opens_at?: string;
  closes_at?: string;
  is_timeslot_ordering_enabled?: boolean;
  slot_duration_minutes?: number;
  slot_capacity?: number;
  payout_email?: string;
  payout_beneficiary_name?: string;
  payout_account_number?: string;
  payout_ifsc_code?: string;
  payout_pan?: string;
  shop_owner_upi_id?: string;
  masked_payout_account_number?: string;
  payment_setup_mode?: 'route' | 'demo_upi';
  razorpay_linked_account_id?: string;
  razorpay_product_id?: string;
  razorpay_account_status?: string;
  razorpay_product_status?: string;
  razorpay_last_synced_at?: string;
  razorpay_sync_error?: string;
  supports_online_payment?: boolean;
  college?: number;
  min_price?: number;
  created_at?: string;
};

export type MenuItem = {
  id: number;
  name: string;
  description?: string;
  price: string;
  image_url?: string;
  ingredients?: string;
  dietary_info: 'veg' | 'non_veg';
  preparation_time_minutes: number;
  is_active: boolean;
  average_rating?: number;
};

export type TimeSlot = {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  is_available: boolean;
  spots_left: number;
  is_active: boolean;
};

export type OrderItem = {
  id: number;
  name: string;
  price: string;
  quantity: number;
  menu_item?: number;
};

export type Order = {
  id: number;
  shop?: number;
  shop_name?: string;
  student?: number;
  student_name?: string;
  time_slot?: TimeSlot | null;
  status: 'pending' | 'preparing' | 'ready_to_pick' | 'picked' | 'paid' | 'cancelled';
  payment_method: 'cash' | 'online';
  total_amount: string;
  payment_status?: 'not_started' | 'created' | 'paid' | 'failed';
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  payment_error_description?: string;
  settlement_status?: 'not_started' | 'simulated_success' | 'simulated_failed';
  settlement_recipient_upi?: string;
  settlement_reference?: string;
  settlement_processed_at?: string;
  settlement_note?: string;
  token_number: number;
  token_code: string;
  is_paid: boolean;
  is_picked: boolean;
  special_instructions?: string;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
};

export type Review = {
  id: number;
  student: number;
  student_name?: string;
  shop?: number;
  menu_item?: number;
  order: number;
  rating: number;
  comment?: string;
  owner_reply?: string;
  is_flagged: boolean;
  created_at: string;
};

export type Offer = {
  id: number;
  shop: {
    id: number;
    name: string;
    code: string;
  };
  title: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: string;
  min_order_amount?: string;
  max_discount_amount?: string;
  validity_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AuthenticatedUserResponse = User & {
  access_token: string;
  refresh_token: string;
};

export type AnalyticsSummary = {
  total_shops: number;
  active_shops: number;
  total_orders: number;
  total_revenue: number;
};

export type ShopPerformanceEntry = {
  shop_id: number;
  shop_name: string;
  total_orders: number;
  total_revenue: number;
};

export type PaymentBreakdownEntry = {
  shop_id: number;
  shop_name: string;
  cash_amount: number;
  online_amount: number;
};

export type PaymentBreakdownResponse = {
  results: PaymentBreakdownEntry[];
  chart_data: {
    labels: string[];
    legend: string[];
    data: number[][];
    barColors: string[];
  };
};

export type RevenueSummaryEntry = {
  shop_id: number;
  shop_name: string;
  revenue: number;
};

export type RevenueSummaryResponse = {
  results: RevenueSummaryEntry[];
  chart_data: {
    labels: string[];
    datasets: Array<{
      data: number[];
    }>;
  };
};

export type AdminLoginResponse = {
  access: string;
  refresh: string;
  user: Pick<User, 'id' | 'username' | 'role'>;
};

export type LoginOtpResponse = {
  message: string;
  otp_sent?: boolean;
  guest_otp_sent?: boolean;
  user?: User;
};

export type MessageResponse = {
  message: string;
};

export type GuestOtpSendResponse = {
  message: string;
  otp_sent: boolean;
  college_name: string;
  user: {
    id: number;
    username: string;
    role: 'student';
    is_guest: true;
  };
};

// API Response types
export type ApiResponse<T> = {
  data?: T;
  error?: string;
  detail?: string;
  message?: string;
};

export type OnlineCheckoutInitResponse = {
  order: Order;
  checkout: {
    key: string;
    order_id: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    callback_url: string;
    redirect: boolean;
    prefill?: {
      name?: string;
      contact?: string;
      email?: string;
    };
  };
};

// Helper function to get stored tokens
async function getRefreshToken(): Promise<string | null> {
  return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
}

// Store tokens
export async function storeTokens(access: string, refresh: string): Promise<void> {
  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, access],
    [REFRESH_TOKEN_KEY, refresh],
  ]);
}

// Store user data
export async function storeUserData(user: User): Promise<void> {
  await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(user));
}

// Get stored user data
export async function getStoredUserData(): Promise<User | null> {
  const data = await AsyncStorage.getItem(USER_DATA_KEY);
  return data ? JSON.parse(data) : null;
}

// Clear all stored data (logout)
export async function clearStoredData(): Promise<void> {
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_DATA_KEY]);
}

// Refresh access token
async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await axios.post(`${BASE_URL}/auth/token/refresh/`, {
      refresh: refreshToken,
    });
    
    await AsyncStorage.setItem(ACCESS_TOKEN_KEY, response.data.access);
    return true;
  } catch {
    await clearStoredData();
    return false;
  }
}

// Helper to extract error message from axios error
function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as any;
    
    // Handle Django validation errors (field-specific errors)
    if (data && typeof data === 'object' && !data.error && !data.detail) {
      // This is likely a Django validation error with field-specific messages
      const errorMessages = Object.entries(data).map(([field, message]) => {
        if (Array.isArray(message)) {
          return `${field}: ${message.join(', ')}`;
        }
        return `${field}: ${message}`;
      });
      return errorMessages.join('. ');
    }
    
    // Handle simple error messages
    return data?.error || data?.detail || error.message || 'Request failed';
  }
  return 'Network error. Please check your connection.';
}

// ==================== AUTH API ====================

export const authApi = {
  // Admin registration (college admin)
  registerAdmin: async (data: {
    college_name: string;
    username: string;
    email: string;
    password: string;
    password2: string;
  }): Promise<ApiResponse<{ message: string }>> => {
    try {
      const response = await api.post('/signup/admin/', data);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Student registration
  registerStudent: async (data: {
    username: string;
    phone: string;
    college_id: number;
  }): Promise<ApiResponse<MessageResponse>> => {
    try {
      console.log('DEBUG: Calling student registration API with data:', data);
      const response = await api.post('/signup/student/', data);
      console.log('DEBUG: Student registration API response:', response);
      return { data: response.data };
    } catch (error: unknown) {
      console.log('DEBUG: Student registration API error:', error);
      return { error: getErrorMessage(error) };
    }
  },

  // Owner registration (shop admin)
  registerOwner: async (data: {
    username: string;
    shop_code: string;
  }): Promise<ApiResponse<MessageResponse>> => {
    try {
      const response = await api.post('/signup/owner/', data);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Admin create shop owner (college admin only)
  adminCreateShopOwner: async (data: {
    owner_name: string;
    shop_name: string;
    phone: string;
  }): Promise<ApiResponse<{
    message: string;
    e_canteen_id: string;
    shop_owner: {
      username: string;
      password: string;
      phone: string;
      name: string;
    };
    shop: {
      name: string;
      code: string;
    };
  }>> => {
    try {
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - data:', data);
      
      // Check current stored user before making request
      const currentUser = await AsyncStorage.getItem(USER_DATA_KEY);
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - stored user data:', currentUser);
      
      const accessToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - access token:', accessToken);
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - token first 20 chars:', accessToken?.substring(0, 20));
      
      const response = await api.post('/admin/create-shop-owner/', data);
      
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - response:', response);
      console.log('🔍 DEBUG: authApi.adminCreateShopOwner - response.data:', response.data);
      
      return { data: response.data };
    } catch (error: unknown) {
      console.error('🔍 DEBUG: authApi.adminCreateShopOwner - error:', error);
      return { error: getErrorMessage(error) };
    }
  },

  // Verify email OTP (for admin)
  verifyEmailOtp: async (data: {
    username: string;
    otp: string;
  }): Promise<ApiResponse<AuthenticatedUserResponse>> => {
    try {
      const response = await api.post<AuthenticatedUserResponse>('/verify/email/', data);
      if (response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Verify phone OTP (for student/owner)
  verifyPhoneOtp: async (data: {
    username: string;
    otp: string;
  }): Promise<ApiResponse<AuthenticatedUserResponse>> => {
    try {
      const response = await api.post<AuthenticatedUserResponse>('/verify/phone/', data);
      if (response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Verify guest OTP (for guest login)
  verifyGuestOtp: async (data: {
    username: string;
    phone: string;
    college_id: number;
    otp: string;
  }): Promise<ApiResponse<AuthenticatedUserResponse & { college_id: number; college_name: string }>> => {
    try {
      const response = await api.post('/guest/verify-otp/', data);
      if (response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Login
  login: async (data: {
    username?: string;
    phone?: string;
    password?: string;
    college_id?: number;
    role?: 'student' | 'owner';
  }): Promise<ApiResponse<AuthenticatedUserResponse | LoginOtpResponse | AdminLoginResponse>> => {
    try {
      const response = await api.post('/login/', data);
      if ('access_token' in response.data && response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      } else if ('access' in response.data && response.data.access) {
        await storeTokens(response.data.access, response.data.refresh);
        await storeUserData(response.data.user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // College Admin Login
  loginAdmin: async (data: {
    username: string;
    password: string;
  }): Promise<ApiResponse<AdminLoginResponse>> => {
    try {
      // Clear any existing tokens before login
      await AsyncStorage.removeItem(ACCESS_TOKEN_KEY);
      await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
      await AsyncStorage.removeItem(USER_DATA_KEY);
      
      const response = await api.post('/login/college-admin/', data);
      if (response.data.access) {
        await storeTokens(response.data.access, response.data.refresh);
        const { access, refresh, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Logout
  logout: async (): Promise<ApiResponse<void>> => {
    try {
      const refreshToken = await getRefreshToken();
      await api.post('/logout/', { refresh: refreshToken });
      await clearStoredData();
      return {};
    } catch (error: unknown) {
      await clearStoredData();
      return { error: getErrorMessage(error) };
    }
  },

  // Delete account
  deleteAccount: async (): Promise<ApiResponse<void>> => {
    try {
      await api.delete('/delete-account/');
      await clearStoredData();
      return {};
    } catch (error: unknown) {
      await clearStoredData();
      return { error: getErrorMessage(error) };
    }
  },

  // Shop Owner specific endpoints

  // Register shop owner with e-canteen ID
  registerShopOwner: async (data: {
    username: string;
    e_canteen_id: string;
    college_id: number;
  }): Promise<ApiResponse<MessageResponse & { phone: string }>> => {
    try {
      const response = await api.post('/signup/shop-owner/', data);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Send OTP for shop owner (signup or login)
  sendShopOwnerOtp: async (data: {
    e_canteen_id?: string;
    username?: string;
    type: 'signup' | 'login';
  }): Promise<ApiResponse<MessageResponse & { phone: string }>> => {
    try {
      const response = await api.post('/auth/shop-owner/send-otp/', data);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Verify OTP for shop owner signup
  verifyShopOwnerSignupOtp: async (data: {
    username: string;
    e_canteen_id: string;
    otp: string;
  }): Promise<ApiResponse<AuthenticatedUserResponse>> => {
    try {
      const response = await api.post<AuthenticatedUserResponse>('/verify/shop-owner/signup/', data);
      if (response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Login shop owner with OTP
  loginShopOwnerWithOtp: async (data: {
    username: string;
    otp: string;
  }): Promise<ApiResponse<AuthenticatedUserResponse>> => {
    try {
      const response = await api.post<AuthenticatedUserResponse>('/login/shop-owner/otp/', data);
      if (response.data.access_token) {
        await storeTokens(response.data.access_token, response.data.refresh_token);
        const { access_token, refresh_token, ...user } = response.data;
        await storeUserData(user as User);
      }
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Verify e-canteen ID and get owner details
  verifyECanteenId: async (eCanteenId: string, collegeId: number): Promise<ApiResponse<{ phone: string; shop_name: string; owner_name: string }>> => {
    try {
      const response = await api.get(`/auth/shop-owner/verify-canteen-id/${eCanteenId}/?college_id=${collegeId}`);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  sendGuestOtp: async (data: {
    college_id: number;
    username: string;
    phone: string;
    latitude: number;
    longitude: number;
  }): Promise<ApiResponse<GuestOtpSendResponse>> => {
    try {
      const response = await api.post('/guest/send-otp/', data);
      return { data: response.data };
    } catch (error: unknown) {
      return { error: getErrorMessage(error) };
    }
  },

  // Guest specific endpoints - Use student flow with guest username

  // Student/Staff specific endpoints

  // Note: Backend uses standard /login/ and /verify/phone/ endpoints
  // For students: POST /login/ with username triggers OTP send
  // Then POST /verify/phone/ with username + Otp to complete login
};

// ==================== COLLEGE API ====================

export const collegeApi = {
  // Get all colleges
  getAll: async (): Promise<ApiResponse<College[]>> => {
    try {
      const response = await api.get<College[]>('/colleges/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get current user's college
  getMyCollege: async (): Promise<ApiResponse<College>> => {
    try {
      const response = await api.get<College>('/college/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getById: async (collegeId: number): Promise<ApiResponse<College>> => {
    try {
      const response = await api.get<College[]>('/colleges/');
      const college = response.data.find(item => item.id === collegeId);
      if (!college) {
        return { error: 'College not found.' };
      }
      return { data: college };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update college (admin only)
  update: async (data: Partial<College>): Promise<ApiResponse<College>> => {
    try {
      const response = await api.patch<College>('/college/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== SHOP API ====================

export const shopApi = {
  // Get all shops for admin's college
  getForAdmin: async (): Promise<ApiResponse<Shop[]>> => {
    try {
      const response = await api.get<Shop[]>('/shops/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Create a new shop (admin only)
  create: async (data: {
    name: string;
    description?: string;
    code?: string;
    owner_name?: string;
    owner_phone?: string;
    owner_username?: string;
    owner_password?: string;
  }): Promise<ApiResponse<Shop>> => {
    try {
      const response = await api.post<Shop>('/shops/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update a shop (admin only)
  update: async (shopId: number, data: Partial<Shop>): Promise<ApiResponse<Shop>> => {
    try {
      const response = await api.patch<Shop>(`/shops/${shopId}/`, data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Delete a shop (admin only)
  delete: async (shopId: number): Promise<ApiResponse<void>> => {
    try {
      await api.delete(`/shops/${shopId}/`);
      return {};
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get shops for current user's college (students)
  getForCollege: async (): Promise<ApiResponse<Shop[]>> => {
    try {
      const response = await api.get<Shop[]>('/shops/college/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get owner's shop
  getMyShop: async (): Promise<ApiResponse<Shop>> => {
    try {
      const response = await api.get<Shop>('/shops/me/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update owner's shop
  updateMyShop: async (data: Partial<Shop>): Promise<ApiResponse<Shop>> => {
    try {
      const response = await api.patch<Shop>('/shops/me/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== MENU API ====================

export const menuApi = {
  // Get owner's menu items
  getMyItems: async (): Promise<ApiResponse<MenuItem[]>> => {
    try {
      const response = await api.get<MenuItem[]>('/menu/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Create a menu item (owner only)
  create: async (data: {
    name: string;
    description?: string;
    price: string;
    image_url?: string;
    ingredients?: string;
    dietary_info?: 'veg' | 'non_veg';
    preparation_time_minutes?: number;
  }): Promise<ApiResponse<MenuItem>> => {
    try {
      const response = await api.post<MenuItem>('/menu/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update a menu item (owner only)
  update: async (itemId: number, data: Partial<MenuItem>): Promise<ApiResponse<MenuItem>> => {
    try {
      const response = await api.patch<MenuItem>(`/menu/${itemId}/`, data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Delete a menu item (owner only)
  delete: async (itemId: number): Promise<ApiResponse<void>> => {
    try {
      await api.delete(`/menu/${itemId}/`);
      return {};
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get menu for a specific shop (by code or shop_id)
  getShopMenu: async (params: { code?: string; shop_id?: number }): Promise<ApiResponse<MenuItem[]>> => {
    try {
      const response = await api.get<MenuItem[]>('/shop-menu/', { params });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== TIME SLOTS API ====================

export const timeSlotApi = {
  // Get time slots for a shop on a specific date
  getSlots: async (shopId: number, date?: string, limit?: number): Promise<ApiResponse<TimeSlot[]>> => {
    try {
      const response = await api.get<TimeSlot[]>('/time-slots/', {
        params: { shop_id: shopId, date, limit },
      });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  toggleStatus: async (slotId: number, is_active: boolean): Promise<ApiResponse<TimeSlot>> => {
    try {
      const response = await api.patch<TimeSlot>('/time-slots/', { slot_id: slotId, is_active });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== ORDER API ====================

export const orderApi = {
  // Get student's orders
  getMyOrders: async (): Promise<ApiResponse<Order[]>> => {
    try {
      const response = await api.get<Order[]>('/orders/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Place a new order (student only)
  place: async (data: {
    shop_id: number;
    time_slot_id?: number;
    payment_method: 'cash' | 'online';
    items: { menu_item_id: number; quantity: number }[];
    special_instructions?: string;
    discount_amount?: number;
    latitude?: number;
    longitude?: number;
  }): Promise<ApiResponse<Order>> => {
    try {
      const response = await api.post<Order>('/orders/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  initOnlinePayment: async (data: {
    shop_id: number;
    time_slot_id?: number;
    items: { menu_item_id: number; quantity: number }[];
    special_instructions?: string;
    discount_amount?: number;
    latitude?: number;
    longitude?: number;
  }): Promise<ApiResponse<OnlineCheckoutInitResponse>> => {
    try {
      const response = await api.post<OnlineCheckoutInitResponse>('/orders/online/init/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Cancel an order (student only)
  cancel: async (orderId: number, reason?: string): Promise<ApiResponse<Order>> => {
    try {
      const response = await api.post<Order>(`/orders/${orderId}/cancel/`, { reason });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get owner's shop orders
  getOwnerOrders: async (
    status?: string,
    search?: string,
    time_slot_id?: number,
    without_time_slot?: boolean
  ): Promise<ApiResponse<Order[]>> => {
    try {
      const response = await api.get<Order[]>('/orders/owner/', {
        params: { status, search, time_slot_id, without_time_slot },
      });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update order status (owner only)
  updateStatus: async (
    orderId: number,
    data: { status?: string; is_paid?: boolean; is_picked?: boolean; cancellation_reason?: string }
  ): Promise<ApiResponse<Order>> => {
    try {
      const response = await api.patch<Order>(`/orders/owner/${orderId}/`, data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== REVIEW API ====================

export const reviewApi = {
  // Create a review
  create: async (data: {
    order_id: number;
    rating: number;
    comment?: string;
    shop_id?: number;
    menu_item_id?: number;
  }): Promise<ApiResponse<Review>> => {
    try {
      const response = await api.post<Review>('/reviews/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get reviews for a shop
  getForShop: async (shopId: number): Promise<ApiResponse<Review[]>> => {
    try {
      const response = await api.get<Review[]>(`/reviews/shop/${shopId}/`);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Reply to a review (owner only)
  reply: async (reviewId: number, reply: string): Promise<ApiResponse<Review>> => {
    try {
      const response = await api.post<Review>(`/reviews/${reviewId}/reply/`, { reply });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Flag a review (admin only)
  flag: async (reviewId: number): Promise<ApiResponse<{ message: string }>> => {
    try {
      const response = await api.post<{ message: string }>(`/reviews/${reviewId}/flag/`);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== ADMIN USER MANAGEMENT API ====================

export const adminApi = {
  // Get users by role
  getUsers: async (role: 'student' | 'owner' = 'student'): Promise<ApiResponse<User[]>> => {
    try {
      const response = await api.get<User[]>('/admin/users/', { params: { role } });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Ban/unban a user
  toggleBan: async (userId: number): Promise<ApiResponse<{ message: string }>> => {
    try {
      const response = await api.post<{ message: string }>(`/admin/users/${userId}/ban/`);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== SEARCH API ====================

export const searchApi = {
  global: async (query: string): Promise<ApiResponse<{
    shops: { id: number; name: string; code: string }[];
    items: { id: number; name: string; price: string; shop_name: string }[];
  }>> => {
    try {
      const response = await api.get<{
        shops: { id: number; name: string; code: string }[];
        items: { id: number; name: string; price: string; shop_name: string }[];
      }>('/search/', { params: { q: query } });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== DEVICE TOKEN API ====================

export const deviceApi = {
  register: async (token: string, platform: string): Promise<ApiResponse<void>> => {
    try {
      await api.post('/device-token/', { token, platform });
      return {};
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== OFFERS API ====================

export const offersApi = {
  // Get all offers for the shop owner's shop
  getMyOffers: async (): Promise<ApiResponse<Offer[]>> => {
    try {
      const response = await api.get<Offer[]>('/offers/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get offers for all shops in student's college
  getCollegeOffers: async (): Promise<ApiResponse<Offer[]>> => {
    try {
      const response = await api.get<Offer[]>('/offers/college/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Get offers for a specific shop
  getShopOffers: async (shopId: number): Promise<ApiResponse<Offer[]>> => {
    try {
      const response = await api.get<Offer[]>(`/offers/shop/${shopId}/`);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Create a new offer
  create: async (data: {
    title: string;
    description: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: string;
    min_order_amount?: string;
    max_discount_amount?: string;
    validity_days: number;
  }): Promise<ApiResponse<Offer>> => {
    try {
      const response = await api.post<Offer>('/offers/', data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Update an offer
  update: async (offerId: number, data: Partial<Offer>): Promise<ApiResponse<Offer>> => {
    try {
      const response = await api.patch<Offer>(`/offers/${offerId}/`, data);
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Toggle offer status (activate/deactivate)
  toggleStatus: async (offerId: number, isActive: boolean): Promise<ApiResponse<Offer>> => {
    try {
      const response = await api.patch<Offer>(`/offers/${offerId}/`, { is_active: isActive });
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  // Delete an offer
  delete: async (offerId: number): Promise<ApiResponse<void>> => {
    try {
      await api.delete(`/offers/${offerId}/`);
      return {};
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};

// ==================== ANALYTICS API ====================

export const analyticsApi = {
  getShopPerformance: async (): Promise<ApiResponse<{ summary: AnalyticsSummary; results: ShopPerformanceEntry[] }>> => {
    try {
      const response = await api.get('/admin/analytics/shop-performance/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getPaymentBreakdown: async (): Promise<ApiResponse<PaymentBreakdownResponse>> => {
    try {
      const response = await api.get('/admin/analytics/payment-breakdown/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getRevenueSummary: async (): Promise<ApiResponse<RevenueSummaryResponse>> => {
    try {
      const response = await api.get('/admin/analytics/revenue-summary/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getCustomerAnalytics: async (): Promise<ApiResponse<{
    total_spent_this_month: number;
    most_ordered_items: { name: string; count: number }[];
    favorite_shops: { shop: string; orders: number }[];
    order_frequency: { week: string; orders: number }[];
  }>> => {
    try {
      const response = await api.get('/customer/analytics/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getEnhancedCollegeAnalytics: async (): Promise<ApiResponse<{
    performance: { shop_name: string; orders: number; revenue: number }[];
    revenue_summary: {
      total_revenue: number;
      total_orders: number;
      avg_order_value: number;
      total_shops: number;
    };
  }>> => {
    try {
      const response = await api.get('/admin/analytics/enhanced/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },

  getShopOwnerAnalytics: async (): Promise<ApiResponse<{
    total_revenue: number;
    daily_revenue: Record<string, number>;
    monthly_revenue: Record<string, number>;
    payment_mode: { cash: number; online: number };
    top_selling_items: { name: string; quantity: number; revenue: number }[];
    peak_hours: Record<string, number>;
    demand_prediction: {
      historic: number[];
      predicted: number[];
      labels: string[];
    };
  }>> => {
    try {
      const response = await api.get('/owner/analytics/');
      return { data: response.data };
    } catch (error) {
      return { error: getErrorMessage(error) };
    }
  },
};
