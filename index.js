// index.js — main API and server entry point
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const { protect, isLoggedIn } = require('./middleware/auth');
const Note = require('./models/Note');
const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 3000;

// Essential Middleware
app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use(isLoggedIn);

// Serve static files from frontend directory
app.use(express.static(path.join(__dirname, 'frontend')));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => {
    console.error('❌ MongoDB connect error:', err);
    process.exit(1);
  });

// --- PUBLIC ROUTES --- //
app.get('/', (req, res) => {
  if (req.user) return res.redirect('/notes');
  res.sendFile('index.html', { root: path.join(__dirname, 'frontend') });
});

app.get('/login', (req, res) => {
  if (req.user) return res.redirect('/notes');
  res.sendFile('login.html', { root: path.join(__dirname, 'frontend') });
});

app.get('/signup', (req, res) => {
  if (req.user) return res.redirect('/notes');
  res.sendFile('signup.html', { root: path.join(__dirname, 'frontend') });
});

// Authenticated HTML view
app.get('/notes', protect, (req, res) => {
  res.sendFile('notes.html', { root: path.join(__dirname, 'frontend') });
});

// --- AUTH ROUTES --- //
const sendTokenResponse = (user, statusCode, res) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  };
  return res.status(statusCode)
    .cookie('token', token, cookieOptions)
    .json({
      success: true,
      user: { id: user._id, email: user.email },
    });
};

app.post('/api/signup', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ success: false, message: 'Email already registered' });
    const user = await User.create({ email, password });
    return sendTokenResponse(user, 201, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    return sendTokenResponse(user, 200, res);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/logout', (req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(0),
    httpOnly: true,
  });
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (!req.user) return res.json({ success: false });
  res.json({ success: true, user: { id: req.user._id, email: req.user.email } });
});

// --- NOTES API ROUTES --- //
app.get('/api/notes', protect, async (req, res) => {
  try {
    const notes = await Note.find({ email: req.user.email }).sort({ createdAt: -1 });
    res.json({ success: true, notes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/notes', protect, async (req, res) => {
  try {
    const { title, description } = req.body;
    if (!title || !description) return res.status(400).json({ success: false, message: 'Title and description required' });
    const note = await Note.create({ email: req.user.email, title, description });
    res.status(201).json({ success: true, note });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/notes/:id', protect, async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note || note.email !== req.user.email) return res.status(404).json({ success: false, message: 'Note not found' });
    await Note.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Catch-all route to serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// --- SERVER START --- //
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
