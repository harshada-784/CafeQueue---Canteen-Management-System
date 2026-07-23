import random
import threading
import logging
import os
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)


def generate_otp(length: int = 6) -> str:
    return ''.join(str(random.randint(0, 9)) for _ in range(length))

def _send_email(name: str, to_email: str, otp_code: str) -> None:
    """Send OTP via Brevo transactional email API."""
    import requests
    from django.conf import settings

    subject = "One-Time Passcode for Email Verification"
    html_content = (
        f"<p>Dear {name},</p>"
        f"<p>Your OTP is: <strong>{otp_code}</strong></p>"
        f"<p>This OTP expires in 10 minutes.<br>"
        f"Do not share this with anyone.</p>"
        f"<p>Best regards,<br>Cafe Queue Team</p>"
    )
    payload = {
        "sender": {
            "name": settings.BREVO_SENDER_NAME,
            "email": settings.BREVO_SENDER_EMAIL,
        },
        "to": [{"email": to_email, "name": name}],
        "subject": subject,
        "htmlContent": html_content,
    }
    headers = {
        "accept": "application/json",
        "api-key": settings.BREVO_API_KEY,
        "content-type": "application/json",
    }
    try:
        response = requests.post(
            "https://api.brevo.com/v3/smtp/email",
            json=payload,
            headers=headers,
            timeout=10,
        )
        if response.status_code in (200, 201):
            logger.warning(f"EMAIL OTP SENT to {to_email}")
        else:
            logger.warning(f"EMAIL OTP ERROR: {response.status_code} {response.text}")
    except Exception as e:
        logger.warning(f"EMAIL OTP ERROR: {type(e).__name__}: {e}")

        


def _send_sms(phone: str, otp_code: str) -> None:
    """Send OTP via Twilio SMS."""
    try:
        from twilio.rest import Client
        client = Client(
            os.environ.get('TWILIO_ACCOUNT_SID'),
            os.environ.get('TWILIO_AUTH_TOKEN')
        )
        client.messages.create(
            body=f"Your Cafe Queue OTP is: {otp_code}. Valid for 10 minutes. Do not share.",
            from_=os.environ.get('TWILIO_PHONE_NUMBER'),
            to=phone
        )
        logger.warning(f"SMS OTP SENT to {phone}")
    except Exception as e:
        logger.warning(f"SMS OTP ERROR: {type(e).__name__}: {e}")


def send_email_otp(user) -> None:
    """Send OTP via email — for college admin signup only."""
    from .models import OneTimePassword
    otp_code = generate_otp()
    OneTimePassword.objects.create(user=user, code=otp_code, otp_type='email')
    thread = threading.Thread(target=_send_email, args=(user.name, user.email, otp_code))
    thread.daemon = True
    thread.start()


def send_phone_otp(user):
    """Send OTP via SMS — for shop owners and students."""
    from .models import OneTimePassword
    otp_code = generate_otp()
    OneTimePassword.objects.create(user=user, code=otp_code, otp_type='phone')
    
    # Prepare response data to return
    response_data = {
        'otp_sent': True,
        'user': {
            'id': user.id,
            'username': user.username,
            'role': user.role,
        }
    }
    
    # Send SMS in background thread
    thread = threading.Thread(target=_send_sms, args=(user.phone, otp_code))
    thread.daemon = True
    thread.start()
    
    # Return response immediately
    return response_data


def combine_local_datetime(date_value, time_value):
    from django.utils import timezone

    naive_value = datetime.combine(date_value, time_value)
    if timezone.is_naive(naive_value):
        return timezone.make_aware(naive_value, timezone.get_current_timezone())
    return timezone.localtime(naive_value)


def sync_upcoming_shop_time_slots(shop, *, limit: int = 10, horizon_days: int = 7):
    from .models import TimeSlot
    from django.utils import timezone

    if shop.slot_duration_minutes <= 0 or shop.slot_capacity <= 0:
        return []

    now = timezone.localtime()
    duration = timedelta(minutes=shop.slot_duration_minutes)
    created_or_existing = []

    # If shop hours are not configured yet, fall back to a rolling schedule from "now".
    if not shop.opens_at or not shop.closes_at:
        cursor = now.replace(second=0, microsecond=0)
        minute_remainder = cursor.minute % shop.slot_duration_minutes
        if minute_remainder:
            cursor += timedelta(minutes=shop.slot_duration_minutes - minute_remainder)

        while len(created_or_existing) < limit:
            slot_end = cursor + duration
            slot, _ = TimeSlot.objects.get_or_create(
                shop=shop,
                date=cursor.date(),
                start_time=cursor.time(),
                end_time=slot_end.time(),
                defaults={
                    'capacity': shop.slot_capacity,
                    'booked_count': 0,
                    'is_active': True,
                },
            )
            created_or_existing.append(slot)
            cursor = slot_end

        return created_or_existing

    for day_offset in range(max(1, horizon_days)):
        slot_date = now.date() + timedelta(days=day_offset)
        day_start = combine_local_datetime(slot_date, shop.opens_at)
        day_end = combine_local_datetime(slot_date, shop.closes_at)

        if day_end <= day_start:
            continue

        cursor = day_start
        while cursor + duration <= day_end:
            slot_end = cursor + duration
            if slot_end > now:
                slot, _ = TimeSlot.objects.get_or_create(
                    shop=shop,
                    date=slot_date,
                    start_time=cursor.time(),
                    end_time=slot_end.time(),
                    defaults={
                        'capacity': shop.slot_capacity,
                        'booked_count': 0,
                        'is_active': True,
                    },
                )
                created_or_existing.append(slot)
                if len(created_or_existing) >= limit:
                    return created_or_existing
            cursor = slot_end

    return created_or_existing
