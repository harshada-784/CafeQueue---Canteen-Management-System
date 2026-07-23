import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { styles } from '../../css style/Login.styles';
import { loginAdmin, verifyEmailOtp, getCurrentUser } from '../services/authStore';

interface CollegeAdminLoginProps {
  onBack: () => void;
  onSuccess: (username: string) => void;
}

export default function CollegeAdminLogin({ onBack, onSuccess }: CollegeAdminLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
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
    if (!username.trim() || !password.trim()) {
      setError('Please enter username and password');
      return;
    }

    setIsLoading(true);
    setError('');

    console.log('🔍 DEBUG: CollegeAdminLogin - attempting loginAdmin with username:', username.trim());
    console.log('🔍 DEBUG: CollegeAdminLogin - using dedicated admin login endpoint');

    const result = await loginAdmin(username.trim(), password);

    console.log('🔍 DEBUG: CollegeAdminLogin - loginAdmin result:', result);

    setIsLoading(false);

    if (result.success) {
      // Direct login success - no OTP required for college admins
      const user = getCurrentUser();
      console.log('🔍 DEBUG: CollegeAdminLogin - current user after loginAdmin:', user);
      console.log('🔍 DEBUG: CollegeAdminLogin - calling onSuccess with:', user?.name || username);
      
      // Add Alert to debug
      Alert.alert('Login Success', `Login successful! User: ${user?.name || username}. Calling onSuccess...`);
      
      onSuccess(user?.name || username);
    } else {
      console.log('DEBUG: CollegeAdminLogin - login failed:', result.error);
      setError(result.error || 'Login failed');
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setError('Please enter OTP');
      return;
    }

    setIsLoading(true);
    setError('');

    const result = await verifyEmailOtp(username.trim(), otp.trim());

    setIsLoading(false);

    if (result.success) {
      const user = getCurrentUser();
      onSuccess(user?.name || username);
    } else {
      setError(result.error || 'OTP verification failed');
    }
  };

  const handleResendOtp = async () => {
    if (countdown === 0 && username.trim() && password.trim()) {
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

        {/* Username/Password Input */}
        <View style={styles.loginContent}>
          <Text style={styles.instructionText}>
            Enter your admin credentials to login
          </Text>
          
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          
          <TextInput
            style={styles.input}
            placeholder="Username"
            placeholderTextColor="#999"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#999"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.button, (!username.trim() || !password.trim() || isLoading) && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={!username.trim() || !password.trim() || isLoading}
          >
            <Text style={styles.buttonText}>
              {isLoading ? 'Logging in...' : 'Login'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.helperText}>
            Login with your college admin credentials
          </Text>
        </View>
      </View>
    </Background>
  );
}
