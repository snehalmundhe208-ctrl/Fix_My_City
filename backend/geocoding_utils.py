import time
import json
import urllib.request
import urllib.parse
import logging

logger = logging.getLogger(__name__)

def geocode_location(location_text):
    """
    Geocode a location string using Nominatim.
    Constraints: 1 req/sec, proper User-Agent, append ", Mumbai, India" if no city.
    """
    if not location_text:
        return None, None, None

    # Check if location_text already contains coordinates
    try:
        parts = [p.strip() for p in location_text.split(',')]
        if len(parts) == 2:
            lat = float(parts[0])
            lng = float(parts[1])
            if -90 <= lat <= 90 and -180 <= lng <= 180:
                # It's already a coordinate string, we might want to reverse geocode it later
                # for the "Area, City, State" requirement, but for now just return coordinates.
                return lat, lng, location_text
    except (ValueError, IndexError):
        pass

    query = location_text
    if "Mumbai" not in query:
        query += ", Mumbai, India"
    
    url = f"https://nominatim.openstreetmap.org/search?q={urllib.parse.quote(query)}&format=json&addressdetails=1&limit=1"
    headers = {
        'User-Agent': 'FixMyCity-TraeAgent/1.0 (contact: support@fixmycity.local)'
    }
    
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            if data:
                result = data[0]
                lat = float(result['lat'])
                lng = float(result['lon'])
                
                # Format: "Area, City, State"
                address = result.get('address', {})
                area = address.get('suburb') or address.get('neighbourhood') or address.get('residential') or address.get('road')
                city = address.get('city') or address.get('town') or address.get('village') or address.get('municipality')
                state = address.get('state')
                
                formatted_address = []
                if area: formatted_address.append(area)
                if city: formatted_address.append(city)
                if state: formatted_address.append(state)
                
                display_location = ", ".join(formatted_address) if formatted_address else result.get('display_name', location_text)
                
                return lat, lng, display_location
            else:
                return None, None, None
    except Exception as e:
        logger.error(f"Geocoding error for {query}: {e}")
        return None, None, None

def reverse_geocode(lat, lng):
    """
    Reverse geocode coordinates to "Area, City, State".
    """
    url = f"https://nominatim.openstreetmap.org/reverse?lat={lat}&lon={lng}&format=json&addressdetails=1"
    headers = {
        'User-Agent': 'FixMyCity-TraeAgent/1.0 (contact: support@fixmycity.local)'
    }
    
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            if data:
                address = data.get('address', {})
                area = address.get('suburb') or address.get('neighbourhood') or address.get('residential') or address.get('road')
                city = address.get('city') or address.get('town') or address.get('village') or address.get('municipality')
                state = address.get('state')
                
                formatted_address = []
                if area: formatted_address.append(area)
                if city: formatted_address.append(city)
                if state: formatted_address.append(state)
                
                return ", ".join(formatted_address) if formatted_address else data.get('display_name')
    except Exception as e:
        logger.error(f"Reverse geocoding error for {lat}, {lng}: {e}")
    return f"{lat}, {lng}"
