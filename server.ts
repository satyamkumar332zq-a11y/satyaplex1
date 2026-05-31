import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;
const DB_PATH = path.join(process.cwd(), "movies_db.json");

app.use(express.json());

// Rate Limiting for Admin Login
const loginAttempts = new Map<string, { count: number; lockUntil: number }>();

function rateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip = req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';
  const record = loginAttempts.get(ip);
  const now = Date.now();

  if (record && record.lockUntil > now) {
    const waitSeconds = Math.ceil((record.lockUntil - now) / 1000);
    return res.status(429).json({
      error: `Too many login attempts. Please try again in ${waitSeconds} seconds.`
    });
  }
  next();
}

// Lazy initialization of Gemini Client
let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY is not configured in environment variables. Please configure it in your Secrets panel.");
    }
    geminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return geminiClient;
}

// Helper to interact with the JSON database
interface Movie {
  id: string;
  title: string;
  poster: string;
  backdrop: string;
  description: string;
  genre: string;
  genres: string[];
  year: number;
  rating: string;
  streamUrl: string;
  downloadUrl?: string;
  dateAdded: string;
}

interface Friend {
  email: string;
  passwordHash: string;
  passwordSalt: string;
}

interface DatabaseSchema {
  adminPasswordHash: string;
  adminPasswordSalt: string;
  movies: Movie[];
  friends?: Friend[];
}

const DEFAULT_MOVIES: Movie[] = [];
const ACTIVE_FRIEND_SESSIONS = new Map<string, string>(); // token -> email
const ACTIVE_SESSIONS = new Set<string>(); // admin sessions

function readDatabase(): DatabaseSchema {
  if (!fs.existsSync(DB_PATH)) {
    // Generate static safe credentials for initial launch
    const salt = crypto.randomBytes(16).toString("hex");
    // Default admin password is 'admin1234'
    const defaultPassword = process.env.ADMIN_PASSWORD || "admin1234";
    const hash = crypto.pbkdf2Sync(defaultPassword, salt, 1000, 64, "sha512").toString("hex");

    const initialDb: DatabaseSchema = {
      adminPasswordHash: hash,
      adminPasswordSalt: salt,
      movies: DEFAULT_MOVIES
    };

    fs.writeFileSync(DB_PATH, JSON.stringify(initialDb, null, 2));
    return initialDb;
  }

  try {
    const fileContent = fs.readFileSync(DB_PATH, "utf-8");
    const db: DatabaseSchema = JSON.parse(fileContent);
    // Overwrite with empty lists or dynamically filter out old demo movies
    db.movies = (db.movies || []).filter(m => {
      const isDemo = m.title === "Big Buck Bunny" || 
                     m.title === "Sintel" || 
                     m.title === "Tears of Steel" || 
                     m.title === "Tears of Steel (HLS Demo)";
      return !isDemo;
    });
    db.friends = db.friends || [];
    return db;
  } catch (err) {
    console.error("Failed to parse database, restoring default", err);
    // Safe restore
    const salt = crypto.randomBytes(16).toString("hex");
    const defaultPassword = process.env.ADMIN_PASSWORD || "admin1234";
    const hash = crypto.pbkdf2Sync(defaultPassword, salt, 1000, 64, "sha512").toString("hex");
    const initialDb = {
      adminPasswordHash: hash,
      adminPasswordSalt: salt,
      movies: DEFAULT_MOVIES,
      friends: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialDb, null, 2));
    return initialDb;
  }
}

function writeDatabase(db: DatabaseSchema) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

// Authentication Middlewares
function authRequired(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Access Denied. Secret Authorization Header is missing." });
  }

  const token = authHeader.replace("Bearer ", "").trim();
  if (!ACTIVE_SESSIONS.has(token)) {
    return res.status(403).json({ error: "Access Denied. Session is stale or invalid." });
  }

  next();
}

function friendOrAdminRequired(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Access Denied. Authorization Header is missing." });
  }

  const token = authHeader.replace("Bearer ", "").trim();
  if (ACTIVE_SESSIONS.has(token) || ACTIVE_FRIEND_SESSIONS.has(token)) {
    next();
  } else {
    return res.status(403).json({ error: "Access Denied. Invalid or expired stream session token." });
  }
}

// API Routes

// Get all Movies in catalog (requires authorized session)
app.get("/api/movies", friendOrAdminRequired, (req, res) => {
  const db = readDatabase();
  res.json({ movies: db.movies });
});

// Friends Gateway - Registration
app.post("/api/friends/register", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required fields." });
  }

  const db = readDatabase();
  const friends = db.friends || [];

  if (friends.some(f => f.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ error: "A guest account with this email already exists." });
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");

  const newFriend: Friend = {
    email: email.toLowerCase(),
    passwordHash: hash,
    passwordSalt: salt
  };

  db.friends = [...friends, newFriend];
  writeDatabase(db);

  const token = crypto.randomBytes(32).toString("hex");
  ACTIVE_FRIEND_SESSIONS.set(token, email.toLowerCase());

  res.json({
    success: true,
    token,
    email: email.toLowerCase()
  });
});

// Friends Gateway - Dynamic authentication check
app.post("/api/friends/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required fields." });
  }

  const db = readDatabase();
  const friends = db.friends || [];
  const friend = friends.find(f => f.email.toLowerCase() === email.toLowerCase());

  if (!friend) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const verificationHash = crypto
    .pbkdf2Sync(password, friend.passwordSalt, 1000, 64, "sha512")
    .toString("hex");

  if (verificationHash === friend.passwordHash) {
    const token = crypto.randomBytes(32).toString("hex");
    ACTIVE_FRIEND_SESSIONS.set(token, email.toLowerCase());
    return res.json({
      success: true,
      token,
      email: email.toLowerCase()
    });
  } else {
    return res.status(401).json({ error: "Invalid email or password." });
  }
});

// Friends Gateway - Dynamic logout
app.post("/api/friends/logout", (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "").trim();
    ACTIVE_FRIEND_SESSIONS.delete(token);
  }
  res.json({ success: true });
});

// Friends Gateway - session check
app.get("/api/friends/verify", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.json({ isValid: false });
  }
  const token = authHeader.replace("Bearer ", "").trim();
  const email = ACTIVE_FRIEND_SESSIONS.get(token);
  res.json({ isValid: !!email, email });
});

// Admin login verification with password hashing + rate limiting
app.post("/api/admin/login", rateLimiter, (req, res) => {
  const { password } = req.body;
  const ip = req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';

  if (!password) {
    return res.status(400).json({ error: "Password argument is required." });
  }

  const db = readDatabase();

  // Validate password
  const verificationHash = crypto
    .pbkdf2Sync(password, db.adminPasswordSalt, 1000, 64, "sha512")
    .toString("hex");

  if (verificationHash === db.adminPasswordHash) {
    // Session success, reset attempts
    loginAttempts.delete(ip);
    
    // Generate cryptographic session tokens
    const sessionToken = crypto.randomBytes(32).toString("hex");
    ACTIVE_SESSIONS.add(sessionToken);

    return res.json({
      success: true,
      token: sessionToken,
      username: "Admin"
    });
  } else {
    // Record login attempts
    const attempts = loginAttempts.get(ip) || { count: 0, lockUntil: 0 };
    attempts.count += 1;

    if (attempts.count >= 5) {
      attempts.lockUntil = Date.now() + 60 * 1000; // lock for 1 minute
      res.status(429).json({
        error: "Too many failed login attempts. Locked for 60 seconds."
      });
    } else {
      res.status(401).json({
        error: `Incorrect password. ${5 - attempts.count} attempts left before lockout.`
      });
    }

    loginAttempts.set(ip, attempts);
  }
});

// Logout api
app.post("/api/admin/logout", (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "").trim();
    ACTIVE_SESSIONS.delete(token);
  }
  res.json({ success: true });
});

// Verify if admin token is still valid
app.get("/api/admin/verify", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.json({ isValid: false });
  }
  const token = authHeader.replace("Bearer ", "").trim();
  res.json({ isValid: ACTIVE_SESSIONS.has(token) });
});

// Auto movie metadata resolution incorporating Gemini 3.5-flash
app.get("/api/admin/metadata", authRequired, async (req, res) => {
  const title = req.query.title as string;
  if (!title) {
    return res.status(400).json({ error: "Movie title parameter is required." });
  }

  try {
    const ai = getGeminiClient();

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Search, locate, and formulate detailed, correct public metadata for the movie: "${title}". 
      You MUST return your answer strictly as a JSON object matching the following TypeScript schema:
      {
        "title": string, (Official movie title)
        "year": number, (Release Year, e.g. 2018)
        "genre": string, (Comma separated core genres list, e.g. "Drama, Adventure, Sci-Fi")
        "rating": string, (Credible IMDb rating score, e.g. "8.2")
        "description": string, (High-fidelity narrative summary of the movie plot, e.g. 3-4 sentences detailing the main conflict)
        "poster": string, (A high quality valid movie poster image URL. Select a valid real TMDB movie cover link e.g. https://image.tmdb.org/t/p/w500/... OR a gorgeous related movie/cinema representation from Unsplash like https://images.unsplash.com/photo-... based on the genre)
        "backdrop": string (A stunning horizontal scene frame or scenic movie backdrop. Select a high resolution TMDB backdrop path e.g. https://image.tmdb.org/t/p/w1280/... OR a wide cinematic related layout from Unsplash)
      }
      Do not include markdown triple-backtick fences or any text explanations outside the JSON object itself.`,
      config: {
        responseMimeType: "application/json",
      }
    });

    const outputText = response.text?.trim() || "";
    // Robustly clean outputs in case Markdown guards slipped in
    const jsonString = outputText.replace(/^```json\s*/, "").replace(/```$/, "").trim();
    const movieData = JSON.parse(jsonString);

    // Set fallback dynamic unsplash elements if none was successfully generated
    const safeTitleEnc = encodeURIComponent(title);
    if (!movieData.poster || !movieData.poster.startsWith("http")) {
      movieData.poster = `https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600&q=movie+${safeTitleEnc}`;
    }
    if (!movieData.backdrop || !movieData.backdrop.startsWith("http")) {
      movieData.backdrop = `https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=1200&q=movie+${safeTitleEnc}`;
    }

    res.json({ success: true, metadata: movieData });
  } catch (err: any) {
    console.error("Gemini metadata lookup error:", err);
    
    // Graceful fallback for demo capabilities
    const safeTitleEnc = encodeURIComponent(title);
    const mockBackdrop = `https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?auto=format&fit=crop&q=80&w=1200`;
    const mockPoster = `https://images.unsplash.com/photo-1598899134739-24c46f58b8c0?auto=format&fit=crop&q=80&w=600`;

    res.json({
      success: false,
      warning: err.message,
      metadata: {
        title: title,
        year: 2026,
        genre: "Sci-Fi, Adventure",
        rating: "7.5",
        description: `This is a cinematic movie description for ${title} resolved via AI fallback mode. Set up your Gemini API secrets globally to execute detailed lookups.`,
        poster: mockPoster,
        backdrop: mockBackdrop
      }
    });
  }
});

// Add a movie to database Catalog
app.post("/api/admin/movies", authRequired, (req, res) => {
  const { title, poster, backdrop, description, genre, year, rating, streamUrl, downloadUrl } = req.body;

  if (!title || !streamUrl) {
    return res.status(400).json({ error: "Movie title and stream URL are required parameters." });
  }

  const db = readDatabase();

  // Validate unique Title/ID
  const movieGenres = genre
    ? genre.split(",").map((g: string) => g.trim()).filter(Boolean)
    : ["General"];

  const newMovie: Movie = {
    id: crypto.randomUUID(),
    title,
    poster: poster || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600",
    backdrop: backdrop || "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&q=80&w=1200",
    description: description || "No description provided.",
    genre: genre || "General",
    genres: movieGenres,
    year: Number(year) || new Date().getFullYear(),
    rating: String(rating) || "N/A",
    streamUrl,
    downloadUrl: downloadUrl || undefined,
    dateAdded: new Date().toISOString()
  };

  db.movies.unshift(newMovie); // Add to recently added (front of queue)
  writeDatabase(db);

  res.json({ success: true, movie: newMovie });
});

// Edit existing movie item
app.put("/api/admin/movies/:id", authRequired, (req, res) => {
  const id = req.params.id;
  const { title, poster, backdrop, description, genre, year, rating, streamUrl, downloadUrl } = req.body;

  const db = readDatabase();
  const index = db.movies.findIndex(m => m.id === id);

  if (index === -1) {
    return res.status(404).json({ error: "Movie item not found in catalog." });
  }

  const movieGenres = genre
    ? genre.split(",").map((g: string) => g.trim()).filter(Boolean)
    : db.movies[index].genres;

  db.movies[index] = {
    ...db.movies[index],
    title: title || db.movies[index].title,
    poster: poster || db.movies[index].poster,
    backdrop: backdrop || db.movies[index].backdrop,
    description: description || db.movies[index].description,
    genre: genre || db.movies[index].genre,
    genres: movieGenres,
    year: year ? Number(year) : db.movies[index].year,
    rating: rating ? String(rating) : db.movies[index].rating,
    streamUrl: streamUrl || db.movies[index].streamUrl,
    downloadUrl: downloadUrl !== undefined ? downloadUrl : db.movies[index].downloadUrl
  };

  writeDatabase(db);
  res.json({ success: true, movie: db.movies[index] });
});

// Delete a movie item from Database Catalog
app.delete("/api/admin/movies/:id", authRequired, (req, res) => {
  const id = req.params.id;
  const db = readDatabase();
  const index = db.movies.findIndex(m => m.id === id);

  if (index === -1) {
    return res.status(404).json({ error: "Movie item not found in catalog." });
  }

  db.movies.splice(index, 1);
  writeDatabase(db);

  res.json({ success: true, message: "Movie successfully purged from catalog database." });
});

// Main Setup Routine for Express & Vite serving
async function startServer() {
  // Ensure DB file initializes on boot
  readDatabase();

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static compiled UI files in production mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening at http://localhost:${PORT}`);
  });
}

startServer();
