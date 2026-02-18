#!/bin/bash
set -e

echo "Waiting for PostgreSQL..."
while ! python -c "import psycopg2; psycopg2.connect(
    dbname='$DB_NAME',
    user='$DB_USER',
    password='$DB_PASSWORD',
    host='$DB_HOST',
    port='$DB_PORT'
)" 2>/dev/null; do
  sleep 1
done

echo "PostgreSQL ready."

python manage.py migrate --noinput
python manage.py collectstatic --noinput

exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2
