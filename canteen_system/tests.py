from datetime import time
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase, APIRequestFactory, force_authenticate

from .models import College, OneTimePassword, Order, Shop, TimeSlot
from .payments import normalize_razorpay_phone
from .views import (
    GuestSendOTPView,
    GuestVerifyOTPView,
    LoginView,
    OnlineOrderInitView,
    OwnerOrdersView,
    OwnerOrderDetailView,
    RazorpayCallbackView,
    StudentOrdersView,
    TimeSlotsView,
)


User = get_user_model()


class TimeSlotOrderingTests(APITestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.college = College.objects.create(name='Test College')
        self.student = User.objects.create_user(
            username='student1',
            name='Student One',
            password='secret123',
            role=User.ROLE_STUDENT,
            college=self.college,
        )
        self.owner = User.objects.create_user(
            username='owner1',
            name='Owner One',
            password='secret123',
            role=User.ROLE_OWNER,
            college=self.college,
        )
        self.shop = Shop.objects.create(
            name='Cafe Test',
            owner=self.owner,
            college=self.college,
            is_active=True,
            is_holiday_mode=False,
            opens_at=time(0, 0),
            closes_at=time(23, 59),
            slot_duration_minutes=30,
            slot_capacity=4,
        )

    def test_student_sees_next_available_active_slots_only(self):
        request = self.factory.get('/api/v1/time-slots/', {'shop_id': self.shop.id, 'limit': 10})
        force_authenticate(request, user=self.student)
        response = TimeSlotsView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(len(response.data), 0)
        self.assertLessEqual(len(response.data), 10)
        self.assertTrue(all(slot['is_active'] for slot in response.data))
        self.assertTrue(all(slot['is_available'] for slot in response.data))

        first_slot = TimeSlot.objects.get(id=response.data[0]['id'])
        first_slot.is_active = False
        first_slot.save(update_fields=['is_active'])

        request = self.factory.get('/api/v1/time-slots/', {'shop_id': self.shop.id, 'limit': 10})
        force_authenticate(request, user=self.student)
        response = TimeSlotsView.as_view()(request)
        returned_ids = [slot['id'] for slot in response.data]

        self.assertNotIn(first_slot.id, returned_ids)

    def test_student_can_place_order_with_optional_time_slot(self):
        request = self.factory.get('/api/v1/time-slots/', {'shop_id': self.shop.id, 'limit': 1})
        force_authenticate(request, user=self.student)
        slot_response = TimeSlotsView.as_view()(request)
        slot_id = slot_response.data[0]['id']
        slot = TimeSlot.objects.get(id=slot_id)
        self.assertEqual(slot.spots_left, slot.capacity)

        menu_item = self.shop.menu_items.create(
            name='Tea',
            price='20.00',
            dietary_info='veg',
            preparation_time_minutes=5,
            is_active=True,
        )

        request = self.factory.post(
            '/api/v1/orders/',
            {
                'shop_id': self.shop.id,
                'time_slot_id': slot_id,
                'payment_method': 'cash',
                'items': [{'menu_item_id': menu_item.id, 'quantity': 2}],
            },
            format='json',
        )
        force_authenticate(request, user=self.student)
        response = StudentOrdersView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['time_slot']['id'], slot_id)
        self.assertEqual(Order.objects.get(id=response.data['id']).time_slot_id, slot_id)
        slot.refresh_from_db()
        self.assertEqual(slot.booked_count, 1)
        self.assertEqual(slot.spots_left, slot.capacity - 1)

        request = self.factory.post(
            '/api/v1/orders/',
            {
                'shop_id': self.shop.id,
                'payment_method': 'cash',
                'items': [{'menu_item_id': menu_item.id, 'quantity': 1}],
            },
            format='json',
        )
        force_authenticate(request, user=self.student)
        response_without_slot = StudentOrdersView.as_view()(request)

        self.assertEqual(response_without_slot.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response_without_slot.data['time_slot'])

    def test_student_must_select_time_slot_when_shop_requires_it(self):
        self.shop.is_timeslot_ordering_enabled = True
        self.shop.save(update_fields=['is_timeslot_ordering_enabled'])

        menu_item = self.shop.menu_items.create(
            name='Coffee',
            price='30.00',
            dietary_info='veg',
            preparation_time_minutes=5,
            is_active=True,
        )

        request = self.factory.post(
            '/api/v1/orders/',
            {
                'shop_id': self.shop.id,
                'payment_method': 'cash',
                'items': [{'menu_item_id': menu_item.id, 'quantity': 1}],
            },
            format='json',
        )
        force_authenticate(request, user=self.student)
        response = StudentOrdersView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('time_slot_id', response.data)

    def test_slots_are_generated_even_without_shop_hours(self):
        self.shop.opens_at = None
        self.shop.closes_at = None
        self.shop.is_timeslot_ordering_enabled = True
        self.shop.save(update_fields=['opens_at', 'closes_at', 'is_timeslot_ordering_enabled'])

        request = self.factory.get('/api/v1/time-slots/', {'shop_id': self.shop.id, 'limit': 5})
        force_authenticate(request, user=self.student)
        response = TimeSlotsView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 5)

    def test_owner_can_filter_orders_by_time_slot(self):
        slot_date = timezone.localdate()
        slot = TimeSlot.objects.create(
            shop=self.shop,
            date=slot_date,
            start_time=time(10, 0),
            end_time=time(10, 30),
            capacity=4,
            booked_count=1,
            is_active=True,
        )

        Order.objects.create(
            shop=self.shop,
            student=self.student,
            time_slot=slot,
            total_amount='40.00',
            token_number=1,
            token_code='TK001',
        )
        Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='25.00',
            token_number=2,
            token_code='TK002',
        )

        request = self.factory.get('/api/v1/orders/owner/', {'time_slot_id': slot.id})
        force_authenticate(request, user=self.owner)
        filtered_response = OwnerOrdersView.as_view()(request)
        self.assertEqual(filtered_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(filtered_response.data), 1)
        self.assertEqual(filtered_response.data[0]['time_slot']['id'], slot.id)

        request = self.factory.get('/api/v1/orders/owner/', {'without_time_slot': 'true'})
        force_authenticate(request, user=self.owner)
        no_slot_response = OwnerOrdersView.as_view()(request)
        self.assertEqual(no_slot_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(no_slot_response.data), 1)
        self.assertIsNone(no_slot_response.data[0]['time_slot'])


class GuestLoginTests(APITestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.college = College.objects.create(
            name='Guest College',
            latitude=18.5204,
            longitude=73.8567,
            allowed_radius_meters=1000,
        )

    def test_guest_send_otp_creates_guest_student(self):
        request = self.factory.post(
            '/api/v1/guest/send-otp/',
            {
                'college_id': self.college.id,
                'username': 'guestuser',
                'phone': '9876543210',
                'latitude': 18.5205,
                'longitude': 73.8568,
            },
            format='json',
        )
        response = GuestSendOTPView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        guest_user = User.objects.get(username='guestuser')
        self.assertTrue(guest_user.is_guest)
        self.assertEqual(guest_user.role, User.ROLE_STUDENT)
        self.assertEqual(guest_user.college, self.college)
        self.assertTrue(OneTimePassword.objects.filter(user=guest_user, otp_type='phone').exists())

    def test_guest_verify_otp_marks_phone_verified_and_returns_tokens(self):
        guest_user = User.objects.create_user(
            username='guestverify',
            name='guestverify',
            phone='9999999999',
            password='unused123',
            role=User.ROLE_STUDENT,
            college=self.college,
            is_guest=True,
            is_phone_verified=False,
        )
        otp = OneTimePassword.objects.create(
            user=guest_user,
            code='123456',
            otp_type='phone',
        )

        request = self.factory.post(
            '/api/v1/guest/verify-otp/',
            {
                'college_id': self.college.id,
                'username': guest_user.username,
                'phone': guest_user.phone,
                'otp': otp.code,
            },
            format='json',
        )
        response = GuestVerifyOTPView.as_view()(request)

        guest_user.refresh_from_db()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(guest_user.is_phone_verified)
        self.assertTrue(response.data['is_guest'])
        self.assertIn('access_token', response.data)
        self.assertIn('refresh_token', response.data)

    def test_guest_phone_with_plus_prefix_is_accepted(self):
        request = self.factory.post(
            '/api/v1/guest/send-otp/',
            {
                'college_id': self.college.id,
                'username': 'guestplus',
                'phone': '+919876543210',
                'latitude': 18.5205,
                'longitude': 73.8568,
            },
            format='json',
        )
        response = GuestSendOTPView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        guest_user = User.objects.get(username='guestplus')
        self.assertEqual(guest_user.phone, '+919876543210')

    def test_guest_can_use_phone_number_that_belongs_to_regular_user(self):
        User.objects.create_user(
            username='realstudent',
            name='Real Student',
            phone='9876543210',
            password='secret123',
            role=User.ROLE_STUDENT,
            college=self.college,
        )

        request = self.factory.post(
            '/api/v1/guest/send-otp/',
            {
                'college_id': self.college.id,
                'username': 'guestsamephone',
                'phone': '9876543210',
                'latitude': 18.5205,
                'longitude': 73.8568,
            },
            format='json',
        )
        response = GuestSendOTPView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        guest_user = User.objects.get(username='guestsamephone')
        self.assertTrue(guest_user.is_guest)
        self.assertEqual(guest_user.phone, '9876543210')
        self.assertEqual(User.objects.filter(phone='9876543210').count(), 2)


class OnlinePaymentTests(APITestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.college = College.objects.create(name='Payments College')
        self.student = User.objects.create_user(
            username='paystudent',
            name='Pay Student',
            password='secret123',
            role=User.ROLE_STUDENT,
            college=self.college,
        )
        self.owner = User.objects.create_user(
            username='payowner',
            name='Pay Owner',
            password='secret123',
            role=User.ROLE_OWNER,
            college=self.college,
        )
        self.shop = Shop.objects.create(
            name='Payment Cafe',
            owner=self.owner,
            college=self.college,
            is_active=True,
            shop_owner_upi_id='owner@upi',
            payout_email='owner@example.com',
            payout_beneficiary_name='Owner Name',
            payout_account_number='12345678901',
            payout_ifsc_code='HDFC0000001',
            payout_pan='ABCDE1234F',
            razorpay_linked_account_id='acc_test_123',
        )
        self.item = self.shop.menu_items.create(
            name='Sandwich',
            price='50.00',
            dietary_info='veg',
            preparation_time_minutes=5,
            is_active=True,
        )

    @patch.dict('os.environ', {
        'DEMO_RAZORPAY_SETTLEMENTS': 'true',
        'RAZORPAY_KEY_ID': 'rzp_test_key',
        'RAZORPAY_KEY_SECRET': 'test_secret',
        'BACKEND_PUBLIC_URL': 'https://example.com',
    })
    @patch('canteen_system.views.is_razorpay_configured', return_value=True)
    @patch('canteen_system.views.build_callback_url', return_value='https://example.com/callback')
    @patch('canteen_system.views.create_checkout_order')
    def test_student_can_init_online_payment(self, mock_create_checkout_order, mock_callback_url, mock_is_configured):
        mock_create_checkout_order.return_value = {
            'id': 'order_test_123',
            'amount': 5000,
            'currency': 'INR',
        }

        request = self.factory.post(
            '/api/v1/orders/online/init/',
            {
                'shop_id': self.shop.id,
                'items': [{'menu_item_id': self.item.id, 'quantity': 1}],
            },
            format='json',
        )
        force_authenticate(request, user=self.student)
        response = OnlineOrderInitView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['checkout']['order_id'], 'order_test_123')
        self.assertEqual(response.data['order']['payment_method'], 'online')
        self.assertEqual(response.data['order']['payment_status'], 'created')

    @patch.dict('os.environ', {'DEMO_RAZORPAY_SETTLEMENTS': 'true'})
    @patch('canteen_system.views.verify_payment_signature', return_value=True)
    def test_successful_callback_creates_demo_settlement(self, mock_verify_signature):
        order = Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='50.00',
            token_number=1,
            token_code='TK001',
            payment_method=Order.PAYMENT_ONLINE,
            razorpay_order_id='order_test_123',
            payment_status=Order.PAYMENT_STATUS_CREATED,
        )
        self.shop.shop_owner_upi_id = 'owner@upi'
        self.shop.save(update_fields=['shop_owner_upi_id'])

        request = self.factory.post(
            '/api/v1/payments/razorpay/callback/?order_id={}'.format(order.id),
            {
                'razorpay_payment_id': 'pay_test_123',
                'razorpay_order_id': 'order_test_123',
                'razorpay_signature': 'sig_test_123',
            },
            format='json',
        )
        response = RazorpayCallbackView.as_view()(request)

        order.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertTrue(order.is_paid)
        self.assertEqual(order.payment_status, Order.PAYMENT_STATUS_PAID)
        self.assertEqual(order.settlement_status, Order.SETTLEMENT_STATUS_SIMULATED_SUCCESS)
        self.assertEqual(order.settlement_recipient_upi, 'owner@upi')
        self.assertEqual(order.settlement_reference, f'DEMO-UPI-{order.id}')

    @patch.dict('os.environ', {'DEMO_RAZORPAY_SETTLEMENTS': 'true'})
    def test_paid_order_callback_is_idempotent(self):
        order = Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='50.00',
            token_number=1,
            token_code='TK001',
            payment_method=Order.PAYMENT_ONLINE,
            razorpay_order_id='order_test_123',
            payment_status=Order.PAYMENT_STATUS_PAID,
            is_paid=True,
            razorpay_payment_id='pay_existing',
        )

        request = self.factory.post(
            f'/api/v1/payments/razorpay/callback/?order_id={order.id}',
            {
                'razorpay_payment_id': 'pay_new',
                'razorpay_order_id': 'order_test_123',
                'razorpay_signature': 'sig_new',
            },
            format='json',
        )
        response = RazorpayCallbackView.as_view()(request)

        order.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(order.razorpay_payment_id, 'pay_existing')
        self.assertEqual(order.payment_status, Order.PAYMENT_STATUS_PAID)

    def test_unpaid_online_order_is_hidden_from_owner_orders(self):
        Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='50.00',
            token_number=1,
            token_code='TK001',
            payment_method=Order.PAYMENT_ONLINE,
            payment_status=Order.PAYMENT_STATUS_CREATED,
        )

        request = self.factory.get('/api/v1/orders/owner/')
        force_authenticate(request, user=self.owner)
        response = OwnerOrdersView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 0)

    @patch('canteen_system.views.verify_payment_signature', return_value=False)
    def test_failed_online_payment_deletes_order(self, mock_verify_signature):
        order = Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='50.00',
            token_number=1,
            token_code='TK001',
            payment_method=Order.PAYMENT_ONLINE,
            razorpay_order_id='order_test_123',
            payment_status=Order.PAYMENT_STATUS_CREATED,
        )

        request = self.factory.post(
            f'/api/v1/payments/razorpay/callback/?order_id={order.id}',
            {
                'razorpay_payment_id': 'pay_test_123',
                'razorpay_order_id': 'order_test_123',
                'razorpay_signature': 'sig_test_123',
            },
            format='json',
        )
        response = RazorpayCallbackView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Order.objects.filter(id=order.id).exists())

    def test_owner_cannot_cancel_online_order(self):
        order = Order.objects.create(
            shop=self.shop,
            student=self.student,
            total_amount='50.00',
            token_number=1,
            token_code='TK001',
            payment_method=Order.PAYMENT_ONLINE,
            payment_status=Order.PAYMENT_STATUS_PAID,
            is_paid=True,
            status=Order.STATUS_PENDING,
        )

        request = self.factory.patch(
            f'/api/v1/orders/owner/{order.id}/',
            {'status': Order.STATUS_CANCELLED},
            format='json',
        )
        force_authenticate(request, user=self.owner)
        response = OwnerOrderDetailView.as_view()(request, order_id=order.id)

        order.refresh_from_db()
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(order.status, Order.STATUS_PENDING)

    @patch.dict('os.environ', {
        'DEMO_RAZORPAY_SETTLEMENTS': 'true',
        'RAZORPAY_KEY_ID': 'rzp_test_key',
        'RAZORPAY_KEY_SECRET': 'test_secret',
        'BACKEND_PUBLIC_URL': 'https://example.com',
    })
    def test_student_shop_list_hides_sensitive_payment_fields(self):
        request = self.factory.get('/api/v1/shops/college/')
        force_authenticate(request, user=self.student)
        from .views import CollegeShopsListView
        response = CollegeShopsListView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data[0]['supports_online_payment'])
        self.assertNotIn('payout_pan', response.data[0])
        self.assertNotIn('masked_payout_account_number', response.data[0])


class RoleSpecificLoginTests(APITestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.college = College.objects.create(name='Role College')
        self.student = User.objects.create_user(
            username='role_student',
            name='Role Student',
            phone='+919999999991',
            password='secret123',
            role=User.ROLE_STUDENT,
            college=self.college,
        )
        self.owner = User.objects.create_user(
            username='role_owner',
            name='Role Owner',
            phone='+919999999992',
            password='secret123',
            role=User.ROLE_OWNER,
            college=self.college,
        )

    def test_student_login_rejects_shop_owner_role_for_student_number(self):
        request = self.factory.post(
            '/api/v1/login/',
            {'phone': self.student.phone, 'password': '', 'role': User.ROLE_OWNER},
            format='json',
        )
        response = LoginView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('phone', response.data)
        self.assertFalse(OneTimePassword.objects.filter(user=self.student, otp_type='phone').exists())

    def test_shop_owner_login_rejects_student_role_for_owner_number(self):
        request = self.factory.post(
            '/api/v1/login/',
            {'phone': self.owner.phone, 'password': '', 'role': User.ROLE_STUDENT},
            format='json',
        )
        response = LoginView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('phone', response.data)
        self.assertFalse(OneTimePassword.objects.filter(user=self.owner, otp_type='phone').exists())

    def test_student_login_allows_existing_student_account(self):
        request = self.factory.post(
            '/api/v1/login/',
            {'phone': self.student.phone, 'password': '', 'role': User.ROLE_STUDENT},
            format='json',
        )
        response = LoginView.as_view()(request)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['otp_sent'])
        self.assertEqual(response.data['user']['username'], self.student.username)
        self.assertTrue(OneTimePassword.objects.filter(user=self.student, otp_type='phone').exists())


class RazorpayPayloadTests(APITestCase):
    def test_normalize_razorpay_phone_keeps_only_digits(self):
        self.assertEqual(normalize_razorpay_phone('+91 84549 45855'), '918454945855')
