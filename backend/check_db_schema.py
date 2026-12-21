import sqlite3
import os

def check_schema():
    db_path = os.path.join(os.path.dirname(__file__), 'fixmycity.db')
    print(f"Checking DB at: {db_path}")
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    print("--- complaints table ---")
    cursor.execute("PRAGMA table_info(complaints)")
    for col in cursor.fetchall():
        print(col)
        
    print("\n--- notifications table ---")
    cursor.execute("PRAGMA table_info(notifications)")
    for col in cursor.fetchall():
        print(col)
        
    print("\n--- users table ---")
    cursor.execute("PRAGMA table_info(users)")
    for col in cursor.fetchall():
        print(col)

    print("\n--- ticket_counters table ---")
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='ticket_counters'")
    res = cursor.fetchone()
    if res:
        print("Table exists")
        cursor.execute("SELECT * FROM ticket_counters")
        for row in cursor.fetchall():
            print(row)
    else:
        print("Table does NOT exist")

    conn.close()

if __name__ == "__main__":
    check_schema()
