from django.core.management.base import BaseCommand
from django.utils import timezone
from decimal import Decimal
from datetime import timedelta
import random
from canteen_system.models import College, Shop, User, Order, MenuItem, TimeSlot, OrderItem


class Command(BaseCommand):
    help = 'Seed demo data for analytics'

    def handle(self, *args, **options):
        self.stdout.write('Seeding demo analytics data...')

        # Get or create a college
        college, created = College.objects.get_or_create(
            name='Demo College',
            defaults={
                'latitude': 12.9716,
                'longitude': 77.5946,
                'allowed_radius_meters': 500,
            }
        )

        # Create admin user
        admin, created = User.objects.get_or_create(
            username='admin',
            defaults={
                'name': 'College Admin',
                'email': 'admin@demo.com',
                'role': 'admin',
                'college': college,
                'is_staff': True,
            }
        )
        if created:
            admin.set_password('admin123')
            admin.save()

        # Create shops
        shops_data = [
            {'name': 'Cafeteria', 'code': 'CAF'},
            {'name': 'Stationery Shop', 'code': 'STA'},
            {'name': 'Book Store', 'code': 'BKS'},
            {'name': 'Food Court', 'code': 'FCT'},
        ]

        shops = []
        for shop_data in shops_data:
            shop, created = Shop.objects.get_or_create(
                name=shop_data['name'],
                college=college,
                defaults={
                    'code': shop_data['code'],
                    'is_active': True,
                }
            )
            shops.append(shop)

        # Create menu items for each shop
        menu_items = []
        for shop in shops:
            items_data = [
                {'name': 'Coffee', 'price': 25.00},
                {'name': 'Sandwich', 'price': 45.00},
                {'name': 'Pizza', 'price': 80.00},
            ]
            for item_data in items_data:
                item, created = MenuItem.objects.get_or_create(
                    shop=shop,
                    name=item_data['name'],
                    defaults={
                        'price': Decimal(str(item_data['price'])),
                        'is_active': True,
                    }
                )
                menu_items.append(item)

        # Create demo orders
        payment_methods = ['cash', 'online']
        statuses = ['paid']
        menu_items_by_shop = {shop.id: list(shop.menu_items.all()) for shop in shops}

        for i in range(200):  # Create 200+ demo orders for better data visualization
            shop = random.choice(shops)
            
            # Create different students for varied data
            student_idx = i % 30
            student, created = User.objects.get_or_create(
                username=f'customer{student_idx}',
                defaults={
                    'name': f'Customer {student_idx}',
                    'role': 'student',
                    'college': college,
                }
            )
            if created:
                student.set_password('customer123')
                student.save()

            # Create time slot with realistic distribution
            order_date = timezone.now().date() - timedelta(days=random.randint(0, 60))
            hour = random.choices(
                [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
                weights=[1, 2, 8, 15, 12, 6, 5, 4, 3, 10, 8, 2]
            )[0]
            start_time = timezone.now().time().replace(hour=hour, minute=0)
            
            time_slot, created = TimeSlot.objects.get_or_create(
                shop=shop,
                date=order_date,
                start_time=start_time,
                defaults={
                    'end_time': (timezone.datetime.combine(order_date, start_time) + timedelta(minutes=30)).time(),
                    'capacity': 15,
                }
            )

            # Varied order amounts based on time of day
            if hour in [12, 13, 18, 19]:  # Peak hours
                amount_range = random.randint(150, 400)
            else:
                amount_range = random.randint(50, 200)

            order = Order.objects.create(
                shop=shop,
                student=student,
                time_slot=time_slot,
                payment_method=random.choices(['cash', 'online'], weights=[0.6, 0.4])[0],
                total_amount=Decimal(str(amount_range)),
                status='paid',
                is_paid=True,
            )

            # Add multiple items per order
            num_items = random.randint(1, 5)
            shop_items = menu_items_by_shop.get(shop.id, [])
            for _ in range(num_items):
                if shop_items:
                    menu_item = random.choice(shop_items)
                    quantity = random.randint(1, 3)
                    OrderItem.objects.create(
                        order=order,
                        menu_item=menu_item,
                        name=menu_item.name,
                        price=menu_item.price,
                        quantity=quantity,
                    )

        self.stdout.write(self.style.SUCCESS('Demo analytics data seeded successfully!'))