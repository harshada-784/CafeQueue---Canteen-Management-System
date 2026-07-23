from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    # Auth
    AdminRegisterView, StudentRegisterView, OwnerRegisterView,
    VerifyEmailOTPView, VerifyPhoneOTPView, GuestLoginOTPView,
    GuestSendOTPView, GuestVerifyOTPView,
    LoginView, LogoutView, DeleteAccountView,
    CollegeAdminLoginView, AdminShopOwnerCreateView,
    # College
    CollegeListView, CollegeDetailView,
    # Shops
    AdminShopListCreateView, AdminShopDetailView,
    CollegeShopsListView, OwnerMyShopView,
    # Menu
    OwnerMenuListCreateView, OwnerMenuItemDetailView, ShopMenuPublicView,
    # Time Slots
    TimeSlotsView,
    # Orders
    StudentOrdersView, StudentOrderCancelView, OnlineOrderInitView, RazorpayCallbackView,
    OwnerOrdersView, OwnerOrderDetailView,
    # Reviews
    CreateReviewView, ShopReviewsView, OwnerReplyReviewView, FlagReviewView,
    # Admin - User Management
    AdminUserListView, AdminBanUserView,
    # Misc
    GlobalSearchView, RegisterDeviceTokenView,
    # Offers
    OfferListCreateView, OfferDetailView, CollegeOffersView, ShopOffersView,
    # Analytics
    ShopPerformanceView, PaymentBreakdownView, RevenueSummaryView,
    CustomerAnalyticsView, EnhancedCollegeAdminAnalyticsView, ShopOwnerAnalyticsView,
)

urlpatterns = [
    # ── Auth ─────────────────────────────────────
    path('signup/admin/', AdminRegisterView.as_view()),
    path('signup/student/', StudentRegisterView.as_view()),
    path('signup/owner/', OwnerRegisterView.as_view()),
    path('admin/create-shop-owner/', AdminShopOwnerCreateView.as_view()),
    path('verify/email/', VerifyEmailOTPView.as_view()),
    path('verify/phone/', VerifyPhoneOTPView.as_view()),
    path('verify/guest/', GuestLoginOTPView.as_view()),
    path('guest/send-otp/', GuestSendOTPView.as_view()),
    path('guest/verify-otp/', GuestVerifyOTPView.as_view()),
    path('login/', LoginView.as_view()),
    path('login/college-admin/', CollegeAdminLoginView.as_view()),
    path('logout/', LogoutView.as_view()),
    path('delete-account/', DeleteAccountView.as_view()),
    
    # ── JWT Token Refresh ───────────────────────
    path('auth/token/refresh/', TokenRefreshView.as_view()),

    # ── College ───────────────────────────────
    path('colleges/', CollegeListView.as_view()),
    path('college/', CollegeDetailView.as_view()),
    path('admin/users/', AdminUserListView.as_view()),
    path('admin/assign-college/', AdminUserListView.as_view()),

    # ── Shops ─────────────────────────────────
    path('shops/', AdminShopListCreateView.as_view()),
    path('shops/<int:pk>/', AdminShopDetailView.as_view()),
    path('shops/college/', CollegeShopsListView.as_view()),
    path('shops/me/', OwnerMyShopView.as_view()),

    # ── Menu ──────────────────────────────────
    path('menu/', OwnerMenuListCreateView.as_view()),
    path('menu/<int:item_id>/', OwnerMenuItemDetailView.as_view()),
    path('shop-menu/', ShopMenuPublicView.as_view()),

    # ── Time Slots ────────────────────────────
    path('time-slots/', TimeSlotsView.as_view()),

    # ── Orders ────────────────────────────────
    path('orders/', StudentOrdersView.as_view()),
    path('orders/online/init/', OnlineOrderInitView.as_view()),
    path('orders/<int:order_id>/cancel/', StudentOrderCancelView.as_view()),
    path('orders/owner/', OwnerOrdersView.as_view()),
    path('orders/owner/<int:order_id>/', OwnerOrderDetailView.as_view()),
    path('payments/razorpay/callback/', RazorpayCallbackView.as_view()),

    # ── Reviews ───────────────────────────────
    path('reviews/', CreateReviewView.as_view()),
    path('reviews/shop/<int:shop_id>/', ShopReviewsView.as_view()),
    path('reviews/<int:review_id>/reply/', OwnerReplyReviewView.as_view()),
    path('reviews/<int:review_id>/flag/', FlagReviewView.as_view()),

    # ── Admin - User Management ───────────────
    path('admin/users/', AdminUserListView.as_view()),
    path('admin/users/<int:user_id>/ban/', AdminBanUserView.as_view()),

    # ── Misc ──────────────────────────────────
    path('search/', GlobalSearchView.as_view()),
    path('device-token/', RegisterDeviceTokenView.as_view()),

    # ── Offers ───────────────────────────────
    path('offers/', OfferListCreateView.as_view()),
    path('offers/<int:offer_id>/', OfferDetailView.as_view()),
    path('offers/college/', CollegeOffersView.as_view()),
    path('offers/shop/<int:shop_id>/', ShopOffersView.as_view()),
    path('admin/analytics/shop-performance/', ShopPerformanceView.as_view()),
    path('admin/analytics/payment-breakdown/', PaymentBreakdownView.as_view()),
    path('admin/analytics/revenue-summary/', RevenueSummaryView.as_view()),
    path('admin/analytics/enhanced/', EnhancedCollegeAdminAnalyticsView.as_view()),
    path('customer/analytics/', CustomerAnalyticsView.as_view()),
    path('owner/analytics/', ShopOwnerAnalyticsView.as_view()),
]
