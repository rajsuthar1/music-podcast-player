import React, { useState, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

const AudioPlayer = ({ trackId }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const togglePlay = () => {
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    const current = audioRef.current.currentTime;
    const duration = audioRef.current.duration;
    if (duration) setProgress((current / duration) * 100);
  };

  const handleSeek = (e) => {
    const newTime = (e.target.value / 100) * audioRef.current.duration;
    audioRef.current.currentTime = newTime;
    setProgress(e.target.value);
  };

  return (
    <div style={playerContainerStyle}>
      {/* URL points to your Flask API from Day 5 */}
      <audio 
        ref={audioRef} 
        src={`http://localhost:5000/api/stream/${trackId}`}
        onTimeUpdate={handleTimeUpdate}
      />
      
      <div style={controlsStyle}>
        <button onClick={togglePlay} style={buttonStyle}>
          {isPlaying ? <Pause size={40} fill="white" /> : <Play size={40} fill="white" />}
        </button>

        <input 
          type="range" 
          value={progress} 
          onChange={handleSeek} 
          style={sliderStyle} 
        />
        
        <Volume2 size={24} color="gray" />
      </div>
    </div>
  );
};

// Simple styles to make it look like a real player bar
const playerContainerStyle = {
  position: 'fixed',
  bottom: 0,
  left: 0,
  width: '100%',
  backgroundColor: '#181818',
  padding: '20px',
  borderTop: '1px solid #282828'
};

const controlsStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '20px',
  maxWidth: '800px',
  margin: '0 auto'
};

const sliderStyle = {
  flexGrow: 1,
  cursor: 'pointer',
  accentColor: '#1DB954' // Spotify Green
};

const buttonStyle = {
  background: 'none',
  border: 'none',
  cursor: 'pointer'
};

export default AudioPlayer;