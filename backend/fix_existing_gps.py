import sqlite3
import os
import time
from geocoding_utils import geocode_location, reverse_geocode

def main():
    db_path = os.path.join(os.path.dirname(__file__), 'fixmycity.db')
    if not os.path.exists(db_path):
        print(f"Database not found at {db_path}")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # 1. Handle complaints with missing coordinates
    cursor.execute("SELECT id, location FROM complaints WHERE latitude IS NULL OR longitude IS NULL")
    missing = cursor.fetchall()
    
    print(f"Found {len(missing)} complaints without GPS.")
    failed = []
    
    for comp_id, loc_text in missing:
        print(f"Geocoding {comp_id}: '{loc_text}'...")
        lat, lng, display_loc = geocode_location(loc_text)
        if lat and lng:
            cursor.execute(
                "UPDATE complaints SET latitude = ?, longitude = ?, location = ? WHERE id = ?",
                (lat, lng, display_loc, comp_id)
            )
            print(f"  Success: {lat}, {lng} -> {display_loc}")
        else:
            print(f"  Failed to geocode '{loc_text}'")
            failed.append((comp_id, loc_text))
        time.sleep(1) # Nominatim 1 req/sec limit
    
    # 2. Handle complaints that have raw coordinates as location text
    # The requirement is: Replace coordinate text in location with "Area, City, State"
    cursor.execute("SELECT id, latitude, longitude, location FROM complaints WHERE latitude IS NOT NULL AND longitude IS NOT NULL")
    with_gps = cursor.fetchall()
    
    for comp_id, lat, lng, loc_text in with_gps:
        # Check if location text looks like coordinates
        is_coord_text = False
        try:
            parts = [p.strip() for p in loc_text.split(',')]
            if len(parts) == 2:
                float(parts[0])
                float(parts[1])
                is_coord_text = True
        except ValueError:
            pass
            
        if is_coord_text:
            print(f"Updating coordinate-only location for {comp_id} ({lat}, {lng})...")
            display_loc = reverse_geocode(lat, lng)
            if display_loc:
                cursor.execute(
                    "UPDATE complaints SET location = ? WHERE id = ?",
                    (display_loc, comp_id)
                )
                print(f"  Updated to: {display_loc}")
            time.sleep(1)

    conn.commit()
    
    # Report
    cursor.execute("SELECT COUNT(*) FROM complaints")
    total = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM complaints WHERE latitude IS NOT NULL AND longitude IS NOT NULL")
    with_pins = cursor.fetchone()[0]
    
    print("\n--- Final Report ---")
    print(f"Total tickets: {total}")
    print(f"Tickets with pins: {with_pins}")
    print(f"Tickets without GPS: {total - with_pins}")
    
    if failed:
        print("\nFailed to geocode:")
        for fid, floc in failed:
            print(f"ID: {fid}, Location: {floc}")
            
    conn.close()

if __name__ == "__main__":
    main()
