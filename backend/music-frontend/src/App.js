import React, { useState, useEffect, useCallback, useRef } from 'react';
import AudioPlayer from './AudioPlayer';
import AdminPanel from './AdminPanel';
import Login from './Login';
import { 
  LogOut, Home, UploadCloud, Loader2, 
  AlertCircle, Search, ChevronDown, ChevronUp, Music, Trash2, Mic, Clock, X, FolderMinus
} from 'lucide-react';

// --- DEBOUNCE HOOK ---
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const API_BASE = "http://127.0.0.1:5000";

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [localTracks, setLocalTracks] = useState([]);
  const [searchResults, setSearchResults] = useState([]); 
  const [history, setHistory] = useState([]); 
  const [activeTrack, setActiveTrack] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [showPopup, setShowPopup] = useState(false);
  const [lastSelected, setLastSelected] = useState("");
  const [showAdmin, setShowAdmin] = useState(false);
  const [view, setView] = useState("library");
  const [isPlayerVisible, setIsPlayerVisible] = useState(true);

  const debouncedSearch = useDebounce(searchTerm, 500);
  const searchRequestId = useRef(0);

  // --- LOGIC: Track Resolution ---
  const resolveTrackData = useCallback((track) => {
    if (!track) return null;
    let finalUrl = track.file_url;
    
    if (!track.is_external && finalUrl && !finalUrl.startsWith('http')) {
      finalUrl = `${API_BASE}${finalUrl.startsWith('/') ? '' : '/'}${finalUrl}`;
    }
    if (track.is_external && finalUrl && !finalUrl.includes('/api/proxy-audio')) {
        finalUrl = `${API_BASE}/api/proxy-audio?url=${encodeURIComponent(track.file_url)}`;
    }

    return {
      ...track,
      file_url: finalUrl,
      globalId: track.is_external ? `ext-${track.external_id}` : `local-${track.id}`
    };
  }, []);

  // --- AUTH FETCH HELPER ---
  const fetchWithAuth = useCallback(async (url, options = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    try {
      const res = await fetch(url, { ...options, headers });
      if (res.status === 422 || res.status === 401) {
        localStorage.removeItem('token');
        setToken(null);
        return null;
      }
      return res;
    } catch (err) {
      setError("Server connection failed.");
      return null;
    }
  }, [token]);

  // --- DATA FETCHING ---
  const fetchAllTracks = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/tracks`);
      const data = await res.json();
      setLocalTracks(Array.isArray(data) ? data.map(resolveTrackData) : []);
    } catch (err) { 
      setError("Backend connectivity issues."); 
    } finally { 
      setLoading(false); 
    }
  }, [token, resolveTrackData]);

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/history`);
      if (res && res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data.map(h => ({...h, track: resolveTrackData(h.track)})) : []); 
      }
    } catch (err) { console.error("History fetch failed"); }
  }, [token, fetchWithAuth, resolveTrackData]);

  const fetchPlaylists = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/playlists`);
      if (res && res.ok) {
        const data = await res.json();
        setPlaylists(Array.isArray(data) ? data : []);
      }
    } catch (err) { setPlaylists([]); }
  }, [token, fetchWithAuth]);

  // --- ACTION HANDLERS ---
  const handleTrackSelect = (track) => {
    setActiveTrack(track);
    setLastSelected(track.title);
    setShowPopup(true);
    setIsPlayerVisible(true);
    setTimeout(() => setShowPopup(false), 3000);
    
    fetchWithAuth(`${API_BASE}/api/history`, {
      method: 'POST',
      body: JSON.stringify({ 
        track_id: track.is_external ? track.external_id : track.id,
        title: track.title,
        artist: track.artist,
        file_url: track.file_url,
        image_url: track.image_url
      })
    }).then(() => fetchHistory());
  };

  const clearHistory = async () => {
    if (!window.confirm("Clear all history?")) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/history`, { method: 'DELETE' });
      if (res && res.ok) fetchHistory();
    } catch (err) { setError("Failed to clear history."); }
  };

  const deletePlaylist = async (id) => {
    if (!window.confirm("Delete this playlist?")) return;
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/playlists/${id}`, { method: 'DELETE' });
      if (res && res.ok) fetchPlaylists();
    } catch (err) { setError("Failed to delete playlist."); }
  };

  const addToPlaylist = async (track, playlistId) => {
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/playlists/${playlistId}/tracks`, {
        method: 'POST',
        body: JSON.stringify(track)
      });
      if (res && res.ok) {
        setLastSelected("Added!");
        setShowPopup(true);
        setTimeout(() => setShowPopup(false), 2000);
      }
    } catch (err) { setError("Failed to add."); }
  };

  // --- EFFECTS ---
  useEffect(() => {
    if (token) {
      fetchAllTracks();
      fetchPlaylists();
      fetchHistory();
    }
  }, [token, fetchAllTracks, fetchPlaylists, fetchHistory]);

  useEffect(() => {
    const performSearch = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/search?term=${encodeURIComponent(debouncedSearch)}`);
        const data = await res.json();
        setSearchResults(Array.isArray(data) ? data.map(resolveTrackData) : []);
        setView("search");
      } catch (err) { setError("Search failed."); } 
      finally { setLoading(false); }
    };
    if (debouncedSearch) performSearch();
    else if (view === "search") { setView("library"); fetchAllTracks(); }
  }, [debouncedSearch, resolveTrackData, fetchAllTracks, view]);

  // --- UI COMPONENTS ---
  const SectionGrid = ({ tracks, title, icon, sectionKey }) => (
    <div style={{ marginBottom: '40px' }}>
      {title && (
        <h3 style={sectionHeaderStyle}>
          {icon} <span style={{marginLeft: '12px'}}>{title}</span>
        </h3>
      )}
      <div style={externalGridStyle}>
        {tracks.map((track, idx) => (
          <div key={`${sectionKey}-${track.globalId}-${idx}`} style={cardStyle} className="card-hover">
            <div style={{ position: 'relative', overflow: 'hidden', borderRadius: '8px' }}>
              <img 
                src={track.image_url || "https://placehold.jp/150x150.png"} 
                style={artStyle} 
                onClick={() => handleTrackSelect(track)} 
                alt={track.title} 
              />
              {track.media_type === 'podcast' && <span style={podcastBadge}><Mic size={10}/> PODCAST</span>}
            </div>
            <div style={cardTextTitle}>{track.title}</div>
            <div style={cardTextArtist}>{track.artist}</div>
            <select style={playlistSelectStyle} onChange={(e) => addToPlaylist(track, e.target.value)} value="">
              <option value="" disabled>+ Add to Playlist</option>
              {playlists.map(p => <option key={`opt-${p.id}`} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        ))}
      </div>
    </div>
  );

  if (!token) return <Login setToken={setToken} />;

  return (
    <div style={appLayout}>
      <aside style={sidebarStyle}>
        <div style={sidebarTop}>
          <h2 style={{ color: '#1DB954', fontSize: '24px', fontWeight: '800' }}>MusicHub</h2>
          <button onClick={() => { localStorage.clear(); window.location.reload(); }} style={logoutButtonStyle}>
            <LogOut size={14} style={{ marginRight: '8px' }} /> Logout
          </button>
        </div>

        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{...navItem, color: view === 'library' ? '#1DB954' : '#b3b3b3'}} onClick={() => { setView("library"); fetchAllTracks(); setSearchTerm(""); }}>
            <Home size={20}/> <span style={{marginLeft: '12px'}}>Library</span>
          </div>
          <div style={navItem} onClick={() => setShowAdmin(true)}>
            <UploadCloud size={20}/> <span style={{marginLeft: '12px'}}>Upload</span>
          </div>

          <div style={historyHeaderSidebar}>
             <span style={sidebarTitleText}>History</span>
             <button onClick={clearHistory} style={clearHistoryBtn}><Trash2 size={12} /></button>
          </div>
          <div style={historyListSidebar} className="custom-scroll">
            {history.filter((h, i, s) => i === s.findIndex(t => t.track.globalId === h.track.globalId))
                     .map((h, index) => (
                <div key={`side-hist-${index}`} style={historyItemSidebar} onClick={() => handleTrackSelect(h.track)}>
                  <Clock size={12} style={{marginRight: '8px', opacity: 0.6}}/> {h.track.title}
                </div>
              ))}
          </div>

          <div style={playlistCreateBox}>
            <input value={newPlaylistName} onChange={(e) => setNewPlaylistName(e.target.value)} placeholder="New Playlist..." style={sideInputStyle} />
            <button onClick={async () => {
                if (!newPlaylistName.trim()) return;
                const res = await fetchWithAuth(`${API_BASE}/api/playlists`, {
                    method: 'POST',
                    body: JSON.stringify({ name: newPlaylistName })
                });
                if (res && res.ok) { setNewPlaylistName(""); fetchPlaylists(); }
            }} style={createSmallBtn}>Create</button>
          </div>

          <h3 style={sidebarTitleText}>Playlists</h3>
          <div style={playlistList} className="custom-scroll">
            {playlists.map(p => (
              <div key={`pl-nav-${p.id}`} style={playlistItemContainer}>
                <span onClick={() => setView("library")} style={playlistItemStyle}>📁 {p.name}</span>
                <FolderMinus size={14} style={deletePlIcon} onClick={() => deletePlaylist(p.id)} />
              </div>
            ))}
          </div>
        </nav>
      </aside>

      <main style={mainWrapper}>
        <header style={headerStyle}>
          <div style={{ position: 'relative', width: '450px' }}>
            <Search size={18} style={{ position: 'absolute', left: '15px', top: '12px', color: '#b3b3b3' }} />
            <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search for music..." style={searchInputStyle} />
          </div>
        </header>

        <div style={mainContentStyle}>
          {error && <div style={errorBanner}><AlertCircle size={20} /> {error}</div>}
          {loading ? (
            <div style={loaderContainer}><Loader2 size={40} className="spinner" style={{color: '#1DB954'}} /></div>
          ) : (
            <>
              <h2 style={viewTitle}>{view === "search" ? `Results for "${searchTerm}"` : "Your Library"}</h2>
              {view === "search" ? (
                <>
                  <SectionGrid sectionKey="search-local" tracks={searchResults.filter(t => !t.is_external)} title="Local Files" icon={<Home size={20}/>} />
                  <SectionGrid sectionKey="search-ext" tracks={searchResults.filter(t => t.is_external)} title="iTunes Global" icon={<Music size={20}/>} />
                </>
              ) : (
                <SectionGrid sectionKey="main-lib" tracks={localTracks} />
              )}
            </>
          )}
        </div>

        {activeTrack && (
          <div style={{...playerFixedContainer, transform: isPlayerVisible ? 'translateY(0)' : 'translateY(85%)'}}>
            <button onClick={() => setIsPlayerVisible(!isPlayerVisible)} style={togglePlayerBtn}>
              {isPlayerVisible ? <ChevronDown size={14} /> : <ChevronUp size={14} />} {activeTrack.title}
            </button>
            <AudioPlayer key={`player-${activeTrack.globalId}`} track={activeTrack} />
          </div>
        )}
      </main>

      {showAdmin && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <AdminPanel onUploadSuccess={() => { fetchAllTracks(); setShowAdmin(false); }} />
            <button onClick={() => setShowAdmin(false)} style={closeModalBtn}>Close</button>
          </div>
        </div>
      )}

      {showPopup && <div style={popupStyle}>{lastSelected}</div>}
      <style>{`
        .spinner { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .card-hover:hover { background: #282828 !important; transform: translateY(-4px); }
        .custom-scroll::-webkit-scrollbar { width: 4px; }
        .custom-scroll::-webkit-scrollbar-thumb { background: #333; border-radius: 10px; }
      `}</style>
    </div>
  );
}

// --- STYLES ---
const appLayout = { display: 'flex', backgroundColor: '#000', minHeight: '100vh', color: 'white' };
const sidebarStyle = { width: '260px', backgroundColor: '#000', padding: '24px', position: 'fixed', height: '100vh', display: 'flex', flexDirection: 'column', borderRight: '1px solid #282828' };
const sidebarTop = { display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '32px' };
const logoutButtonStyle = { background: 'none', border: '1px solid #333', color: '#b3b3b3', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center' };
const navItem = { display: 'flex', alignItems: 'center', marginBottom: '10px', cursor: 'pointer', fontWeight: 'bold', padding: '10px 0', color: '#b3b3b3' };
const sidebarTitleText = { fontSize: '11px', color: '#888', textTransform: 'uppercase', marginTop: '25px', marginBottom: '10px', letterSpacing: '1.5px', fontWeight: 'bold' };
const historyHeaderSidebar = { display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const clearHistoryBtn = { background: 'none', border: 'none', color: '#555', cursor: 'pointer' };
const historyListSidebar = { display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '120px', overflowY: 'auto', marginBottom: '10px' };
const historyItemSidebar = { color: '#b3b3b3', fontSize: '12px', padding: '6px', borderRadius: '4px', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center' };
const playlistCreateBox = { background: '#121212', padding: '12px', borderRadius: '8px', border: '1px solid #282828' };
const sideInputStyle = { width: '100%', padding: '8px', background: '#282828', color: 'white', border: 'none', borderRadius: '4px', marginBottom: '8px', outline: 'none', fontSize: '12px' };
const createSmallBtn = { width: '100%', padding: '6px', background: '#fff', border: 'none', fontWeight: 'bold', borderRadius: '20px', cursor: 'pointer', fontSize: '12px' };
const playlistList = { maxHeight: '120px', overflowY: 'auto' };
const playlistItemContainer = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' };
const playlistItemStyle = { cursor: 'pointer', fontSize: '13px', color: '#b3b3b3' };
const deletePlIcon = { color: '#555', cursor: 'pointer', transition: '0.2s' };
const mainWrapper = { marginLeft: '260px', flexGrow: 1, paddingBottom: '140px', backgroundColor: '#121212' };
const headerStyle = { padding: '16px 40px', position: 'sticky', top: 0, backgroundColor: 'rgba(18,18,18,0.9)', zIndex: 100, backdropFilter: 'blur(10px)' };
const searchInputStyle = { width: '100%', padding: '12px 48px', borderRadius: '30px', border: 'none', background: '#242424', color: 'white', outline: 'none' };
const mainContentStyle = { padding: '20px 40px' };
const viewTitle = { fontSize: '26px', fontWeight: '800', marginBottom: '20px' };
const sectionHeaderStyle = { fontSize: '18px', fontWeight: 'bold', display: 'flex', alignItems: 'center', borderBottom: '1px solid #282828', paddingBottom: '10px', marginBottom: '20px' };
const externalGridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '20px' };
const cardStyle = { background: '#181818', padding: '12px', borderRadius: '8px', cursor: 'pointer', width: '150px' };
const artStyle = { width: '100%', height: '130px', borderRadius: '4px', objectFit: 'cover' };
const cardTextTitle = { fontSize: '14px', fontWeight: 'bold', marginTop: '10px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const cardTextArtist = { fontSize: '12px', color: '#b3b3b3', marginTop: '2px' };
const podcastBadge = { position: 'absolute', top: '6px', right: '6px', background: '#1DB954', color: 'black', padding: '1px 5px', borderRadius: '3px', fontSize: '8px', fontWeight: 'bold' };
const playlistSelectStyle = { width: '100%', marginTop: '10px', background: '#282828', color: '#b3b3b3', border: 'none', padding: '5px', borderRadius: '4px', fontSize: '11px', cursor: 'pointer' };
const playerFixedContainer = { position: 'fixed', bottom: 0, left: '260px', right: 0, background: '#000', borderTop: '1px solid #282828', padding: '15px 40px', zIndex: 1000, transition: '0.4s' };
const togglePlayerBtn = { position: 'absolute', top: '-30px', right: '40px', background: '#1DB954', border: 'none', padding: '6px 16px', borderRadius: '15px 15px 0 0', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' };
const modalOverlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000, backdropFilter: 'blur(5px)' };
const modalContent = { background: '#121212', padding: '25px', borderRadius: '16px', width: '450px', border: '1px solid #333' };
const closeModalBtn = { width: '100%', marginTop: '15px', padding: '12px', background: 'transparent', color: '#888', border: '1px solid #444', borderRadius: '20px', cursor: 'pointer' };
const errorBanner = { display: 'flex', alignItems: 'center', background: '#ff4444', color: 'white', padding: '10px', borderRadius: '8px', marginBottom: '20px', gap: '10px', fontSize: '14px' };
const popupStyle = { position: 'fixed', top: '40px', left: '50%', transform: 'translateX(-50%)', background: '#1DB954', color: 'black', padding: '10px 25px', borderRadius: '30px', fontWeight: 'bold', zIndex: 3000 };
const loaderContainer = { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' };

export default App;