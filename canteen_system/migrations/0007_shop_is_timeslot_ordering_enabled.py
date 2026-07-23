from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('canteen_system', '0006_shop_is_timeslot_ordering_enabled'),
    ]

    operations = [
        migrations.AddField(
            model_name='shop',
            name='is_timeslot_ordering_enabled',
            field=models.BooleanField(default=False),
        ),
    ]
