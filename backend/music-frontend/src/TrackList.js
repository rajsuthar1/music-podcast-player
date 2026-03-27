import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Music, CheckCircle2, Cloud, Loader2, Mic, ExternalLink } from 'lucide-react';

const API_BASE = "http://127.0.0.1:5000";

const TrackList = ({ tracks = [], playlists = [], onTrackSelect, onRemoveTrack }) => {
  const [activeMenu, setActiveMenu] = useState(null);
  const [justAdded, setJustAdded] = useState(null);
  const [isDeleting, setIsDeleting] = useState(null);
  const menuRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setActiveMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const addToPlaylist = (e, track, playlistId) => {
    e.stopPropagation(); 
    const token = localStorage.getItem('token');
    
    // DATA NORMALIZATION: Mapping various API shapes (Local DB, iTunes, Podcasts) to a unified Schema
    const payload = { 
      track_id: track.id || track.trackId || track.collectionId || track.external_id,
      title: track.title || track.trackName || track.collectionName || "Unknown Title",
      artist: track.artist || track.artistName || "Unknown Artist",
      file_url: track.file_url || track.previewUrl || track.feedUrl,
      image_url: track.image_url || track.artworkUrl100 || track.artworkUrl600,
      media_type: track.media_type || (track.kind === 'podcast' ? 'podcast' : 'track'),
      is_external: track.is_external || !!track.trackId || !!track.collectionId
    };

    fetch(`${API_BASE}/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify(payload)
    })
    .then(res => {
      if (!res.ok) throw new Error("Failed to add");
      return res.json();
    })
    .then(() => {
      setJustAdded(payload.track_id);
      setActiveMenu(null);
      setTimeout(() => setJustAdded(null), 2000);
    })
    .catch(err => console.error("Error adding to playlist:", err));
  };

  const handleRemove = async (e, trackId) => {
    e.stopPropagation(); 
    if (window.confirm("Remove this track?")) {
      setIsDeleting(trackId);
      try {
        if (onRemoveTrack) await onRemoveTrack(trackId);
      } finally {
        setIsDeleting(null);
      }
    }
  };

  return (
    <div style={listContainer}>
      {tracks.length === 0 ? (
        <div style={emptyStateStyle}>
          <Music size={48} style={{ marginBottom: '16px', opacity: 0.1 }} />
          <div style={{ fontSize: '18px', fontWeight: '500' }}>Your library is empty</div>
          <div style={{ fontSize: '14px', marginTop: '8px', opacity: 0.5 }}>Search for global hits or upload your own MP3s.</div>
        </div>
      ) : (
        tracks.map((track, index) => {
          const trackId = track.id || track.trackId || track.collectionId || `idx-${index}`;
          const isCloud = track.is_external === true || !!track.trackId || !!track.collectionId;
          const isPodcast = track.media_type === 'podcast' || track.kind === 'podcast';
          
          // Image Path Resolver: Fixes local relative paths from Flask
          const rawImg = track.image_url || track.artworkUrl100 || track.artworkUrl600;
          let displayImg = null;
          if (rawImg) {
            displayImg = rawImg.startsWith('http') ? rawImg : `${API_BASE}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;
          }

          return (
            <div 
              key={trackId} 
              style={{
                ...trackRowStyle,
                backgroundColor: activeMenu === trackId ? 'rgba(255,255,255,0.1)' : 'transparent'
              }}
              onClick={() => onTrackSelect(track)}
              className="track-row"
            >
              {/* Thumbnail */}
              <div style={artContainer}>
                {displayImg ? (
                  <img src={displayImg} alt="art" style={thumbnailStyle} loading="lazy" />
                ) : (
                  <div style={placeholderArt}>
                    {isPodcast ? <Mic size={18} color="#1DB954" /> : <Music size={18} color="#555" />}
                  </div>
                )}
              </div>

              {/* Info */}
              <div style={infoSection}>
                <div style={titleRow}>
                  <span style={trackTitleText}>{track.title || track.trackName || track.collectionName}</span>
                  {isPodcast && <span style={podcastBadgeMini}>PODCAST</span>}
                  {isCloud && !isPodcast && <Cloud size={14} color="#1DB954" style={{ marginLeft: '8px', flexShrink: 0 }} />}
                </div>
                <div style={artistText}>{track.artist || track.artistName}</div>
              </div>

              {/* Actions */}
              <div style={actionsArea}>
                {justAdded === trackId && (
                  <div className="status-badge-pop">
                    <CheckCircle2 size={18} color="#1DB954" />
                  </div>
                )}
                
                {onRemoveTrack && (
                  <button 
                    onClick={(e) => handleRemove(e, track.id)}
                    style={iconButtonStyle}
                    className="action-btn"
                    disabled={isDeleting === track.id}
                    title="Remove from library"
                  >
                    {isDeleting === track.id ? (
                      <Loader2 size={16} className="spinner-icon" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                )}

                <div 
                  style={{ position: 'relative' }} 
                  ref={activeMenu === trackId ? menuRef : null}
                  onClick={(e) => e.stopPropagation()} 
                >
                  <button 
                    onClick={() => setActiveMenu(activeMenu === trackId ? null : trackId)}
                    style={iconButtonStyle}
                    className="action-btn"
                    title="Add to playlist"
                  >
                    <Plus size={20} style={{ color: activeMenu === trackId ? "#1DB954" : "inherit" }} />
                  </button>

                  {/* Dropdown Menu */}
                  {activeMenu === trackId && (
                    <div style={dropdownStyle} className="scale-in">
                      <div style={dropdownHeader}>Add to Playlist</div>
                      <div style={scrollableMenu}>
                        {playlists.length > 0 ? (
                          playlists.map(p => (
                            <div 
                              key={p.id} 
                              style={dropdownItem} 
                              onClick={(e) => addToPlaylist(e, track, p.id)}
                              className="dropdown-hover"
                            >
                              <span style={{marginRight: '8px'}}>📁</span> {p.name}
                            </div>
                          ))
                        ) : (
                          <div style={noPlaylistsStyle}>No playlists created yet</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
      
      {/* Dynamic Global CSS for Animations */}
      <style>{`
        .track-row { border-bottom: 1px solid rgba(255,255,255,0.05); }
        .track-row:hover { background-color: rgba(255,255,255,0.08) !important; }
        .track-row:hover .action-btn { opacity: 1; }
        
        .action-btn { opacity: 0; transition: all 0.2s; }
        .action-btn:hover { color: white; transform: scale(1.1); }
        
        .dropdown-hover:hover { background-color: #1DB954; color: black !important; }
        
        .spinner-icon { animation: spin 1s linear infinite; }
        .scale-in { animation: scaleIn 0.15s ease-out; transform-origin: top right; }
        .status-badge-pop { animation: popIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275); }

        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes popIn { 0% { transform: scale(0); opacity: 0; } 70% { transform: scale(1.2); } 100% { transform: scale(1); opacity: 1; } }
      `}</style>
    </div>
  );
};

// --- STYLES (Keep existing or apply these refined ones) ---
const listContainer = { display: 'flex', flexDirection: 'column', padding: '10px 0' };
const trackRowStyle = { display: 'flex', alignItems: 'center', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', transition: 'background 0.2s' };
const artContainer = { marginRight: '16px', flexShrink: 0 };
const thumbnailStyle = { width: '45px', height: '45px', borderRadius: '4px', objectFit: 'cover' };
const placeholderArt = { width: '45px', height: '45px', borderRadius: '4px', backgroundColor: '#282828', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const infoSection = { flexGrow: 1, minWidth: 0, paddingRight: '10px' };
const titleRow = { display: 'flex', alignItems: 'center', marginBottom: '2px' };
const trackTitleText = { fontWeight: '500', color: 'white', fontSize: '14.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const artistText = { fontSize: '13px', color: '#b3b3b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const actionsArea = { display: 'flex', alignItems: 'center', gap: '8px' };
const iconButtonStyle = { background: 'none', border: 'none', cursor: 'pointer', padding: '6px', color: '#b3b3b3', display: 'flex', alignItems: 'center' };
const dropdownStyle = { position: 'absolute', right: 0, top: '40px', backgroundColor: '#282828', minWidth: '220px', borderRadius: '4px', zIndex: 100, border: '1px solid #3e3e3e', boxShadow: '0 12px 30px rgba(0,0,0,0.5)', overflow: 'hidden' };
const dropdownHeader = { padding: '12px', fontSize: '11px', color: '#b3b3b3', borderBottom: '1px solid #3e3e3e', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.5px' };
const dropdownItem = { padding: '10px 12px', fontSize: '13px', color: '#e5e5e5', transition: 'all 0.1s', cursor: 'pointer' };
const scrollableMenu = { maxHeight: '200px', overflowY: 'auto' };
const emptyStateStyle = { textAlign: 'center', color: '#777', padding: '100px 20px' };
const noPlaylistsStyle = { padding: '20px', fontSize: '12px', color: '#555', textAlign: 'center' };
const podcastBadgeMini = { fontSize: '8px', backgroundColor: '#1DB954', color: 'black', padding: '1px 4px', borderRadius: '2px', marginLeft: '8px', fontWeight: '900' };

export default TrackList;