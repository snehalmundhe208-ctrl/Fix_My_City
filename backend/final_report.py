import sqlite3
import os

db_path = os.path.join(os.getcwd(), 'Fix_My_City', 'backend', 'fixmycity.db')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

cursor.execute("SELECT COUNT(*) FROM complaints")
total = cursor.fetchone()[0]

cursor.execute("SELECT COUNT(*) FROM complaints WHERE latitude IS NOT NULL AND longitude IS NOT NULL")
with_gps = cursor.fetchone()[0]

cursor.execute("SELECT id, location FROM complaints WHERE latitude IS NULL OR longitude IS NULL")
failed = cursor.fetchall()

print(f"Total tickets: {total}")
print(f"Pins shown (tickets with GPS): {with_gps}")
print(f"Tickets without GPS: {total - with_gps}")

if failed:
    print("\nTickets failing geocoding (no coordinates found):")
    for fid, floc in failed:
        print(f"- ID: {fid}, Location: {floc}")

conn.close()
