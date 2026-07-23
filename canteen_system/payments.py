import base64
import hashlib
import hmac
import json
import os
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from urllib import error, request

from django.utils import timezone


RAZORPAY_API_BASE = os.environ.get('RAZORPAY_API_BASE', 'https://api.razorpay.com')
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', '')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', '')
RAZORPAY_ROUTE_BUSINESS_TYPE = os.environ.get('RAZORPAY_ROUTE_BUSINESS_TYPE', 'individual')
RAZORPAY_ROUTE_CATEGORY = os.environ.get('RAZORPAY_ROUTE_CATEGORY', 'food')
RAZORPAY_ROUTE_SUBCATEGORY = os.environ.get('RAZORPAY_ROUTE_SUBCATEGORY', 'restaurant')
RAZORPAY_ROUTE_REFERENCE_ID_ENABLED = os.environ.get('RAZORPAY_ROUTE_REFERENCE_ID_ENABLED', '').lower() in {
    '1', 'true', 'yes'
}
BACKEND_PUBLIC_URL = os.environ.get('BACKEND_PUBLIC_URL', '').rstrip('/')


class RazorpayConfigurationError(Exception):
    pass


class RazorpayAPIError(Exception):
    pass


@dataclass
class RazorpayResult:
    success: bool
    payload: dict[str, Any] | None = None
    error: str | None = None


def is_demo_settlement_enabled() -> bool:
    return os.environ.get('DEMO_RAZORPAY_SETTLEMENTS', '').lower() in {'1', 'true', 'yes'}


def is_razorpay_configured() -> bool:
    return bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET and BACKEND_PUBLIC_URL)


def _auth_header() -> str:
    token = base64.b64encode(f'{RAZORPAY_KEY_ID}:{RAZORPAY_KEY_SECRET}'.encode('utf-8')).decode('utf-8')
    return f'Basic {token}'


def _request(method: str, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:
        raise RazorpayConfigurationError('Razorpay credentials are not configured.')

    body = None
    if payload is not None:
        body = json.dumps(payload).encode('utf-8')

    req = request.Request(
        url=f'{RAZORPAY_API_BASE}{path}',
        data=body,
        method=method.upper(),
        headers={
            'Authorization': _auth_header(),
            'Content-Type': 'application/json',
        },
    )
    try:
        with request.urlopen(req, timeout=20) as response:
            return json.loads(response.read().decode('utf-8'))
    except error.HTTPError as exc:
        try:
            details = json.loads(exc.read().decode('utf-8'))
            message = details.get('error', {}).get('description') or details.get('description') or str(details)
        except Exception:
            message = exc.reason
        raise RazorpayAPIError(str(message)) from exc
    except error.URLError as exc:
        raise RazorpayAPIError(str(exc.reason)) from exc


def amount_to_paise(amount: Decimal | str | float) -> int:
    decimal_amount = Decimal(str(amount)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return int(decimal_amount * 100)


def build_callback_url(order_id: int) -> str:
    if not BACKEND_PUBLIC_URL:
        raise RazorpayConfigurationError('BACKEND_PUBLIC_URL is not configured.')
    return f'{BACKEND_PUBLIC_URL}/api/v1/payments/razorpay/callback/?order_id={order_id}'


def normalize_razorpay_phone(phone: str | None) -> str:
    digits = ''.join(char for char in (phone or '') if char.isdigit())
    if len(digits) < 8 or len(digits) > 15:
        raise RazorpayAPIError('Shop owner phone number must contain 8 to 15 digits for Razorpay onboarding.')
    return digits


def create_or_update_linked_account(shop) -> dict[str, Any]:
    from .models import Shop

    if not isinstance(shop, Shop):
        raise RazorpayAPIError('Invalid shop instance.')

    normalized_phone = normalize_razorpay_phone(shop.owner_phone)
    payload = {
        'phone': normalized_phone,
        'legal_business_name': shop.name,
        'customer_facing_business_name': shop.name,
        'profile': {
            'category': RAZORPAY_ROUTE_CATEGORY,
            'subcategory': RAZORPAY_ROUTE_SUBCATEGORY,
            'addresses': {
                'operation': {
                    'street1': shop.college.name[:50] or 'Campus',
                    'city': shop.college.name[:40] or 'Campus',
                    'state': 'NA',
                    'postal_code': '000000',
                    'country': 'IN',
                }
            },
        },
        'contact_name': shop.owner_display_name or shop.name,
        'legal_info': {
            'pan': (shop.payout_pan or '').upper(),
        },
    }
    if RAZORPAY_ROUTE_REFERENCE_ID_ENABLED:
        payload['reference_id'] = f'shop-{shop.id}'

    if shop.razorpay_linked_account_id:
        response = _request('PATCH', f"/v2/accounts/{shop.razorpay_linked_account_id}", payload)
    else:
        create_payload = {
            **payload,
            'type': 'route',
            'email': shop.payout_email,
            'business_type': RAZORPAY_ROUTE_BUSINESS_TYPE,
        }
        response = _request('POST', '/v2/accounts', create_payload)

    shop.razorpay_linked_account_id = response.get('id', shop.razorpay_linked_account_id)
    shop.razorpay_account_status = response.get('status')
    shop.razorpay_sync_error = ''
    shop.razorpay_last_synced_at = timezone.now()
    shop.save(update_fields=[
        'razorpay_linked_account_id',
        'razorpay_account_status',
        'razorpay_sync_error',
        'razorpay_last_synced_at',
        'updated_at',
    ])
    return response


def ensure_product_configuration(shop) -> dict[str, Any]:
    if not shop.razorpay_linked_account_id:
        raise RazorpayAPIError('Linked account is not configured.')

    if shop.razorpay_product_id:
        payload = {
            'settlements': {
                'account_number': shop.payout_account_number,
                'ifsc_code': (shop.payout_ifsc_code or '').upper(),
                'beneficiary_name': shop.payout_beneficiary_name,
            },
            'tnc_accepted': True,
            'ip': '127.0.0.1',
        }
        response = _request(
            'PATCH',
            f"/v2/accounts/{shop.razorpay_linked_account_id}/products/{shop.razorpay_product_id}",
            payload,
        )
    else:
        requested = _request(
            'POST',
            f"/v2/accounts/{shop.razorpay_linked_account_id}/products",
            {
                'product_name': 'payment_gateway',
                'tnc_accepted': True,
                'ip': '127.0.0.1',
            },
        )
        shop.razorpay_product_id = requested.get('id')
        shop.save(update_fields=['razorpay_product_id', 'updated_at'])
        return ensure_product_configuration(shop)

    shop.razorpay_product_status = (
        response.get('status')
        or response.get('activation_status')
        or response.get('tnc', {}).get('activation_status')
        or response.get('requested_configuration', {}).get('activation_status')
        or response.get('active_configuration', {}).get('activation_status')
    )
    shop.razorpay_sync_error = ''
    shop.razorpay_last_synced_at = timezone.now()
    shop.save(update_fields=[
        'razorpay_product_id',
        'razorpay_product_status',
        'razorpay_sync_error',
        'razorpay_last_synced_at',
        'updated_at',
    ])
    return response


def sync_shop_onboarding(shop) -> RazorpayResult:
    try:
        create_or_update_linked_account(shop)
        product_response = ensure_product_configuration(shop)
        return RazorpayResult(success=True, payload=product_response)
    except (RazorpayAPIError, RazorpayConfigurationError) as exc:
        shop.razorpay_sync_error = str(exc)
        shop.razorpay_last_synced_at = timezone.now()
        shop.save(update_fields=['razorpay_sync_error', 'razorpay_last_synced_at', 'updated_at'])
        return RazorpayResult(success=False, error=str(exc))


def create_transfer_order(order) -> dict[str, Any]:
    amount = amount_to_paise(order.total_amount)
    return _request(
        'POST',
        '/v1/orders',
        {
            'amount': amount,
            'currency': 'INR',
            'receipt': f'order-{order.id}',
            'notes': {
                'local_order_id': str(order.id),
                'shop_id': str(order.shop_id),
            },
            'transfers': [
                {
                    'account': order.shop.razorpay_linked_account_id,
                    'amount': amount,
                    'currency': 'INR',
                    'notes': {
                        'local_order_id': str(order.id),
                        'shop_name': order.shop.name,
                    },
                }
            ],
        },
    )


def create_standard_checkout_order(order) -> dict[str, Any]:
    amount = amount_to_paise(order.total_amount)
    return _request(
        'POST',
        '/v1/orders',
        {
            'amount': amount,
            'currency': 'INR',
            'receipt': f'order-{order.id}',
            'notes': {
                'local_order_id': str(order.id),
                'shop_id': str(order.shop_id),
                'settlement_mode': 'demo_upi' if is_demo_settlement_enabled() else 'standard',
            },
        },
    )


def create_checkout_order(order) -> dict[str, Any]:
    if is_demo_settlement_enabled():
        return create_standard_checkout_order(order)
    return create_transfer_order(order)


def create_demo_shop_payout(order) -> None:
    if not is_demo_settlement_enabled():
        return
    order.settlement_status = 'simulated_success'
    order.settlement_recipient_upi = order.shop.shop_owner_upi_id
    order.settlement_reference = f'DEMO-UPI-{order.id}'
    order.settlement_processed_at = timezone.now()
    order.settlement_note = 'Demo settlement recorded after successful Razorpay test payment.'
    order.save(update_fields=[
        'settlement_status',
        'settlement_recipient_upi',
        'settlement_reference',
        'settlement_processed_at',
        'settlement_note',
        'updated_at',
    ])


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    if not RAZORPAY_KEY_SECRET:
        raise RazorpayConfigurationError('Razorpay secret is not configured.')
    generated = hmac.new(
        RAZORPAY_KEY_SECRET.encode('utf-8'),
        f'{order_id}|{payment_id}'.encode('utf-8'),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(generated, signature)


def build_payment_callback_html(status_value: str, local_order_id: str, message: str) -> str:
    payload = json.dumps({
        'type': 'razorpay_payment_result',
        'status': status_value,
        'order_id': local_order_id,
        'message': message,
    })
    return f"""
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Payment Result</title>
  </head>
  <body style="font-family: sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh;">
    <script>
      (function() {{
        var payload = {payload};
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {{
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }}
      }})();
    </script>
    <div>
      <h2>{message}</h2>
      <p>You can close this window.</p>
    </div>
  </body>
</html>
"""
