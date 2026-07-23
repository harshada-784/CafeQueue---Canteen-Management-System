from django.db import models
from django.db.models import Q
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from .manager import UserManager
from rest_framework_simplejwt.tokens import RefreshToken
from django.utils.translation import gettext_lazy as _
from django.contrib.auth import authenticate
from django.conf import settings
from django.utils import timezone
import secrets
from decimal import Decimal
from math import radians, sin, cos, sqrt, atan2
import os


class College(models.Model):
    name = models.CharField(max_length=255, unique=True)
    #domain = models.CharField(max_length=255, blank=True, null=True, unique=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_colleges",
    )
    # Geofencing
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    boundary_points = models.JSONField(default=list, blank=True)
    allowed_radius_meters = models.IntegerField(default=500)

    def __str__(self) -> str:
        return self.name

    @staticmethod
    def _distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        radius = 6371000
        dlat = radians(lat2 - lat1)
        dlon = radians(lon2 - lon1)
        a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return radius * c

    def normalized_boundary_points(self) -> list[tuple[float, float]]:
        normalized: list[tuple[float, float]] = []
        for point in self.boundary_points or []:
            if not isinstance(point, dict):
                continue
            latitude = point.get('latitude')
            longitude = point.get('longitude')
            if latitude is None or longitude is None:
                continue
            try:
                normalized.append((float(latitude), float(longitude)))
            except (TypeError, ValueError):
                continue
        return normalized

    def has_boundary_configuration(self) -> bool:
        return bool(self.normalized_boundary_points()) or (
            self.latitude is not None and self.longitude is not None
        )

    @staticmethod
    def _point_in_polygon(lat: float, lon: float, polygon: list[tuple[float, float]]) -> bool:
        inside = False
        j = len(polygon) - 1
        for i in range(len(polygon)):
            lat_i, lon_i = polygon[i]
            lat_j, lon_j = polygon[j]
            intersects = ((lon_i > lon) != (lon_j > lon)) and (
                lat < (lat_j - lat_i) * (lon - lon_i) / ((lon_j - lon_i) or 1e-12) + lat_i
            )
            if intersects:
                inside = not inside
            j = i
        return inside

    @staticmethod
    def _point_to_segment_distance_meters(
        lat: float,
        lon: float,
        start: tuple[float, float],
        end: tuple[float, float],
    ) -> float:
        reference_lat = radians((start[0] + end[0] + lat) / 3)
        meters_per_degree_lat = 111320.0
        meters_per_degree_lon = 111320.0 * cos(reference_lat)

        px = lon * meters_per_degree_lon
        py = lat * meters_per_degree_lat
        x1 = start[1] * meters_per_degree_lon
        y1 = start[0] * meters_per_degree_lat
        x2 = end[1] * meters_per_degree_lon
        y2 = end[0] * meters_per_degree_lat

        dx = x2 - x1
        dy = y2 - y1
        if dx == 0 and dy == 0:
            return sqrt((px - x1) ** 2 + (py - y1) ** 2)

        projection = ((px - x1) * dx + (py - y1) * dy) / (dx ** 2 + dy ** 2)
        projection = max(0.0, min(1.0, projection))

        nearest_x = x1 + projection * dx
        nearest_y = y1 + projection * dy
        return sqrt((px - nearest_x) ** 2 + (py - nearest_y) ** 2)

    def _is_near_polygon(self, lat: float, lon: float, polygon: list[tuple[float, float]]) -> bool:
        if self.allowed_radius_meters <= 0:
            return False
        for index, start in enumerate(polygon):
            end = polygon[(index + 1) % len(polygon)]
            if self._point_to_segment_distance_meters(lat, lon, start, end) <= self.allowed_radius_meters:
                return True
        return False

    def is_within_boundary(self, lat: float, lon: float) -> bool:
        """Check if given coordinates are within or near the configured college boundary."""
        polygon = self.normalized_boundary_points()
        if len(polygon) >= 3:
            return self._point_in_polygon(lat, lon, polygon) or self._is_near_polygon(lat, lon, polygon)

        if self.latitude is None or self.longitude is None:
            return True

        distance = self._distance_meters(self.latitude, self.longitude, lat, lon)
        return distance <= self.allowed_radius_meters


class User(AbstractBaseUser, PermissionsMixin):
    ROLE_ADMIN = "admin"
    ROLE_STUDENT = "student"
    ROLE_OWNER = "owner"

    ROLE_CHOICES = (
        (ROLE_ADMIN, "Admin"),
        (ROLE_STUDENT, "Student"),
        (ROLE_OWNER, "Owner"),
    )

    id = models.BigAutoField(primary_key=True, editable=False)
    name = models.CharField(max_length=255, verbose_name=_("Name"))
    username = models.CharField(max_length=100, unique=True, verbose_name=_("Username"))
    email = models.EmailField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=15, blank=True, null=True)

    is_staff = models.BooleanField(default=False)
    is_superuser = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_banned = models.BooleanField(default=False)
    date_joined = models.DateTimeField(auto_now_add=True)
    last_login = models.DateTimeField(auto_now=True)

    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    college = models.ForeignKey(College, on_delete=models.CASCADE, null=True, blank=True)

    is_email_verified = models.BooleanField(default=False)
    is_phone_verified = models.BooleanField(default=False)
    is_guest = models.BooleanField(default=False)

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["name"]

    objects = UserManager()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['phone'],
                condition=Q(is_guest=False) & Q(phone__isnull=False),
                name='unique_non_guest_phone',
            ),
        ]

    def __str__(self) -> str:
        return self.get_username()

    def tokens(self) -> dict:
        refresh = RefreshToken.for_user(self)
        return {"refresh": str(refresh), "access": str(refresh.access_token)}

    @classmethod
    def signup_admin(cls, *, username: str, password: str, email: str | None, college=None):
        return cls.objects.create_user(
            name=username, username=username, password=password,
            role=cls.ROLE_ADMIN, email=email, college=college, is_staff=True,
        )

    @classmethod
    def signup_student(cls, *, name: str | None = None, username: str, password: str | None, phone: str, college=None):
        # If no password provided, set unusable password
        if password is None:
            # Use username as name if name not provided
            user_name = name if name else username
            user = cls.objects.create_user(
                name=user_name, username=username, password='temp123',  # Temporary password
                role=cls.ROLE_STUDENT, phone=phone, college=college,
            )
            user.set_unusable_password()
            user.save()
            return user
        else:
            # Use username as name if name not provided
            user_name = name if name else username
            return cls.objects.create_user(
                name=user_name, username=username, password=password,
                role=cls.ROLE_STUDENT, phone=phone, college=college,
            )

    @classmethod
    def signup_owner(cls, *, name: str, username: str, password: str | None, phone: str, college=None):
        # If no password provided, set unusable password
        if password is None:
            user = cls.objects.create_user(
                name=name, username=username, password='temp123',  # Temporary password
                role=cls.ROLE_OWNER, phone=phone, college=college,
            )
            user.set_unusable_password()
            user.save()
            return user
        else:
            return cls.objects.create_user(
                name=name, username=username, password=password,
                role=cls.ROLE_OWNER, phone=phone, college=college,
            )

    @staticmethod
    def login_with_credentials(*, username: str, password: str, request=None):
        return authenticate(request, username=username, password=password)

    @staticmethod
    def blacklist_refresh_token(refresh_token: str):
        token = RefreshToken(refresh_token)
        token.blacklist()


class OneTimePassword(models.Model):
    OTP_TYPE_EMAIL = 'email'
    OTP_TYPE_PHONE = 'phone'
    OTP_TYPE_CHOICES = (
        (OTP_TYPE_EMAIL, 'Email'),
        (OTP_TYPE_PHONE, 'Phone'),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="otps",
    )
    code = models.CharField(max_length=6)
    otp_type = models.CharField(max_length=10, choices=OTP_TYPE_CHOICES, default=OTP_TYPE_EMAIL)
    created_at = models.DateTimeField(auto_now_add=True)

    def is_expired(self) -> bool:
        return (timezone.now() - self.created_at).seconds > 600  # 10 min expiry

    def __str__(self) -> str:
        return f"OTP for {self.user_id} ({self.otp_type})"


class Shop(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="shop",
        null=True,
        blank=True,
    )
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="shops")
    code = models.CharField(max_length=20, null=True, blank=True)
    owner_display_name = models.CharField(max_length=255, null=True, blank=True)
    owner_phone = models.CharField(max_length=15, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_holiday_mode = models.BooleanField(default=False)
    # Operating hours
    opens_at = models.TimeField(null=True, blank=True)
    closes_at = models.TimeField(null=True, blank=True)
    # Slot config
    is_timeslot_ordering_enabled = models.BooleanField(default=False)
    slot_duration_minutes = models.IntegerField(default=15)
    slot_capacity = models.IntegerField(default=10)
    payout_email = models.EmailField(blank=True, null=True)
    payout_beneficiary_name = models.CharField(max_length=255, blank=True, null=True)
    payout_account_number = models.CharField(max_length=32, blank=True, null=True)
    payout_ifsc_code = models.CharField(max_length=16, blank=True, null=True)
    payout_pan = models.CharField(max_length=16, blank=True, null=True)
    shop_owner_upi_id = models.CharField(max_length=128, blank=True, null=True)
    razorpay_linked_account_id = models.CharField(max_length=64, blank=True, null=True)
    razorpay_product_id = models.CharField(max_length=64, blank=True, null=True)
    razorpay_account_status = models.CharField(max_length=32, blank=True, null=True)
    razorpay_product_status = models.CharField(max_length=32, blank=True, null=True)
    razorpay_last_synced_at = models.DateTimeField(blank=True, null=True)
    razorpay_sync_error = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.name} [{self.code}]"

    def is_open(self) -> bool:
        if self.is_holiday_mode or not self.is_active:
            return False
        if self.opens_at and self.closes_at:
            now = timezone.localtime().time()
            return self.opens_at <= now <= self.closes_at
        return True

    def can_accept_online_payments(self) -> bool:
        demo_settlements_enabled = os.environ.get('DEMO_RAZORPAY_SETTLEMENTS', '').lower() in {
            '1', 'true', 'yes'
        }
        if demo_settlements_enabled:
            return bool(
                self.shop_owner_upi_id and
                os.environ.get('RAZORPAY_KEY_ID') and
                os.environ.get('RAZORPAY_KEY_SECRET') and
                os.environ.get('BACKEND_PUBLIC_URL')
            )
        required_fields = [
            self.payout_email,
            self.payout_beneficiary_name,
            self.payout_account_number,
            self.payout_ifsc_code,
            self.payout_pan,
            self.razorpay_linked_account_id,
        ]
        return all(required_fields) and not self.razorpay_sync_error


class MenuItem(models.Model):
    DIET_VEG = 'veg'
    DIET_NON_VEG = 'non_veg'
    DIET_CHOICES = (
        (DIET_VEG, 'Veg'),
        (DIET_NON_VEG, 'Non-Veg'),
    )

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="menu_items")
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    image_url = models.URLField(max_length=500, null=True, blank=True)
    ingredients = models.TextField(blank=True, null=True)
    dietary_info = models.CharField(max_length=10, choices=DIET_CHOICES, default=DIET_VEG)
    preparation_time_minutes = models.IntegerField(default=10)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        unique_together = ("shop", "name")

    def __str__(self) -> str:
        return f"{self.shop.name}: {self.name} ({self.price})"

    @property
    def average_rating(self):
        reviews = self.reviews.all()
        if not reviews:
            return None
        return sum(r.rating for r in reviews) / len(reviews)



class TimeSlot(models.Model):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='time_slots')
    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    capacity = models.IntegerField(default=10)
    booked_count = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['date', 'start_time']
        unique_together = ('shop', 'date', 'start_time', 'end_time')

    @property
    def is_available(self) -> bool:
        return self.is_active and self.booked_count < self.capacity

    @property
    def spots_left(self) -> int:
        return max(0, self.capacity - self.booked_count)

    def __str__(self) -> str:
        return f"{self.shop.name} - {self.date} {self.start_time}-{self.end_time}"


class Order(models.Model):
    SETTLEMENT_STATUS_NOT_STARTED = 'not_started'
    SETTLEMENT_STATUS_SIMULATED_SUCCESS = 'simulated_success'
    SETTLEMENT_STATUS_SIMULATED_FAILED = 'simulated_failed'
    SETTLEMENT_STATUS_CHOICES = (
        (SETTLEMENT_STATUS_NOT_STARTED, 'Not Started'),
        (SETTLEMENT_STATUS_SIMULATED_SUCCESS, 'Simulated Success'),
        (SETTLEMENT_STATUS_SIMULATED_FAILED, 'Simulated Failed'),
    )
    PAYMENT_STATUS_NOT_STARTED = 'not_started'
    PAYMENT_STATUS_CREATED = 'created'
    PAYMENT_STATUS_PAID = 'paid'
    PAYMENT_STATUS_FAILED = 'failed'
    PAYMENT_STATUS_CHOICES = (
        (PAYMENT_STATUS_NOT_STARTED, 'Not Started'),
        (PAYMENT_STATUS_CREATED, 'Created'),
        (PAYMENT_STATUS_PAID, 'Paid'),
        (PAYMENT_STATUS_FAILED, 'Failed'),
    )
    STATUS_PENDING = 'pending'
    STATUS_PREPARING = 'preparing'
    STATUS_READY_TO_PICK = 'ready_to_pick'
    STATUS_PICKED = 'picked'
    STATUS_PAID = 'paid'
    STATUS_CANCELLED = 'cancelled'

    STATUS_CHOICES = (
        (STATUS_PENDING, 'Pending'),
        (STATUS_PREPARING, 'Preparing'),
        (STATUS_READY_TO_PICK, 'Ready to Pick'),
        (STATUS_PICKED, 'Picked'),
        (STATUS_PAID, 'Paid'),
        (STATUS_CANCELLED, 'Cancelled'),
    )

    PAYMENT_CASH = 'cash'
    PAYMENT_ONLINE = 'online'
    PAYMENT_CHOICES = (
        (PAYMENT_CASH, 'Cash'),
        (PAYMENT_ONLINE, 'Online'),
    )

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='orders')
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='orders'
    )
    time_slot = models.ForeignKey(TimeSlot, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
   # offer = models.ForeignKey(Offer, on_delete=models.SET_NULL, null=True, blank=True, related_name='orders')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    payment_method = models.CharField(max_length=10, choices=PAYMENT_CHOICES, default=PAYMENT_CASH)
    #subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    #discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal('0.00'))
    token_number = models.IntegerField(default=0)
    token_code = models.CharField(max_length=16, default='', blank=True)
    is_paid = models.BooleanField(default=False)
    is_picked = models.BooleanField(default=False)
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default=PAYMENT_STATUS_NOT_STARTED,
    )
    razorpay_order_id = models.CharField(max_length=64, blank=True, null=True)
    razorpay_payment_id = models.CharField(max_length=64, blank=True, null=True)
    razorpay_signature = models.CharField(max_length=255, blank=True, null=True)
    payment_error_description = models.TextField(blank=True, null=True)
    settlement_status = models.CharField(
        max_length=32,
        choices=SETTLEMENT_STATUS_CHOICES,
        default=SETTLEMENT_STATUS_NOT_STARTED,
    )
    settlement_recipient_upi = models.CharField(max_length=128, blank=True, null=True)
    settlement_reference = models.CharField(max_length=64, blank=True, null=True)
    settlement_processed_at = models.DateTimeField(blank=True, null=True)
    settlement_note = models.TextField(blank=True, null=True)
    special_instructions = models.TextField(blank=True, null=True)
    cancellation_reason = models.TextField(blank=True, null=True)
    # Location at time of order
    student_latitude = models.FloatField(null=True, blank=True)
    student_longitude = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f"Order #{self.id} - {self.shop.name} - {self.student.name}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    menu_item = models.ForeignKey(MenuItem, on_delete=models.SET_NULL, null=True, blank=True)
    name = models.CharField(max_length=255)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    def line_total(self) -> Decimal:
        return (self.price or Decimal('0.00')) * Decimal(self.quantity or 0)

    def __str__(self) -> str:
        return f"{self.name} x {self.quantity}"


class Review(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reviews'
    )
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='reviews', null=True, blank=True)
    menu_item = models.ForeignKey(MenuItem, on_delete=models.CASCADE, related_name='reviews', null=True, blank=True)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='reviews')
    rating = models.IntegerField()  # 1-5
    comment = models.TextField(blank=True, null=True)
    owner_reply = models.TextField(blank=True, null=True)
    is_flagged = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('student', 'order')

    def __str__(self) -> str:
        return f"Review by {self.student.username} - {self.rating}★"


class DeviceToken(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='device_tokens'
    )
    token = models.CharField(max_length=255, unique=True)
    platform = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Token for {self.user_id}"


class Offer(models.Model):
    DISCOUNT_TYPE_PERCENTAGE = 'percentage'
    DISCOUNT_TYPE_FIXED = 'fixed'
    DISCOUNT_TYPE_CHOICES = (
        (DISCOUNT_TYPE_PERCENTAGE, 'Percentage'),
        (DISCOUNT_TYPE_FIXED, 'Fixed Amount'),
    )

    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name='offers')
    title = models.CharField(max_length=255)
    description = models.TextField()
    discount_type = models.CharField(max_length=20, choices=DISCOUNT_TYPE_CHOICES)
    discount_value = models.DecimalField(max_digits=10, decimal_places=2)
    min_order_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    max_discount_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    validity_days = models.PositiveIntegerField()
    applicable_slots = models.PositiveIntegerField(default=0)  # 0 = all slots
    applicable_items = models.PositiveIntegerField(default=0)  # 0 = all items
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f"{self.shop.name} - {self.title}"

    def is_valid(self):
        """Check if offer is still valid based on creation date and validity period."""
        from django.utils import timezone
        expiry_date = self.created_at + timezone.timedelta(days=self.validity_days)
        return self.is_active and timezone.now() <= expiry_date

    def calculate_discount(self, order_amount):
        """Calculate discount amount based on offer rules."""
        if not self.is_valid() or (self.min_order_amount and order_amount < self.min_order_amount):
            return Decimal('0')

        if self.discount_type == self.DISCOUNT_TYPE_PERCENTAGE:
            discount = (order_amount * self.discount_value) / Decimal('100')
            if self.max_discount_amount:
                discount = min(discount, self.max_discount_amount)
        else:  # Fixed amount
            discount = self.discount_value

        return max(discount, Decimal('0'))



