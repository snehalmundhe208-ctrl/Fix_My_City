import sqlite3
conn = sqlite3.connect('fixmycity.db')
cursor = conn.cursor()
cursor.execute("PRAGMA table_info(notifications);")
rows = cursor.fetchall()
for row in rows:
    print(row)
conn.close()
