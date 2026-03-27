import requests

# This is the local address where your app.py is running
BASE_URL = "http://127.0.0.1:5000/api"

def test_registration():
    print("\n--- Step 1: Testing User Registration ---")
    # We are sending a fake user to your new API
    data = {
        "username": "music_lover",
        "email": "test@example.com",
        "password": "mypassword123"
    }
    try:
        response = requests.post(f"{BASE_URL}/register", json=data)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.json()}")
    except Exception as e:
        print(f"Connection Error: {e}")

def test_login():
    print("\n--- Step 2: Testing Login & JWT Token ---")
    data = {
        "email": "test@example.com",
        "password": "mypassword123"
    }
    try:
        response = requests.post(f"{BASE_URL}/login", json=data)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            token = response.json().get('token')
            print("✅ SUCCESS: JWT Token Received!")
            print(f"Your Token starts with: {token[:20]}...")
        else:
            print(f"❌ FAILED: {response.json()}")
    except Exception as e:
        print(f"Connection Error: {e}")

if __name__ == "__main__":
    test_registration()
    test_login()