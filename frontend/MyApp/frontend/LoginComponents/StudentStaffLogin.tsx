import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { styles } from '../../css style/Login.styles';
import { login, verifyPhoneOtp, getCurrentUser } from '../services/authStore';

interface StudentStaffLoginProps {
  onBack: () => void;
  onSuccess: (username: string) => void;
}

export default function StudentStaffLogin({ onBack, onSuccess }: StudentStaffLoginProps) {
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [username, setUsername] = useState(''); // Store username from login response
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleLogin = async () => {
    if (!mobileNumber.trim()) {
      setError('Please enter mobile number');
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

    const result = await login('', '', cleanedNumber, 'student');
    console.log('DEBUG: StudentStaffLogin - sent phone:', cleanedNumber);
    console.log('DEBUG: StudentStaffLogin - login result:', result);

    setIsLoading(false);

    if (result.success) {
      if (result.requiresOtp) {
        // Backend sent OTP, store username and show OTP input
        setUsername(result.user?.username || 'student'); // Get username from response
        setShowOtpInput(true);
        setCountdown(30);
      } else {
        // Direct login success
        const user = getCurrentUser();
        onSuccess(user?.name || 'Student');
      }
    } else {
      setError(result.error || 'Login failed');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setError('Please enter OTP');
      return;
    }

    if (otp.length !== 6) {
      setError('OTP must be 6 digits');
      return;
    }

    setIsLoading(true);
    setError('');

    const result = await verifyPhoneOtp(username.trim(), otp.trim());

    setIsLoading(false);

    if (result.success) {
      const user = getCurrentUser();
      onSuccess(user?.name || 'Student');
    } else {
      setError(result.error || 'OTP verification failed');
    }
  };

  const handleResendOtp = async () => {
    if (countdown === 0 && mobileNumber.trim()) {
      setOtp('');
      await handleLogin();
    }
  };

  return (
    <Background>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <View style={{ width: 40 }} />
        </View>

        {!showOtpInput ? (
          // Mobile Number Input
          <View style={styles.loginContent}>
            <Text style={styles.instructionText}>
              Enter your mobile number to login
            </Text>
            
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            
            <TextInput
              style={styles.input}
              placeholder="Mobile Number with Country Code (e.g., +919876543210)"
              placeholderTextColor="#999"
              value={mobileNumber}
              onChangeText={setMobileNumber}
              keyboardType="phone-pad"
              maxLength={15}
            />

            <TouchableOpacity
              style={[styles.button, !mobileNumber.trim() && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={!mobileNumber.trim()}
            >
              <Text style={styles.buttonText}>
                {isLoading ? 'Sending OTP...' : 'Send OTP'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          // OTP Input
          <View style={styles.loginContent}>
            <Text style={styles.instructionText}>
              Enter OTP sent to your phone
            </Text>
            
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            
            <TextInput
              style={styles.input}
              placeholder="Enter OTP"
              placeholderTextColor="#999"
              value={otp}
              onChangeText={setOtp}
              keyboardType="numeric"
              maxLength={6}
            />

            <TouchableOpacity
              style={[styles.button, (!otp.trim() || isLoading) && styles.buttonDisabled]}
              onPress={handleVerifyOtp}
              disabled={!otp.trim() || isLoading}
            >
              <Text style={styles.buttonText}>{isLoading ? 'Verifying...' : 'Verify OTP'}</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleResendOtp} disabled={countdown > 0}>
              <Text style={[styles.linkText, countdown > 0 && styles.linkTextDisabled]}>
                {countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Background>
  );
}
