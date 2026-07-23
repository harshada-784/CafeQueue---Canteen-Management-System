import React from 'react';
import { View, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Text } from '../../components/GlobalComponents';

interface HeaderProps {
  displayName: string;
  showProfileMenu: boolean;
  setShowProfileMenu: (show: boolean) => void;
  setLogout: (logout: boolean) => void;
  setShowDeleteAccountModal?: (show: boolean) => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

export default function Header({
  displayName,
  showProfileMenu,
  setShowProfileMenu,
  setLogout,
  setShowDeleteAccountModal,
}: HeaderProps) {
  return (
    <>
      {/* Main Header Container */}
      <View style={styles.headerContainer}>
        <View style={styles.userHeader}>
          {/* Background Image */}
          <Image
            source={require('../../assets/coffeebeans.png')}
            style={styles.backgroundImage}
          />

          <TouchableOpacity onPress={() => setShowProfileMenu(!showProfileMenu)} activeOpacity={0.8}>
            <Image
              source={require('../../assets/profile-icon.png')}
              style={styles.userProfilePic}
            />
          </TouchableOpacity>

          <View style={styles.userTextContainer}>
            <Text style={styles.userName}>{displayName}</Text>
          </View>
        </View>
      </View>

      {/* Profile Dropdown Menu */}
      {showProfileMenu && (
        <>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={() => setShowProfileMenu(false)}
          />
          <View style={styles.profileMenu}>
            <TouchableOpacity
              style={styles.profileMenuItem}
              onPress={() => setLogout(true)}
            >
              <Text style={styles.profileMenuText}>Logout</Text>
            </TouchableOpacity>

            {setShowDeleteAccountModal && (
              <TouchableOpacity
                style={[styles.profileMenuItem, styles.deleteMenuItem]}
                onPress={() => {
                  setShowProfileMenu(false);
                  setShowDeleteAccountModal(true);
                }}
              >
                <Text style={[styles.profileMenuText, styles.deleteMenuText]}>
                  Delete Account
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    marginBottom: 10,
  },
  userHeader: {
    backgroundColor: '#c09a7eff',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.5,
  },
  userProfilePic: {
    width: 50,
    height: 50,
    marginRight: 15,
    zIndex: 2,
  },
  userTextContainer: {
    flex: 1,
    zIndex: 2,
  },
  greetingText: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 2,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  // Profile Dropdown
  profileMenu: {
    position: 'absolute',
    top: 34,
    left: 0,
    backgroundColor: 'white',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    paddingVertical: 6,
    minWidth: 160,
    zIndex: 3000,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  profileMenuItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deleteMenuItem: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  profileMenuText: {
    fontSize: 16,
    color: '#111',
    fontWeight: '600',
  },
  deleteMenuText: {
    color: '#d32f2f',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2000,
  },
});
