from rest_framework import serializers
from django.db import transaction
from django.contrib.auth import authenticate
from rest_framework_simplejwt.tokens import RefreshToken, TokenError
from django.utils import timezone
from decimal import Decimal
from .models import (
    User, College, Shop, MenuItem, Order, OrderItem,
    DeviceToken, OneTimePassword, TimeSlot, Review, Offer
)
from .payments import is_demo_settlement_enabled, sync_shop_onboarding
from .utility import send_email_otp, send_phone_otp, sync_upcoming_shop_time_slots


def normalize_phone_number(value: str) -> str:
    value = (value or '').strip()
    has_plus = value.startswith('+')
    digits = ''.join(char for char in value if char.isdigit())
    if not digits:
        raise serializers.ValidationError('Please enter a valid mobile number.')
    if len(digits) < 10 or len(digits) > 15:
        raise serializers.ValidationError('Please enter a valid mobile number.')
    return f'+{digits}' if has_plus else digits


# ─────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────

class AdminRegisterSerializer(serializers.Serializer):
    college_name = serializers.CharField(max_length=255)
    username = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    password = serializers.CharField(min_length=6, write_only=True)
    password2 = serializers.CharField(min_length=6, write_only=True)

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({'password': 'Passwords do not match.'})
        if User.objects.filter(email=attrs['email']).exists():
            raise serializers.ValidationError({'email': 'An account with this email already exists.'})
        if User.objects.filter(username=attrs['username']).exists():
            raise serializers.ValidationError({'username': 'This username is already taken.'})
        if College.objects.filter(name=attrs['college_name']).exists():
            raise serializers.ValidationError({'college_name': 'A college with this name already exists.'})
        return attrs

    def create(self, validated_data):
        college_name = validated_data.pop('college_name')
        validated_data.pop('password2')
        
        # Create college first
        college = College.objects.create(
            name=college_name,
            created_by=None  # Will be set after user creation
        )
        
        # Create admin user
        user = User.signup_admin(
            username=validated_data['username'],
            password=validated_data['password'],
            email=validated_data['email'],
        )
        user.is_email_verified = False
        user.college = college
        college.created_by = user
        user.save(update_fields=['is_email_verified', 'college'])
        college.save(update_fields=['created_by'])
        
        send_email_otp(user)
        return user


class StudentRegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=15)
    college_id = serializers.IntegerField()

    def validate_phone(self, value):
        value = normalize_phone_number(value)
        if User.objects.filter(phone=value, is_guest=False).exists():
            raise serializers.ValidationError('An account with this phone already exists.')
        return value

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('This username is already taken.')
        return value

    def validate_college_id(self, value):
        if not College.objects.filter(id=value).exists():
            raise serializers.ValidationError('College not found.')
        return value

    def validate(self, attrs):
        college = College.objects.get(id=attrs['college_id'])
        return attrs

    def create(self, validated_data):
        college = College.objects.get(id=validated_data['college_id'])
        
        # Create student user without password (will be set during OTP verification)
        user = User.signup_student(
            username=validated_data['username'],
            password=None,  # Will be set during signup completion
            phone=validated_data['phone'],
            college=college,
        )
        
        send_phone_otp(user)
        return user


class AdminShopOwnerCreateSerializer(serializers.Serializer):
    owner_name = serializers.CharField(max_length=255)
    shop_name = serializers.CharField(max_length=255)
    phone = serializers.CharField(max_length=15)

    def validate_phone(self, value):
        value = normalize_phone_number(value)
        if User.objects.filter(phone=value, is_guest=False).exists():
            raise serializers.ValidationError('An account with this phone already exists.')
        return value

    def create(self, validated_data):
        admin: User = self.context['request'].user
        if not admin.college:
            raise serializers.ValidationError({'detail': 'Admin not associated with any college.'})
        
        # Generate simple E-Canteen ID (6 digits)
        import random
        e_canteen_id = f"{random.randint(100000, 999999)}"
        
        # Create shop
        shop = Shop.objects.create(
            name=validated_data['shop_name'].strip(),
            code=e_canteen_id,
            owner_display_name=validated_data['owner_name'].strip(),
            owner_phone=validated_data['phone'],
            college=admin.college,
            owner=None  # Will be set after user creation
        )
        
        # Generate username for shop owner
        base_username = validated_data['owner_name'].replace(' ', '').lower()
        username = base_username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1
        
        # Create shop owner user without auto-generated password
        user = User.signup_owner(
            name=validated_data['owner_name'],
            username=username,
            password=None,  # No password - user will set it during signup
            phone=validated_data['phone'],
            college=admin.college,
        )
        
        # Assign shop to owner
        shop.owner = user
        shop.save(update_fields=['owner'])
        
        return {
            'message': 'Shop owner created successfully',
            'e_canteen_id': e_canteen_id,
            'shop_owner': {
                'username': username,
                'phone': validated_data['phone'],
                'name': validated_data['owner_name']
            },
            'shop': {
                'name': validated_data['shop_name'],
                'code': e_canteen_id
            }
        }


class OwnerRegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=100)
    shop_code = serializers.CharField(max_length=20)

    def validate(self, attrs):
        try:
            shop = Shop.objects.get(code=attrs['shop_code'])
            if shop.owner:
                raise serializers.ValidationError({'shop_code': 'This shop already has an owner.'})
            
            # Assign shop to the registering user
            attrs['shop'] = shop
            return attrs
        except Shop.DoesNotExist:
            raise serializers.ValidationError({'shop_code': 'Invalid e-canteen ID.'})

    def create(self, validated_data):
        shop = validated_data['shop']
        username = validated_data['username']
        
        # Check if username is available
        if User.objects.filter(username=username).exists():
            raise serializers.ValidationError({'username': 'This username is already taken.'})
        
        # Create shop owner user with password (will be set during OTP verification)
        user = User.signup_owner(
            name=shop.owner_display_name,
            username=username,
            password=None,  # Will be set during signup completion
            phone=shop.owner_phone,
            college=shop.college,
        )
        
        # Assign user to shop
        shop.owner = user
        shop.save(update_fields=['owner'])
        
        # Send OTP for phone verification
        send_phone_otp(user)
        return user


class VerifyEmailOTPSerializer(serializers.Serializer):
    otp = serializers.CharField(max_length=6)
    college_name = serializers.CharField(required=False, allow_blank=True)
    username = serializers.CharField(required=False, allow_blank=True)

    def validate_otp(self, value):
        try:
            otp_obj = OneTimePassword.objects.select_related('user').filter(
                code=value, otp_type='email'
            ).latest('created_at')
            if otp_obj.is_expired():
                raise serializers.ValidationError('OTP has expired.')
            self.context['otp_obj'] = otp_obj
        except OneTimePassword.DoesNotExist:
            raise serializers.ValidationError('Invalid OTP.')
        return value

    @transaction.atomic
    def save(self):
        otp_obj = self.context['otp_obj']
        user = otp_obj.user
        college_name = self.validated_data.get('college_name', '')
        username = self.validated_data.get('username', '').strip()

        user.is_email_verified = True
        if username and not User.objects.filter(username=username).exclude(pk=user.pk).exists():
            user.username = username
        user.save(update_fields=['is_email_verified', 'username'])

        if user.role == User.ROLE_ADMIN and college_name:
            domain = user.email.split('@')[-1].lower() if user.email else None
            college, _ = College.objects.get_or_create(
                name=college_name,
                defaults={'domain': domain, 'created_by': user}
            )
            user.college = college
            user.save(update_fields=['college'])
        otp_obj.delete()
        return user


class VerifyPhoneOTPSerializer(serializers.Serializer):
    otp = serializers.CharField(max_length=6)
    username = serializers.CharField(required=False, allow_blank=True)

    def validate_otp(self, value):
        try:
            otp_obj = OneTimePassword.objects.select_related('user').filter(
                code=value, otp_type='phone'
            ).latest('created_at')
            if otp_obj.is_expired():
                raise serializers.ValidationError('OTP has expired.')
            self.context['otp_obj'] = otp_obj
        except OneTimePassword.DoesNotExist:
            raise serializers.ValidationError('Invalid OTP.')
        return value

    @transaction.atomic
    def save(self):
        otp_obj = self.context['otp_obj']
        user = otp_obj.user
        username = self.validated_data.get('username', '').strip()
        
        user.is_phone_verified = True
        if username and not User.objects.filter(username=username).exclude(pk=user.pk).exists():
            user.username = username
        
        # For passwordless signup, set a usable password automatically
        if not user.has_usable_password():
            import random
            import string
            temp_password = ''.join(random.choices(string.ascii_letters + string.digits, k=8))
            user.set_password(temp_password)
        
        user.save()
        otp_obj.delete()
        return user


class CollegeAdminLoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password', '')
        
        # Get request from context
        request = self.context.get('request')
        if not request:
            raise serializers.ValidationError({'detail': 'Request context not available.'})
        
        print(f"DEBUG: Login attempt - username={username}, password_length={len(password)}")
        
        # College Admin Login - Username + Password
        if not username:
            raise serializers.ValidationError({'username': 'Username is required.'})
        
        if not password:
            raise serializers.ValidationError({'password': 'Password is required.'})
        
        try:
            user = authenticate(request, username=username, password=password)
            if not user:
                raise serializers.ValidationError({'username': 'Invalid credentials.'})
            
            if user.role != User.ROLE_ADMIN:
                raise serializers.ValidationError({'username': 'This login is for college admins only.'})
            
            print(f"DEBUG: Admin login successful for {user.username}")
            tokens = user.tokens()
            return {
                'access': tokens.get('access'),
                'refresh': tokens.get('refresh'),
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'role': user.role,
                }
            }
        except Exception as e:
            print(f"DEBUG: Authentication error: {str(e)}")
            raise serializers.ValidationError({'username': 'Authentication failed.'})


class CollegeAdminLoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password', '')
        
        # Get request from context
        request = self.context.get('request')
        if not request:
            raise serializers.ValidationError({'detail': 'Request context not available.'})
        
        print(f"DEBUG: Login attempt - username={username}, password_length={len(password)}")
        
        # College Admin Login - Username + Password
        if not username:
            raise serializers.ValidationError({'username': 'Username is required.'})
        
        if not password:
            raise serializers.ValidationError({'password': 'Password is required.'})
        
        try:
            user = authenticate(request, username=username, password=password)
            if not user:
                raise serializers.ValidationError({'username': 'Invalid credentials.'})
            
            if user.role != User.ROLE_ADMIN:
                raise serializers.ValidationError({'username': 'This login is for college admins only.'})
            
            print(f"DEBUG: Admin login successful for {user.username}")
            tokens = user.tokens()
            return {
                'access': tokens.get('access'),
                'refresh': tokens.get('refresh'),
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'role': user.role,
                }
            }
        except Exception as e:
            print(f"DEBUG: Authentication error: {str(e)}")
            raise serializers.ValidationError({'username': 'Authentication failed.'})


class LoginSerializer(serializers.Serializer):
    phone = serializers.CharField(required=False)     # For phone-based login
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)  # Optional for OTP verification
    role = serializers.ChoiceField(choices=[User.ROLE_STUDENT, User.ROLE_OWNER], required=False)

    def validate(self, attrs):
        phone = attrs.get('phone')
        password = attrs.get('password', '')
        required_role = attrs.get('role')
        request = self.context.get('request')
        
        print(f"DEBUG: Login attempt - phone={phone}, password_length={len(password)}, role={required_role}")
        
        # Phone-based Login for Student/Shop Owner (no username required)
        if phone and not password:
            try:
                normalized_phone = normalize_phone_number(phone)
                user = User.objects.get(phone=normalized_phone, is_guest=False)
                print(f"DEBUG: Found user by phone: {user.username}, role={user.role}")
                
                if user.role not in (User.ROLE_STUDENT, User.ROLE_OWNER):
                    raise serializers.ValidationError({'phone': 'Phone login is only for students and shop owners.'})
                if required_role and user.role != required_role:
                    role_label = 'student/staff' if required_role == User.ROLE_STUDENT else 'shop owner'
                    raise serializers.ValidationError({
                        'phone': f'This number is not registered as a {role_label}. Please sign up first.'
                    })
                
                if user.is_banned:
                    raise serializers.ValidationError({'phone': 'Your account has been banned.'})
                
                # Send OTP for phone verification
                print(f"DEBUG: Sending phone OTP for {user.role}")
                response_data = send_phone_otp(user)
                print(f"DEBUG: send_phone_otp returned: {response_data}")
                return response_data
                
            except User.DoesNotExist:
                print(f"DEBUG: User.DoesNotExist for phone: {phone}")
                raise serializers.ValidationError({'phone': 'Phone number not found in system.'})
                
            except User.DoesNotExist:
                raise serializers.ValidationError({'phone': 'Phone number not found in system.'})
        
        # Phone + Password Login (for existing users who want direct login)
        elif phone and password:
            try:
                normalized_phone = normalize_phone_number(phone)
                user = authenticate(request, username=None, phone=normalized_phone, password=password)
                if not user:
                    raise serializers.ValidationError({'phone': 'Invalid credentials.'})
                
                if user.role not in (User.ROLE_STUDENT, User.ROLE_OWNER):
                    raise serializers.ValidationError({'phone': 'This login method is for students and shop owners only.'})
                if required_role and user.role != required_role:
                    role_label = 'student/staff' if required_role == User.ROLE_STUDENT else 'shop owner'
                    raise serializers.ValidationError({
                        'phone': f'This number is not registered as a {role_label}. Please sign up first.'
                    })
                
                print(f"DEBUG: Direct phone login successful for {user.username}")
                tokens = user.tokens()
                return {
                    'access': tokens.get('access'),
                    'refresh': tokens.get('refresh'),
                    'user': {
                        'id': user.id,
                        'username': user.username,
                        'role': user.role,
                    }
                }
                
            except Exception as e:
                print(f"DEBUG: Authentication error: {str(e)}")
                raise serializers.ValidationError({'phone': 'Authentication failed.'})
        
        else:
            raise serializers.ValidationError({'detail': 'Phone number is required for login.'})


class GuestLoginOTPSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=15)
    college_id = serializers.IntegerField()
    otp = serializers.CharField(max_length=6)

    def validate(self, attrs):
        phone = attrs['phone']
        college_id = attrs['college_id']
        otp = attrs['otp']
        
        # Verify college exists
        try:
            college = College.objects.get(id=college_id)
        except College.DoesNotExist:
            raise serializers.ValidationError({'college_id': 'Invalid college.'})
        
        # For guests, we'll use a simple OTP verification
        # In a real implementation, you'd store OTPs in a separate table for guests
        # For now, we'll accept any 6-digit OTP for guests
        if len(otp) != 6 or not otp.isdigit():
            raise serializers.ValidationError({'otp': 'Invalid OTP format.'})
        
        return {
            'phone': phone,
            'college_id': college_id,
            'college': college
        }

    def save(self):
        # For guests, we don't create user accounts
        # Just return the college info for guest access
        return {
            'message': 'Guest login successful',
            'phone': self.validated_data['phone'],
            'college_id': self.validated_data['college_id'],
            'college_name': self.validated_data['college'].name
        }


class GuestSendOTPSerializer(serializers.Serializer):
    college_id = serializers.IntegerField()
    username = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=15)
    latitude = serializers.FloatField()
    longitude = serializers.FloatField()

    def validate(self, attrs):
        try:
            college = College.objects.get(id=attrs['college_id'])
        except College.DoesNotExist:
            raise serializers.ValidationError({'college_id': 'Invalid college.'})

        if college.has_boundary_configuration() and not college.is_within_boundary(
            attrs['latitude'],
            attrs['longitude'],
        ):
            raise serializers.ValidationError({
                'location': 'You must be inside or near the selected college boundary.'
            })

        username = attrs['username'].strip()
        phone = normalize_phone_number(attrs['phone'])
        existing_user_with_username = User.objects.filter(username=username).first()
        existing_guest_with_phone = User.objects.filter(phone=phone, is_guest=True).order_by('-id').first()

        if existing_user_with_username and not existing_user_with_username.is_guest:
            raise serializers.ValidationError({'username': 'This username is already taken.'})

        if (
            existing_user_with_username and existing_user_with_username.is_guest and
            existing_guest_with_phone and existing_user_with_username.id != existing_guest_with_phone.id
        ):
            raise serializers.ValidationError({
                'detail': 'This guest username and phone belong to different accounts.'
            })

        attrs['college'] = college
        attrs['username'] = username
        attrs['phone'] = phone
        attrs['guest_user'] = existing_user_with_username if existing_user_with_username and existing_user_with_username.is_guest else existing_guest_with_phone
        return attrs

    def save(self):
        guest_user = self.validated_data['guest_user']
        college = self.validated_data['college']

        if guest_user:
            guest_user.username = self.validated_data['username']
            guest_user.phone = self.validated_data['phone']
            guest_user.college = college
            guest_user.role = User.ROLE_STUDENT
            guest_user.is_guest = True
            guest_user.name = self.validated_data['username']
            guest_user.save(update_fields=['username', 'phone', 'college', 'role', 'is_guest', 'name'])
        else:
            guest_user = User.objects.create_user(
                name=self.validated_data['username'],
                username=self.validated_data['username'],
                password='guest-temp-123',
                phone=self.validated_data['phone'],
                role=User.ROLE_STUDENT,
                college=college,
                is_guest=True,
                is_phone_verified=False,
            )
            guest_user.set_unusable_password()
            guest_user.save()

        send_phone_otp(guest_user)
        return {
            'otp_sent': True,
            'message': 'OTP sent successfully.',
            'user': {
                'id': guest_user.id,
                'username': guest_user.username,
                'role': guest_user.role,
                'is_guest': True,
            },
            'college_name': college.name,
        }


class GuestVerifyOTPSerializer(serializers.Serializer):
    college_id = serializers.IntegerField()
    username = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=15)
    otp = serializers.CharField(max_length=6)

    def validate(self, attrs):
        username = attrs['username'].strip()
        phone = normalize_phone_number(attrs['phone'])

        try:
            guest_user = User.objects.get(
                username=username,
                phone=phone,
                college_id=attrs['college_id'],
                role=User.ROLE_STUDENT,
                is_guest=True,
            )
        except User.DoesNotExist:
            raise serializers.ValidationError({'detail': 'Guest account not found. Please request OTP again.'})

        try:
            otp_obj = OneTimePassword.objects.filter(
                user=guest_user,
                code=attrs['otp'],
                otp_type='phone',
            ).latest('created_at')
        except OneTimePassword.DoesNotExist:
            raise serializers.ValidationError({'otp': 'Invalid OTP.'})

        if otp_obj.is_expired():
            raise serializers.ValidationError({'otp': 'OTP has expired.'})

        attrs['guest_user'] = guest_user
        attrs['otp_obj'] = otp_obj
        return attrs

    @transaction.atomic
    def save(self):
        guest_user: User = self.validated_data['guest_user']
        otp_obj: OneTimePassword = self.validated_data['otp_obj']

        guest_user.is_phone_verified = True
        guest_user.save(update_fields=['is_phone_verified'])
        otp_obj.delete()

        tokens = guest_user.tokens()
        return {
            'message': 'Guest login successful.',
            'id': guest_user.id,
            'name': guest_user.name,
            'username': guest_user.username,
            'role': guest_user.role,
            'is_guest': guest_user.is_guest,
            'college_id': guest_user.college_id,
            'college_name': guest_user.college.name if guest_user.college else '',
            'access_token': str(tokens['access']),
            'refresh_token': str(tokens['refresh']),
        }


class LogoutSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()

    def save(self):
        try:
            RefreshToken(self.validated_data['refresh_token']).blacklist()
        except TokenError:
            pass


# ─────────────────────────────────────────────
# COLLEGE
# ─────────────────────────────────────────────

class CollegeSerializer(serializers.ModelSerializer):
    class Meta:
        model = College
        fields = ['id', 'name', 'latitude', 'longitude', 'boundary_points', 'allowed_radius_meters']


class CollegeUpdateSerializer(serializers.ModelSerializer):
    boundary_points = serializers.ListField(
        child=serializers.DictField(),
        required=False,
    )

    class Meta:
        model = College
        fields = ['name', 'latitude', 'longitude', 'boundary_points', 'allowed_radius_meters']

    def validate_boundary_points(self, value):
        if value in (None, []):
            return []
        if len(value) < 3:
            raise serializers.ValidationError('You need at least 3 boundary points.')

        normalized = []
        for point in value:
            if not isinstance(point, dict):
                raise serializers.ValidationError('Each boundary point must be an object.')

            latitude = point.get('latitude')
            longitude = point.get('longitude')
            if latitude is None or longitude is None:
                raise serializers.ValidationError('Each boundary point must include latitude and longitude.')

            try:
                normalized.append({
                    'latitude': float(latitude),
                    'longitude': float(longitude),
                })
            except (TypeError, ValueError):
                raise serializers.ValidationError('Boundary coordinates must be valid numbers.')

        return normalized

    def update(self, instance, validated_data):
        boundary_points = validated_data.get('boundary_points')
        if boundary_points:
            latitudes = [point['latitude'] for point in boundary_points]
            longitudes = [point['longitude'] for point in boundary_points]
            validated_data.setdefault('latitude', sum(latitudes) / len(latitudes))
            validated_data.setdefault('longitude', sum(longitudes) / len(longitudes))
        return super().update(instance, validated_data)


# ─────────────────────────────────────────────
# SHOP
# ─────────────────────────────────────────────

class ShopSerializer(serializers.ModelSerializer):
    owner_id = serializers.IntegerField(source='owner.id', read_only=True)
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    average_rating = serializers.SerializerMethodField()
    min_price = serializers.SerializerMethodField()
    supports_online_payment = serializers.SerializerMethodField()
    masked_payout_account_number = serializers.SerializerMethodField()
    payment_setup_mode = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = [
            'id', 'code', 'name', 'description', 'owner_id', 'owner_username',
            'owner_display_name', 'owner_phone', 'is_active', 'is_holiday_mode',
            'opens_at', 'closes_at', 'is_timeslot_ordering_enabled',
            'slot_duration_minutes', 'slot_capacity',
            'payout_email', 'payout_beneficiary_name', 'payout_ifsc_code',
            'shop_owner_upi_id',
            'payout_pan', 'razorpay_linked_account_id', 'razorpay_product_id',
            'razorpay_account_status', 'razorpay_product_status',
            'razorpay_last_synced_at', 'razorpay_sync_error',
            'payment_setup_mode', 'supports_online_payment', 'masked_payout_account_number',
            'average_rating', 'min_price', 'created_at'
        ]

    def get_average_rating(self, obj):
        reviews = obj.reviews.all()
        if not reviews:
            return None
        return round(sum(r.rating for r in reviews) / len(reviews), 1)

    def get_min_price(self, obj):
        """Get the minimum price from active menu items for this shop."""
        menu_items = obj.menu_items.filter(is_active=True)
        if not menu_items:
            return 0
        return float(min(item.price for item in menu_items))

    def get_supports_online_payment(self, obj):
        return obj.can_accept_online_payments()

    def get_masked_payout_account_number(self, obj):
        if not obj.payout_account_number:
            return ''
        suffix = obj.payout_account_number[-4:]
        return f"{'*' * max(0, len(obj.payout_account_number) - 4)}{suffix}"

    def get_payment_setup_mode(self, obj):
        return 'demo_upi' if is_demo_settlement_enabled() else 'route'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        is_owner_view = bool(user and getattr(user, 'is_authenticated', False) and (
            user.role == User.ROLE_ADMIN or (user.role == User.ROLE_OWNER and instance.owner_id == user.id)
        ))
        if not is_owner_view:
            for key in [
                'payout_email',
                'payout_beneficiary_name',
                'payout_ifsc_code',
                'shop_owner_upi_id',
                'payout_pan',
                'razorpay_linked_account_id',
                'razorpay_product_id',
                'razorpay_account_status',
                'razorpay_product_status',
                'razorpay_last_synced_at',
                'razorpay_sync_error',
                'masked_payout_account_number',
            ]:
                data.pop(key, None)
        return data


class AdminShopCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    owner_name = serializers.CharField(required=False, allow_blank=True)
    owner_phone = serializers.CharField(required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)

    def create(self, validated_data):
        import secrets
        admin: User = self.context['request'].user
        if not admin.college:
            raise serializers.ValidationError({'detail': 'Admin not associated with any college.'})
        alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
        code = ''.join(secrets.choice(alphabet) for _ in range(12))
        shop = Shop.objects.create(
            name=validated_data['name'].strip(),
            description=validated_data.get('description', ''),
            owner=None,
            college=admin.college,
            code=code,
            owner_display_name=(validated_data.get('owner_name') or '').strip() or None,
            owner_phone=validated_data.get('owner_phone') or None,
        )
        return ShopSerializer(shop).data


class ShopUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shop
        fields = ['name', 'description', 'is_holiday_mode', 'opens_at', 'closes_at',
                  'is_timeslot_ordering_enabled', 'slot_duration_minutes', 'slot_capacity',
                  'payout_email', 'payout_beneficiary_name', 'payout_account_number',
                  'payout_ifsc_code', 'payout_pan', 'shop_owner_upi_id']

    def validate_payout_ifsc_code(self, value):
        if value:
            return value.upper()
        return value

    def validate_payout_pan(self, value):
        if value:
            return value.upper()
        return value

    def update(self, instance, validated_data):
        payout_fields = {
            'payout_email',
            'payout_beneficiary_name',
            'payout_account_number',
            'payout_ifsc_code',
            'payout_pan',
        }
        should_sync_payment = any(field in validated_data for field in payout_fields)
        upi_only_update = 'shop_owner_upi_id' in validated_data and not should_sync_payment
        instance = super().update(instance, validated_data)
        if upi_only_update:
            return instance
        if (
            should_sync_payment and
            not is_demo_settlement_enabled() and
            all(getattr(instance, field) for field in payout_fields)
        ):
            sync_shop_onboarding(instance)
        return instance


# ─────────────────────────────────────────────
# MENU
# ─────────────────────────────────────────────

class MenuItemSerializer(serializers.ModelSerializer):
    average_rating = serializers.SerializerMethodField()

    class Meta:
        model = MenuItem
        fields = [
            'id', 'name', 'description', 'price', 'image_url', 'ingredients',
            'dietary_info', 'preparation_time_minutes', 'is_active',
            'average_rating', 'created_at', 'updated_at'
        ]

    def get_average_rating(self, obj):
        return obj.average_rating


# ─────────────────────────────────────────────
# TIME SLOTS
# ─────────────────────────────────────────────

class TimeSlotSerializer(serializers.ModelSerializer):
    spots_left = serializers.IntegerField(read_only=True)
    is_available = serializers.BooleanField(read_only=True)

    class Meta:
        model = TimeSlot
        fields = ['id', 'date', 'start_time', 'end_time', 'capacity', 'booked_count', 'spots_left', 'is_available', 'is_active']


class UpcomingTimeSlotSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    date = serializers.DateField()
    start_time = serializers.TimeField()
    end_time = serializers.TimeField()
    capacity = serializers.IntegerField()
    booked_count = serializers.IntegerField()
    spots_left = serializers.IntegerField()
    is_available = serializers.BooleanField()
    is_active = serializers.BooleanField()


# ─────────────────────────────────────────────
# ORDERS
# ─────────────────────────────────────────────

class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ['id', 'name', 'price', 'quantity']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    student_name = serializers.CharField(source='student.name', read_only=True)
    shop_name = serializers.CharField(source='shop.name', read_only=True)
    time_slot = TimeSlotSerializer(read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'shop_name', 'student_name', 'status', 'payment_method',
            'is_paid', 'is_picked', 'token_code', 'token_number',
            'total_amount', 'payment_status', 'razorpay_order_id',
            'razorpay_payment_id', 'payment_error_description',
            'settlement_status', 'settlement_recipient_upi', 'settlement_reference',
            'settlement_processed_at', 'settlement_note',
            'special_instructions', 'cancellation_reason',
            'time_slot', 'items', 'created_at', 'updated_at'
        ]


class PlaceOrderItemSerializer(serializers.Serializer):
    menu_item_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)


class PlaceOrderSerializer(serializers.Serializer):
    shop_code = serializers.CharField(required=False)
    shop_id = serializers.IntegerField(required=False)
    items = PlaceOrderItemSerializer(many=True)
    time_slot_id = serializers.IntegerField(required=False)
    special_instructions = serializers.CharField(required=False, allow_blank=True)
    payment_method = serializers.ChoiceField(choices=['cash', 'online'], default='cash')
    discount_amount = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, min_value=Decimal('0.00'))
    latitude = serializers.FloatField(required=False)
    longitude = serializers.FloatField(required=False)

    def validate(self, attrs):
        request = self.context['request']
        user: User = request.user
        errors = {}
        if user.role != User.ROLE_STUDENT:
            errors['detail'] = 'Only students can place orders.'
        if not attrs.get('shop_code') and not attrs.get('shop_id'):
            errors['shop'] = 'Provide shop_code or shop_id.'
        if not attrs.get('items'):
            errors['items'] = 'No items provided.'
        if errors:
            raise serializers.ValidationError(errors)

        discount_amount = attrs.get('discount_amount', Decimal('0.00'))
        if discount_amount < Decimal('0.00'):
            raise serializers.ValidationError({'discount_amount': 'Discount amount cannot be negative.'})

        # Geofencing
        lat = attrs.get('latitude')
        lon = attrs.get('longitude')
        if user.college and user.college.has_boundary_configuration():
            if lat is None or lon is None:
                raise serializers.ValidationError({
                    'location': 'Location access is required to place orders for this college.'
                })
            if not user.college.is_within_boundary(lat, lon):
                raise serializers.ValidationError({
                    'location': 'You must be inside or near the college boundary to place an order.'
                })
        return attrs

    def create(self, validated_data):
        request = self.context['request']
        student: User = request.user

        if validated_data.get('shop_id'):
            shop = Shop.objects.get(id=validated_data['shop_id'], college=student.college)
        else:
            shop = Shop.objects.get(code=validated_data['shop_code'], college=student.college)

        if not shop.is_open():
            raise serializers.ValidationError({'shop': 'Shop is currently closed.'})

        if shop.is_timeslot_ordering_enabled and not validated_data.get('time_slot_id'):
            raise serializers.ValidationError({
                'time_slot_id': 'Please select a time slot for this shop.'
            })

        with transaction.atomic():
            time_slot = None
            if validated_data.get('time_slot_id'):
                sync_upcoming_shop_time_slots(shop, limit=14, horizon_days=14)
                try:
                    time_slot = TimeSlot.objects.select_for_update().get(
                        id=validated_data['time_slot_id'], shop=shop
                    )
                    if not time_slot.is_active:
                        raise serializers.ValidationError({'time_slot_id': 'This time slot is inactive.'})
                    if not time_slot.is_available:
                        raise serializers.ValidationError({'time_slot_id': 'This time slot is fully booked.'})
                    time_slot.booked_count += 1
                    time_slot.save(update_fields=['booked_count'])
                except TimeSlot.DoesNotExist:
                    raise serializers.ValidationError({'time_slot_id': 'Time slot not found.'})

            order = Order.objects.create(
                shop=shop,
                student=student,
                time_slot=time_slot,
                status=Order.STATUS_PENDING,
                payment_method=validated_data.get('payment_method', 'cash'),
                special_instructions=validated_data.get('special_instructions', ''),
                student_latitude=validated_data.get('latitude'),
                student_longitude=validated_data.get('longitude'),
            )

            subtotal = Decimal('0.00')
            for it in validated_data['items']:
                mi = MenuItem.objects.get(id=it['menu_item_id'], shop=shop, is_active=True)
                qty = int(it['quantity'])
                oi = OrderItem.objects.create(
                    order=order, menu_item=mi, name=mi.name, price=mi.price, quantity=qty
                )
                subtotal += oi.line_total()

            today = timezone.localdate()
            last = Order.objects.filter(shop=shop, created_at__date=today).exclude(
                id=order.id
            ).order_by('-token_number').first()
            next_num = (last.token_number if last else 0) + 1

            discount_amount = validated_data.get('discount_amount', Decimal('0.00'))
            if discount_amount > subtotal:
                raise serializers.ValidationError({'discount_amount': 'Discount cannot exceed subtotal.'})

            order.total_amount = subtotal - discount_amount
            order.token_number = next_num
            order.token_code = f"TK{next_num:03d}"
            if order.payment_method == Order.PAYMENT_ONLINE:
                order.payment_status = Order.PAYMENT_STATUS_CREATED
            order.save()
            return order


class OnlineOrderInitSerializer(serializers.Serializer):
    shop_id = serializers.IntegerField(required=False)
    shop_code = serializers.CharField(required=False)
    items = PlaceOrderItemSerializer(many=True)
    time_slot_id = serializers.IntegerField(required=False)
    special_instructions = serializers.CharField(required=False, allow_blank=True)
    discount_amount = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, min_value=Decimal('0.00'))
    latitude = serializers.FloatField(required=False)
    longitude = serializers.FloatField(required=False)

    def validate(self, attrs):
        attrs['payment_method'] = Order.PAYMENT_ONLINE
        return PlaceOrderSerializer(context=self.context).validate(attrs)

    def create(self, validated_data):
        serializer = PlaceOrderSerializer(
            data={**validated_data, 'payment_method': Order.PAYMENT_ONLINE},
            context=self.context,
        )
        serializer.is_valid(raise_exception=True)
        return serializer.save()


# ─────────────────────────────────────────────
# REVIEWS
# ─────────────────────────────────────────────

class ReviewSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source='student.name', read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'student_name', 'rating', 'comment', 'owner_reply', 'is_flagged', 'created_at']
        read_only_fields = ['owner_reply', 'is_flagged', 'created_at']


class CreateReviewSerializer(serializers.Serializer):
    order_id = serializers.IntegerField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(required=False, allow_blank=True)

    def validate_order_id(self, value):
        request = self.context['request']
        try:
            order = Order.objects.get(id=value, student=request.user, status=Order.STATUS_COMPLETED)
            self.context['order'] = order
        except Order.DoesNotExist:
            raise serializers.ValidationError('Order not found or not completed.')
        if Review.objects.filter(student=request.user, order_id=value).exists():
            raise serializers.ValidationError('You have already reviewed this order.')
        return value

    def create(self, validated_data):
        order = self.context['order']
        return Review.objects.create(
            student=self.context['request'].user,
            shop=order.shop,
            order=order,
            rating=validated_data['rating'],
            comment=validated_data.get('comment', ''),
        )


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'name', 'username', 'email', 'phone', 'role', 'is_guest', 'is_banned', 'date_joined']


# ─────────────────────────────────────────────
# OFFERS
# ─────────────────────────────────────────────

class OfferSerializer(serializers.ModelSerializer):
    class Meta:
        model = Offer
        fields = [
            'id', 'shop', 'title', 'description', 'discount_type', 'discount_value',
            'min_order_amount', 'max_discount_amount', 'validity_days',
            'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'shop', 'created_at', 'updated_at']

    def validate_discount_value(self, value):
        """Validate discount value based on discount type."""
        if self.initial_data.get('discount_type') == Offer.DISCOUNT_TYPE_PERCENTAGE:
            if value < 0 or value > 100:
                raise serializers.ValidationError("Percentage discount must be between 0 and 100.")
        elif self.initial_data.get('discount_type') == Offer.DISCOUNT_TYPE_FIXED:
            if value < 0:
                raise serializers.ValidationError("Fixed discount amount must be positive.")
        return value

    def validate(self, attrs):
        """Cross-field validation."""
        discount_type = attrs.get('discount_type')
        discount_value = attrs.get('discount_value')
        min_order_amount = attrs.get('min_order_amount')
        max_discount_amount = attrs.get('max_discount_amount')

        # For percentage discounts, max_discount_amount is required
        if discount_type == Offer.DISCOUNT_TYPE_PERCENTAGE and not max_discount_amount:
            raise serializers.ValidationError({
                'max_discount_amount': 'Maximum discount amount is required for percentage discounts.'
            })

        # Validate max_discount_amount is not more than min_order_amount
        if min_order_amount and max_discount_amount:
            if max_discount_amount > min_order_amount:
                raise serializers.ValidationError({
                    'max_discount_amount': 'Maximum discount amount cannot be greater than minimum order amount.'
                })

        return attrs
