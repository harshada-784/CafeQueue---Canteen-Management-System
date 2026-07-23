import { User, getStoredUserData, storeUserData, authApi, collegeApi, AdminLoginResponse } from './api';

// User role mappings between frontend and backend
export type FrontendUserRole = 'college_admin' | 'shop_admin' | 'student/staff' | 'guest';
export type BackendUserRole = 'admin' | 'owner' | 'student';

export const roleMapping: Record<FrontendUserRole, BackendUserRole | null> = {
  'college_admin': 'admin',
  'shop_admin': 'owner',
  'student/staff': 'student',
  'guest': null, // Guest doesn't have a backend role
};

export const reverseRoleMapping: Record<BackendUserRole, FrontendUserRole> = {
  'admin': 'college_admin',
  'owner': 'shop_admin',
  'student': 'student/staff',
};

// State
let currentUser: User | null = null;
const listeners = new Set<() => void>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach(l => l());
}

// Initialize user from storage
export async function initializeAuth(): Promise<User | null> {
  const user = await getStoredUserData();
  if (user) {
    currentUser = user;
    notify();
  }
  return currentUser;
}

// Get current user
export function getCurrentUser(): User | null {
  return currentUser;
}

// Check if user is authenticated
export function isAuthenticated(): boolean {
  return currentUser !== null;
}

// Get user role (frontend format)
export function getUserRole(): FrontendUserRole | null {
  if (!currentUser) return null;
  return reverseRoleMapping[currentUser.role] || null;
}

// Get user role (backend format)
export function getBackendRole(): BackendUserRole | null {
  return currentUser?.role || null;
}

// College Admin Login
export async function loginAdmin(
  username: string,
  password: string,
): Promise<{ success: boolean; error?: string; user?: User }> {
  console.log('🔍 DEBUG: AuthStore loginAdmin - username:', username);
  
  const response = await authApi.loginAdmin({ username, password });
  
  console.log('🔍 DEBUG: AuthStore loginAdmin response:', response);
  console.log('🔍 DEBUG: AuthStore loginAdmin response.data:', response.data);
  console.log('🔍 DEBUG: AuthStore loginAdmin response.data keys:', response.data ? Object.keys(response.data) : 'no data');
  
  if (response.error) {
    console.log('🔍 DEBUG: AuthStore loginAdmin - error:', response.error);
    return { success: false, error: response.error };
  }
  
  // College admin login should be direct success with tokens
  if (response.data && 'access' in response.data) {
    console.log('🔍 DEBUG: AuthStore loginAdmin - direct login success, setting user:', response.data);
    console.log('🔍 DEBUG: AuthStore loginAdmin - user data:', response.data.user);
    console.log('🔍 DEBUG: AuthStore loginAdmin - user ID:', response.data.user?.id);
    console.log('🔍 DEBUG: AuthStore loginAdmin - user role:', response.data.user?.role);
    
    currentUser = (response.data as AdminLoginResponse).user as User;
    notify();
    
    // Verify token storage
    const storedUser = getCurrentUser();
    console.log('🔍 DEBUG: AuthStore loginAdmin - stored user after setting:', storedUser);
    console.log('🔍 DEBUG: AuthStore loginAdmin - stored user ID:', storedUser?.id);
    console.log('🔍 DEBUG: AuthStore loginAdmin - stored user role:', storedUser?.role);
    
    return { success: true, user: (response.data as AdminLoginResponse).user as User };
  }
  
  console.log('🔍 DEBUG: AuthStore loginAdmin - unknown response format');
  return { success: false, error: 'Unknown response format' };
}

// Login
export async function login(
  username: string,
  password: string,
  phone?: string,
  role?: Extract<BackendUserRole, 'student' | 'owner'>,
): Promise<{ success: boolean; error?: string; requiresOtp?: boolean; user?: User }> {
  console.log('DEBUG: AuthStore login - username:', username);
  
  const response = await authApi.login({ username, password, phone, role });
  
  console.log('DEBUG: AuthStore login response:', response);
  console.log('DEBUG: AuthStore login response.data:', response.data);
  console.log('DEBUG: AuthStore login response.data keys:', response.data ? Object.keys(response.data) : 'no data');
  
  if (response.error) {
    console.log('DEBUG: AuthStore login - error:', response.error);
    return { success: false, error: response.error };
  }
  
  // Check if OTP was sent (requires verification)
  if (response.data && 'otp_sent' in response.data) {
    console.log('DEBUG: AuthStore login - OTP required, response.data:', response.data);
    return { success: true, requiresOtp: true, user: response.data.user };
  }
  
  // Check for message-based OTP response (fallback)
  if (response.data && 'message' in response.data) {
    console.log('DEBUG: AuthStore login - message-based OTP response, response.data:', response.data);
    return { success: true, requiresOtp: true };
  }
  
  // Direct login success
  if (response.data && 'id' in response.data) {
    console.log('DEBUG: AuthStore login - direct login success, setting user:', response.data);
    currentUser = response.data as User;
    notify();
    return { success: true };
  } else if (response.data && 'user' in response.data && 'access' in response.data) {
    console.log('DEBUG: AuthStore login - college admin success, setting user:', response.data);
    currentUser = response.data.user as User;
    notify();
    return { success: true };
  }
  
  console.log('DEBUG: AuthStore login - unknown response format');
  return { success: false, error: 'Unknown response format' };
}

// Register admin (college admin)
export async function registerAdmin(data: {
  name: string;
  username: string;
  password: string;
  email: string;
  college_id?: number;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  const response = await authApi.registerAdmin({
    college_name: data.name,
    username: data.username,
    email: data.email,
    password: data.password,
    password2: data.password,
  });
  
  if (response.error) {
    return { success: false, error: response.error };
  }
  
  return { success: true, message: response.data?.message };
}

// Register student
export async function registerStudent(data: {
  name: string;
  username: string;
  password: string;
  phone: string;
  college_id?: number;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  if (!data.college_id) {
    return { success: false, error: 'College is required' };
  }

  const response = await authApi.registerStudent({
    username: data.username,
    phone: data.phone,
    college_id: data.college_id,
  });
  
  if (response.error) {
    return { success: false, error: response.error };
  }
  
  return { success: true, message: response.data?.message };
}

// Register owner (shop admin)
export async function registerOwner(data: {
  name: string;
  username: string;
  password: string;
  phone: string;
  college_id?: number;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  const response = await authApi.registerOwner({
    username: data.username,
    shop_code: data.name,
  });
  
  if (response.error) {
    return { success: false, error: response.error };
  }
  
  return { success: true, message: response.data?.message };
}

// Verify email OTP (for admin)
export async function verifyEmailOtp(
  username: string,
  otp: string
): Promise<{ success: boolean; error?: string; user?: User }> {
  const response = await authApi.verifyEmailOtp({ username, otp });
  
  if (response.error) {
    return { success: false, error: response.error };
  }
  
  if (response.data) {
    const { access_token, refresh_token, ...user } = response.data;
    currentUser = user as User;
    notify();
    return { success: true, user: currentUser };
  }
  
  return { success: false, error: 'Verification failed' };
}

// Verify phone OTP (for student/owner)
export async function verifyPhoneOtp(
  username: string,
  otp: string
): Promise<{ success: boolean; error?: string; user?: User }> {
  const response = await authApi.verifyPhoneOtp({ username, otp });
  
  if (response.error) {
    return { success: false, error: response.error };
  }
  
  if (response.data) {
    const { access_token, refresh_token, ...user } = response.data;
    currentUser = user as User;
    notify();
    return { success: true, user: currentUser };
  }
  
  return { success: false, error: 'Verification failed' };
}

// Logout
export async function logout(): Promise<void> {
  await authApi.logout();
  currentUser = null;
  notify();
}

// Delete account
export async function deleteAccount(): Promise<{ success: boolean; error?: string }> {
  const response = await authApi.deleteAccount();
  currentUser = null;
  notify();
  return { success: !response.error, error: response.error };
}

// Update user data locally
export function updateLocalUserData(updates: Partial<User>): void {
  if (currentUser) {
    currentUser = { ...currentUser, ...updates };
    storeUserData(currentUser);
    notify();
  }
}

// Get colleges list
export async function getColleges() {
  return collegeApi.getAll();
}

// Get user's college
export async function getMyCollege() {
  return collegeApi.getMyCollege();
}
