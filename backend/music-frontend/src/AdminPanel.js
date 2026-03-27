import React, { useState, useEffect, useCallback } from 'react';
import { 
  UploadCloud, Music, Mic, FileAudio, CheckCircle, 
  AlertCircle, Loader2, X, Image as ImageIcon, Trash2, AlignLeft 
} from 'lucide-react';

const API_BASE = "http://127.0.0.1:5000";

const AdminPanel = ({ onUploadSuccess }) => {
  // --- FORM STATE ---
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState(''); 
  const [mediaType, setMediaType] = useState('track'); 
  
  // --- UI STATE ---
  const [status, setStatus] = useState({ type: '', msg: '' }); 
  const [loading, setLoading] = useState(false);
  const [allTracks, setAllTracks] = useState([]);
  const [isFetchingTracks, setIsFetchingTracks] = useState(false);

  // Helper to ensure image URLs are valid for the UI
  const resolveThumb = (url) => {
    if (!url) return 'https://placehold.jp/24/181818/ffffff/150x150.png?text=No%20Image';
    if (url.startsWith('http')) return url;
    return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // --- FETCH MANAGEMENT LIST ---
  const fetchManagementList = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setIsFetchingTracks(true);
    try {
      const res = await fetch(`${API_BASE}/api/tracks`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      // Handle expired or invalid sessions
      if (res.status === 401 || res.status === 422) {
         localStorage.removeItem('token');
         window.location.reload();
         return;
      }

      const data = await res.json();
      // Only manage local uploads in the Admin Panel
      const localOnly = (Array.isArray(data) ? data : []).filter(t => !t.is_external);
      setAllTracks(localOnly);
    } catch (err) {
      console.error("Failed to fetch tracks");
    } finally {
      setIsFetchingTracks(false);
    }
  }, []);

  useEffect(() => {
    fetchManagementList();
  }, [fetchManagementList]);

  // --- DELETE LOGIC ---
  const handleDelete = async (trackId) => {
    if (!window.confirm("Permanently delete this content? This action cannot be undone.")) return;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/api/tracks/${trackId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        setStatus({ type: 'success', msg: 'Content removed successfully.' });
        setAllTracks(prev => prev.filter(t => t.id !== trackId));
        // Force refresh the library in the background
        if (onUploadSuccess) onUploadSuccess(); 
      } else {
        const errData = await res.json();
        setStatus({ type: 'error', msg: errData.error || 'Delete failed.' });
      }
    } catch (err) {
      setStatus({ type: 'error', msg: 'Network error occurred.' });
    }
    setTimeout(() => setStatus({ type: '', msg: '' }), 3000);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith('audio/')) {
      setStatus({ type: 'error', msg: 'Please select a valid audio file (MP3/WAV/M4A).' });
      return;
    }
    setFile(selectedFile);
  };

  // --- UPLOAD LOGIC ---
  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setStatus({ type: 'error', msg: 'Please select an audio file to upload.' });
      return;
    }

    setLoading(true);
    setStatus({ type: 'info', msg: `Publishing ${mediaType}...` });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim() || "Untitled Content");
    formData.append('artist', artist.trim() || "Unknown Creator");
    formData.append('image_url', imageUrl.trim());
    formData.append('media_type', mediaType);
    formData.append('description', description.trim());

    const token = localStorage.getItem('token');

    try {
      const res = await fetch(`${API_BASE}/api/admin/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        setStatus({ type: 'success', msg: 'Successfully Published! 🎉' });
        // Clear Form State
        setTitle(''); 
        setArtist(''); 
        setImageUrl(''); 
        setDescription('');
        setFile(null);
        // Clear File Input DOM
        const fileInput = document.getElementById('file-upload');
        if (fileInput) fileInput.value = "";
        
        // Refresh Lists
        fetchManagementList();
        if (onUploadSuccess) onUploadSuccess();
      } else {
        const data = await res.json();
        setStatus({ type: 'error', msg: data.error || 'Upload failed.' });
      }
    } catch (err) {
      setStatus({ type: 'error', msg: 'Server connection failed.' });
    } finally {
      setLoading(false);
      setTimeout(() => setStatus({ type: '', msg: '' }), 4000);
    }
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={iconBadge}><UploadCloud color="#1DB954" size={20} /></div>
          <h3 style={{ color: 'white', margin: 0, fontSize: '20px', fontWeight: '900' }}>Creator Studio</h3>
        </div>
        <button onClick={() => onUploadSuccess()} style={closeButtonStyle}><X size={24} /></button>
      </div>

      {/* Status Notifications */}
      {status.msg && (
        <div style={{ ...statusBanner, borderLeft: `4px solid ${status.type === 'success' ? '#1DB954' : (status.type === 'info' ? '#3b82f6' : '#ff4444')}`}}>
          {status.type === 'success' ? <CheckCircle size={18} color="#1DB954" /> : <AlertCircle size={18} color={status.type === 'info' ? '#3b82f6' : '#ff4444'} />}
          <span style={{ marginLeft: '12px', color: 'white', fontSize: '14px' }}>{status.msg}</span>
        </div>
      )}
      
      {/* Upload Form */}
      <form onSubmit={handleUpload} style={formStyle}>
        <div style={toggleContainer}>
          <button type="button" onClick={() => setMediaType('track')} style={mediaType === 'track' ? activeToggle : inactiveToggle}>
            <Music size={14} style={{ marginRight: '8px' }} /> Song
          </button>
          <button type="button" onClick={() => setMediaType('podcast')} style={mediaType === 'podcast' ? activeTogglePodcast : inactiveToggle}>
            <Mic size={14} style={{ marginRight: '8px' }} /> Podcast
          </button>
        </div>

        <div style={fieldRow}>
          <div style={inputWrapper}>
            <label style={labelStyle}>Title</label>
            <input style={inputStyle} placeholder="Name..." value={title} onChange={e => setTitle(e.target.value)} required />
          </div>
          <div style={inputWrapper}>
            <label style={labelStyle}>Creator</label>
            <input style={inputStyle} placeholder="Artist/Host..." value={artist} onChange={e => setArtist(e.target.value)} required />
          </div>
        </div>

        <div style={inputWrapper}>
          <label style={labelStyle}>Description</label>
          <div style={{ position: 'relative' }}>
            <AlignLeft size={16} style={inputIcon} />
            <textarea 
              style={{...inputStyle, paddingLeft: '40px', minHeight: '60px', resize: 'none'}} 
              placeholder="What's this about?" 
              value={description} 
              onChange={e => setDescription(e.target.value)} 
            />
          </div>
        </div>

        <div style={inputWrapper}>
          <label style={labelStyle}>Cover Image (URL)</label>
          <div style={{ position: 'relative' }}>
            <ImageIcon size={16} style={inputIcon} />
            <input style={{...inputStyle, paddingLeft: '40px'}} placeholder="https://..." value={imageUrl} onChange={e => setImageUrl(e.target.value)} />
          </div>
        </div>
        
        <div style={inputWrapper}>
          <label style={labelStyle}>Audio Upload</label>
          <input id="file-upload" type="file" accept="audio/*" onChange={handleFileChange} style={{ display: 'none' }} />
          <label htmlFor="file-upload" style={file ? fileLabelActive : fileLabelStyle}>
            <FileAudio size={20} style={{ marginRight: '12px' }} />
            <span style={fileNameText}>{file ? file.name : "Select MP3/WAV/M4A"}</span>
          </label>
        </div>
        
        <button type="submit" style={loading ? disabledBtnStyle : btnStyle} disabled={loading}>
          {loading ? <Loader2 size={18} className="spinner" /> : "Publish to Library"}
        </button>
      </form>

      {/* Management Section */}
      <div style={manageSection}>
        <h4 style={sectionTitle}>Manage Local Content ({allTracks.length})</h4>
        <div style={trackListScroll} className="custom-scroll">
          {isFetchingTracks ? (
              <div style={{textAlign: 'center', padding: '20px'}}><Loader2 className="spinner" color="#555" /></div>
          ) : allTracks.length === 0 ? (
              <div style={{color: '#444', textAlign: 'center', padding: '20px', fontSize: '12px'}}>You haven't uploaded anything yet.</div>
          ) : (
            allTracks.map(track => (
              <div key={`manage-row-${track.id}`} style={managementRow}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                  <img src={resolveThumb(track.image_url)} style={smallThumb} alt="" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{...trackTitleStyle, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{track.title}</div>
                    <div style={trackArtistStyle}>{track.media_type === 'podcast' ? '🎙️ Podcast' : '🎵 Track'} • {track.artist}</div>
                  </div>
                </div>
                <button onClick={() => handleDelete(track.id)} style={deleteBtnStyle} title="Delete permanently">
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <style>{`
        .spinner { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .custom-scroll::-webkit-scrollbar { width: 4px; }
        .custom-scroll::-webkit-scrollbar-track { background: transparent; }
        .custom-scroll::-webkit-scrollbar-thumb { background: #333; borderRadius: 10px; }
      `}</style>
    </div>
  );
};

// --- STYLES (Kept exactly as you had them) ---
const containerStyle = { backgroundColor: '#121212', padding: '24px', borderRadius: '16px', width: '100%', maxWidth: '480px', maxHeight: '85vh', overflowY: 'auto', border: '1px solid #282828', position: 'relative' };
const headerStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', position: 'sticky', top: 0, backgroundColor: '#121212', zIndex: 10, paddingBottom: '10px' };
const iconBadge = { backgroundColor: 'rgba(29, 185, 84, 0.1)', padding: '8px', borderRadius: '10px' };
const closeButtonStyle = { background: 'none', border: 'none', color: '#777', cursor: 'pointer', padding: '5px' };
const formStyle = { display: 'flex', flexDirection: 'column', gap: '16px' };
const sectionTitle = { color: '#1DB954', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase', marginBottom: '12px', letterSpacing: '1px' };
const fieldRow = { display: 'flex', gap: '12px' };
const inputWrapper = { display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 };
const labelStyle = { color: '#888', fontSize: '11px', fontWeight: 'bold' };
const inputStyle = { padding: '12px', borderRadius: '8px', border: '1px solid #333', backgroundColor: '#000', color: 'white', fontSize: '14px', outline: 'none', transition: 'border 0.2s' };
const inputIcon = { position: 'absolute', left: '12px', top: '14px', color: '#1DB954', zIndex: 1 };
const toggleContainer = { display: 'flex', gap: '8px', backgroundColor: '#000', padding: '4px', borderRadius: '10px' };
const inactiveToggle = { flex: 1, padding: '8px', borderRadius: '8px', border: 'none', backgroundColor: 'transparent', color: '#777', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: '0.2s' };
const activeToggle = { ...inactiveToggle, backgroundColor: '#1DB954', color: 'black' };
const activeTogglePodcast = { ...inactiveToggle, backgroundColor: '#8c52ff', color: 'white' }; 
const fileLabelStyle = { display: 'flex', alignItems: 'center', padding: '14px', borderRadius: '8px', border: '2px dashed #333', backgroundColor: '#000', color: '#888', cursor: 'pointer', transition: '0.2s' };
const fileLabelActive = { ...fileLabelStyle, border: '2px solid #1DB954', color: '#1DB954', backgroundColor: 'rgba(29, 185, 84, 0.05)' };
const fileNameText = { maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '13px' };
const btnStyle = { backgroundColor: '#1DB954', color: 'black', border: 'none', padding: '14px', borderRadius: '40px', fontWeight: '900', cursor: 'pointer', display: 'flex', justifyContent: 'center', marginTop: '10px' };
const disabledBtnStyle = { ...btnStyle, backgroundColor: '#282828', color: '#555', cursor: 'not-allowed' };
const statusBanner = { padding: '12px', borderRadius: '8px', backgroundColor: '#1a1a1a', display: 'flex', alignItems: 'center', marginBottom: '16px' };
const manageSection = { marginTop: '30px', borderTop: '1px solid #282828', paddingTop: '20px' };
const trackListScroll = { maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' };
const managementRow = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px', backgroundColor: '#1a1a1a', borderRadius: '8px' };
const smallThumb = { width: '36px', height: '36px', borderRadius: '4px', objectFit: 'cover', backgroundColor: '#333' };
const trackTitleStyle = { fontWeight: '700', fontSize: '13px', color: 'white' };
const trackArtistStyle = { fontSize: '11px', color: '#777' };
const deleteBtnStyle = { background: '#282828', border: 'none', color: '#ff4444', cursor: 'pointer', width: '30px', height: '30px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: '0.2s' };

export default AdminPanel;