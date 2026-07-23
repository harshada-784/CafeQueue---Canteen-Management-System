import React, { useState } from 'react';
import { View, TouchableOpacity, Image } from 'react-native';
import { Text } from './components/GlobalComponents';
import Background from './Background';
import CanteenAdminHP from './Shops/canteen_admin_hp';
import UserHome from './Customer/UserHome';
import CollegeAdminOfficeHP from './College Admin/CollegeAdminOfficeHP';
import Signup from './Signup';
import { StudentStaffLogin, ShopAdminLogin, CollegeAdminLogin, GuestLogin } from './LoginComponents';
import { styles } from '../css style/Login.styles';

type UserType = 'college_admin' | 'shop_admin' | 'student/staff' | 'guest';

type GuestEntrySource = 'main' | 'customer_home';

export default function Login() {
  const [username, setUsername] = useState('');
  const [userType, setUserType] = useState<UserType>('student/staff');
  const [showSignup, setShowSignup] = useState(false);
  const [showAdminHome, setShowAdminHome] = useState(false);
  const [showStudentHome, setShowStudentHome] = useState(false);
  const [showCollegeAdminHome, setShowCollegeAdminHome] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [currentLoginView, setCurrentLoginView] = useState<'main' | 'student' | 'shop' | 'college' | 'guest'>('main');
  const [collegeName, setCollegeName] = useState('');
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestEntrySource, setGuestEntrySource] = useState<GuestEntrySource>('main');

  if (showSignup) {
    return <Signup isGuestMode={isGuestMode} />;
  }

  if (showAdminHome) {
    return <CanteenAdminHP userName={username || 'User'} />;
  }

  if (showStudentHome) {
    return (
      <UserHome
        userName={username || 'Student'}
        collegeName={collegeName || 'Your College'}
        isGuestMode={isGuestMode}
        onSwitchToGuestMode={() => {
          setGuestEntrySource('customer_home');
          setShowStudentHome(false);
          setCurrentLoginView('guest');
        }}
        onSwitchToNormalMode={() => {
          setIsGuestMode(false);
          setShowStudentHome(false);
          setCurrentLoginView('student');
          setGuestEntrySource('main');
        }}
      />
    );
  }

  if (showCollegeAdminHome) {
    return <CollegeAdminOfficeHP userName={username || 'Admin'} collegeName={collegeName || 'Your College'} />;
  }

  if (currentLoginView === 'student') {
    return (
      <StudentStaffLogin
        onBack={() => setCurrentLoginView('main')}
        onSuccess={(userName) => {
          setUsername(userName);
          setIsGuestMode(false);
          setShowStudentHome(true);
        }}
      />
    );
  }

  if (currentLoginView === 'shop') {
    return (
      <ShopAdminLogin
        onBack={() => setCurrentLoginView('main')}
        onSuccess={(shopId) => {
          setUsername(shopId);
          setShowAdminHome(true);
        }}
      />
    );
  }

  if (currentLoginView === 'college') {
    return (
      <CollegeAdminLogin
        onBack={() => setCurrentLoginView('main')}
        onSuccess={(adminName) => {
          setUsername(adminName);
          setCollegeName('Your College');
          setShowCollegeAdminHome(true);
        }}
      />
    );
  }

  if (currentLoginView === 'guest') {
    return (
      <GuestLogin
        onBack={() => {
          setCurrentLoginView('main');
          if (guestEntrySource === 'customer_home') {
            setShowStudentHome(true);
          }
        }}
        onSwitchToNormal={() => {
          setCurrentLoginView('student');
          setGuestEntrySource('main');
        }}
        onSuccess={(guestName, college) => {
          setUsername(guestName);
          setCollegeName(college);
          setIsGuestMode(true);
          setGuestEntrySource('main');
          setCurrentLoginView('main');
          setShowStudentHome(true);
        }}
      />
    );
  }

  const handleLogin = () => {
    if (userType === 'student/staff') {
      setCurrentLoginView('student');
    } else if (userType === 'shop_admin') {
      setCurrentLoginView('shop');
    } else if (userType === 'college_admin') {
      setCurrentLoginView('college');
    } else if (userType === 'guest') {
      setGuestEntrySource('main');
      setCurrentLoginView('guest');
    }
  };

  const userTypes: { value: UserType; label: string }[] = [
    { value: 'student/staff', label: 'Student/Staff' },
    { value: 'college_admin', label: 'College Admin' },
    { value: 'shop_admin', label: 'Shop Admin' },
  ];

  const selectedUserType = userTypes.find(type => type.value === userType);

  return (
    <Background>
      <View style={styles.container}>
        <View style={styles.logoContainer}>
          <Image
            source={require('./assets/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text style={styles.appName}>CafeQueue</Text>
        </View>
        <Text style={styles.title}>Login</Text>

        {showDropdown && (
          <TouchableOpacity
            activeOpacity={1}
            style={styles.backdrop}
            onPress={() => setShowDropdown(false)}
          />
        )}

        <View style={[styles.dropdownContainer, showDropdown && styles.dropdownContainerActive]}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setShowDropdown(!showDropdown)}
          >
            <Text style={[styles.dropdownButtonText, userType === 'student/staff' && styles.placeholderText]}>
              {selectedUserType?.label || 'Select User Type'}
            </Text>
            <Text style={styles.dropdownArrow}>{showDropdown ? '^' : 'v'}</Text>
          </TouchableOpacity>

          {showDropdown && (
            <View style={[styles.dropdownList, styles.dropdownListActive]}>
              {userTypes.map((type) => (
                <TouchableOpacity
                  key={type.value}
                  style={styles.dropdownItem}
                  onPress={() => {
                    setUserType(type.value);
                    setShowDropdown(false);
                  }}
                >
                  <Text style={styles.dropdownItemText}>{type.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Login</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setShowSignup(true)}>
          <Text style={styles.linkText}>Don't have an account? Signup</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, { backgroundColor: '#6c757d', marginTop: 10 }]}
          onPress={() => {
            setGuestEntrySource('main');
            setCurrentLoginView('guest');
          }}
        >
          <Text style={styles.buttonText}>Continue as Guest</Text>
        </TouchableOpacity>
      </View>
    </Background>
  );
}
