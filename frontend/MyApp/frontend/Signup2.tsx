import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { Text, TextInput } from './components/GlobalComponents';
import Background from './Background';
import { styles } from '../css style/Signup.styles';
import { collegeApi } from './services/api';

interface Signup2Props {
  userType: string;
  username: string;
  setUsername: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  confirm_password: string;
  setConfirmPassword: (value: string) => void;
  collegeName: string;
  setCollegeName: (value: string) => void;
  studentCardId: string;
  setStudentCardId: (value: string) => void;
  eCanteenId: string;
  setECanteenId: (value: string) => void;
  shopName: string;
  setShopName: (value: string) => void;
  officeEmail: string;
  setOfficeEmail: (value: string) => void;
  officeOtp: string;
  setOfficeOtp: (value: string) => void;
  mobileNumber: string;
  setMobileNumber: (value: string) => void;
  guestOtp: string;
  setGuestOtp: (value: string) => void;
  otpCountdown: number;
  setOtpCountdown: (value: number) => void;
  guestStep: 'mobile' | 'otp' | 'final';
  adminStep: 'email_college' | 'otp_verify' | 'final_fields';
  shopStep: 'e-canteen_id' | 'otp' | 'final';
  isVerifyingEmail: boolean;
  isVerifyingOtp: boolean;
  isVerifyingGuestOtp: boolean;
  usernameError: string;
  emailError: string;
  passwordError: string;
  collegeError: string;
  error: string;
  setError: (error: string) => void;
  showCollegeDropdown: boolean;
  onToggleCollegeDropdown: () => void;
  onCloseDropdowns: () => void;
  onCollegeSelect: (college: {id: number, name: string}) => void;
  onHandleSignup: () => void;
  onVerifyEmail: () => void;
  onVerifyOtp: () => void;
  onVerifyGuestOtp: () => void;
  onSendGuestOtp: () => void;
  onSendStudentOtp: () => void;
  onGoToLogin: () => void;
  onSetAdminStep: (step: 'email_college' | 'otp_verify' | 'final_fields') => void;
  onSetGuestStep: (step: 'mobile' | 'otp' | 'final') => void;
  onSetShopStep: (step: 'e-canteen_id' | 'otp' | 'final') => void;
  onVerifyShopOtp: () => void;
  onSendShopOtp: () => void;
  onBackToStep1: () => void;
}

export default function Signup2({
  userType,
  username,
  setUsername,
  password,
  setPassword,
  confirm_password,
  setConfirmPassword,
  collegeName,
  setCollegeName,
  studentCardId,
  setStudentCardId,
  eCanteenId,
  setECanteenId,
  shopName,
  setShopName,
  officeEmail,
  setOfficeEmail,
  officeOtp,
  setOfficeOtp,
  mobileNumber,
  setMobileNumber,
  guestOtp,
  setGuestOtp,
  otpCountdown,
  setOtpCountdown,
  guestStep,
  adminStep,
  shopStep,
  isVerifyingEmail,
  isVerifyingOtp,
  isVerifyingGuestOtp,
  usernameError,
  emailError,
  passwordError,
  collegeError,
  error,
  setError,
  showCollegeDropdown,
  onToggleCollegeDropdown,
  onCloseDropdowns,
  onCollegeSelect,
  onHandleSignup,
  onVerifyEmail,
  onVerifyOtp,
  onVerifyGuestOtp,
  onSendGuestOtp,
  onSendStudentOtp,
  onGoToLogin,
  onSetAdminStep,
  onSetGuestStep,
  onSetShopStep,
  onVerifyShopOtp,
  onSendShopOtp,
  onBackToStep1,
}: Signup2Props) {
  const [colleges, setColleges] = useState<{id: number, name: string}[]>([]);
  const [isLoadingColleges, setIsLoadingColleges] = useState(false);

  // Fetch colleges from backend
  useEffect(() => {
    const fetchColleges = async () => {
      setIsLoadingColleges(true);
      try {
        const result = await collegeApi.getAll();
        if (result.data) {
          const collegeData = result.data.map((college: any) => ({
            id: college.id,
            name: college.name
          }));
          setColleges(collegeData);
        }
      } catch (err) {
        console.error('Failed to fetch colleges:', err);
        // Fallback to mock colleges if API fails
        setColleges([
          {id: 1, name: 'Bharati Vidyapeeth'},
          {id: 2, name: 'State Engineering College'}, 
          {id: 3, name: 'MIT College of Engineering'}
        ]);
      } finally {
        setIsLoadingColleges(false);
      }
    };

    fetchColleges();
  }, []);

  const renderCollegeDropdown = () => (
    <View style={[styles.dropdownContainer, showCollegeDropdown && styles.dropdownContainerActive, !!collegeError && styles.dropdownContainerError]}>
      <TouchableOpacity
        style={[styles.dropdownButton, !!collegeError && styles.dropdownButtonError]}
        onPress={onToggleCollegeDropdown}
      >
        <Text
          style={[
            styles.dropdownButtonText,
            collegeName === 'Select college' && styles.placeholderText,
            !!collegeError && styles.dropdownButtonTextError,
          ]}
        >
          {collegeName || 'Select college'}
        </Text>
        <Text style={[styles.dropdownArrow, !!collegeError && styles.dropdownArrowError]}>
          {showCollegeDropdown ? '▲' : '▼'}
        </Text>
      </TouchableOpacity>

      {showCollegeDropdown && (
        <View style={[styles.dropdownList, styles.dropdownListActive]}>
          {colleges.map((college) => (
            <TouchableOpacity
              key={college.id}
              style={styles.dropdownItem}
              onPress={() => onCollegeSelect(college)}
            >
              <Text style={styles.dropdownItemText}>{college.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  const renderCommonFields = () => (
    <>
      <TextInput
        style={styles.input}
        placeholder="Username"
        value={username}
        onChangeText={(t: string) => {
          setUsername(t);
        }}
      />
      {!!usernameError && <Text style={styles.errorText}>{usernameError}</Text>}

      {renderCollegeDropdown()}

      <TextInput
        style={[styles.input, passwordError ? styles.inputError : null]}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={(text: string) => {
          setPassword(text);
        }}
      />
      <TextInput
        style={[styles.input, passwordError ? styles.inputError : null]}
        placeholder="Confirm Password"
        secureTextEntry
        value={confirm_password}
        onChangeText={(text: string) => {
          setConfirmPassword(text);
        }}
      />
      {!!passwordError && <Text style={styles.errorText}>{passwordError}</Text>}

      <TouchableOpacity style={styles.button} onPress={onHandleSignup}>
        <Text style={styles.buttonText}>Complete Signup</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={onGoToLogin}>
        <Text style={styles.linkText}>Already have an account? Login</Text>
      </TouchableOpacity>
    </>
  );

  // Student/Staff Flow
  if (userType === 'Student/Staff') {
    return (
      <Background>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.logoContainer}>
            <Text style={styles.appName}>Student/Staff Signup</Text>
          </View>

          {showCollegeDropdown && (
            <TouchableOpacity
              activeOpacity={1}
              style={styles.backdrop}
              onPress={onCloseDropdowns}
            />
          )}

          {/* Step 1: College Selection */}
          {guestStep === 'mobile' && (
            <>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={onToggleCollegeDropdown}
              >
                <Text style={[styles.dropdownButtonText, collegeName === 'Select college' && styles.placeholderText]}>
                  {collegeName || 'Select college'}
                </Text>
                <Text style={styles.dropdownArrow}>{showCollegeDropdown ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {showCollegeDropdown && (
                <View style={[styles.dropdownList, styles.dropdownListActive]}>
                  {colleges.map((college) => (
                    <TouchableOpacity
                      key={college.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        onCollegeSelect(college);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{college.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {!!collegeError && <Text style={styles.errorText}>{collegeError}</Text>}

              <TextInput
                style={styles.input}
                placeholder="Username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
              {!!usernameError && <Text style={styles.errorText}>{usernameError}</Text>}

              <TextInput
                style={styles.input}
                placeholder="Mobile Number with Country Code (e.g., +919876543210)"
                value={mobileNumber}
                onChangeText={setMobileNumber}
                keyboardType="phone-pad"
                maxLength={15}
              />

              <TouchableOpacity
                style={[styles.button, (!collegeName.trim() || collegeName === 'Select college' || !username.trim() || !mobileNumber.trim()) && styles.buttonDisabled]}
                onPress={() => {
                  console.log('DEBUG: Student Send OTP button clicked');
                  console.log('DEBUG: Button state - collegeName:', collegeName, 'username:', username, 'mobileNumber:', mobileNumber);
                  onSendStudentOtp();
                }}
                disabled={!collegeName.trim() || collegeName === 'Select college' || !username.trim() || !mobileNumber.trim()}
              >
                <Text style={styles.buttonText}>Send OTP</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Step 2: OTP Verification */}
          {guestStep === 'otp' && (
            <>
              <Text style={styles.infoText}>OTP sent to {mobileNumber}</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter OTP"
                value={guestOtp}
                onChangeText={setGuestOtp}
                keyboardType="number-pad"
                maxLength={6}
              />

              <TouchableOpacity
                style={[styles.button, !guestOtp.trim() && styles.buttonDisabled]}
                onPress={onVerifyGuestOtp}
                disabled={!guestOtp.trim() || isVerifyingGuestOtp}
              >
                <Text style={styles.buttonText}>
                  {isVerifyingGuestOtp ? 'Verifying...' : 'Verify OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, otpCountdown > 0 && styles.buttonDisabled]}
                onPress={onSendGuestOtp}
                disabled={otpCountdown > 0}
              >
                <Text style={styles.buttonText}>
                  {otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={onGoToLogin}>
            <Text style={styles.linkText}>Already have an account? Login</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onBackToStep1}>
            <Text style={styles.linkText}>← Back to User Type</Text>
          </TouchableOpacity>
        </ScrollView>
      </Background>
    );
  }

  // Canteen Shop Flow
  if (userType === 'Canteen Shop') {
    return (
      <Background>
        <View style={styles.container}>
          <View style={styles.logoContainer}>
            <Text style={styles.appName}>Canteen Shop Signup</Text>
          </View>

          {showCollegeDropdown && (
            <TouchableOpacity
              activeOpacity={1}
              style={styles.backdrop}
              onPress={onCloseDropdowns}
            />
          )}

          {/* Step 1: Select College */}
          {shopStep === 'e-canteen_id' && (
            <>
              <Text style={styles.instructionText}>
                Please select your college first
              </Text>

              {renderCollegeDropdown()}
              {!!collegeError && <Text style={styles.errorText}>{collegeError}</Text>}

              <Text style={styles.label}>Enter your E-Canteen ID</Text>
              <TextInput
                style={styles.input}
                placeholder="E-Canteen ID (e.g., E-CANTEEN-1234)"
                value={eCanteenId}
                onChangeText={setECanteenId}
                placeholderTextColor="#999"
              />

              <Text style={styles.label}>Enter your Username</Text>
              <TextInput
                style={styles.input}
                placeholder="Username"
                value={username}
                onChangeText={setUsername}
                placeholderTextColor="#999"
              />

              <TouchableOpacity
                style={[styles.button, (!eCanteenId.trim() || collegeName === 'Select college' || !username.trim()) && styles.buttonDisabled]}
                onPress={onSendShopOtp}
                disabled={!eCanteenId.trim() || collegeName === 'Select college' || !username.trim()}
              >
                <Text style={styles.buttonText}>Send OTP to Registered Mobile</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Step 2: OTP Verification */}
          {shopStep === 'otp' && (
            <>
              <Text style={styles.infoText}>
                OTP sent to *******{mobileNumber.slice(-3)}
              </Text>

              <Text style={styles.label}>Enter OTP</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter OTP (6 digits)"
                value={guestOtp}
                onChangeText={(text) => {
                  const numericText = text.replace(/[^0-9]/g, '');
                  setGuestOtp(numericText);
                }}
                keyboardType="number-pad"
                maxLength={6}
                placeholderTextColor="#999"
              />

              <TouchableOpacity
                style={[styles.button, !guestOtp.trim() && styles.buttonDisabled]}
                onPress={onVerifyShopOtp}
                disabled={!guestOtp.trim() || isVerifyingGuestOtp}
              >
                <Text style={styles.buttonText}>
                  {isVerifyingGuestOtp ? 'Verifying...' : 'Verify OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, otpCountdown > 0 && styles.buttonDisabled]}
                onPress={onSendShopOtp}
                disabled={otpCountdown > 0}
              >
                <Text style={styles.buttonText}>
                  {otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={onGoToLogin}>
            <Text style={styles.linkText}>Already have an account? Login</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onBackToStep1}>
            <Text style={styles.linkText}>← Back to User Type</Text>
          </TouchableOpacity>
        </View>
      </Background>
    );
  }

  // Canteen Admin Office Flow
  if (userType === 'Canteen Admin Office') {
    return (
      <Background>
        <View style={styles.container}>
          <View style={styles.logoContainer}>
            <Text style={styles.appName}>Admin Office Signup</Text>
          </View>

          {adminStep === 'email_college' && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Enter College Name"
                value={collegeName}
                onChangeText={setCollegeName}
              />
              {!!collegeError && <Text style={styles.errorText}>{collegeError}</Text>}
              
              <TextInput
                style={styles.input}
                placeholder="Enter Username"
                value={username}
                onChangeText={setUsername}
              />
              {!!usernameError && <Text style={styles.errorText}>{usernameError}</Text>}
              
              <TextInput
                style={styles.input}
                placeholder="Enter Email"
                value={officeEmail}
                onChangeText={setOfficeEmail}
                keyboardType="email-address"
              />
              {!!emailError && <Text style={styles.errorText}>{emailError}</Text>}
              
              <TextInput
                style={styles.input}
                placeholder="Enter Password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              {!!passwordError && <Text style={styles.errorText}>{passwordError}</Text>}
              
              <TextInput
                style={styles.input}
                placeholder="Confirm Password"
                secureTextEntry
                value={confirm_password}
                onChangeText={setConfirmPassword}
              />
              
              {!!error && <Text style={styles.errorText}>{error}</Text>}
              <TouchableOpacity
                style={[styles.button, (!officeEmail.trim() || !collegeName.trim() || !username.trim()) && styles.buttonDisabled]}
                onPress={onVerifyEmail}
                disabled={!officeEmail.trim() || !collegeName.trim() || !username.trim() || isVerifyingEmail}
              >
                <Text style={styles.buttonText}>
                  {isVerifyingEmail ? 'Verifying Email...' : 'Verify Email'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {adminStep === 'otp_verify' && (
            <>
              <Text style={styles.infoText}>Enter the OTP sent to {officeEmail}</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter OTP"
                value={officeOtp}
                onChangeText={setOfficeOtp}
                keyboardType="number-pad"
                maxLength={6}
              />
              <TouchableOpacity
                style={[styles.button, !officeOtp.trim() && styles.buttonDisabled]}
                onPress={onVerifyOtp}
                disabled={!officeOtp.trim() || isVerifyingOtp}
              >
                <Text style={styles.buttonText}>
                  {isVerifyingOtp ? 'Verifying College...' : 'Verify College'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {adminStep === 'final_fields' && (
            <>
              <TextInput
                style={styles.input}
                placeholder="Username"
                value={username}
                onChangeText={(t: string) => {
                  setUsername(t);
                }}
              />
              {!!usernameError && <Text style={styles.errorText}>{usernameError}</Text>}

              <TextInput
                style={[styles.input, passwordError ? styles.inputError : null]}
                placeholder="Password"
                secureTextEntry
                value={password}
                onChangeText={(text: string) => {
                  setPassword(text);
                }}
              />
              <TextInput
                style={[styles.input, passwordError ? styles.inputError : null]}
                placeholder="Confirm Password"
                secureTextEntry
                value={confirm_password}
                onChangeText={(text: string) => {
                  setConfirmPassword(text);
                }}
              />
              {!!passwordError && <Text style={styles.errorText}>{passwordError}</Text>}

              <TouchableOpacity style={styles.button} onPress={onHandleSignup}>
                <Text style={styles.buttonText}>Complete Signup</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={onGoToLogin}>
            <Text style={styles.linkText}>Already have an account? Login</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onBackToStep1}>
            <Text style={styles.linkText}>← Back to User Type</Text>
          </TouchableOpacity>
        </View>
      </Background>
    );
  }

  // Guest Flow - Same as Student/Staff Flow
  if (userType === 'Guest') {
    return (
      <Background>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.logoContainer}>
            <Text style={styles.appName}>Guest Signup</Text>
          </View>

          {showCollegeDropdown && (
            <TouchableOpacity
              activeOpacity={1}
              style={styles.backdrop}
              onPress={onCloseDropdowns}
            />
          )}

          {/* Step 1: College Selection - Same as Students */}
          {guestStep === 'mobile' && (
            <>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={onToggleCollegeDropdown}
              >
                <Text style={[styles.dropdownButtonText, collegeName === 'Select college' && styles.placeholderText]}>
                  {collegeName || 'Select college'}
                </Text>
                <Text style={styles.dropdownArrow}>{showCollegeDropdown ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {showCollegeDropdown && (
                <View style={[styles.dropdownList, styles.dropdownListActive]}>
                  {colleges.map((college) => (
                    <TouchableOpacity
                      key={college.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        onCollegeSelect(college);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{college.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {!!collegeError && <Text style={styles.errorText}>{collegeError}</Text>}

              <TextInput
                style={styles.input}
                placeholder="Username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
              />
              {!!usernameError && <Text style={styles.errorText}>{usernameError}</Text>}

              <TextInput
                style={styles.input}
                placeholder="Mobile Number with Country Code (e.g., +919876543210)"
                value={mobileNumber}
                onChangeText={setMobileNumber}
                keyboardType="phone-pad"
                maxLength={15}
              />

              <TouchableOpacity
                style={[styles.button, (!collegeName.trim() || collegeName === 'Select college' || !username.trim() || !mobileNumber.trim()) && styles.buttonDisabled]}
                onPress={() => {
                  console.log('DEBUG: Guest Send OTP button clicked');
                  console.log('DEBUG: Button state - collegeName:', collegeName, 'username:', username, 'mobileNumber:', mobileNumber);
                  onSendGuestOtp();
                }}
                disabled={!collegeName.trim() || collegeName === 'Select college' || !username.trim() || !mobileNumber.trim()}
              >
                <Text style={styles.buttonText}>Send OTP</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Step 2: OTP Verification - Same as Students */}
          {guestStep === 'otp' && (
            <>
              <Text style={styles.infoText}>OTP sent to {mobileNumber}</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter OTP"
                value={guestOtp}
                onChangeText={(text) => {
                  const numericText = text.replace(/[^0-9]/g, '');
                  setGuestOtp(numericText);
                }}
                keyboardType="number-pad"
                maxLength={6}
              />

              <TouchableOpacity
                style={[styles.button, !guestOtp.trim() && styles.buttonDisabled]}
                onPress={onVerifyGuestOtp}
                disabled={!guestOtp.trim() || isVerifyingGuestOtp}
              >
                <Text style={styles.buttonText}>
                  {isVerifyingGuestOtp ? 'Verifying...' : 'Verify OTP'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, otpCountdown > 0 && styles.buttonDisabled]}
                onPress={onSendGuestOtp}
                disabled={otpCountdown > 0}
              >
                <Text style={styles.buttonText}>
                  {otpCountdown > 0 ? `Resend OTP in ${otpCountdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={onGoToLogin}>
            <Text style={styles.linkText}>Already have an account? Login</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onBackToStep1}>
            <Text style={styles.linkText}>← Back to User Type</Text>
          </TouchableOpacity>
        </ScrollView>
      </Background>
    );
  }

  return null;
}
