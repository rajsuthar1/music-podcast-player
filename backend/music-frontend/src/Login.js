import React, { useState } from 'react';

const Login = ({ setToken }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const endpoint = isRegistering ? '/api/register' : '/api/login';
    
    try {
      const response = await fetch(`http://localhost:5000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        if (isRegistering) {
          setMessage("Registration successful! Please login.");
          setIsRegistering(false);
        } else {
          // Store token and update App state
          localStorage.setItem('token', data.access_token);
          setToken(data.access_token);
        }
      } else {
        setMessage(data.error || data.msg || "Something went wrong");
      }
    } catch (err) {
      setMessage("Server error. Is your Flask backend running?");
    }
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <h1 style={titleStyle}>Music Hub</h1>
        <p style={subtitleStyle}>{isRegistering ? 'Create your account' : 'Welcome back'}</p>
        
        {message && <div style={messageStyle}>{message}</div>}

        <form onSubmit={handleSubmit} style={formStyle}>
          <input 
            type="email" 
            placeholder="Email Address" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
            required
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={inputStyle}
            required
          />
          <button type="submit" style={buttonStyle}>
            {isRegistering ? 'Sign Up' : 'Login'}
          </button>
        </form>

        <p style={toggleStyle} onClick={() => setIsRegistering(!isRegistering)}>
          {isRegistering ? 'Already have an account? Login' : "Don't have an account? Sign Up"}
        </p>
      </div>
    </div>
  );
};

// --- STYLES ---
const containerStyle = { display: 'flex', height: '100vh', width: '100vw', backgroundColor: '#121212', justifyContent: 'center', alignItems: 'center', color: 'white' };
const cardStyle = { backgroundColor: '#181818', padding: '40px', borderRadius: '12px', width: '350px', textAlign: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' };
const titleStyle = { color: '#1DB954', fontSize: '2.5rem', marginBottom: '10px' };
const subtitleStyle = { color: '#b3b3b3', marginBottom: '30px' };
const formStyle = { display: 'flex', flexDirection: 'column', gap: '15px' };
const inputStyle = { padding: '12px', borderRadius: '4px', border: 'none', backgroundColor: '#333', color: 'white' };
const buttonStyle = { padding: '12px', borderRadius: '30px', border: 'none', backgroundColor: '#1DB954', color: 'white', fontWeight: 'bold', cursor: 'pointer', marginTop: '10px' };
const toggleStyle = { marginTop: '20px', color: '#b3b3b3', cursor: 'pointer', fontSize: '0.9rem' };
const messageStyle = { backgroundColor: 'rgba(29, 185, 84, 0.1)', color: '#1DB954', padding: '10px', borderRadius: '4px', marginBottom: '15px', fontSize: '0.8rem' };

export default Login;