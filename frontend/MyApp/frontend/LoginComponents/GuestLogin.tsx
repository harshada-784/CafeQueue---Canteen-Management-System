import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Background from '../Background';
import { isInsideOrNearbyBoundary } from '../Service/boundaryServices';
import { getUserLocation, UserLocation } from '../Service/locationServices';
import { Text, TextInput } from '../components/GlobalComponents';
import { authApi, College, collegeApi } from '../services/api';

interface GuestLoginProps {
  onBack: () => void;
  onSuccess: (guestName: string, collegeName: string) => void;
  onSwitchToNormal: () => void;
}

type LoginStep = 'college' | 'location' | 'details' | 'otp' | 'verifying';

const OTP_COUNTDOWN_SECONDS = 30;

function sanitizePhone(value: string): string {
  const trimmed = value.replace(/[^\d+]/g, '');
  if (!trimmed) {
    return '';
  }

  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '').slice(0, 15);
  return hasLeadingPlus ? `+${digits}` : digits;
}

function isValidGuestPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export default function GuestLogin({ onBack, onSuccess, onSwitchToNormal }: GuestLoginProps) {
  const [step, setStep] = useState<LoginStep>('college');
  const [colleges, setColleges] = useState<College[]>([]);
  const [selectedCollegeId, setSelectedCollegeId] = useState<number | null>(null);
  const [showCollegeDropdown, setShowCollegeDropdown] = useState(false);
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [username, setUsername] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadColleges = async () => {
      setIsLoading(true);
      const result = await collegeApi.getAll();
      if (result.data) {
        setColleges(result.data);
      } else {
        setError(result.error || 'Unable to load colleges right now.');
      }
      setIsLoading(false);
    };

    loadColleges();
  }, []);

  useEffect(() => {
    if (otpCountdown <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setOtpCountdown(current => Math.max(0, current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const selectedCollege = useMemo(
    () => colleges.find(college => college.id === selectedCollegeId) || null,
    [colleges, selectedCollegeId],
  );

  const verifyLocation = async () => {
    if (!selectedCollege) {
      setError('Please select a college first.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const currentLocation = await getUserLocation();
      if (!isInsideOrNearbyBoundary(currentLocation, selectedCollege)) {
        setError(`You need to be inside or near ${selectedCollege.name} to continue as a guest.`);
        setIsLoading(false);
        return;
      }

      setLocation(currentLocation);
      setStep('details');
    } catch (locationError) {
      const message = locationError instanceof Error
        ? locationError.message
        : 'Unable to verify your location.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const sendOtp = async () => {
    if (!selectedCollege || !location) {
      setError('Please complete college and location verification first.');
      return;
    }
    if (!username.trim()) {
      setError('Please enter a username.');
      return;
    }
    if (!isValidGuestPhone(mobileNumber)) {
      setError('Please enter a valid mobile number.');
      return;
    }

    setIsLoading(true);
    setError('');
    const result = await authApi.sendGuestOtp({
      college_id: selectedCollege.id,
      username: username.trim(),
      phone: mobileNumber.trim(),
      latitude: location.latitude,
      longitude: location.longitude,
    });

    if (result.data) {
      setStep('otp');
      setOtpCountdown(OTP_COUNTDOWN_SECONDS);
      setOtp('');
    } else {
      setError(result.error || 'Failed to send OTP.');
    }
    setIsLoading(false);
  };

  const verifyOtp = async () => {
    if (!selectedCollege) {
      setError('Please select a college first.');
      return;
    }
    if (otp.trim().length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setIsLoading(true);
    setError('');
    setStep('verifying');
    const result = await authApi.verifyGuestOtp({
      college_id: selectedCollege.id,
      username: username.trim(),
      phone: mobileNumber.trim(),
      otp: otp.trim(),
    });

    if (result.data) {
      onSuccess(result.data.username, result.data.college_name);
      return;
    }

    setError(result.error || 'Guest login failed.');
    setStep('otp');
    setIsLoading(false);
  };

  const resendOtp = async () => {
    if (otpCountdown > 0 || isLoading) {
      return;
    }
    await sendOtp();
  };

  const resetToCollegeSelection = () => {
    setLocation(null);
    setMobileNumber('');
    setUsername('');
    setOtp('');
    setOtpCountdown(0);
    setError('');
    setStep('college');
  };

  const goBackToDetails = () => {
    setOtp('');
    setOtpCountdown(0);
    setError('');
    setStep('details');
  };

  return (
    <Background>
      <View style={screenStyles.container}>
        <View style={screenStyles.headerRow}>
          <TouchableOpacity onPress={onBack} style={screenStyles.backButton}>
            <Text style={screenStyles.backArrow}>{'<'}</Text>
          </TouchableOpacity>
          <View style={screenStyles.headerCopy}>
            <Text style={screenStyles.title}>Guest Mode</Text>
            <Text style={screenStyles.subtitle}>
              Pick your college, verify your location, and log in with OTP.
            </Text>
          </View>
        </View>

        <View style={screenStyles.card}>
          <Text style={screenStyles.stepLabel}>
            {step === 'college' && 'Step 1 of 4'}
            {step === 'location' && 'Step 2 of 4'}
            {step === 'details' && 'Step 3 of 4'}
            {step === 'otp' && 'Step 4 of 4'}
            {step === 'verifying' && 'Finishing login'}
          </Text>

          {error ? <Text style={screenStyles.errorText}>{error}</Text> : null}

          {step === 'college' && (
            <>
              <Text style={screenStyles.sectionTitle}>Select college</Text>
              <Text style={screenStyles.helperText}>
                Guests can only order while they are inside or near the selected campus.
              </Text>

              <View style={screenStyles.dropdownWrap}>
                <TouchableOpacity
                  style={screenStyles.dropdownButton}
                  onPress={() => setShowCollegeDropdown(open => !open)}
                  disabled={isLoading}
                >
                  <Text style={[screenStyles.dropdownText, !selectedCollege && screenStyles.placeholderText]}>
                    {selectedCollege?.name || 'Choose your college'}
                  </Text>
                  <Text style={screenStyles.dropdownArrow}>{showCollegeDropdown ? '^' : 'v'}</Text>
                </TouchableOpacity>

                {showCollegeDropdown && (
                  <View style={screenStyles.dropdownList}>
                    {colleges.map(college => (
                      <TouchableOpacity
                        key={college.id}
                        style={screenStyles.dropdownItem}
                        onPress={() => {
                          setSelectedCollegeId(college.id);
                          setShowCollegeDropdown(false);
                          setError('');
                          setStep('location');
                        }}
                      >
                        <Text style={screenStyles.dropdownItemText}>{college.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={[screenStyles.primaryButton, (!selectedCollege || isLoading) && screenStyles.buttonDisabled]}
                onPress={() => setStep('location')}
                disabled={!selectedCollege || isLoading}
              >
                <Text style={screenStyles.primaryButtonText}>Continue</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'location' && (
            <>
              <Text style={screenStyles.sectionTitle}>Verify location</Text>
              <Text style={screenStyles.helperText}>
                We will check that you are inside or near {selectedCollege?.name || 'the selected college'}.
              </Text>

              <TouchableOpacity
                style={[screenStyles.primaryButton, isLoading && screenStyles.buttonDisabled]}
                onPress={verifyLocation}
                disabled={isLoading}
              >
                <Text style={screenStyles.primaryButtonText}>
                  {isLoading ? 'Checking location...' : 'Verify My Location'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={screenStyles.secondaryButton} onPress={resetToCollegeSelection}>
                <Text style={screenStyles.secondaryButtonText}>Choose a different college</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'details' && (
            <>
              <Text style={screenStyles.sectionTitle}>Enter guest details</Text>
              <Text style={screenStyles.helperText}>
                Use a username and mobile number for OTP login.
              </Text>

              <TextInput
                style={screenStyles.input}
                placeholder="Username"
                placeholderTextColor="#8a8a8a"
                value={username}
                onChangeText={setUsername}
                editable={!isLoading}
                autoCapitalize="none"
              />

              <TextInput
                style={screenStyles.input}
                placeholder="Mobile number"
                placeholderTextColor="#8a8a8a"
                value={mobileNumber}
                onChangeText={text => setMobileNumber(sanitizePhone(text))}
                keyboardType="phone-pad"
                maxLength={16}
                editable={!isLoading}
              />

              <TouchableOpacity
                style={[
                  screenStyles.primaryButton,
                  (!username.trim() || !isValidGuestPhone(mobileNumber) || isLoading) && screenStyles.buttonDisabled,
                ]}
                onPress={sendOtp}
                disabled={!username.trim() || !isValidGuestPhone(mobileNumber) || isLoading}
              >
                <Text style={screenStyles.primaryButtonText}>
                  {isLoading ? 'Sending OTP...' : 'Send OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={screenStyles.secondaryButton} onPress={() => setStep('location')}>
                <Text style={screenStyles.secondaryButtonText}>Back to location check</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'otp' && (
            <>
              <Text style={screenStyles.sectionTitle}>Verify OTP</Text>
              <Text style={screenStyles.helperText}>
                Enter the OTP sent to {mobileNumber}.
              </Text>

              <TextInput
                style={screenStyles.input}
                placeholder="6-digit OTP"
                placeholderTextColor="#8a8a8a"
                value={otp}
                onChangeText={text => setOtp(text.replace(/[^0-9]/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                editable={!isLoading}
              />

              <TouchableOpacity
                style={[screenStyles.primaryButton, (otp.trim().length !== 6 || isLoading) && screenStyles.buttonDisabled]}
                onPress={verifyOtp}
                disabled={otp.trim().length !== 6 || isLoading}
              >
                <Text style={screenStyles.primaryButtonText}>
                  {isLoading ? 'Verifying...' : 'Login as Guest'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[screenStyles.secondaryButton, (otpCountdown > 0 || isLoading) && screenStyles.buttonDisabledLight]}
                onPress={resendOtp}
                disabled={otpCountdown > 0 || isLoading}
              >
                <Text style={screenStyles.secondaryButtonText}>
                  {otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={screenStyles.secondaryButton} onPress={goBackToDetails}>
                <Text style={screenStyles.secondaryButtonText}>Change username or mobile number</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'verifying' && (
            <View style={screenStyles.verifyingBox}>
              <Text style={screenStyles.sectionTitle}>Signing you in...</Text>
              <Text style={screenStyles.helperText}>Please wait while we finish your guest login.</Text>
            </View>
          )}

          <TouchableOpacity style={screenStyles.modeSwitch} onPress={onSwitchToNormal}>
            <Text style={screenStyles.modeSwitchText}>Use Student/Staff Login Instead</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Background>
  );
}

const screenStyles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 44,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#dcdcdc',
    marginRight: 12,
  },
  backArrow: {
    fontSize: 18,
    color: '#1f1f1f',
    fontWeight: '800',
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: '#111111',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: '#5f5f5f',
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2d6a4f',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111111',
    marginBottom: 8,
  },
  helperText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#666666',
    marginBottom: 16,
  },
  errorText: {
    backgroundColor: '#fff1f1',
    color: '#c62828',
    borderWidth: 1,
    borderColor: '#f5c2c2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  dropdownWrap: {
    marginBottom: 16,
  },
  dropdownButton: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#d8d8d8',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    flex: 1,
    color: '#111111',
    fontSize: 15,
  },
  placeholderText: {
    color: '#8a8a8a',
  },
  dropdownArrow: {
    fontSize: 14,
    color: '#555555',
    marginLeft: 10,
  },
  dropdownList: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e2e2',
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemText: {
    color: '#111111',
    fontSize: 15,
  },
  input: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#d8d8d8',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    color: '#111111',
    marginBottom: 12,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#1f7a4c',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#d8d8d8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 12,
  },
  secondaryButtonText: {
    color: '#1b5e20',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonDisabledLight: {
    opacity: 0.65,
  },
  verifyingBox: {
    paddingVertical: 12,
  },
  modeSwitch: {
    marginTop: 18,
    alignItems: 'center',
  },
  modeSwitchText: {
    color: '#1565c0',
    fontSize: 14,
    fontWeight: '700',
  },
});
