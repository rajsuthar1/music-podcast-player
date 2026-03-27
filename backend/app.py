import os
import datetime
import requests
from concurrent.futures import ThreadPoolExecutor
from flask import Flask, jsonify, request, Response, stream_with_context, send_from_directory
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from passlib.hash import pbkdf2_sha256
from dotenv import load_dotenv
from werkzeug.utils import secure_filename
from sqlalchemy import or_

# Load environment variables
load_dotenv()

app = Flask(__name__)

# --- CONFIGURATION ---
CORS(app, resources={r"/*": {"origins": "*"}}, 
     allow_headers=["Content-Type", "Authorization", "Range"],
     methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
     expose_headers=["Content-Type", "Content-Length", "Accept-Ranges", "Content-Range"])

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'static', 'uploads')
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Database Setup
db_url = os.getenv('DATABASE_URL', 'sqlite:///musicapp.db')
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)

app.config['SQLALCHEMY_DATABASE_URI'] = db_url
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'dev-key')
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'jwt-key')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = datetime.timedelta(days=1)

# Initialize Extensions
jwt = JWTManager(app)
db = SQLAlchemy(app)
migrate = Migrate(app, db)

# --- MODELS ---
playlist_tracks = db.Table('playlist_tracks',
    db.Column('playlist_id', db.Integer, db.ForeignKey('playlist.id', ondelete='CASCADE'), primary_key=True),
    db.Column('track_id', db.Integer, db.ForeignKey('track.id', ondelete='CASCADE'), primary_key=True)
)

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(500), nullable=False)
    playlists = db.relationship('Playlist', backref='owner', lazy=True, cascade="all, delete-orphan")

class Track(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(500), nullable=False)
    artist = db.Column(db.String(1000), nullable=False) 
    file_url = db.Column(db.Text, nullable=False)       
    image_url = db.Column(db.Text, nullable=True)
    is_external = db.Column(db.Boolean, default=False) 
    external_id = db.Column(db.String(255), unique=True, nullable=True) 
    media_type = db.Column(db.String(50), default='track') 
    description = db.Column(db.Text, nullable=True)

    def to_dict(self):
        f_url = self.file_url
        if not self.is_external and f_url.startswith('/static/'):
             # Replace with your actual production domain or keep for local dev
             f_url = f"http://localhost:5000{f_url}"
             
        return {
            'id': self.id,
            'title': self.title,
            'artist': self.artist,
            'file_url': f_url,
            'image_url': self.image_url or 'https://placehold.jp/150x150.png',
            'is_external': self.is_external or False,
            'external_id': self.external_id,
            'media_type': self.media_type or 'track',
            'description': self.description or ""
        }

class Playlist(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    tracks = db.relationship('Track', secondary=playlist_tracks, backref=db.backref('in_playlists', lazy='dynamic'))

class History(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    track_id = db.Column(db.Integer, db.ForeignKey('track.id', ondelete='CASCADE'), nullable=False)
    played_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    last_position = db.Column(db.Float, default=0.0) 
    track = db.relationship('Track')

# --- HELPERS ---
def fetch_itunes_entity(query, entity):
    try:
        url = f"https://itunes.apple.com/search?term={query}&entity={entity}&limit=15"
        res = requests.get(url, timeout=5)
        return res.json().get('results', [])
    except Exception:
        return []

# --- ROUTES ---

@app.route('/static/uploads/<path:filename>')
def serve_uploads(filename):
    response = send_from_directory(app.config['UPLOAD_FOLDER'], filename)
    response.headers['Access-Control-Allow-Origin'] = '*'
    return response

@app.route('/api/proxy-audio')
def proxy_audio():
    target_url = request.args.get('url')
    if not target_url: return "No URL", 400
    try:
        headers = {'Range': request.headers.get('Range', ''), 'User-Agent': 'Mozilla/5.0'}
        req = requests.get(target_url, stream=True, headers=headers, timeout=15)
        
        def generate():
            for chunk in req.iter_content(chunk_size=16384):
                yield chunk
                
        resp = Response(stream_with_context(generate()), status=req.status_code)
        resp.headers['Content-Type'] = req.headers.get('Content-Type', 'audio/mpeg')
        resp.headers['Accept-Ranges'] = 'bytes'
        resp.headers['Access-Control-Allow-Origin'] = '*'
        
        for h in ['Content-Length', 'Content-Range']:
            if h in req.headers:
                resp.headers[h] = req.headers[h]
        return resp
    except Exception as e:
        return str(e), 500

@app.route('/api/tracks', methods=['GET'])
def get_all_tracks():
    m_type = request.args.get('media_type')
    query = Track.query.filter_by(is_external=False)
    if m_type:
        query = query.filter_by(media_type=m_type)
    return jsonify([t.to_dict() for t in query.all()])

@app.route('/api/admin/upload', methods=['POST'])
@jwt_required()
def admin_upload():
    file = request.files.get('file')
    if not file: return jsonify({"error": "Audio file required"}), 400
    
    filename = secure_filename(f"{datetime.datetime.now().timestamp()}_{file.filename}")
    file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
    
    new_track = Track(
        title=request.form.get('title', 'Unknown'), 
        artist=request.form.get('artist', 'Unknown'),
        file_url=f"/static/uploads/{filename}", 
        image_url=request.form.get('image_url'),
        media_type=request.form.get('media_type', 'track'),
        description=request.form.get('description', ''),
        is_external=False
    )
    db.session.add(new_track)
    db.session.commit()
    return jsonify(new_track.to_dict()), 201

@app.route('/api/search', methods=['GET'])
def search_all():
    query_term = request.args.get('term', '')
    if not query_term: return jsonify([])
    
    local = Track.query.filter(
        or_(
            Track.title.ilike(f"%{query_term}%"),
            Track.artist.ilike(f"%{query_term}%")
        )
    ).all()
    
    results = [t.to_dict() for t in local]
    
    with ThreadPoolExecutor(max_workers=2) as executor:
        m_f = executor.submit(fetch_itunes_entity, query_term, 'musicTrack')
        p_f = executor.submit(fetch_itunes_entity, query_term, 'podcast')
        itunes_raw = m_f.result() + p_f.result()
        
    for i in itunes_raw:
        preview = i.get('previewUrl')
        if not preview: continue
        
        ext_id = f"ext_{i.get('trackId') or i.get('collectionId')}"
        if any(r.get('external_id') == ext_id for r in results): 
            continue
            
        results.append({
            "id": ext_id, 
            "title": i.get('trackName') or i.get('collectionName'), 
            "artist": i.get('artistName'), 
            "file_url": f"http://localhost:5000/api/proxy-audio?url={preview}",
            "image_url": i.get('artworkUrl600') or i.get('artworkUrl100'),
            "is_external": True, 
            "external_id": ext_id,
            "media_type": "podcast" if ('podcast' in i.get('kind', '') or 'feedUrl' in i) else "track"
        })
    return jsonify(results)

@app.route('/api/playlists/<int:playlist_id>/tracks', methods=['GET', 'POST'])
@jwt_required()
def handle_playlist_tracks(playlist_id):
    uid = int(get_jwt_identity())
    playlist = Playlist.query.filter_by(id=playlist_id, user_id=uid).first_or_404()
    
    if request.method == 'POST':
        data = request.json
        raw_id = str(data.get('id'))
        
        if raw_id.startswith('ext_'):
            track = Track.query.filter_by(external_id=raw_id).first()
            if not track:
                track = Track(
                    title=data.get('title'), 
                    artist=data.get('artist'), 
                    file_url=data.get('file_url'), 
                    image_url=data.get('image_url'), 
                    is_external=True, 
                    external_id=raw_id
                )
                db.session.add(track)
                db.session.flush()
        else:
            track = db.session.get(Track, int(raw_id))
        
        if track and track not in playlist.tracks:
            playlist.tracks.append(track)
            db.session.commit()
            
    return jsonify([t.to_dict() for t in playlist.tracks])

@app.route('/api/history', methods=['GET', 'POST'])
@jwt_required()
def handle_history():
    uid = int(get_jwt_identity())
    if request.method == 'POST':
        data = request.json
        raw_tid = str(data.get('track_id'))
        
        if raw_tid.startswith('ext_'):
            track = Track.query.filter_by(external_id=raw_tid).first()
            if not track:
                track = Track(title=data.get('title'), artist=data.get('artist'), 
                             file_url=data.get('file_url'), image_url=data.get('image_url'), 
                             is_external=True, external_id=raw_tid)
                db.session.add(track)
                db.session.flush()
            internal_id = track.id
        else:
            internal_id = int(raw_tid)
        
        # Keep history clean: remove older entries for the same track to avoid duplicates
        History.query.filter_by(user_id=uid, track_id=internal_id).delete()
        
        hist = History(user_id=uid, track_id=internal_id, last_position=data.get('last_position', 0.0))
        db.session.add(hist)
        db.session.commit()
        return jsonify({"msg": "History updated"}), 201
    
    hists = History.query.filter_by(user_id=uid).order_by(History.played_at.desc()).limit(20).all()
    return jsonify([{"id": h.id, "track": h.track.to_dict(), "last_position": h.last_position} for h in hists])

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(email=data.get('email')).first()
    if user and pbkdf2_sha256.verify(data.get('password'), user.password_hash):
        access_token = create_access_token(identity=str(user.id))
        return jsonify(access_token=access_token, user={"id": user.id, "username": user.username})
    return jsonify({"msg": "Invalid Credentials"}), 401

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    if not data.get('email') or not data.get('password'):
        return jsonify({"msg": "Missing fields"}), 400
    if User.query.filter_by(email=data.get('email')).first():
        return jsonify({"msg": "Email already exists"}), 400
    h = pbkdf2_sha256.hash(data.get('password'))
    new_u = User(email=data.get('email'), username=data.get('username'), password_hash=h)
    db.session.add(new_u)
    db.session.commit()
    return jsonify({"msg": "Success"}), 201

@app.route('/api/playlists', methods=['GET', 'POST'])
@jwt_required()
def handle_playlists():
    uid = int(get_jwt_identity())
    if request.method == 'POST':
        name = request.json.get('name', 'My Playlist')
        new_p = Playlist(name=name, user_id=uid)
        db.session.add(new_p)
        db.session.commit()
        return jsonify({"id": new_p.id, "name": new_p.name}), 201
    ps = Playlist.query.filter_by(user_id=uid).all()
    return jsonify([{"id": p.id, "name": p.name} for p in ps])

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, host='0.0.0.0', port=5000)