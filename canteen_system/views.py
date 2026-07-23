import os
from datetime import timedelta

from rest_framework.generics import GenericAPIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.http import HttpResponse
from django.db import transaction
from django.db.models import Q, Sum, Count, F, DecimalField, ExpressionWrapper
from django.utils import timezone
from .models import User, College, Shop, MenuItem, Order, DeviceToken, TimeSlot, Review, Offer
from .serializers import (
    AdminRegisterSerializer, StudentRegisterSerializer, OwnerRegisterSerializer,
    VerifyEmailOTPSerializer, VerifyPhoneOTPSerializer,
    GuestSendOTPSerializer, GuestVerifyOTPSerializer,
    LoginSerializer, LogoutSerializer,
    CollegeAdminLoginSerializer, CollegeSerializer, CollegeUpdateSerializer,
    ShopSerializer, AdminShopCreateSerializer, ShopUpdateSerializer,
    AdminShopOwnerCreateSerializer,
    MenuItemSerializer,
    TimeSlotSerializer, UpcomingTimeSlotSerializer,
    OrderSerializer, PlaceOrderSerializer, OnlineOrderInitSerializer,
    ReviewSerializer, CreateReviewSerializer,
    UserSerializer, OfferSerializer,
)
from .views_college_admin_login import CollegeAdminLoginView
from .payments import (
    RazorpayAPIError,
    RazorpayConfigurationError,
    build_callback_url,
    build_payment_callback_html,
    create_checkout_order,
    create_demo_shop_payout,
    is_razorpay_configured,
    verify_payment_signature,
)
from .utility import combine_local_datetime, sync_upcoming_shop_time_slots


# ─────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────

class AdminRegisterView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = AdminRegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response({'message': 'OTP sent to your email. Please verify.'}, status=status.HTTP_201_CREATED)


class StudentRegisterView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        print(f"DEBUG: Student registration endpoint hit with data: {request.data}")
        s = StudentRegisterSerializer(data=request.data)
        print(f"DEBUG: StudentRegisterSerializer created: {s}")
        
        if not s.is_valid():
            print(f"DEBUG: StudentRegisterSerializer validation errors: {s.errors}")
            return Response(s.errors, status=status.HTTP_400_BAD_REQUEST)
        
        print(f"DEBUG: StudentRegisterSerializer is valid, saving...")
        s.save()
        print(f"DEBUG: Student registration completed successfully")
        return Response({'message': 'OTP sent to your phone. Please verify.'}, status=status.HTTP_201_CREATED)


class AdminShopOwnerCreateView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Debug logging
        print(f"DEBUG: AdminShopOwnerCreateView - request.user: {request.user}")
        print(f"DEBUG: AdminShopOwnerCreateView - request.user.id: {request.user.id}")
        print(f"DEBUG: AdminShopOwnerCreateView - request.user.username: {request.user.username}")
        print(f"DEBUG: AdminShopOwnerCreateView - request.user.role: {request.user.role}")
        print(f"DEBUG: AdminShopOwnerCreateView - request.user.is_authenticated: {request.user.is_authenticated}")
        print(f"DEBUG: AdminShopOwnerCreateView - User.ROLE_ADMIN: {User.ROLE_ADMIN}")
        
        # Check authentication headers
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        print(f"DEBUG: AdminShopOwnerCreateView - Authorization header: {auth_header}")
        
        # Decode JWT token to see what's inside
        if auth_header.startswith('Bearer '):
            token = auth_header[7:]  # Remove 'Bearer ' prefix
            try:
                import jwt
                from django.conf import settings
                decoded_token = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
                print(f"DEBUG: AdminShopOwnerCreateView - Decoded JWT token: {decoded_token}")
                print(f"DEBUG: AdminShopOwnerCreateView - Token user_id: {decoded_token.get('user_id')}")
                print(f"DEBUG: AdminShopOwnerCreateView - Token exp: {decoded_token.get('exp')}")
            except Exception as e:
                print(f"DEBUG: AdminShopOwnerCreateView - Failed to decode token: {e}")
        
        # Check if user is college admin
        if request.user.role != User.ROLE_ADMIN:
            print(f"DEBUG: AdminShopOwnerCreateView - Permission denied: user.role ({request.user.role}) != User.ROLE_ADMIN ({User.ROLE_ADMIN})")
            print(f"DEBUG: AdminShopOwnerCreateView - This user needs to be admin to create shop owners")
            return Response({'error': 'Only college admins can create shop owners'}, status=status.HTTP_403_FORBIDDEN)
        
        print(f"DEBUG: AdminShopOwnerCreateView - Permission granted, proceeding with shop owner creation")
        s = AdminShopOwnerCreateSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        result = s.save()
        return Response(result, status=status.HTTP_201_CREATED)


class OwnerRegisterView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = OwnerRegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response({'message': 'OTP sent to your phone. Please verify.'}, status=status.HTTP_201_CREATED)


class VerifyEmailOTPView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = VerifyEmailOTPSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        user = s.save()
        tokens = user.tokens()
        return Response({
            'message': 'Email verified successfully.',
            'id': user.id,
            'name': user.name,
            'username': user.username,
            'role': user.role,
            'access_token': str(tokens['access']),
            'refresh_token': str(tokens['refresh']),
        }, status=status.HTTP_200_OK)


class VerifyPhoneOTPView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = VerifyPhoneOTPSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        user = s.save()
        tokens = user.tokens()
        return Response({
            'message': 'Phone verified successfully.',
            'id': user.id,
            'name': user.name,
            'username': user.username,
            'role': user.role,
            'access_token': str(tokens['access']),
            'refresh_token': str(tokens['refresh']),
        }, status=status.HTTP_200_OK)


class LoginView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        # Check login type and use appropriate serializer
        login_data = request.data
        
        # College Admin Login (username + password)
        if 'username' in login_data and 'password' in login_data and 'phone' not in login_data:
            serializer = CollegeAdminLoginSerializer(data=request.data, context={'request': request})
            print(f"DEBUG: Using CollegeAdminLoginSerializer for username: {login_data.get('username')}")
        
        # Phone-based Login (student/shop owner)
        elif 'phone' in login_data and 'password' in login_data:
            serializer = LoginSerializer(data=request.data, context={'request': request})
            print(f"DEBUG: Using LoginSerializer for phone: {login_data.get('phone')}")
        
        # Guest Login (college + phone, no password)
        elif 'college_id' in login_data and 'phone' in login_data and 'password' not in login_data:
            serializer = GuestLoginOTPSerializer(data=request.data, context={'request': request})
            print(f"DEBUG: Using GuestLoginOTPSerializer for college_id: {login_data.get('college_id')}")
        
        else:
            return Response({'detail': 'Invalid login format.'}, status=status.HTTP_400_BAD_REQUEST)
        
        serializer.is_valid(raise_exception=True)
        response_data = serializer.validated_data
        
        print(f"DEBUG: LoginView received response_data: {response_data}")
        
        # Format response to match frontend expectations
        if 'otp_sent' in response_data:
            # OTP response - return as-is
            return Response(response_data, status=status.HTTP_200_OK)
        elif 'user' in response_data and 'access' in response_data:
            # Token response - return as-is
            return Response(response_data, status=status.HTTP_200_OK)
        else:
            print(f"DEBUG: Invalid response format: {response_data}")
            return Response({
                'detail': 'Invalid response format from serializer.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class GuestLoginOTPView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = GuestLoginOTPSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        result = s.save()
        return Response(result, status=status.HTTP_200_OK)


class GuestSendOTPView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = GuestSendOTPSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        result = s.save()
        return Response(result, status=status.HTTP_200_OK)


class GuestVerifyOTPView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = GuestVerifyOTPSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        result = s.save()
        return Response(result, status=status.HTTP_200_OK)


class LogoutView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        s = LogoutSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(status=status.HTTP_200_OK)


class DeleteAccountView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request):
        request.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─────────────────────────────────────────────
# COLLEGE
# ─────────────────────────────────────────────

class CollegeListView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        qs = College.objects.all().order_by('name')
        return Response(CollegeSerializer(qs, many=True).data)


class CollegeDetailView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.college:
            return Response({'detail': 'Not associated with any college.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(CollegeSerializer(user.college).data)

    def patch(self, request):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Only admins can update college.'}, status=status.HTTP_403_FORBIDDEN)
        s = CollegeUpdateSerializer(user.college, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(CollegeSerializer(user.college).data)


# ─────────────────────────────────────────────
# SHOPS
# ─────────────────────────────────────────────

class AdminShopListCreateView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        print(f"DEBUG: AdminShopListCreateView - request.user: {user}")
        print(f"DEBUG: AdminShopListCreateView - request.user.id: {user.id}")
        print(f"DEBUG: AdminShopListCreateView - request.user.username: {user.username}")
        print(f"DEBUG: AdminShopListCreateView - request.user.role: {user.role}")
        print(f"DEBUG: AdminShopListCreateView - request.user.college: {user.college}")
        print(f"DEBUG: AdminShopListCreateView - User.ROLE_ADMIN: {User.ROLE_ADMIN}")
        
        # Check authentication headers
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        print(f"DEBUG: AdminShopListCreateView - Authorization header: {auth_header}")
        
        # Decode JWT token to see what's inside
        if auth_header.startswith('Bearer '):
            token = auth_header[7:]  # Remove 'Bearer ' prefix
            try:
                import jwt
                from django.conf import settings
                decoded_token = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
                print(f"DEBUG: AdminShopListCreateView - Decoded JWT token: {decoded_token}")
                print(f"DEBUG: AdminShopListCreateView - Token user_id: {decoded_token.get('user_id')}")
            except Exception as e:
                print(f"DEBUG: AdminShopListCreateView - Failed to decode token: {e}")
        
        if user.role != User.ROLE_ADMIN or not user.college:
            print(f"DEBUG: AdminShopListCreateView - Permission denied: user.role ({user.role}) != User.ROLE_ADMIN ({User.ROLE_ADMIN}) or user.college is None")
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        
        print(f"DEBUG: AdminShopListCreateView - Permission granted, fetching shops for college: {user.college}")
        qs = Shop.objects.filter(college=user.college).order_by('-created_at')
        return Response(ShopSerializer(qs, many=True, context={'request': request}).data)

    def post(self, request):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        s = AdminShopCreateSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        data = s.save()
        return Response(data, status=status.HTTP_201_CREATED)


class AdminShopDetailView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(id=pk, college=user.college)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        s = ShopUpdateSerializer(shop, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(ShopSerializer(shop, context={'request': request}).data)

    def delete(self, request, pk):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(id=pk, college=user.college)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        with transaction.atomic():
            owner = shop.owner
            shop.delete()
            if owner and owner.role == User.ROLE_OWNER:
                owner.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CollegeShopsListView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.college:
            return Response({'detail': 'Not associated with any college.'}, status=status.HTTP_400_BAD_REQUEST)
        qs = Shop.objects.filter(college=user.college, is_active=True).order_by('name')
        return Response(ShopSerializer(qs, many=True, context={'request': request}).data)


class OwnerMyShopView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(ShopSerializer(shop, context={'request': request}).data)

    def patch(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        s = ShopUpdateSerializer(shop, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(ShopSerializer(shop, context={'request': request}).data)


# ─────────────────────────────────────────────
# MENU
# ─────────────────────────────────────────────

class OwnerMenuListCreateView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        shop = Shop.objects.get(owner=user)
        return Response(MenuItemSerializer(shop.menu_items.all(), many=True).data)

    def post(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        shop = Shop.objects.get(owner=user)
        s = MenuItemSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        vd = {k: v for k, v in s.validated_data.items() if k != 'average_rating'}
        item = MenuItem.objects.create(shop=shop, **vd)
        return Response(MenuItemSerializer(item).data, status=status.HTTP_201_CREATED)


class OwnerMenuItemDetailView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, item_id):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
            item = MenuItem.objects.get(id=item_id, shop=shop)
        except (Shop.DoesNotExist, MenuItem.DoesNotExist):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        s = MenuItemSerializer(item, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        for field, value in s.validated_data.items():
            setattr(item, field, value)
        item.save()
        return Response(MenuItemSerializer(item).data)

    def delete(self, request, item_id):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
            item = MenuItem.objects.get(id=item_id, shop=shop)
        except (Shop.DoesNotExist, MenuItem.DoesNotExist):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ShopMenuPublicView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if not user.college:
            return Response({'detail': 'Not associated with any college.'}, status=status.HTTP_400_BAD_REQUEST)
        code = request.query_params.get('code')
        shop_id = request.query_params.get('shop_id')
        try:
            if code:
                shop = Shop.objects.get(code=code, college=user.college)
            elif shop_id:
                # Temporarily remove college filter for debugging
                shop = Shop.objects.get(id=shop_id)
            else:
                return Response({'detail': 'Provide code or shop_id.'}, status=status.HTTP_400_BAD_REQUEST)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        items = shop.menu_items.filter(is_active=True)
        return Response(MenuItemSerializer(items, many=True).data)


# ─────────────────────────────────────────────
# TIME SLOTS
# ─────────────────────────────────────────────

class TimeSlotsView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        shop_id = request.query_params.get('shop_id')
        date = request.query_params.get('date')
        limit = int(request.query_params.get('limit', 10))

        if not shop_id:
            return Response({'detail': 'Provide shop_id.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            shop = Shop.objects.get(id=shop_id)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)

        if date:
            slots = TimeSlot.objects.filter(
                shop=shop,
                date=date,
                is_active=True,
            ).order_by('start_time')
            return Response(TimeSlotSerializer(slots, many=True).data)

        synced_slots = sync_upcoming_shop_time_slots(shop, limit=max(limit, 10), horizon_days=14)
        now = timezone.localtime()
        upcoming_slots = []

        for slot in synced_slots:
            slot_end = combine_local_datetime(slot.date, slot.end_time)
            if slot_end <= now or not slot.is_active or slot.booked_count >= slot.capacity:
                continue
            upcoming_slots.append({
                'id': slot.id,
                'date': slot.date,
                'start_time': slot.start_time,
                'end_time': slot.end_time,
                'capacity': slot.capacity,
                'booked_count': slot.booked_count,
                'spots_left': slot.spots_left,
                'is_available': slot.is_available,
                'is_active': slot.is_active,
            })
            if len(upcoming_slots) >= limit:
                break

        return Response(UpcomingTimeSlotSerializer(upcoming_slots, many=True).data)

    def patch(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)

        slot_id = request.data.get('slot_id')
        is_active = request.data.get('is_active')

        if slot_id is None or not isinstance(is_active, bool):
            return Response(
                {'detail': 'Provide slot_id and boolean is_active.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            shop = Shop.objects.get(owner=user)
            slot = TimeSlot.objects.get(id=slot_id, shop=shop)
        except (Shop.DoesNotExist, TimeSlot.DoesNotExist):
            return Response({'detail': 'Time slot not found.'}, status=status.HTTP_404_NOT_FOUND)

        slot.is_active = is_active
        slot.save(update_fields=['is_active'])
        return Response(TimeSlotSerializer(slot).data)


# ─────────────────────────────────────────────
# ORDERS
# ─────────────────────────────────────────────

class StudentOrdersView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role != User.ROLE_STUDENT:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        qs = Order.objects.filter(student=user).exclude(
            payment_method=Order.PAYMENT_ONLINE,
            payment_status__in=[Order.PAYMENT_STATUS_CREATED, Order.PAYMENT_STATUS_FAILED],
        ).prefetch_related('items').select_related('shop', 'time_slot')
        return Response(OrderSerializer(qs, many=True).data)

    def post(self, request):
        s = PlaceOrderSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        order = s.save()
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class StudentOrderCancelView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, order_id):
        user: User = request.user
        if user.role != User.ROLE_STUDENT:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            order = Order.objects.get(id=order_id, student=user)
        except Order.DoesNotExist:
            return Response({'detail': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
        if order.status != Order.STATUS_PENDING:
            return Response({'detail': 'Can only cancel pending orders.'}, status=status.HTTP_400_BAD_REQUEST)
        order.status = Order.STATUS_CANCELLED
        order.cancellation_reason = request.data.get('reason', '')
        order.save(update_fields=['status', 'cancellation_reason', 'updated_at'])
        if order.time_slot:
            order.time_slot.booked_count = max(0, order.time_slot.booked_count - 1)
            order.time_slot.save(update_fields=['booked_count'])
        return Response(OrderSerializer(order).data)


class OnlineOrderInitView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role != User.ROLE_STUDENT:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        if not is_razorpay_configured():
            return Response(
                {'detail': 'Online payments are not configured on the server.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = OnlineOrderInitSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()

        if not order.shop.can_accept_online_payments():
            if order.time_slot:
                order.time_slot.booked_count = max(0, order.time_slot.booked_count - 1)
                order.time_slot.save(update_fields=['booked_count'])
            order.delete()
            return Response(
                {'detail': 'This shop is not ready for online payments yet.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            razorpay_order = create_checkout_order(order)
        except (RazorpayAPIError, RazorpayConfigurationError) as exc:
            if order.time_slot:
                order.time_slot.booked_count = max(0, order.time_slot.booked_count - 1)
                order.time_slot.save(update_fields=['booked_count'])
            order.payment_status = Order.PAYMENT_STATUS_FAILED
            order.payment_error_description = str(exc)
            order.save(update_fields=['payment_status', 'payment_error_description', 'updated_at'])
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        order.razorpay_order_id = razorpay_order.get('id')
        order.payment_status = Order.PAYMENT_STATUS_CREATED
        order.save(update_fields=['razorpay_order_id', 'payment_status', 'updated_at'])

        return Response({
            'order': OrderSerializer(order).data,
            'checkout': {
                'key': os.environ.get('RAZORPAY_KEY_ID', ''),
                'order_id': razorpay_order.get('id'),
                'amount': razorpay_order.get('amount'),
                'currency': razorpay_order.get('currency', 'INR'),
                'name': order.shop.name,
                'description': f'Order #{order.id}',
                'prefill': {
                    'name': request.user.name,
                    'contact': request.user.phone or '',
                    'email': request.user.email or '',
                },
                'callback_url': build_callback_url(order.id),
                'redirect': True,
            },
        }, status=status.HTTP_201_CREATED)


class RazorpayCallbackView(GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def get_local_order(self, request):
        order_id = request.query_params.get('order_id') or request.data.get('order_id')
        if not order_id:
            return None
        try:
            return Order.objects.select_related('shop', 'time_slot').get(id=order_id)
        except Order.DoesNotExist:
            return None

    def post(self, request):
        order = self.get_local_order(request)
        if not order:
            return HttpResponse(build_payment_callback_html('failed', '', 'Order not found.'), status=404)

        if order.payment_status == Order.PAYMENT_STATUS_PAID:
            return HttpResponse(build_payment_callback_html('success', str(order.id), 'Payment already completed.'))

        payment_id = request.data.get('razorpay_payment_id')
        razorpay_order_id = request.data.get('razorpay_order_id')
        signature = request.data.get('razorpay_signature')
        error_description = (
            request.data.get('error[description]')
            or request.data.get('error.description')
            or request.data.get('error_description')
        )

        if payment_id and razorpay_order_id and signature:
            try:
                is_valid = verify_payment_signature(order.razorpay_order_id or razorpay_order_id, payment_id, signature)
            except RazorpayConfigurationError as exc:
                return HttpResponse(build_payment_callback_html('failed', str(order.id), str(exc)), status=500)

            if is_valid:
                order.is_paid = True
                order.payment_status = Order.PAYMENT_STATUS_PAID
                order.razorpay_payment_id = payment_id
                order.razorpay_signature = signature
                order.payment_error_description = ''
                order.save(update_fields=[
                    'is_paid',
                    'payment_status',
                    'razorpay_payment_id',
                    'razorpay_signature',
                    'payment_error_description',
                    'updated_at',
                ])
                create_demo_shop_payout(order)
                return HttpResponse(build_payment_callback_html('success', str(order.id), 'Payment successful.'))

        order.payment_status = Order.PAYMENT_STATUS_FAILED
        order.payment_error_description = error_description or 'Payment failed or was cancelled.'
        order.save(update_fields=['payment_status', 'payment_error_description', 'updated_at'])
        if order.time_slot:
            order.time_slot.booked_count = max(0, order.time_slot.booked_count - 1)
            order.time_slot.save(update_fields=['booked_count'])
        order.delete()
        return HttpResponse(build_payment_callback_html('failed', str(order.id), 'Payment was not completed.'))


class OwnerOrdersView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        shop = Shop.objects.get(owner=user)
        status_filter = request.query_params.get('status')
        search = request.query_params.get('search', '').strip()
        time_slot_id = request.query_params.get('time_slot_id')
        without_time_slot = request.query_params.get('without_time_slot')
        qs = Order.objects.filter(shop=shop).exclude(
            status=Order.STATUS_CANCELLED
        ).exclude(
            payment_method=Order.PAYMENT_ONLINE,
            payment_status__in=[Order.PAYMENT_STATUS_CREATED, Order.PAYMENT_STATUS_FAILED],
        ).prefetch_related('items').select_related('student', 'time_slot')
        if status_filter:
            qs = qs.filter(status=status_filter)
        if time_slot_id:
            qs = qs.filter(time_slot_id=time_slot_id)
        elif without_time_slot in {'1', 'true', 'True'}:
            qs = qs.filter(time_slot__isnull=True)
        if search:
            qs = qs.filter(Q(student__name__icontains=search) | Q(token_code__icontains=search))
        return Response(OrderSerializer(qs, many=True).data)


class OwnerOrderDetailView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, order_id):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
            order = Order.objects.get(id=order_id, shop=shop)
        except (Shop.DoesNotExist, Order.DoesNotExist):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        allowed_status = {c[0] for c in Order.STATUS_CHOICES}
        next_status = request.data.get('status')
        is_paid = request.data.get('is_paid')
        is_picked = request.data.get('is_picked')

        if next_status:
            if next_status not in allowed_status:
                return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
            if next_status == Order.STATUS_CANCELLED and order.payment_method == Order.PAYMENT_ONLINE:
                return Response(
                    {'detail': 'Online paid orders cannot be cancelled by the shop owner.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            order.status = next_status
            if next_status == Order.STATUS_CANCELLED:
                order.cancellation_reason = request.data.get('cancellation_reason', '')
            elif next_status == Order.STATUS_PICKED:
                order.is_picked = True
            elif next_status == Order.STATUS_PAID:
                order.is_paid = True

        if isinstance(is_paid, bool):
            order.is_paid = is_paid
        if isinstance(is_picked, bool):
            order.is_picked = is_picked

        order.save(update_fields=['status', 'is_paid', 'is_picked', 'cancellation_reason', 'updated_at'])
        return Response(OrderSerializer(order).data)


# ─────────────────────────────────────────────
# REVIEWS
# ─────────────────────────────────────────────

class CreateReviewView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        s = CreateReviewSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        review = s.save()
        return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


class ShopReviewsView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, shop_id):
        try:
            shop = Shop.objects.get(id=shop_id)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)
        reviews = shop.reviews.filter(is_flagged=False).order_by('-created_at')
        return Response(ReviewSerializer(reviews, many=True).data)


class OwnerReplyReviewView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, review_id):
        user: User = request.user
        if user.role != User.ROLE_OWNER:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            shop = Shop.objects.get(owner=user)
            review = Review.objects.get(id=review_id, shop=shop)
        except (Shop.DoesNotExist, Review.DoesNotExist):
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        review.owner_reply = request.data.get('reply', '')
        review.save(update_fields=['owner_reply'])
        return Response(ReviewSerializer(review).data)


class FlagReviewView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, review_id):
        try:
            review = Review.objects.get(id=review_id)
        except Review.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        review.is_flagged = True
        review.save(update_fields=['is_flagged'])
        return Response({'message': 'Review flagged.'})


# ─────────────────────────────────────────────
# ADMIN - USER MANAGEMENT
# ─────────────────────────────────────────────

class AdminUserListView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        role = request.query_params.get('role', User.ROLE_STUDENT)
        qs = User.objects.filter(college=user.college, role=role).order_by('name')
        return Response(UserSerializer(qs, many=True).data)

    def post(self, request):
        user: User = request.user
        if user.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        
        college_id = request.data.get('college_id')
        if not college_id:
            return Response({'detail': 'College ID is required.'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            college = College.objects.get(id=college_id)
            user.college = college
            user.save(update_fields=['college'])
            return Response({'message': 'College assigned successfully.'})
        except College.DoesNotExist:
            return Response({'detail': 'College not found.'}, status=status.HTTP_404_NOT_FOUND)


class CollegeAdminLoginView(GenericAPIView):
    """Dedicated login endpoint for college administrators only"""
    permission_classes = [permissions.AllowAny]  # Allow anonymous access for login

    def post(self, request):
        """Handle college admin login with username + password"""
        serializer = CollegeAdminLoginSerializer(data=request.data, context={'request': request})
        
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        # Get validated data (this contains user dict with tokens)
        validated_data = serializer.validated_data
        
        if not validated_data:
            return Response({'detail': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        
        # Check if user is college admin (from the returned user dict)
        user_data = validated_data.get('user', {})
        user_role = user_data.get('role')
        
        if user_role != User.ROLE_ADMIN:
            print(f"DEBUG: CollegeAdminLoginView - User is not admin: {user_role}")
            return Response({'detail': 'This login is for college admins only.'}, status=status.HTTP_403_FORBIDDEN)
        
        print(f"DEBUG: CollegeAdminLoginView - Admin login successful for {user_data.get('username')}")
        
        # Return the validated data (contains tokens and user info)
        response_data = {
            'message': 'College admin login successful.',
            'access': validated_data.get('access'),
            'refresh': validated_data.get('refresh'),
            'user': user_data
        }
        
        return Response(response_data, status=status.HTTP_200_OK)


class AdminBanUserView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, user_id):
        admin: User = request.user
        if admin.role != User.ROLE_ADMIN:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            target = User.objects.get(id=user_id, college=admin.college)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        target.is_banned = not target.is_banned
        target.save(update_fields=['is_banned'])
        action = 'banned' if target.is_banned else 'unbanned'
        return Response({'message': f'User {action} successfully.'})


# ─────────────────────────────────────────────
# MISC
# ─────────────────────────────────────────────

class GlobalSearchView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user: User = request.user
        q = (request.query_params.get('q') or '').strip()
        if not q or not user.college:
            return Response({'shops': [], 'items': []})
        shops = Shop.objects.filter(college=user.college, is_active=True, name__icontains=q)[:20]
        items = MenuItem.objects.filter(
            shop__college=user.college, shop__is_active=True, is_active=True, name__icontains=q
        ).select_related('shop')[:20]
        return Response({
            'shops': [{'id': s.id, 'name': s.name, 'code': s.code} for s in shops],
            'items': [{'id': m.id, 'name': m.name, 'price': str(m.price), 'shop_name': m.shop.name} for m in items],
        })


class RegisterDeviceTokenView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        token = request.data.get('token')
        platform = request.data.get('platform')
        if not token:
            return Response({'detail': 'token required'}, status=status.HTTP_400_BAD_REQUEST)
        DeviceToken.objects.update_or_create(
            user=request.user, token=token, defaults={'platform': platform}
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─────────────────────────────────────────────
# OFFERS
# ─────────────────────────────────────────────

class OfferListCreateView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        """Get all offers for the shop owner's shop."""
        if not request.user.role == User.ROLE_OWNER:
            return Response({'detail': 'Only shop owners can view offers.'}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            shop = Shop.objects.get(owner=request.user)
            offers = Offer.objects.filter(shop=shop)
            serializer = OfferSerializer(offers, many=True)
            return Response(serializer.data)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)

    def post(self, request):
        """Create a new offer for the shop."""
        if not request.user.role == User.ROLE_OWNER:
            return Response({'detail': 'Only shop owners can create offers.'}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            shop = Shop.objects.get(owner=request.user)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = OfferSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(shop=shop)  # Explicitly set the shop
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class OfferDetailView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self, offer_id, user):
        """Get offer object ensuring it belongs to the user's shop."""
        try:
            shop = Shop.objects.get(owner=user)
            return Offer.objects.get(id=offer_id, shop=shop)
        except (Shop.DoesNotExist, Offer.DoesNotExist):
            return None

    def get(self, request, offer_id):
        """Get a specific offer."""
        offer = self.get_object(offer_id, request.user)
        if not offer:
            return Response({'detail': 'Offer not found.'}, status=status.HTTP_404_NOT_FOUND)
        
        serializer = OfferSerializer(offer)
        return Response(serializer.data)

    def patch(self, request, offer_id):
        """Update a specific offer."""
        offer = self.get_object(offer_id, request.user)
        if not offer:
            return Response({'detail': 'Offer not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Only allow updating is_active field for toggle functionality
        if 'is_active' in request.data and len(request.data) == 1:
            offer.is_active = request.data['is_active']
            offer.save()
            serializer = OfferSerializer(offer)
            return Response(serializer.data)
        
        # For full updates, use serializer
        serializer = OfferSerializer(offer, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, offer_id):
        """Delete a specific offer."""
        offer = self.get_object(offer_id, request.user)
        if not offer:
            return Response({'detail': 'Offer not found.'}, status=status.HTTP_404_NOT_FOUND)

        offer.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ShopOffersView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, shop_id):
        """Get all active offers for a specific shop."""
        try:
            shop = Shop.objects.get(id=shop_id)
            offers = Offer.objects.filter(
                shop=shop,
                is_active=True
            ).order_by('-created_at')
            return Response(OfferSerializer(offers, many=True).data)
        except Shop.DoesNotExist:
            return Response({'detail': 'Shop not found.'}, status=status.HTTP_404_NOT_FOUND)


class CollegeOffersView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        """Get all active offers for shops in the student's college."""
        if not request.user.role == User.ROLE_STUDENT:
            return Response({'detail': 'Only students can view college offers.'}, status=status.HTTP_403_FORBIDDEN)
        
        try:
            offers = Offer.objects.filter(
                shop__college=request.user.college,
                is_active=True
            ).select_related('shop')
            serializer = OfferSerializer(offers, many=True)
            return Response(serializer.data)
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _successful_orders_for(qs):
    return qs.exclude(status=Order.STATUS_CANCELLED).filter(
        Q(payment_method=Order.PAYMENT_ONLINE, payment_status=Order.PAYMENT_STATUS_PAID) |
        Q(is_paid=True) |
        Q(status=Order.STATUS_PAID)
    )


class ShopPerformanceView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_ADMIN:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        shops = Shop.objects.filter(college=request.user.college).order_by('name')
        results = []
        total_orders = 0
        total_revenue = 0

        for shop in shops:
            shop_orders = _successful_orders_for(Order.objects.filter(shop=shop))
            orders_count = shop_orders.count()
            revenue = shop_orders.aggregate(total=Sum('total_amount'))['total'] or 0
            revenue_value = float(revenue)

            results.append({
                'shop_id': shop.id,
                'shop_name': shop.name,
                'total_orders': orders_count,
                'total_revenue': revenue_value,
            })
            total_orders += orders_count
            total_revenue += revenue_value

        summary = {
            'total_shops': shops.count(),
            'active_shops': shops.filter(is_active=True).count(),
            'total_orders': total_orders,
            'total_revenue': total_revenue,
        }
        return Response({'summary': summary, 'results': results})


class PaymentBreakdownView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_ADMIN:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        shops = Shop.objects.filter(college=request.user.college).order_by('name')
        results = []

        for shop in shops:
            cash_orders = _successful_orders_for(
                Order.objects.filter(shop=shop, payment_method=Order.PAYMENT_CASH)
            )
            online_orders = _successful_orders_for(
                Order.objects.filter(shop=shop, payment_method=Order.PAYMENT_ONLINE)
            )

            cash_amount = float(cash_orders.aggregate(total=Sum('total_amount'))['total'] or 0)
            online_amount = float(online_orders.aggregate(total=Sum('total_amount'))['total'] or 0)

            results.append({
                'shop_id': shop.id,
                'shop_name': shop.name,
                'cash_amount': cash_amount,
                'online_amount': online_amount,
            })

        chart_data = {
            'labels': [item['shop_name'] for item in results],
            'legend': ['Cash', 'Online'],
            'data': [
                [item['cash_amount'] for item in results],
                [item['online_amount'] for item in results],
            ],
            'barColors': ['#FF9800', '#2196F3'],
        }
        return Response({'results': results, 'chart_data': chart_data})


class RevenueSummaryView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_ADMIN:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        shops = Shop.objects.filter(college=request.user.college).order_by('name')
        results = []

        for shop in shops:
            revenue = _successful_orders_for(Order.objects.filter(shop=shop)).aggregate(total=Sum('total_amount'))['total'] or 0
            results.append({
                'shop_id': shop.id,
                'shop_name': shop.name,
                'revenue': float(revenue),
            })

        chart_data = {
            'labels': [item['shop_name'] for item in results],
            'datasets': [{
                'data': [item['revenue'] for item in results],
            }],
        }
        return Response({'results': results, 'chart_data': chart_data})


class CustomerAnalyticsView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_STUDENT:
            return Response({'error': 'Only students can access customer analytics'}, status=status.HTTP_403_FORBIDDEN)

        now = timezone.localtime()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        successful_orders = _successful_orders_for(Order.objects.filter(student=request.user))
        orders_this_month = successful_orders.filter(created_at__gte=month_start)
        total_spent = float(orders_this_month.aggregate(total=Sum('total_amount'))['total'] or 0)

        most_ordered_qs = (
            successful_orders
            .filter(items__isnull=False)
            .values(item_name=F('items__name'))
            .annotate(count=Sum('items__quantity'))
            .order_by('-count')[:10]
        )
        most_ordered_items = [
            {'name': item['item_name'] or 'Unknown Item', 'count': int(item['count'] or 0)}
            for item in most_ordered_qs
        ]

        favorite_shops_qs = (
            successful_orders
            .values(shop_name=F('shop__name'))
            .annotate(orders=Count('id'))
            .order_by('-orders')[:5]
        )
        favorite_shops = [
            {'shop': item['shop_name'] or 'Unknown Shop', 'orders': item['orders']}
            for item in favorite_shops_qs
        ]

        weekly_counts = {}
        for order in successful_orders.order_by('created_at'):
            local_created = timezone.localtime(order.created_at)
            week_key = f"Week {local_created.isocalendar().week}"
            weekly_counts[week_key] = weekly_counts.get(week_key, 0) + 1
        order_frequency = [{'week': week, 'orders': count} for week, count in weekly_counts.items()]

        return Response({
            'total_spent_this_month': total_spent,
            'most_ordered_items': most_ordered_items,
            'favorite_shops': favorite_shops,
            'order_frequency': order_frequency,
        })


class EnhancedCollegeAdminAnalyticsView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_ADMIN:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        shops = Shop.objects.filter(college=request.user.college).order_by('name')
        performance = []
        total_orders = 0
        total_revenue = 0.0

        for shop in shops:
            shop_orders = _successful_orders_for(Order.objects.filter(shop=shop))
            order_count = shop_orders.count()
            revenue = float(shop_orders.aggregate(total=Sum('total_amount'))['total'] or 0)
            performance.append({
                'shop_name': shop.name,
                'orders': order_count,
                'revenue': revenue,
            })
            total_orders += order_count
            total_revenue += revenue

        revenue_summary = {
            'total_revenue': total_revenue,
            'total_orders': total_orders,
            'avg_order_value': (total_revenue / total_orders) if total_orders else 0,
            'total_shops': shops.count(),
        }
        return Response({'performance': performance, 'revenue_summary': revenue_summary})


class ShopOwnerAnalyticsView(GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if request.user.role != User.ROLE_OWNER:
            return Response({'error': 'Only shop owners can access shop analytics'}, status=status.HTTP_403_FORBIDDEN)

        try:
            shop = Shop.objects.get(owner=request.user)
        except Shop.DoesNotExist:
            return Response({'error': 'No shop found'}, status=status.HTTP_404_NOT_FOUND)

        successful_orders = _successful_orders_for(Order.objects.filter(shop=shop))
        total_revenue = float(successful_orders.aggregate(total=Sum('total_amount'))['total'] or 0)

        daily_revenue = {}
        day_names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        today = timezone.localtime().date()
        for offset in range(7):
            target_date = today - timedelta(days=(6 - offset))
            day_label = day_names[(target_date.weekday() + 1) % 7]
            day_total = successful_orders.filter(created_at__date=target_date).aggregate(total=Sum('total_amount'))['total'] or 0
            daily_revenue[day_label] = float(day_total)

        monthly_revenue = {}
        month_labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        now = timezone.localtime()
        for month_index, month_label in enumerate(month_labels, start=1):
            year = now.year if month_index <= now.month else now.year - 1
            month_total = successful_orders.filter(created_at__year=year, created_at__month=month_index).aggregate(total=Sum('total_amount'))['total'] or 0
            monthly_revenue[month_label] = float(month_total)

        payment_mode = {
            'cash': float(successful_orders.filter(payment_method=Order.PAYMENT_CASH).aggregate(total=Sum('total_amount'))['total'] or 0),
            'online': float(successful_orders.filter(payment_method=Order.PAYMENT_ONLINE).aggregate(total=Sum('total_amount'))['total'] or 0),
        }

        revenue_expr = ExpressionWrapper(F('items__price') * F('items__quantity'), output_field=DecimalField(max_digits=12, decimal_places=2))
        top_selling_items_qs = (
            successful_orders
            .filter(items__isnull=False)
            .values(item_name=F('items__name'))
            .annotate(quantity=Sum('items__quantity'), revenue=Sum(revenue_expr))
            .order_by('-quantity')[:5]
        )
        top_selling_items = [
            {
                'name': item['item_name'] or 'Unknown Item',
                'quantity': int(item['quantity'] or 0),
                'revenue': float(item['revenue'] or 0),
            }
            for item in top_selling_items_qs
        ]

        peak_hours = {
            f'{hour:02d}:00': successful_orders.filter(created_at__hour=hour).count()
            for hour in range(24)
        }

        demand_prediction = {
            'historic': [45, 58, 68, 75, 82, 75, 78, 88, 82, 70],
            'predicted': [52, 65, 75, 85, 92, 82, 88, 98, 92, 80],
            'labels': [f'Day {index}' for index in range(1, 11)],
        }

        return Response({
            'total_revenue': total_revenue,
            'daily_revenue': daily_revenue,
            'monthly_revenue': monthly_revenue,
            'payment_mode': payment_mode,
            'top_selling_items': top_selling_items,
            'peak_hours': peak_hours,
            'demand_prediction': demand_prediction,
        })

