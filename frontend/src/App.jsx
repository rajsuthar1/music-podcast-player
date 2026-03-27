import React from 'react';
import AudioPlayer from './AudioPlayer';
import './App.css';

function App() {
  return (
    <div className="App">
      <header className="App-header">
        <h1>Music & Podcast Player</h1>
        <p>Now Playing from Flask Backend</p>
      </header>
      
      {/* We use trackId=1 to test your first database entry */}
      <AudioPlayer trackId={1} />
    </div>
  );
}

export default App;