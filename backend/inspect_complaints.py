import sqlite3
import os

db_path = os.path.join(os.getcwd(), 'Fix_My_City', 'backend', 'fixmycity.db')
if not os.path.exists(db_path):
    print(f"Database not found at {db_path}")
else:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT id, citizen_name, location, latitude, longitude FROM complaints")
    rows = cursor.fetchall()
    print("Complaints in DB:")
    for row in rows:
        print(row)
    
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE latitude IS NULL OR longitude IS NULL")
    missing_gps = cursor.fetchone()[0]
    print(f"\nTotal complaints without GPS: {missing_gps}")
    
    conn.close()
