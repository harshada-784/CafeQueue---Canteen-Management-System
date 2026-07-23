from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, College, Shop, TimeSlot, MenuItem, Order, Review, DeviceToken, OneTimePassword


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'name', 'email', 'phone', 'role', 'college', 'is_staff', 'is_superuser', 'is_active', 'is_banned', 'date_joined')
    list_filter = ('role', 'is_staff', 'is_superuser', 'is_active', 'is_banned', 'college', 'date_joined')
    search_fields = ('username', 'name', 'email', 'phone')
    ordering = ('-date_joined',)
    
    fieldsets = (
        (None, {'fields': ('username', 'password')}),
        ('Personal info', {'fields': ('name', 'email', 'phone')}),
        ('Permissions', {'fields': ('role', 'is_staff', 'is_superuser', 'is_active', 'is_banned', 'groups')}),
        ('College', {'fields': ('college',)}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )
    
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('username', 'name', 'email', 'phone', 'password1', 'password2', 'role'),
        }),
    )
    
    readonly_fields = ('date_joined', 'last_login')


@admin.register(College)
class CollegeAdmin(admin.ModelAdmin):
    list_display = ('name', 'created_by')
    search_fields = ('name', 'created_by__username')
    
    def get_readonly_fields(self, request, obj=None):
        if obj:  # editing existing object
            return ('created_by',)
        return ()


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'owner', 'college', 'is_active', 'created_at')
    list_filter = ('is_active', 'college', 'created_at')
    search_fields = ('name', 'code', 'owner__username')
    readonly_fields = ('created_at',)
    
    def get_readonly_fields(self, request, obj=None):
        if obj:  # editing existing object
            return ('created_at', 'code')
        return ('created_at',)


@admin.register(TimeSlot)
class TimeSlotAdmin(admin.ModelAdmin):
    list_display = ('shop', 'date', 'start_time', 'end_time', 'capacity', 'booked_count', 'is_active', 'is_available', 'spots_left')
    list_filter = ('shop', 'date', 'is_active')
    search_fields = ('shop__name',)
    readonly_fields = ('is_available', 'spots_left')


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ('shop', 'name', 'price', 'dietary_info', 'preparation_time_minutes', 'created_at')
    list_filter = ('shop', 'dietary_info', 'created_at')
    search_fields = ('name', 'shop__name')
    readonly_fields = ('created_at',)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'shop', 'student', 'status', 'total_amount', 'created_at')
    list_filter = ('status', 'shop', 'created_at')
    search_fields = ('id', 'shop__name', 'student__username')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('student', 'order', 'rating', 'is_flagged', 'created_at')
    list_filter = ('rating', 'is_flagged', 'created_at')
    search_fields = ('student__username', 'comment')
    readonly_fields = ('created_at',)


@admin.register(DeviceToken)
class DeviceTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'platform', 'created_at')
    list_filter = ('platform', 'created_at')
    search_fields = ['user__username']
    readonly_fields = ('created_at',)


@admin.register(OneTimePassword)
class OneTimePasswordAdmin(admin.ModelAdmin):
    list_display = ('user', 'code', 'otp_type', 'created_at')
    list_filter = ('otp_type', 'created_at')
    search_fields = ('user__username', 'code')
    readonly_fields = ('created_at',)
