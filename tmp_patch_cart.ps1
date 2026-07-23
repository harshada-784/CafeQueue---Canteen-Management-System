$path = 'D:\Batul\cafe-new\canteen\frontend\MyApp\frontend\Customer\CartScreen.tsx'
$content = Get-Content -Path $path -Raw
$content = $content.Replace("import { View, StyleSheet, TouchableOpacity, Image, ScrollView, Platform, StatusBar, Alert, Modal } from 'react-native';", "import { View, StyleSheet, TouchableOpacity, Image, ScrollView, Platform, StatusBar, Alert, Modal } from 'react-native';`r`nimport { WebView } from 'react-native-webview';")
$content = $content.Replace("import { offersApi, Offer, orderApi, Order, shopApi, timeSlotApi, TimeSlot } from '../services/api';", "import { offersApi, Offer, orderApi, Order, OnlineCheckoutInitResponse, shopApi, timeSlotApi, TimeSlot } from '../services/api';")
$anchor = "interface Props {`r`n  onBack: () => void;`r`n  onProceed?: (order: Order) => void;`r`n}`r`n"
$insert = @"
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
"@
$content = $content.Replace($anchor, $insert)
$content = $content.Replace("  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<number | null>(null);`r`n  const [requiresTimeSlotSelection, setRequiresTimeSlotSelection] = useState(false);", "  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<number | null>(null);`r`n  const [requiresTimeSlotSelection, setRequiresTimeSlotSelection] = useState(false);`r`n  const [isOnlinePaymentAvailable, setIsOnlinePaymentAvailable] = useState(false);`r`n  const [onlineCheckout, setOnlineCheckout] = useState<OnlineCheckoutInitResponse | null>(null);`r`n  const [onlineCheckoutVisible, setOnlineCheckoutVisible] = useState(false);")
$oldEffect = @"
      try {
        const response = await shopApi.getForCollege();
        const currentShop = response.data?.find(shop => shop.id === currentShopId);
        setRequiresTimeSlotSelection(Boolean(currentShop?.is_timeslot_ordering_enabled));
      } catch (error) {
        console.error('Error fetching shop settings:', error);
        setRequiresTimeSlotSelection(false);
      }
    };

    fetchShopSlotRequirement();
  }, [currentShopId]);
"@
$newEffect = @"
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
"@
$content = $content.Replace($oldEffect, $newEffect)
$oldHandle = @"
  const handlePlaceOrder = async () => {
    try {
      setIsPlacingOrder(true);
      
      if (!currentShopId) {
        Alert.alert('Error', 'Shop information not available');
        return;
      }

      const orderData = {
        shop_id: currentShopId,
        time_slot_id: selectedTimeSlotId ?? undefined,
        items: cart.map(item => ({
          menu_item_id: item.itemId,
          quantity: item.qty
        })),
        payment_method: selectedPayment as 'online' | 'cash',
        discount_amount: Number(discountAmount.toFixed(2)),
        latitude: verifiedLocation?.latitude,
        longitude: verifiedLocation?.longitude,
      };

      const response = await orderApi.place(orderData);
      if (response.error) {
        Alert.alert('Error', response.error);
        return;
      }

      if (response.data) {
        // Clear cart after successful order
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
"@
$newHandle = @"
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
"@
$content = $content.Replace($oldHandle, $newHandle)
$content = $content.Replace("{paymentMethods.map(renderPaymentMethod)}", "{availablePaymentMethods.map(renderPaymentMethod)}")
$content = $content.Replace("<Text style={styles.confirmationTitle}>Confirm COD Order</Text>", "<Text style={styles.confirmationTitle}>{selectedPayment === 'online' ? 'Confirm Online Order' : 'Confirm Cash Order'}</Text>")
$content = $content.Replace("Review the order details below. The order will be created with status pending.", "Review the order details below before continuing.")
$content = $content.Replace("<Text style={styles.confirmationValue}>Cash on Delivery</Text>", "<Text style={styles.confirmationValue}>{selectedPayment === 'online' ? 'Online Payment' : 'Cash on Delivery'}</Text>")
$content = $content.Replace("{isPlacingOrder ? 'Placing...' : 'Place Order'}", "{isPlacingOrder ? 'Processing...' : selectedPayment === 'online' ? 'Continue to Payment' : 'Place Order'}")
$modalInsertAnchor = "      </Modal>`r`n    </Background>"
$modalInsert = @"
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
"@
$content = $content.Replace($modalInsertAnchor, $modalInsert)
Set-Content -Path $path -Value $content
