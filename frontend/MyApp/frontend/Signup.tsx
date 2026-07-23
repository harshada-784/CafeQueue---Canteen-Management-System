import React, { useState, useEffect } from 'react';
import CanteenAdminHP from './Shops/canteen_admin_hp';
import CanteenAdminOfficeHP from './College Admin/CollegeAdminOfficeHP';
import Login from './Login';
import { authApi } from './services/api';
import UserHome from './Customer/UserHome';
import Signup1 from './Signup1';
import Signup2 from './Signup2';

interface SignupProps {
  isGuestMode?: boolean;
}

export default function Signup({ isGuestMode = false }: SignupProps) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm_password, setConfirmPassword] = useState('');
  const [userType, setUserType] = useState('Select usertype');
  const [showDropdown, setShowDropdown] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showAdminHome, setShowAdminHome] = useState(false);
  const [collegeName, setCollegeName] = useState('Select college');
  const [collegeId, setCollegeId] = useState<number | null>(null);
  const [showCollegeDropdown, setShowCollegeDropdown] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [collegeError, setCollegeError] = useState('');
  const [showUserHome, setShowUserHome] = useState(false);
  const [showAdminOfficeHome, setShowAdminOfficeHome] = useState(false);
  const [officeEmail, setOfficeEmail] = useState('');
  const [officeOtp, setOfficeOtp] = useState('');
  const [studentCardId, setStudentCardId] = useState('');
  const [eCanteenId, setECanteenId] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [guestOtp, setGuestOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Admin office verification flow
  const [adminStep, setAdminStep] = useState<'email_college' | 'otp_verify' | 'final_fields'>('email_college');
  // Guest/Student/Staff verification flow
  const [guestStep, setGuestStep] = useState<'mobile' | 'otp' | 'final'>('mobile');
  // Canteen Shop verification flow - step: e-canteen_id -> otp -> final
  const [shopStep, setShopStep] = useState<'e-canteen_id' | 'otp' | 'final'>('e-canteen_id');

  // Step control
  const [currentStep, setCurrentStep] = useState(1);

  // Countdown timer effect
  useEffect(() => {
    if (otpCountdown > 0) {
      const timer = setTimeout(() => {
        setOtpCountdown(otpCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCountdown]);

  // Auto-set guest mode when isGuestMode is true
  useEffect(() => {
    if (isGuestMode) {
      setUserType('Guest');
      setGuestStep('mobile'); // Start with college selection like students
    }
  }, [isGuestMode]);

  if (showLogin) return <Login />;
  if (showAdminHome) return <CanteenAdminHP userName={username || 'User'} />;
  if (showAdminOfficeHome) return <CanteenAdminOfficeHP userName={username || 'User'} collegeName={collegeName} />;
  if (showUserHome) return <UserHome userName={username || 'User'} collegeName={collegeName} />;

  const handleDropdownSelect = (label: string) => {
    setUserType(label);
    setShowDropdown(false);
    // Reset states based on user type
    if (label === 'Student/Staff') {
      setCollegeName('Select college');
      setStudentCardId('');
      setMobileNumber('');
      setGuestOtp('');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setCollegeError('');
      setGuestStep('mobile'); // Set to mobile step for students
    } else if (label === 'Canteen Shop') {
      setCollegeName('Select college');
      setECanteenId('');
      setShopName('');
      setMobileNumber('');
      setGuestOtp('');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setShopStep('e-canteen_id');
    } else if (label === 'Canteen Admin Office') {
      setCollegeName('');
      setOfficeEmail('');
      setOfficeOtp('');
      setMobileNumber('');
      setGuestOtp('');
      setAdminStep('email_college');
    } else if (label === 'Guest') {
      setCollegeName('Select college');
      setMobileNumber('');
      setGuestOtp('');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setCollegeError('');
      setGuestStep('mobile');
    }
  };

  const handleCollegeSelect = (selectedCollege: {id: number, name: string}) => {
    setCollegeName(selectedCollege.name);
    setCollegeId(selectedCollege.id);
    setShowCollegeDropdown(false);
  };

  const handleVerifyEmail = async () => {
    // Clear previous errors
    setError('');
    setUsernameError('');
    setEmailError('');
    setPasswordError('');
    setCollegeError('');
    
    if (!officeEmail.trim() || !username.trim() || !password.trim()) {
      setError('Please fill in all required fields');
      return;
    }
    setIsLoading(true);

    console.log('Calling admin registration API:', {
      college_name: collegeName,
      username: username,
      email: officeEmail,
      password: password,
      password2: password
    });

    const result = await authApi.registerAdmin({
      college_name: collegeName,
      username: username,
      email: officeEmail,
      password: password,
      password2: password
    });

    console.log('Admin registration result:', result);

    setIsLoading(false);
    if (result.data) {
      setAdminStep('otp_verify');
      setOtpCountdown(30);
    } else {
      // Parse field-specific errors
      const errorMsg = result.error || 'Failed to send verification email';
      
      // Check for specific field errors
      if (errorMsg.includes('username:')) {
        setUsernameError(errorMsg.split('username:')[1].split('.')[0].trim());
      } else if (errorMsg.includes('email:')) {
        setEmailError(errorMsg.split('email:')[1].split('.')[0].trim());
      } else if (errorMsg.includes('password:')) {
        setPasswordError(errorMsg.split('password:')[1].split('.')[0].trim());
      } else if (errorMsg.includes('college_name:')) {
        setCollegeError(errorMsg.split('college_name:')[1].split('.')[0].trim());
      } else {
        setError(errorMsg);
      }
    }
  };

  const handleVerifyOtp = async () => {
    if (!officeOtp.trim()) return;
    setIsLoading(true);
    setError('');

    const result = await authApi.verifyEmailOtp({
      username: username || officeEmail.split('@')[0],
      otp: officeOtp
    });

    setIsLoading(false);
    if (result.data) {
      setAdminStep('final_fields');
    } else {
      setError(result.error || 'Invalid OTP');
    }
  };

  const handleSendShopOtp = async () => {
    if (!eCanteenId.trim() || !collegeName || collegeName === 'Select college') return;
    setIsLoading(true);
    setError('');

    try {
      console.log('Calling shop owner registration API:', {
        phone: mobileNumber || '9876543210', // This should be fetched from backend based on e-canteen ID
        college_id: 1, // TODO: Get actual college ID
        shop_code: eCanteenId
      });

      const result = await authApi.registerOwner({
        username: username || 'temp_owner',
        shop_code: eCanteenId
      });

      console.log('Shop owner registration result:', result);

      if (result.data) {
        setShopStep('otp');
        setOtpCountdown(30);
        setError('');
      } else {
        setError(result.error || 'Failed to send OTP. Invalid E-Canteen ID or shop already has an owner.');
      }
    } catch (err) {
      setError('Invalid E-Canteen ID or shop already has an owner');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyShopOtp = async () => {
    if (!guestOtp.trim()) return;
    setIsLoading(true);
    setError('');

    try {
      console.log('Verifying shop owner OTP:', {
        username: username || 'temp', // This would come from registration response
        otp: guestOtp
      });

      // For shop owners, we need to verify phone OTP
      // The username would be generated during registration, but we don't have it yet
      // Let's try with a temporary approach
      const result = await authApi.verifyPhoneOtp({
        username: username || 'temp', // This needs to be fixed - we should get username from registration
        otp: guestOtp
      });

      console.log('Shop owner OTP verification result:', result);

      if (result.data) {
        setUsername(result.data.username || username);
        setShowAdminHome(true);
        setError('');
      } else {
        setError(result.error || 'Invalid OTP');
      }
    } catch (err) {
      setError('Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async () => {
    setError('');
    setPasswordError('');
    setUsernameError('');

    if (!username.trim()) {
      setUsernameError('Username is required');
      return;
    }

    // Password check for Canteen Shop and Canteen Admin Office
    if (userType === 'Canteen Shop' || userType === 'Canteen Admin Office') {
      if (password !== confirm_password) {
        setPasswordError('Passwords do not match');
        return;
      }
      if (password.length < 6) {
        setPasswordError('Password must be at least 6 characters');
        return;
      }
    }

    let result;

    if (userType === 'Canteen Admin Office') {
      if (!collegeName || collegeName === 'Select college') {
        setCollegeError('Please select a college');
        return;
      }
      // Admin already verified via OTP, just complete signup
      setShowAdminOfficeHome(true);
      return;
    } else if (userType === 'Canteen Shop') {
      if (!collegeName || collegeName === 'Select college') {
        setCollegeError('Please select a college');
        return;
      }
      // Shop owner already verified via OTP, just complete signup
      setShowAdminHome(true);
      return;
    } else if (userType === 'Student/Staff') {
      if (!collegeName || collegeName === 'Select college' || !collegeId) {
        setCollegeError('Please select a college');
        return;
      }
      // Register student
      result = await authApi.registerStudent({
        username: username,
        phone: mobileNumber,
        college_id: collegeId // Use actual college ID
      });
    } else if (userType === 'Guest') {
      if (!collegeName || collegeName === 'Select college' || !collegeId) {
        setCollegeError('Please select a college');
        return;
      }
      if (!username.trim()) {
        setError('Please enter a username');
        return;
      }
      if (!mobileNumber.trim()) {
        setError('Please enter a mobile number');
        return;
      }

      // Validate mobile number with country code
      const cleanedNumber = mobileNumber.replace(/\s/g, ''); // Remove spaces
      if (!cleanedNumber.startsWith('+') || cleanedNumber.length < 12) {
        setError('Please enter a valid mobile number with country code (e.g., +919876543210)');
        return;
      }

      setIsLoading(true);
      setError('');

      try {
        // Register guest (same as student registration)
        const result = await authApi.registerStudent({
          username: username,
          phone: cleanedNumber,
          college_id: collegeId // Use actual college ID
        });

        if (result.data) {
          // Registration successful, OTP sent
          setGuestStep('otp');
          setOtpCountdown(30);
        } else {
          setError(result.error || 'Failed to register guest');
        }
      } catch (err) {
        setError('Failed to register guest');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (result && 'error' in result) {
      setError(result.error || 'Signup failed');
    } else {
      setShowUserHome(true);
    }
  };

  const handleGuestContinue = () => {
    setUserType('Guest');
    setCollegeName('Select college');
    setCollegeId(null);
    setMobileNumber('');
    setGuestOtp('');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setCollegeError('');
    setError('');
    setGuestStep('mobile');
    setCurrentStep(2);
  };

  const handleVerifyGuestOtp = async () => {
    if (!guestOtp.trim()) return;
    setIsLoading(true);
    setError('');

    try {
      // Verify phone OTP for guest
      const result = await authApi.verifyPhoneOtp({
        username: username,
        otp: guestOtp
      });

      console.log('Guest OTP verification result:', result);

      if (result.data) {
        setUsername(result.data.username || username);
        setShowUserHome(true);
        setError('');
      } else {
        setError(result.error || 'Invalid OTP');
      }
    } catch (err) {
      setError('Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendGuestOtp = async () => {
    if (mobileNumber.trim()) {
      // Validate mobile number with country code
      const cleanedNumber = mobileNumber.replace(/\s/g, ''); // Remove spaces
      if (!cleanedNumber.startsWith('+') || cleanedNumber.length < 12) {
        setError('Please enter a valid mobile number with country code (e.g., +919876543210)');
        return;
      }

      setIsLoading(true);
      setError('');
      try {
        // Send OTP to mobile number
        setGuestStep('otp');
        setOtpCountdown(30);
      } catch (err) {
        setError('Failed to send OTP');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSendStudentOtp = async () => {
    console.log('DEBUG: handleSendStudentOtp called');
    console.log('DEBUG: collegeName:', collegeName, 'collegeId:', collegeId);
    console.log('DEBUG: username:', username, 'mobileNumber:', mobileNumber);
    
    if (!collegeName || collegeName === 'Select college' || !collegeId) {
      console.log('DEBUG: College validation failed');
      setCollegeError('Please select a college');
      return;
    }
    if (!username.trim()) {
      console.log('DEBUG: Username validation failed');
      setError('Please enter a username');
      return;
    }
    if (!mobileNumber.trim()) {
      console.log('DEBUG: Mobile number validation failed');
      setError('Please enter a mobile number');
      return;
    }

    // Validate mobile number with country code
    const cleanedNumber = mobileNumber.replace(/\s/g, ''); // Remove spaces
    if (!cleanedNumber.startsWith('+') || cleanedNumber.length < 12) {
      console.log('DEBUG: Mobile number format validation failed');
      setError('Please enter a valid mobile number with country code (e.g., +919876543210)');
      return;
    }

    console.log('DEBUG: All validations passed, calling API');
    setIsLoading(true);
    setError('');

    try {
      // Register student (this will automatically send OTP)
      const result = await authApi.registerStudent({
        username: username,
        phone: cleanedNumber,
        college_id: collegeId // Use actual college ID
      });

      console.log('DEBUG: API response:', result);

      if (result.data) {
        // Registration successful, OTP sent
        console.log('DEBUG: Registration successful, moving to OTP step');
        setGuestStep('otp');
        setOtpCountdown(30);
      } else {
        console.log('DEBUG: Registration failed:', result.error);
        setError(result.error || 'Failed to register student');
      }
    } catch (err) {
      console.log('DEBUG: Exception occurred:', err);
      setError('Failed to register student');
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinueFromStep1 = () => {
    if (userType !== 'Select usertype') {
      setCurrentStep(2);
    }
  };

  const handleBackToStep1 = () => {
    setCurrentStep(1);
  };

  const closeDropdowns = () => {
    setShowDropdown(false);
    setShowCollegeDropdown(false);
  };

  const toggleDropdown = () => {
    setShowDropdown(!showDropdown);
    if (!showDropdown) setShowCollegeDropdown(false);
  };

  const toggleCollegeDropdown = () => {
    setShowCollegeDropdown(!showCollegeDropdown);
    if (!showCollegeDropdown) setShowDropdown(false);
  };

  // Render Signup1 for step 1
  if (currentStep === 1) {
    return (
      <Signup1
        userType={userType}
        showDropdown={showDropdown}
        onUserTypeChange={handleDropdownSelect}
        onToggleDropdown={toggleDropdown}
        onCloseDropdowns={closeDropdowns}
        onContinue={handleContinueFromStep1}
        onGoToLogin={() => setShowLogin(true)}
        onGuestContinue={handleGuestContinue}
      />
    );
  }

  // Render Signup2 for step 2
  return (
    <Signup2
      userType={userType}
      username={username}
      setUsername={setUsername}
      password={password}
      setPassword={setPassword}
      confirm_password={confirm_password}
      setConfirmPassword={setConfirmPassword}
      collegeName={collegeName}
      setCollegeName={setCollegeName}
      studentCardId={studentCardId}
      setStudentCardId={setStudentCardId}
      eCanteenId={eCanteenId}
      setECanteenId={setECanteenId}
      shopName={shopName}
      setShopName={setShopName}
      officeEmail={officeEmail}
      setOfficeEmail={setOfficeEmail}
      officeOtp={officeOtp}
      setOfficeOtp={setOfficeOtp}
      mobileNumber={mobileNumber}
      setMobileNumber={setMobileNumber}
      guestOtp={guestOtp}
      setGuestOtp={setGuestOtp}
      otpCountdown={otpCountdown}
      setOtpCountdown={setOtpCountdown}
      guestStep={guestStep}
      adminStep={adminStep}
      shopStep={shopStep}
      isVerifyingEmail={isLoading}
      isVerifyingOtp={isLoading}
      isVerifyingGuestOtp={isLoading}
      usernameError={usernameError}
      emailError={emailError}
      passwordError={passwordError}
      collegeError={collegeError}
      error={error}
      setError={setError}
      showCollegeDropdown={showCollegeDropdown}
      onToggleCollegeDropdown={toggleCollegeDropdown}
      onCloseDropdowns={closeDropdowns}
      onCollegeSelect={handleCollegeSelect}
      onHandleSignup={handleSignup}
      onVerifyEmail={handleVerifyEmail}
      onVerifyOtp={handleVerifyOtp}
      onVerifyGuestOtp={handleVerifyGuestOtp}
      onSendGuestOtp={handleSendGuestOtp}
      onSendStudentOtp={handleSendStudentOtp}
      onGoToLogin={() => setShowLogin(true)}
      onSetAdminStep={setAdminStep}
      onSetGuestStep={setGuestStep}
      onSetShopStep={setShopStep}
      onVerifyShopOtp={handleVerifyShopOtp}
      onSendShopOtp={handleSendShopOtp}
      onBackToStep1={handleBackToStep1}
    />
  );
}
