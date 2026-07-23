import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Image, Alert, ScrollView } from 'react-native';
import { Text } from '../components/GlobalComponents';
import Background from '../Background';
import Login from '../Login';
import DeleteAccountModal from '../components/DeleteAccountModal';
import ShopCard from '../Shops/ShopCard';
import CollegeProfile from './CollegeProfile';
import CollegeRadiusBoundary from './CollegeRadiusBoundary';
import ShopManagement from './ShopManagement';
import Analytics from './Analytics';
import EnhancedAnalytics from './EnhancedAnalytics';
import FloatingHeader from './FloatingHeader';
import { BoundaryPoint, collegeApi, shopApi } from '../services/api';
import { styles } from '../../css style/CollegeAdminOfficeHP.styles';

interface Props {
  userName?: string;
  collegeName?: string;
}

interface Shop {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  shopId: string;
  isActive: boolean;
  establishedDate: string;
  category: string;
}

interface CollegeProfile {
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  website: string;
  establishedYear: string;
  totalStudents: string;
}

function CollegeAdminOfficeHP({ userName = 'Admin', collegeName = 'College' }: Props) {
  console.log('🔍 DEBUG: CollegeAdminOfficeHP component MOUNTED! This is the COLLEGE ADMIN component!');
  console.log('🔍 DEBUG: Props received:', { userName, collegeName });
  console.log('🔍 DEBUG: Current time:', new Date().toISOString());
  
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [logout, setLogout] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [currentView, setCurrentView] = useState<'profile' | 'boundary' | 'shops' | 'analytics' | 'shopCard'>('shops'); // Changed to 'shops'
  const [analyticsMode, setAnalyticsMode] = useState<'standard' | 'enhanced'>('standard');
  const [loading, setLoading] = useState(false);
  const [boundaryLoading, setBoundaryLoading] = useState(false);

  // State management
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [collegeProfile, setCollegeProfile] = useState<CollegeProfile>({
    name: collegeName,
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    website: '',
    establishedYear: '',
    totalStudents: '',
  });
  const [boundaryCenter, setBoundaryCenter] = useState<BoundaryPoint | null>(null);
  const [allowedRadiusMeters, setAllowedRadiusMeters] = useState(300);

  // Fetch shops from backend
  useEffect(() => {
    console.log('🔍 DEBUG: useEffect TRIGGERED! This should call the API!');
    console.log('🔍 DEBUG: currentView:', currentView);
    console.log('🔍 DEBUG: shops length:', shops.length);
    console.log('🔍 DEBUG: loading:', loading);
    
    // Test API service first
    console.log('🔍 DEBUG: Testing shopApi service...');
    console.log('🔍 DEBUG: shopApi object:', shopApi);
    console.log('🔍 DEBUG: shopApi.getForAdmin function:', shopApi.getForAdmin);
    
    // Direct API test
    const testApiCall = async () => {
      console.log('🔍 DEBUG: Making direct API test call...');
      try {
        const response = await shopApi.getForAdmin();
        console.log('🔍 DEBUG: Direct API test response:', response);
        console.log('🔍 DEBUG: Direct API test response.data:', response.data);
        console.log('🔍 DEBUG: Direct API test success!');
      } catch (error) {
        console.error('🔍 DEBUG: Direct API test failed:', error);
      }
    };
    
    const fetchShops = async () => {
      console.log('🔍 DEBUG: Starting fetchShops...');
      setLoading(true);
      try {
        console.log('🔍 DEBUG: Calling shopApi.getForAdmin()...');
        const response = await shopApi.getForAdmin();
        console.log('🔍 DEBUG: API response received:', response);
        console.log('🔍 DEBUG: Response type:', typeof response);
        console.log('🔍 DEBUG: Response.data:', response.data);
        
        if (response.data) {
          console.log('🔍 DEBUG: Fetched shops from backend:', response.data);
          console.log('🔍 DEBUG: Number of shops:', response.data.length);
          
          // Transform backend shop data to frontend format
          const transformedShops = response.data.map((shop: any) => {
            console.log('🔍 DEBUG: Transforming shop:', shop);
            return {
              id: shop.id.toString(),
              name: shop.name,
              ownerName: shop.owner_display_name || 'Unknown',
              phone: shop.owner_phone || '',
              email: '',
              address: shop.description || '',
              shopId: shop.code,
              isActive: shop.is_active,
              establishedDate: new Date(shop.created_at).toLocaleDateString(),
              category: 'Canteen',
            };
          });
          console.log('🔍 DEBUG: Transformed shops:', transformedShops);
          setShops(transformedShops);
        } else {
          console.log('🔍 DEBUG: No data in response');
          console.log('🔍 DEBUG: Response structure:', JSON.stringify(response, null, 2));
        }
      } catch (error) {
        console.error('🔍 DEBUG: Error fetching shops:', error);
        console.error('🔍 DEBUG: Error details:', JSON.stringify(error, null, 2));
        Alert.alert('Error', 'Failed to fetch shops from server');
      } finally {
        setLoading(false);
      }
    };

    // Run both tests
    testApiCall();
    fetchShops();
  }, []);

  useEffect(() => {
    const fetchCollegeBoundary = async () => {
      setBoundaryLoading(true);
      try {
        const response = await collegeApi.getMyCollege();
        if (response.data) {
          if (typeof response.data.latitude === 'number' && typeof response.data.longitude === 'number') {
            setBoundaryCenter({
              latitude: response.data.latitude,
              longitude: response.data.longitude,
            });
          } else {
            setBoundaryCenter(null);
          }
          setAllowedRadiusMeters(response.data.allowed_radius_meters || 300);
          setCollegeProfile(prev => ({
            ...prev,
            name: response.data?.name || prev.name,
          }));
        }
      } catch (error) {
        console.error('Error fetching college boundary:', error);
      } finally {
        setBoundaryLoading(false);
      }
    };

    fetchCollegeBoundary();
  }, []);

  const handleAccountDeleted = () => {
    setShowDeleteAccountModal(false);
    setLogout(true);
  };

  // Shop management functions
  const handleAddShop = (shopData: Omit<Shop, 'id' | 'shopId'>) => {
    const shopId = `SBVCOE${Math.floor(1000 + Math.random() * 9000)}`;
    const newShop: Shop = {
      ...shopData,
      id: Date.now().toString(),
      shopId,
    };
    setShops(prev => [...prev, newShop]);
    Alert.alert('Success', 'Shop added successfully');
  };

  const handleEditShop = (updatedShop: Shop) => {
    setShops(prev => prev.map(shop => 
      shop.id === updatedShop.id ? updatedShop : shop
    ));
    Alert.alert('Success', 'Shop updated successfully');
  };

  const handleDeleteShop = (shopId: string) => {
    Alert.alert(
      'Delete Shop',
      'Are you sure you want to delete this shop?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setShops(prev => prev.filter(shop => shop.id !== shopId));
            Alert.alert('Success', 'Shop deleted successfully');
          },
        },
      ]
    );
  };

  const handleToggleShopStatus = (shopId: string) => {
    setShops(prev => prev.map(shop => 
      shop.id === shopId ? { ...shop, isActive: !shop.isActive } : shop
    ));
  };

  const handleSaveProfile = (profile: CollegeProfile) => {
    setCollegeProfile(profile);
    Alert.alert('Success', 'College profile updated successfully');
  };

  const handleSaveBoundary = async ({
    center,
    radiusMeters,
  }: {
    center: BoundaryPoint;
    radiusMeters: number;
  }) => {
    try {
      setBoundaryLoading(true);
      const response = await collegeApi.update({
        latitude: center.latitude,
        longitude: center.longitude,
        allowed_radius_meters: radiusMeters,
        boundary_points: [],
      });

      if (response.error) {
        Alert.alert('Error', response.error);
        return;
      }

      setBoundaryCenter(center);
      setAllowedRadiusMeters(response.data?.allowed_radius_meters || radiusMeters);
      Alert.alert('Success', 'College location radius saved successfully');
    } catch (error) {
      console.error('Error saving boundary:', error);
      Alert.alert('Error', 'Failed to save boundary');
    } finally {
      setBoundaryLoading(false);
    }
  };

  const generateShopCard = (shop: Shop) => {
    setSelectedShop(shop);
    setCurrentView('shopCard');
  };

  const handleLogout = () => {
    setLogout(true);
    setShowProfileMenu(false);
  };

  const handleCloseProfileMenu = () => {
    setShowProfileMenu(false);
  };

  if (logout) return <Login />;

  // Shop Card View
  if (currentView === 'shopCard' && selectedShop) {
    return (
      <Background>
        <FloatingHeader
          userName={userName}
          collegeName={collegeName}
          activeTab="profileMenu"
          onProfilePress={() => setCurrentView('profile')}
          onBoundaryPress={() => setCurrentView('boundary')}
          onShopPress={() => setCurrentView('shops')}
          onAnalyticsPress={() => {
            setAnalyticsMode('standard');
            setCurrentView('analytics');
          }}
          onProfilePicPress={() => setShowProfileMenu(!showProfileMenu)}
          showProfileMenu={showProfileMenu}
          onLogout={handleLogout}
          onDeleteAccount={() => setShowDeleteAccountModal(true)}
          onCloseProfileMenu={handleCloseProfileMenu}
        />
        <View style={styles.pageContent}>
          <ScrollView style={styles.scrollableContent} showsVerticalScrollIndicator={false}>
            <ShopCard
              onBack={() => setCurrentView('profile')}
              userName={selectedShop.ownerName}
              shopId={selectedShop.shopId}
            />
          </ScrollView>
        </View>
      </Background>
    );
  }

  return (
    <Background>
      <FloatingHeader
        userName={userName}
        collegeName={collegeName}
        activeTab={currentView === 'shopCard' ? 'profileMenu' : currentView}
        onProfilePress={() => setCurrentView('profile')}
        onBoundaryPress={() => setCurrentView('boundary')}
        onShopPress={() => setCurrentView('shops')}
        onAnalyticsPress={() => {
          setAnalyticsMode('standard');
          setCurrentView('analytics');
        }}
        onProfilePicPress={() => setShowProfileMenu(!showProfileMenu)}
        showProfileMenu={showProfileMenu}
        onLogout={handleLogout}
        onDeleteAccount={() => setShowDeleteAccountModal(true)}
        onCloseProfileMenu={handleCloseProfileMenu}
      />

      <View style={styles.pageContent}>
          <ScrollView style={styles.scrollableContent} showsVerticalScrollIndicator={false}>
            {/* College Profile View */}
            {currentView === 'profile' && (
              <CollegeProfile
                profile={collegeProfile}
                onSave={handleSaveProfile}
                onBack={() => setCurrentView('profile')}
              />
            )}

            {/* Geolocation Boundary View */}
            {currentView === 'boundary' && (
              <CollegeRadiusBoundary
                onSave={handleSaveBoundary}
                initialCenter={boundaryCenter}
                initialRadiusMeters={allowedRadiusMeters}
              />
            )}

            {/* Shop Management View */}
            {currentView === 'shops' && (
              <>
                {console.log('🔍 DEBUG: Rendering ShopManagement component with shops:', shops)}
                {console.log('🔍 DEBUG: Number of shops to display:', shops.length)}
                {console.log('🔍 DEBUG: Loading state:', loading)}
                <ShopManagement
                  shops={shops}
                  onBack={() => setCurrentView('profile')}
                  onAddShop={handleAddShop}
                  onEditShop={handleEditShop}
                  onDeleteShop={handleDeleteShop}
                  onToggleShopStatus={handleToggleShopStatus}
                />
              </>
            )}

            {/* Analytics View */}
            {currentView === 'analytics' && (
              <>
                <View
                  style={{
                    flexDirection: 'row',
                    gap: 10,
                    marginBottom: 18,
                    marginTop: 6,
                    padding: 6,
                    borderRadius: 16,
                    backgroundColor: 'rgba(255,255,255,0.94)',
                    borderWidth: 1,
                    borderColor: '#e3d4c8',
                    shadowColor: '#000',
                    shadowOpacity: 0.06,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 2,
                  }}
                >
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 12,
                      backgroundColor: analyticsMode === 'standard' ? '#c09a7e' : '#ffffff',
                      borderWidth: 1,
                      borderColor: analyticsMode === 'standard' ? '#c09a7e' : '#eadfd6',
                      alignItems: 'center',
                    }}
                    onPress={() => setAnalyticsMode('standard')}
                  >
                    <Text style={{ color: analyticsMode === 'standard' ? '#ffffff' : '#5D4037', fontWeight: '700' }}>
                      Analytics
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 12,
                      backgroundColor: analyticsMode === 'enhanced' ? '#c09a7e' : '#ffffff',
                      borderWidth: 1,
                      borderColor: analyticsMode === 'enhanced' ? '#c09a7e' : '#eadfd6',
                      alignItems: 'center',
                    }}
                    onPress={() => setAnalyticsMode('enhanced')}
                  >
                    <Text style={{ color: analyticsMode === 'enhanced' ? '#ffffff' : '#5D4037', fontWeight: '700' }}>
                      Enhanced
                    </Text>
                  </TouchableOpacity>
                </View>

                {analyticsMode === 'standard' ? (
                  <Analytics onBack={() => setCurrentView('profile')} />
                ) : (
                  <EnhancedAnalytics onBack={() => setCurrentView('profile')} />
                )}
              </>
            )}
          </ScrollView>
        </View>

        {/* Delete Account Modal */}
        <DeleteAccountModal
          visible={showDeleteAccountModal}
          userName={userName}
          userType="College Admin"
          onClose={() => setShowDeleteAccountModal(false)}
          onSuccess={handleAccountDeleted}
        />
    </Background>
  );
}

export default CollegeAdminOfficeHP;
