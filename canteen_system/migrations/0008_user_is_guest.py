from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('canteen_system', '0007_shop_is_timeslot_ordering_enabled'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='is_guest',
            field=models.BooleanField(default=False),
        ),
    ]
