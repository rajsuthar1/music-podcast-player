import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Play, Pause, Volume2, VolumeX, RotateCcw, Loader2, 
  AlertCircle, FastForward, Rewind 
} from 'lucide-react';
import Visualizer from './Visualizer';

const formatTime = (seconds) => {
  if (seconds === null || isNaN(seconds) || !isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const AudioPlayer = ({ track }) => {
  const audioRef = useRef(null);

  // Playback States
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.7); 
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState(null);

  // Resume Logic States
  const [hasResumePoint, setHasResumePoint] = useState(false);
  const [savedTimestamp, setSavedTimestamp] = useState(0);

  // Use the globalId we defined in App.js for consistent storage
  const trackKey = track?.globalId || `track-${track?.id}`;

  const getAudioUrl = useCallback((url) => {
    if (!url) return '';
    // If it's already an absolute URL (like our proxy or itunes), return it
    if (url.startsWith('http')) return url;
    // Otherwise, it's a relative path from our backend
    return `http://127.0.0.1:5000${url.startsWith('/') ? '' : '/'}${url}`;
  }, []);

  useEffect(() => {
    if (track) {
      setError(null);
      setIsPlaying(false); 
      setIsBuffering(false);
      setCurrentTime(0);
      setProgress(0);
      setDuration(0); 

      // Check for resume point using the unique globalId
      const savedTime = localStorage.getItem(`resume_pos_${trackKey}`);
      if (savedTime && parseFloat(savedTime) > 5) {
        setSavedTimestamp(parseFloat(savedTime));
        setHasResumePoint(true);
      } else {
        setHasResumePoint(false);
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.load();
        audioRef.current.volume = isMuted ? 0 : volume;
      }
    }
  }, [track, trackKey, isMuted, volume]);

  const togglePlay = async () => {
    if (!audioRef.current || error) return;
    try {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              setIsPlaying(true);
              setHasResumePoint(false);
              setError(null);
            })
            .catch(err => {
              console.error("Playback blocked:", err);
              setIsPlaying(false);
            });
        }
      }
    } catch (err) {
      setError("Playback failed");
    }
  };

  const skipForward = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.min(audioRef.current.currentTime + 15, duration);
    }
  };

  const skipBackward = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(audioRef.current.currentTime - 15, 0);
    }
  };

  const handleResumeClick = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = savedTimestamp;
      togglePlay();
      setHasResumePoint(false);
    }
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const current = audioRef.current.currentTime;
    const total = audioRef.current.duration;
    
    setCurrentTime(current);
    if (total && isFinite(total)) {
      setDuration(total);
      setProgress((current / total) * 100);
    }

    // Save progress for resume functionality
    if (trackKey && current > 5 && Math.floor(current) % 5 === 0) {
      localStorage.setItem(`resume_pos_${trackKey}`, current);
    }
  };

  const handleSeek = (e) => {
    if (!audioRef.current) return;
    const total = audioRef.current.duration;
    if (total && isFinite(total)) {
      const newPercent = parseFloat(e.target.value);
      const newTime = (newPercent / 100) * total;
      audioRef.current.currentTime = newTime;
      setProgress(newPercent);
    }
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
      setIsMuted(val === 0);
    }
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    const newMuteState = !isMuted;
    setIsMuted(newMuteState);
    audioRef.current.volume = newMuteState ? 0 : volume;
  };

  return (
    <div style={playerContainerStyle}>
      <div style={visualizerWrapperStyle}>
        {error ? (
          <div style={errorOverlayStyle}>
            <AlertCircle color="#ff4d4d" size={18} />
            <span style={{ marginLeft: '10px' }}>{error}</span>
            <button onClick={() => window.location.reload()} style={retryButtonStyle}>Retry</button>
          </div>
        ) : (
          <Visualizer key={`viz-${trackKey}`} audioRef={audioRef} isPlaying={isPlaying} />
        )}
      </div>

      <div style={bottomControlsWrapper}>
        <div style={trackInfoStyle}>
          <div style={trackTitleStyle}>{track.title || "Unknown Title"}</div>
          <div style={trackArtistStyle}>{track.artist || "Unknown Artist"}</div>
          {hasResumePoint && !isPlaying && (
            <button onClick={handleResumeClick} style={resumeButtonStyle}>
              <RotateCcw size={12} style={{ marginRight: '5px' }} />
              Resume from {formatTime(savedTimestamp)}
            </button>
          )}
        </div>

        <div style={controlsStyle}>
          <div style={mainButtonsRow}>
            <button onClick={skipBackward} style={secondaryButtonStyle}>
              <Rewind size={22} fill={isPlaying ? "#1DB954" : "none"} color={isPlaying ? "#1DB954" : "#b3b3b3"} />
            </button>
            
            <button onClick={togglePlay} style={playButtonStyle} disabled={!!error}>
              {isBuffering ? (
                <Loader2 className="animate-spin" color="#1DB954" size={42} />
              ) : isPlaying ? (
                <div style={circleBg}><Pause fill="black" color="black" size={24} /></div>
              ) : (
                <div style={circleBg}><Play fill="black" color="black" size={24} style={{marginLeft: '2px'}} /></div>
              )}
            </button>

            <button onClick={skipForward} style={secondaryButtonStyle}>
              <FastForward size={22} fill={isPlaying ? "#1DB954" : "none"} color={isPlaying ? "#1DB954" : "#b3b3b3"} />
            </button>
          </div>
          
          <div style={progressContainer}>
            <span style={timeStyle}>{formatTime(currentTime)}</span>
            <div style={rangeWrapper}>
              <input 
                type="range" 
                min="0" 
                max="100" 
                step="0.1"
                value={progress || 0} 
                onChange={handleSeek} 
                style={sliderStyle} 
              />
            </div>
            <span style={timeStyle}>{formatTime(duration)}</span>
          </div>
        </div>
        
        <div style={volumeContainerStyle}>
          <button onClick={toggleMute} style={buttonStyle}>
            {isMuted || volume === 0 ? <VolumeX size={20} color="#ff4d4d" /> : <Volume2 size={20} color="#b3b3b3" />}
          </button>
          <input type="range" min="0" max="1" step="0.01" value={isMuted ? 0 : volume} onChange={handleVolumeChange} style={volumeSliderStyle} />
        </div>
      </div>

      <audio 
        ref={audioRef} 
        src={getAudioUrl(track.file_url)} 
        crossOrigin="anonymous"
        preload="auto" 
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleTimeUpdate}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onEnded={() => { 
          setIsPlaying(false); 
          if(trackKey) localStorage.removeItem(`resume_pos_${trackKey}`); 
        }}
        onError={(e) => {
           console.error("Audio Error:", e);
           setError("Audio source unavailable.");
        }}
      />

      <style>{`
        input[type='range'] { accent-color: #1DB954; cursor: pointer; height: 4px; }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        button:hover { opacity: 1 !important; transform: scale(1.05); }
        button:active { transform: scale(0.95); }
      `}</style>
    </div>
  );
};

// Styles (unchanged from your layout)
const playerContainerStyle = { position: 'fixed', bottom: 0, left: 0, width: '100%', backgroundColor: '#181818', display: 'flex', flexDirection: 'column', borderTop: '1px solid #282828', zIndex: 1000 };
const visualizerWrapperStyle = { width: '100%', height: '35px', overflow: 'hidden', display: 'flex', alignItems: 'center', backgroundColor: '#000000' };
const errorOverlayStyle = { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4d4d', fontSize: '12px' };
const retryButtonStyle = { marginLeft: '15px', color: '#1DB954', background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline' };
const bottomControlsWrapper = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 25px', width: '100%', boxSizing: 'border-box' };
const trackInfoStyle = { width: '30%', display: 'flex', flexDirection: 'column', overflow: 'hidden' };
const trackTitleStyle = { fontWeight: '600', fontSize: '14px', color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const trackArtistStyle = { fontSize: '12px', color: '#b3b3b3', marginTop: '2px' };
const controlsStyle = { flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', maxWidth: '700px' };
const mainButtonsRow = { display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '2px' };
const progressContainer = { display: 'flex', alignItems: 'center', width: '100%', gap: '12px' };
const rangeWrapper = { flexGrow: 1, display: 'flex', alignItems: 'center' };
const volumeContainerStyle = { width: '30%', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px' };
const volumeSliderStyle = { width: '100px' };
const sliderStyle = { width: '100%' };
const timeStyle = { fontSize: '11px', color: '#b3b3b3', minWidth: '35px', textAlign: 'center' };
const buttonStyle = { background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', transition: 'all 0.2s' };
const playButtonStyle = { ...buttonStyle };
const secondaryButtonStyle = { ...buttonStyle, opacity: 0.7 };
const circleBg = { backgroundColor: 'white', borderRadius: '50%', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' };
const resumeButtonStyle = { display: 'flex', alignItems: 'center', backgroundColor: '#1DB954', color: 'white', border: 'none', borderRadius: '20px', padding: '4px 10px', fontSize: '10px', marginTop: '6px', cursor: 'pointer', width: 'fit-content' };

export default AudioPlayer;