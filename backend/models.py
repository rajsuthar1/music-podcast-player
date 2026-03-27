from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

# Association table for Many-to-Many relationship between Playlists and Tracks
# Added 'ondelete=CASCADE' to ensure track removals reflect in playlists immediately
playlist_tracks = db.Table('playlist_tracks',
    db.Column('playlist_id', db.Integer, db.ForeignKey('playlist.id', ondelete='CASCADE'), primary_key=True),
    db.Column('track_id', db.Integer, db.ForeignKey('track.id', ondelete='CASCADE'), primary_key=True)
)

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True) # Fixed: removed extra parenthesis
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationship to Playlists
    playlists = db.relationship('Playlist', backref='owner', lazy=True, cascade="all, delete-orphan")

class Track(db.Model):
    """
    Unified model for Music and Podcasts.
    Includes the 'description' field added in your latest migration.
    """
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(500), nullable=False)
    artist = db.Column(db.String(500)) 
    file_url = db.Column(db.Text, nullable=False)       
    image_url = db.Column(db.Text)                      
    is_external = db.Column(db.Boolean, default=False) 
    external_id = db.Column(db.String(200), unique=True, nullable=True)
    
    # Media type helps React filter between 'track' and 'podcast'
    media_type = db.Column(db.String(50), default='track', nullable=False) 
    description = db.Column(db.Text) 
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        """Converts object to dictionary for JSON responses"""
        return {
            'id': self.id,
            'title': self.title,
            'artist': self.artist or 'Unknown Creator',
            'file_url': self.file_url,
            'image_url': self.image_url or 'https://placehold.jp/150x150.png',
            'is_external': self.is_external,
            'external_id': self.external_id,
            'media_type': self.media_type or 'track',
            'description': self.description or ""
        }

class Playlist(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Link to Tracks
    tracks = db.relationship('Track', secondary=playlist_tracks, 
                               backref=db.backref('in_playlists', lazy='dynamic'))

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'user_id': self.user_id,
            'created_at': self.created_at.isoformat(),
            'tracks': [t.to_dict() for t in self.tracks]
        }

class History(db.Model):
    """Tracks recently played content for the user"""
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), nullable=False)
    track_id = db.Column(db.Integer, db.ForeignKey('track.id', ondelete='CASCADE'), nullable=False)
    played_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    track = db.relationship('Track')