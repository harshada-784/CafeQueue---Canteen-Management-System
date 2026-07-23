import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { styles } from '../../css style/Login.styles';
import { authApi } from '../services/api';

interface ShopAdminLoginProps {
  onBack: () => void;
  onSuccess: (username: string) => void;
}

type LoginStep = 'mobile' | 'otp' | 'verifying';

export default function ShopAdminLogin({ onBack, onSuccess }: ShopAdminLoginProps) {
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [username, setUsername] = useState(''); // Store username from login response
  const [step, setStep] = useState<LoginStep>('mobile');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Countdown timer effect
  useEffect(() => {
    if (otpCountdown > 0) {
      const timer = setTimeout(() => {
        setOtpCountdown(otpCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCountdown]);

  const handleSendOtp = async () => {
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

    // Call login API with phone number for shop owner
    const result = await authApi.login({
      phone: cleanedNumber,
      password: '', // Empty password for phone-based login
      role: 'owner',
    });

    console.log('DEBUG: Shop owner login response:', result);

    // Check for successful OTP response - handle different possible response structures
    if (result.data && !('access_token' in result.data)) {
      // This is an OTP response (not a login success response)
      const otpResponse = result.data as { message?: string; otp_sent?: boolean; user?: any };
      
      if (otpResponse.otp_sent === true || 
          (otpResponse.message && otpResponse.message.includes('OTP')) ||
          otpResponse.user) {
        // Backend sent OTP, store username and show OTP input
        const username = otpResponse.user?.username || 'shop_owner';
        setUsername(username);
        setStep('otp');
        setOtpCountdown(30);
        console.log('DEBUG: OTP sent successfully, username:', username);
      } else {
        console.log('DEBUG: Login failed, result:', result);
        setError(result.error || 'Failed to send OTP. Please try again.');
      }
    } else {
      console.log('DEBUG: Login failed, result:', result);
      setError(result.error || 'Failed to send OTP. Please try again.');
    }
    setIsLoading(false);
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
    setStep('verifying');

    // Call API to verify phone OTP
    const result = await authApi.verifyPhoneOtp({
      username: username.trim(), // Use stored username
      otp: otp.trim(),
    });

    if (result.data) {
      // Login successful
      onSuccess(username);
    } else {
      setError(result.error || 'Login failed. Please try again.');
      setStep('otp');
    }
    setIsLoading(false);
  };

  const handleResendOtp = () => {
    if (otpCountdown === 0) {
      setIsLoading(true);
      setTimeout(() => {
        setOtpCountdown(30);
        setOtp('');
        setError('');
        setIsLoading(false);
      }, 1000);
    }
  };

  const handleChangeUsername = () => {
    setStep('mobile');
    setError('');
    setOtp('');
    setMobileNumber('');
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

        <View style={styles.loginContent}>
          <Text style={styles.instructionText}>
            Shop Owner Login
          </Text>

          {step === 'mobile' && (
            <>
              <Text style={styles.subTitle}>
                Enter your mobile number to get started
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
                editable={!isLoading}
              />

              <TouchableOpacity
                style={[styles.button, (!mobileNumber.trim() || isLoading) && styles.buttonDisabled]}
                onPress={handleSendOtp}
                disabled={!mobileNumber.trim() || isLoading}
              >
                <Text style={styles.buttonText}>
                  {isLoading ? 'Sending OTP...' : 'Send OTP'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'otp' && (
            <>
              <Text style={styles.subTitle}>
                OTP sent to *******{mobileNumber.slice(-3)}
              </Text>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <TextInput
                style={styles.input}
                placeholder="Enter OTP (6 digits)"
                placeholderTextColor="#999"
                value={otp}
                onChangeText={(text) => {
                  const numericText = text.replace(/[^0-9]/g, '');
                  setOtp(numericText);
                }}
                keyboardType="number-pad"
                maxLength={6}
                editable={!isLoading}
              />

              <TouchableOpacity
                style={[styles.button, (!otp.trim() || isLoading) && styles.buttonDisabled]}
                onPress={handleVerifyOtp}
                disabled={!otp.trim() || isLoading}
              >
                <Text style={styles.buttonText}>
                  {isLoading ? 'Verifying...' : 'Verify OTP & Login'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, (otpCountdown > 0 || isLoading) && styles.buttonDisabled]}
                onPress={handleResendOtp}
                disabled={otpCountdown > 0 || isLoading}
              >
                <Text style={styles.buttonText}>
                  {otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleChangeUsername}>
                <Text style={styles.linkText}>← Use Different Username</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'verifying' && (
            <>
              <Text style={styles.infoText}>
                Verifying OTP and logging in...
              </Text>
            </>
          )}
        </View>
      </View>
    </Background>
  );
}
