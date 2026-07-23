import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, Image, ScrollView, Platform, StatusBar, Alert, Modal } from 'react-native';
import { WebView } from 'react-native-webview';
import { Text, TextInput } from '../components/GlobalComponents';
import Background from '../Background';
import { getCart, getTotal, getCount, subscribe as subscribeCart, inc, dec, clearCart, CartItem, getCartState, setCurrentOffers, getCurrentOffers } from '../cartStore';
import { offersApi, Offer, orderApi, Order, OnlineCheckoutInitResponse, shopApi, timeSlotApi, TimeSlot } from '../services/api';
import { fetchBoundary, isInsideOrNearbyBoundary, UserLocation } from '../Service/boundaryServices';
import { getUserLocation } from '../Service/locationServices';

interface PaymentMethod {
  id: string;
  name: string;
  icon: string;
  type: 'online' | 'cash';
  available?: boolean;
}

const paymentMethods: PaymentMethod[] = [
  { id: 'online', name: 'Online Payment', icon: '💳', type: 'online', available: false },
  { id: 'cash', name: 'Cash on Delivery', icon: '💵', type: 'cash', available: true },
];

const formatTime = (value: string) => value.slice(0, 5);

const formatSlotLabel = (slot: TimeSlot) => {
  const dateText = new Date(`${slot.date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${dateText} • ${formatTime(slot.start_time)} - ${formatTime(slot.end_time)}`;
};

interface Props {
  onBack: () => void;
  onProceed?: (order: Order) => void;
}

const buildRazorpayCheckoutHtml = (checkout: OnlineCheckoutInitResponse['checkout']) => `
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    <style>
      body { font-family: sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; background:#f6f8fb; }
      .box { text-align:center; padding:24px; }
    </style>
  </head>
  <body>
    <div class="box">
      <h3>Opening secure payment...</h3>
      <p>Please wait.</p>
    </div>
    <script>
      (function() {
        var options = ${JSON.stringify(checkout)};
        var paymentObject = new Razorpay(options);
        paymentObject.on('payment.failed', function (response) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'razorpay_payment_result',
              status: 'failed',
              message: response.error && response.error.description ? response.error.description : 'Payment failed.'
            }));
          }
        });
        paymentObject.open();
      })();
    </script>
  </body>
</html>
`;

const styles = StyleSheet.create({
  // Header Styles
  headerRow: { 
    height: 56, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 16, 
    marginTop: 28, 
    marginBottom: 0, 
    position: 'relative' 
  },
  backButton: { paddingHorizontal: 4, paddingVertical: 4, zIndex: 2 },
  backIcon: { fontSize: 24, fontWeight: '700', color: '#111' },
  titleCenter: { 
    position: 'absolute', 
    left: 0, 
    right: 0, 
    textAlign: 'center', 
    fontSize: 20, 
    fontWeight: '900', 
    color: '#111' 
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FF4444',
    borderRadius: 16,
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },

  // Empty Cart
  emptyCart: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyCartIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyCartText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111',
    marginBottom: 8,
  },
  emptyCartSubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },

  // Cart Items
  cartItemsContainer: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    margin: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cartItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: '#f0f0f0' 
  },
  cartItemImg: { 
    width: 60, 
    height: 60, 
    borderRadius: 12, 
    backgroundColor: '#f5f5f5' 
  },
  itemDetails: { 
    flex: 1, 
    marginLeft: 12 
  },
  itemName: { 
    fontWeight: '800', 
    color: '#111', 
    fontSize: 16, 
    marginBottom: 4 
  },
  itemShop: { 
    fontSize: 12, 
    color: '#666', 
    fontWeight: '600', 
    marginBottom: 2 
  },
  itemPrice: { 
    fontWeight: '700', 
    color: '#111', 
    fontSize: 15 
  },
  qtySection: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8 
  },
  qtyBtn: { 
    width: 28, 
    height: 28, 
    borderRadius: 14, 
    backgroundColor: '#e8f5e9', 
    alignItems: 'center', 
    justifyContent: 'center', 
    borderWidth: 1, 
    borderColor: '#c8e6c9' 
  },
  qtyBtnText: { 
    color: '#1b5e20', 
    fontSize: 16, 
    fontWeight: '900' 
  },
  qtyValue: { 
    minWidth: 20, 
    textAlign: 'center', 
    fontWeight: '800', 
    fontSize: 16, 
    color: '#111' 
  },

  // Promo Section
  promoSection: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    margin: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111',
    marginBottom: 16,
  },
  promoInputContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  promoInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    fontSize: 16,
  },
  applyButton: {
    backgroundColor: '#007bff',
    paddingHorizontal: 20,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  appliedDiscount: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d4edda',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#c3e6cb',
  },
  appliedDiscountIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  appliedDiscountInfo: {
    flex: 1,
  },
  appliedDiscountTitle: {
    fontWeight: '700',
    color: '#155724',
    fontSize: 14,
    marginBottom: 2,
  },
  appliedDiscountAmount: {
    fontWeight: '800',
    color: '#155724',
    fontSize: 16,
  },
  removeDiscountBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#c3e6cb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeDiscountText: {
    color: '#155724',
    fontSize: 16,
    fontWeight: '700',
  },
  viewAllOffersBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  viewAllOffersText: {
    color: '#007bff',
    fontWeight: '700',
    fontSize: 14,
  },
  discountsList: {
    marginTop: 12,
  },
  discountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  selectedDiscount: {
    borderColor: '#007bff',
    backgroundColor: '#e7f3ff',
  },
  disabledOffer: {
    opacity: 0.5,
    backgroundColor: '#f8f9fa',
  },
  discountIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  discountInfo: {
    flex: 1,
  },
  discountTitle: {
    fontWeight: '700',
    color: '#111',
    fontSize: 14,
    marginBottom: 2,
  },
  discountDescription: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  discountMinOrder: {
    fontSize: 11,
    color: '#999',
  },
  discountCode: {
    fontSize: 12,
    color: '#007bff',
    fontWeight: '700',
    backgroundColor: '#e7f3ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },

  // Payment Section
  paymentSection: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    margin: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  paymentMethodsList: {
    marginTop: 12,
  },
  paymentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  selectedPayment: {
    borderColor: '#007bff',
    backgroundColor: '#e7f3ff',
  },
  disabledPayment: {
    opacity: 0.5,
    backgroundColor: '#f8f9fa',
  },
  paymentIcon: {
    fontSize: 24,
    marginRight: 16,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentName: {
    fontWeight: '700',
    color: '#111',
    fontSize: 16,
    marginBottom: 2,
  },
  paymentDescription: {
    fontSize: 12,
    color: '#666',
  },
  selectedIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#007bff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedIndicatorText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },

  slotSection: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    margin: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  slotHint: {
    fontSize: 13,
    color: '#666',
    marginBottom: 12,
    lineHeight: 18,
  },
  slotList: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 4,
  },
  slotCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
    width: 172,
  },
  slotCardSelected: {
    borderColor: '#007bff',
    backgroundColor: '#e7f3ff',
  },
  slotTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
  },
  slotMeta: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  slotCapacity: {
    fontSize: 12,
    color: '#007bff',
    fontWeight: '700',
    marginTop: 6,
  },

  // Bill Details
  billDetails: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 16,
    margin: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  totalRow: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  billLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  billValue: {
    fontSize: 14,
    color: '#111',
    fontWeight: '700',
  },
  billValueDiscount: {
    fontSize: 14,
    color: '#28a745',
    fontWeight: '700',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111',
  },

  // Footer
  footer: {
    backgroundColor: 'rgba(255,255,255,0.98)',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  checkoutBtn: {
    backgroundColor: '#007bff',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  disabledCheckoutBtn: {
    backgroundColor: '#ccc',
  },
  checkoutText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  confirmationOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  confirmationCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 16,
  },
  confirmationTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#111',
  },
  confirmationSubtitle: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  confirmationSection: {
    gap: 4,
  },
  confirmationLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '600',
  },
  confirmationValue: {
    fontSize: 16,
    color: '#111',
    fontWeight: '700',
  },
  confirmationItems: {
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  confirmationItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  confirmationItemName: {
    flex: 1,
    fontSize: 14,
    color: '#111',
    fontWeight: '600',
  },
  confirmationItemPrice: {
    fontSize: 14,
    color: '#111',
    fontWeight: '700',
  },
  confirmationSummary: {
    backgroundColor: '#f8f9fa',
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  confirmationSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  confirmationTotal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#111',
  },
  confirmationActions: {
    flexDirection: 'row',
    gap: 12,
  },
  confirmationButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmationCancel: {
    backgroundColor: '#eef1f4',
  },
  confirmationConfirm: {
    backgroundColor: '#007bff',
  },
  confirmationCancelText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '700',
  },
  confirmationConfirmText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
});

export default function CartScreen({ onBack, onProceed = () => {} }: Props) {
  const [cart, setCart] = useState(getCart());
  const [cartCount, setCartCount] = useState(getCount());
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [shopOffers, setShopOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [selectedPayment, setSelectedPayment] = useState<'online' | 'cash' | null>(null);
  const [showDiscounts, setShowDiscounts] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);
  const [verifiedLocation, setVerifiedLocation] = useState<UserLocation | null>(null);
  const [locationVerificationMessage, setLocationVerificationMessage] = useState('');
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [timeSlotsLoading, setTimeSlotsLoading] = useState(false);
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<number | null>(null);
  const [requiresTimeSlotSelection, setRequiresTimeSlotSelection] = useState(false);
  const [isOnlinePaymentAvailable, setIsOnlinePaymentAvailable] = useState(false);
  const [onlineCheckout, setOnlineCheckout] = useState<OnlineCheckoutInitResponse | null>(null);
  const [onlineCheckoutVisible, setOnlineCheckoutVisible] = useState(false);
  
  const safeProceed = useMemo<((order: Order) => void)>(() => {
    return typeof onProceed === 'function' ? onProceed : () => {};
  }, [onProceed]);

  // Get current shop ID from cart
  const currentShopId = useMemo(() => {
    if (cart.length > 0) {
      return cart[0].shopId;
    }
    return null;
  }, [cart]);

  useEffect(() => {
    const unsub = subscribeCart(() => {
      setCart(getCart());
      setCartCount(getCount());
    });
    return unsub;
  }, []);

  // Update offers in cartStore when shop offers change
  useEffect(() => {
    setCurrentOffers(shopOffers);
  }, [shopOffers]);

  // Fetch offers for current shop
  useEffect(() => {
    const fetchShopOffers = async () => {
      if (!currentShopId) return;
      
      setOffersLoading(true);
      try {
        const response = await offersApi.getShopOffers(currentShopId);
        if (response.data) {
          setShopOffers(response.data.filter(offer => offer.is_active));
        }
      } catch (error) {
        console.error('Error fetching shop offers:', error);
        setShopOffers([]);
      } finally {
        setOffersLoading(false);
      }
    };

    fetchShopOffers();
  }, [currentShopId]);

  useEffect(() => {
    const fetchShopSlotRequirement = async () => {
      if (!currentShopId) {
        setRequiresTimeSlotSelection(false);
        return;
      }

      try {
        const response = await shopApi.getForCollege();
        const currentShop = response.data?.find(shop => shop.id === currentShopId);
        setRequiresTimeSlotSelection(Boolean(currentShop?.is_timeslot_ordering_enabled));
        setIsOnlinePaymentAvailable(Boolean(currentShop?.supports_online_payment));
        if (selectedPayment === 'online' && !currentShop?.supports_online_payment) {
          setSelectedPayment(null);
        }
      } catch (error) {
        console.error('Error fetching shop settings:', error);
        setRequiresTimeSlotSelection(false);
        setIsOnlinePaymentAvailable(false);
      }
    };

    fetchShopSlotRequirement();
  }, [currentShopId, selectedPayment]);

  const availablePaymentMethods: PaymentMethod[] = useMemo(() => ([
    { id: 'online', name: 'Online Payment', icon: '💳', type: 'online', available: isOnlinePaymentAvailable },
    { id: 'cash', name: 'Cash on Delivery', icon: '💵', type: 'cash', available: true },
  ]), [isOnlinePaymentAvailable]);

  const refreshTimeSlots = useCallback(async () => {
    if (!currentShopId) {
      setTimeSlots([]);
      setSelectedTimeSlotId(null);
      return;
    }

    setTimeSlotsLoading(true);
    try {
      const response = await timeSlotApi.getSlots(currentShopId, undefined, 5);
      if (response.data) {
        const activeSlots = response.data.filter(slot => slot.is_active && slot.is_available);
        setTimeSlots(activeSlots);
        setSelectedTimeSlotId(currentSelectedSlotId => (
          currentSelectedSlotId && !activeSlots.some(slot => slot.id === currentSelectedSlotId)
            ? null
            : currentSelectedSlotId
        ));
      } else {
        setTimeSlots([]);
        setSelectedTimeSlotId(null);
      }
    } catch (error) {
      console.error('Error fetching time slots:', error);
      setTimeSlots([]);
      setSelectedTimeSlotId(null);
    } finally {
      setTimeSlotsLoading(false);
    }
  }, [currentShopId]);

  useEffect(() => {
    refreshTimeSlots();
  }, [refreshTimeSlots, cartCount]);

  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }, [cart]);

  // Check if offer is applicable to current cart
  const isOfferApplicable = (offer: Offer): boolean => {
    if (!offer.min_order_amount) return true;
    return subtotal >= parseFloat(offer.min_order_amount);
  };

  const discountAmount = useMemo(() => {
    if (!selectedOffer) return 0;
    
    let discount = 0;
    if (selectedOffer.discount_type === 'percentage') {
      discount = (subtotal * parseFloat(selectedOffer.discount_value)) / 100;
    } else {
      discount = parseFloat(selectedOffer.discount_value || '0');
    }
    
    // Apply max discount limit if specified
    if (selectedOffer.max_discount_amount) {
      const maxDiscount = parseFloat(selectedOffer.max_discount_amount);
      discount = Math.min(discount, maxDiscount);
    }
    
    return discount;
  }, [selectedOffer, subtotal]);

  const deliveryFee = 0; // Free delivery

  const total = useMemo(() => {
    return Math.max(0, subtotal - discountAmount);
  }, [subtotal, discountAmount]);

  const selectedTimeSlot = useMemo(
    () => timeSlots.find(slot => slot.id === selectedTimeSlotId) ?? null,
    [selectedTimeSlotId, timeSlots]
  );

  const applyPromoCode = () => {
    const offer = shopOffers.find(o => o.title === promoCode.toUpperCase());
    if (offer && isOfferApplicable(offer)) {
      setSelectedOffer(offer);
      setPromoCode(offer.title);
    }
  };

  const removeDiscount = () => {
    setSelectedOffer(null);
    setPromoCode('');
  };

  const handleOrderNow = async () => {
    if (cart.length === 0) {
      Alert.alert('Error', 'Your cart is empty');
      return;
    }
    
    if (!selectedPayment) {
      Alert.alert('Error', 'Please select a payment method');
      return;
    }

    if (requiresTimeSlotSelection && !selectedTimeSlotId) {
      Alert.alert('Select time slot', 'This shop requires a time slot selection before ordering.');
      return;
    }

    try {
      setIsCheckingLocation(true);

      const college = await fetchBoundary();
      const hasConfiguredBoundary =
        (college.boundary_points?.length || 0) >= 3 ||
        (typeof college.latitude === 'number' && typeof college.longitude === 'number');

      if (!hasConfiguredBoundary) {
        setVerifiedLocation(null);
        setLocationVerificationMessage('College boundary is not configured yet.');
        setShowConfirmation(true);
        return;
      }

      const location = await getUserLocation();
      const isAllowed = isInsideOrNearbyBoundary(location, college);

      if (!isAllowed) {
        Alert.alert(
          'Outside college area',
          'You must be inside or near the college boundary to place an order.',
        );
        return;
      }

      setVerifiedLocation(location);
      setLocationVerificationMessage('Location verified inside or near the college boundary.');
      setShowConfirmation(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to verify your location.';
      Alert.alert('Location verification failed', message);
    } finally {
      setIsCheckingLocation(false);
    }
  };

  const handlePlaceOrder = async () => {
    try {
      setIsPlacingOrder(true);
      
      if (!currentShopId) {
        Alert.alert('Error', 'Shop information not available');
        return;
      }

      const orderPayload = {
        shop_id: currentShopId,
        time_slot_id: selectedTimeSlotId ?? undefined,
        items: cart.map(item => ({
          menu_item_id: item.itemId,
          quantity: item.qty
        })),
        discount_amount: Number(discountAmount.toFixed(2)),
        latitude: verifiedLocation?.latitude,
        longitude: verifiedLocation?.longitude,
      };

      if (selectedPayment === 'online') {
        const response = await orderApi.initOnlinePayment(orderPayload);
        if (response.error) {
          Alert.alert('Error', response.error);
          return;
        }

        if (response.data) {
          setOnlineCheckout(response.data);
          setOnlineCheckoutVisible(true);
          setShowConfirmation(false);
        }
        return;
      }

      const response = await orderApi.place({
        ...orderPayload,
        payment_method: 'cash',
      });
      if (response.error) {
        Alert.alert('Error', response.error);
        return;
      }

      if (response.data) {
        await refreshTimeSlots();
        clearCart();
        setVerifiedLocation(null);
        setLocationVerificationMessage('');
        setShowConfirmation(false);
        safeProceed(response.data);
      }
    } catch (error) {
      console.error('Error placing order:', error);
      Alert.alert('Error', 'Failed to place order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const handleOnlineCheckoutMessage = (rawMessage: string) => {
    try {
      const payload = JSON.parse(rawMessage);
      if (payload.type !== 'razorpay_payment_result') {
        return;
      }

      setOnlineCheckoutVisible(false);

      if (payload.status === 'success' && onlineCheckout?.order) {
        const paidOrder: Order = {
          ...onlineCheckout.order,
          is_paid: true,
          payment_status: 'paid',
        };
        refreshTimeSlots();
        clearCart();
        setVerifiedLocation(null);
        setLocationVerificationMessage('');
        setOnlineCheckout(null);
        safeProceed(paidOrder);
        return;
      }

      setOnlineCheckout(null);
      Alert.alert('Payment not completed', payload.message || 'Please try again.');
    } catch (error) {
      console.error('Failed to parse Razorpay callback message:', error);
      setOnlineCheckoutVisible(false);
      setOnlineCheckout(null);
      Alert.alert('Payment error', 'Unable to confirm the payment result.');
    }
  };

  const renderOfferItem = (offer: Offer) => {
    const isApplicable = isOfferApplicable(offer);
    const isSelected = selectedOffer?.id === offer.id;
    
    return (
      <TouchableOpacity
        key={offer.id}
        style={[
          styles.discountItem,
          isSelected && styles.selectedDiscount,
          !isApplicable && styles.disabledOffer
        ]}
        onPress={() => {
          if (isApplicable) {
            setSelectedOffer(offer);
            setPromoCode(offer.title);
            setShowDiscounts(false);
          }
        }}
        disabled={!isApplicable}
      >
        <Text style={styles.discountIcon}>🎉</Text>
        <View style={styles.discountInfo}>
          <Text style={styles.discountTitle}>{offer.title}</Text>
          <Text style={styles.discountDescription}>
            {offer.discount_type === 'percentage' 
              ? `${offer.discount_value}% off` 
              : `₹${offer.discount_value} off`
            }
          </Text>
          {offer.min_order_amount && (
            <Text style={styles.discountMinOrder}>
              Min order ₹{offer.min_order_amount}
            </Text>
          )}
        </View>
        <Text style={styles.discountCode}>{offer.title}</Text>
      </TouchableOpacity>
    );
  };

  const renderCartItem = (item: CartItem) => (
    <View key={`${item.shopName}-${item.itemId}`} style={styles.cartItem}>
      <Image source={{ uri: item.imageUri || 'https://via.placeholder.com/52' }} style={styles.cartItemImg} />
      <View style={styles.itemDetails}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemShop}>{item.shopName}</Text>
        <Text style={styles.itemPrice}>₹{item.price}</Text>
      </View>
      <View style={styles.qtySection}>
        <TouchableOpacity onPress={() => dec(item.itemId, item.shopName)} style={styles.qtyBtn}>
          <Text style={styles.qtyBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.qtyValue}>{item.qty}</Text>
        <TouchableOpacity onPress={() => inc(item.itemId, item.shopName)} style={styles.qtyBtn}>
          <Text style={styles.qtyBtnText}>＋</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderPaymentMethod = (method: PaymentMethod) => (
    <TouchableOpacity
      key={method.id}
      style={[
        styles.paymentItem,
        selectedPayment === method.type && styles.selectedPayment,
        !method.available && styles.disabledPayment
      ]}
      onPress={() => method.available && setSelectedPayment(method.type)}
      disabled={!method.available}
    >
      <Text style={styles.paymentIcon}>{method.icon}</Text>
      <Text style={styles.paymentName}>{method.name}</Text>
      {selectedPayment === method.type && (
        <View style={styles.selectedIndicator}>
          <Text style={styles.selectedIndicatorText}>✓</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <Background>
      {/* Header */}
      <View style={{ paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 16) + 12 : 16 }}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.titleCenter} pointerEvents="none">Cart ({cartCount})</Text>
          <TouchableOpacity onPress={clearCart} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {cart.length === 0 ? (
          <View style={styles.emptyCart}>
            <Text style={styles.emptyCartIcon}>🛒</Text>
            <Text style={styles.emptyCartText}>Your cart is empty</Text>
            <Text style={styles.emptyCartSubtext}>Add items from your favorite shops</Text>
          </View>
        ) : (
          <>
            {/* Cart Items */}
            <View style={styles.cartItemsContainer}>
              {cart.map(renderCartItem)}
            </View>

            {/* Promo Code Section */}
            <View style={styles.promoSection}>
              <Text style={styles.sectionTitle}>🎉 Offers & Promos</Text>
              <View style={styles.promoInputContainer}>
                <TextInput
                  style={styles.promoInput}
                  placeholder="Enter promo code"
                  placeholderTextColor="#999"
                  value={promoCode}
                  onChangeText={setPromoCode}
                />
                <TouchableOpacity style={styles.applyButton} onPress={applyPromoCode}>
                  <Text style={styles.applyButtonText}>Apply</Text>
                </TouchableOpacity>
              </View>
              
              {selectedOffer && (
                <View style={styles.appliedDiscount}>
                  <Text style={styles.appliedDiscountIcon}>🎉</Text>
                  <View style={styles.appliedDiscountInfo}>
                    <Text style={styles.appliedDiscountTitle}>{selectedOffer.title}</Text>
                    <Text style={styles.appliedDiscountAmount}>-₹{discountAmount.toFixed(2)}</Text>
                  </View>
                  <TouchableOpacity onPress={removeDiscount} style={styles.removeDiscountBtn}>
                    <Text style={styles.removeDiscountText}>×</Text>
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity 
                style={styles.viewAllOffersBtn} 
                onPress={() => setShowDiscounts(!showDiscounts)}
              >
                <Text style={styles.viewAllOffersText}>View All Offers →</Text>
              </TouchableOpacity>

              {showDiscounts && (
                <View style={styles.discountsList}>
                  {offersLoading ? (
                    <View style={{ padding: 20, alignItems: 'center' }}>
                      <Text style={{ color: '#666' }}>Loading offers...</Text>
                    </View>
                  ) : shopOffers.length > 0 ? (
                    shopOffers.map(renderOfferItem)
                  ) : (
                    <View style={{ padding: 20, alignItems: 'center' }}>
                      <Text style={{ color: '#666' }}>No offers available for this shop</Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Time Slot Section */}
            <View style={styles.slotSection}>
              <Text style={styles.sectionTitle}>Time Slot</Text>
              <Text style={styles.slotHint}>
                {requiresTimeSlotSelection
                  ? 'Select one of the available time slots below to place your order.'
                  : 'Only active slots with remaining capacity are shown. If this shop does not require slots, you can order normally.'}
              </Text>

              {timeSlotsLoading ? (
                <Text style={{ color: '#666' }}>Loading time slots...</Text>
              ) : timeSlots.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotList}>
                  {timeSlots.map(slot => (
                    <TouchableOpacity
                      key={slot.id}
                      style={[styles.slotCard, selectedTimeSlotId === slot.id && styles.slotCardSelected]}
                      onPress={() => setSelectedTimeSlotId(slot.id)}
                    >
                      <Text style={styles.slotTitle}>{formatSlotLabel(slot)}</Text>
                      <Text style={styles.slotMeta}>
                        Spots left {slot.spots_left} • Capacity {slot.capacity}
                      </Text>
                      <Text style={styles.slotCapacity}>Booked {slot.booked_count}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <Text style={{ color: '#666' }}>
                  {requiresTimeSlotSelection
                    ? 'No active time slots are available right now. Please try again later.'
                    : 'This shop is currently accepting flexible orders without scheduled time slots.'}
                </Text>
              )}
            </View>

            {/* Payment Method Section */}
            <View style={styles.paymentSection}>
              <Text style={styles.sectionTitle}>💳 Payment Method</Text>
              <View style={styles.paymentMethodsList}>
                {availablePaymentMethods.map(renderPaymentMethod)}
              </View>
            </View>

            {/* Bill Details */}
            <View style={styles.billDetails}>
              <Text style={styles.sectionTitle}>🧾 Bill Details</Text>
              
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Subtotal</Text>
                <Text style={styles.billValue}>₹{subtotal.toFixed(2)}</Text>
              </View>
              
              {selectedOffer && (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Discount ({selectedOffer.title})</Text>
                  <Text style={[styles.billValue, styles.billValueDiscount]}>
                    -₹{discountAmount.toFixed(2)}
                  </Text>
                </View>
              )}
              
              <View style={[styles.billRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>₹{total.toFixed(2)}</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Footer */}
      {cart.length > 0 && (
        <View style={styles.footer}>
          <TouchableOpacity 
            style={[
              styles.checkoutBtn,
              (!selectedPayment || isCheckingLocation || (requiresTimeSlotSelection && !selectedTimeSlotId)) && styles.disabledCheckoutBtn
            ]} 
            onPress={handleOrderNow}
            disabled={!selectedPayment || isCheckingLocation || (requiresTimeSlotSelection && !selectedTimeSlotId)}
          >
            <Text style={styles.checkoutText}>
              {isCheckingLocation
                ? 'Checking Location...'
                : requiresTimeSlotSelection && !selectedTimeSlotId
                  ? 'Select Time Slot'
                : selectedPayment
                  ? 'Order Now'
                  : 'Select Payment Method'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={showConfirmation}
        transparent
        animationType="slide"
        onRequestClose={() => setShowConfirmation(false)}
      >
        <View style={styles.confirmationOverlay}>
          <View style={styles.confirmationCard}>
            <Text style={styles.confirmationTitle}>{selectedPayment === 'online' ? 'Confirm Online Order' : 'Confirm Cash Order'}</Text>
            <Text style={styles.confirmationSubtitle}>
              Review the order details below before continuing.
            </Text>

            <View style={styles.confirmationSection}>
              <Text style={styles.confirmationLabel}>Shop</Text>
              <Text style={styles.confirmationValue}>{cart[0]?.shopName ?? 'Shop'}</Text>
            </View>

            <View style={styles.confirmationItems}>
              {cart.map(item => (
                <View key={`${item.shopName}-${item.itemId}`} style={styles.confirmationItemRow}>
                  <Text style={styles.confirmationItemName}>{item.name} x {item.qty}</Text>
                  <Text style={styles.confirmationItemPrice}>Rs {(item.price * item.qty).toFixed(2)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.confirmationSummary}>
              <View style={styles.confirmationSummaryRow}>
                <Text style={styles.confirmationLabel}>Payment mode</Text>
                <Text style={styles.confirmationValue}>{selectedPayment === 'online' ? 'Online Payment' : 'Cash on Delivery'}</Text>
              </View>
              <View style={styles.confirmationSummaryRow}>
                <Text style={styles.confirmationLabel}>Cancelable while</Text>
                <Text style={styles.confirmationValue}>Pending</Text>
              </View>
              <View style={styles.confirmationSummaryRow}>
                <Text style={styles.confirmationLabel}>Location</Text>
                <Text style={styles.confirmationValue}>{locationVerificationMessage || 'Not required'}</Text>
              </View>
              <View style={styles.confirmationSummaryRow}>
                <Text style={styles.confirmationLabel}>Time slot</Text>
                <Text style={styles.confirmationValue}>
                  {selectedTimeSlot ? formatSlotLabel(selectedTimeSlot) : 'Not selected'}
                </Text>
              </View>
              <View style={styles.confirmationSummaryRow}>
                <Text style={styles.confirmationLabel}>Total</Text>
                <Text style={styles.confirmationTotal}>Rs {total.toFixed(2)}</Text>
              </View>
            </View>

            <View style={styles.confirmationActions}>
              <TouchableOpacity
                style={[styles.confirmationButton, styles.confirmationCancel]}
                onPress={() => setShowConfirmation(false)}
                disabled={isPlacingOrder}
              >
                <Text style={styles.confirmationCancelText}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmationButton, styles.confirmationConfirm, isPlacingOrder && styles.disabledCheckoutBtn]}
                onPress={handlePlaceOrder}
                disabled={isPlacingOrder}
              >
                <Text style={styles.confirmationConfirmText}>
                  {isPlacingOrder ? 'Processing...' : selectedPayment === 'online' ? 'Continue to Payment' : 'Place Order'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={onlineCheckoutVisible}
        animationType="slide"
        onRequestClose={() => {
          setOnlineCheckoutVisible(false);
          setOnlineCheckout(null);
        }}
      >
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              onPress={() => {
                setOnlineCheckoutVisible(false);
                setOnlineCheckout(null);
              }}
              style={styles.backButton}
            >
              <Text style={styles.backIcon}>←</Text>
            </TouchableOpacity>
            <Text style={styles.titleCenter}>Online Payment</Text>
            <View style={{ width: 56 }} />
          </View>

          {onlineCheckout ? (
            <WebView
              source={{ html: buildRazorpayCheckoutHtml(onlineCheckout.checkout) }}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled
              onMessage={(event) => handleOnlineCheckoutMessage(event.nativeEvent.data)}
            />
          ) : null}
        </View>
      </Modal>
    </Background>
  );
}

