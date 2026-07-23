from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('canteen_system', '0004_college_boundary_points'),
    ]

    operations = [
        migrations.AddField(
            model_name='timeslot',
            name='is_active',
            field=models.BooleanField(default=True),
        ),
        migrations.AlterModelOptions(
            name='timeslot',
            options={'ordering': ['date', 'start_time']},
        ),
        migrations.AlterUniqueTogether(
            name='timeslot',
            unique_together={('shop', 'date', 'start_time', 'end_time')},
        ),
    ]
