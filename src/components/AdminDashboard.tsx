import React, { useState, useEffect } from "react";
import { 
  Lock, Settings, ArrowLeft, Loader2, Play, Sparkles, Film as MovieIcon,
  Plus, Edit2, Trash2, Calendar, Star, Link, Eye, CheckCircle, RefreshCcw
} from "lucide-react";
import { Movie, MetadataFetchResult } from "../types";

interface AdminDashboardProps {
  movies: Movie[];
  onRefreshMovies: () => void;
  onClose: () => void;
  token: string | null;
  onLoginSuccess: (token: string) => void;
}

export default function AdminDashboard({
  movies,
  onRefreshMovies,
  onClose,
  token,
  onLoginSuccess
}: AdminDashboardProps) {
  // Login states
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Form states
  const [searchTitle, setSearchTitle] = useState("");
  const [isFetchingMetadata, setIsFetchingMetadata] = useState(false);
  const [metadataWarning, setMetadataWarning] = useState<string | null>(null);

  const [movieForm, setMovieForm] = useState({
    id: "", // present if editing
    title: "",
    poster: "",
    backdrop: "",
    description: "",
    genre: "",
    year: new Date().getFullYear(),
    rating: "7.5",
    streamUrl: "",
    downloadUrl: ""
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Verify active token on load
  const [isVerifyingToken, setIsVerifyingToken] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    if (!token) {
      setIsAuthenticated(false);
      setIsVerifyingToken(false);
      return;
    }

    const checkToken = async () => {
      try {
        const res = await fetch("/api/admin/verify", {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });
        const data = await res.json();
        setIsAuthenticated(data.isValid);
      } catch (err) {
        setIsAuthenticated(false);
      } finally {
        setIsVerifyingToken(false);
      }
    };

    checkToken();
  }, [token]);

  // Handle Admin Login submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    setIsLoggingIn(true);
    setLoginError(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Incorrect admin credentials.");
      }

      onLoginSuccess(data.token);
      setIsAuthenticated(true);
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Trigger automated metadata resolution using Gemini API
  const handleAutoFillMetadata = async () => {
    if (!searchTitle.trim()) {
      setFormError("Please enter a movie title to search.");
      return;
    }

    setIsFetchingMetadata(true);
    setFormError(null);
    setMetadataWarning(null);

    try {
      const res = await fetch(`/api/admin/metadata?title=${encodeURIComponent(searchTitle)}`, {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch metadata from server.");
      }

      const meta: MetadataFetchResult = data.metadata;
      
      setMovieForm(prev => ({
        ...prev,
        title: meta.title || searchTitle,
        poster: meta.poster || "",
        backdrop: meta.backdrop || "",
        description: meta.description || "",
        genre: meta.genre || "",
        year: meta.year || new Date().getFullYear(),
        rating: meta.rating || "7.5"
      }));

      if (data.warning) {
        setMetadataWarning("Gemini Fallback Model: " + data.warning);
      } else {
        setFormSuccess(`Successfully resolved metadata for "${meta.title}" using Gemini Air Base!`);
        setTimeout(() => setFormSuccess(null), 4000);
      }
    } catch (err: any) {
      setFormError(`Metadata Error: ${err.message}`);
    } finally {
      setIsFetchingMetadata(false);
    }
  };

  // Submit form (Create / Update movie catalog entry)
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const { title, streamUrl } = movieForm;
    if (!title.trim() || !streamUrl.trim()) {
      setFormError("Both movie title and streaming URL path are required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const url = isEditing 
        ? `/api/admin/movies/${movieForm.id}` 
        : "/api/admin/movies";
      
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(movieForm)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Server rejected movie database insertion.");
      }

      setFormSuccess(isEditing ? "Movie successfully altered!" : "Movie successfully added to catalog!");
      onRefreshMovies();
      resetForm();

      setTimeout(() => setFormSuccess(null), 3000);
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete movie from database
  const handleDeleteMovie = async (id: string, name: string) => {
    if (!confirm(`Are you certain you want to remove "${name}" from the Plex stream library catalog?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/movies/${id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Server failed to complete delete action.");
      }

      setFormSuccess(`Purged "${name}" successfully.`);
      onRefreshMovies();
      setTimeout(() => setFormSuccess(null), 3000);
    } catch (err: any) {
      alert(`Delete Error: ${err.message}`);
    }
  };

  // Load active movie into edit state
  const startEditMovie = (movie: Movie) => {
    setMovieForm({
      id: movie.id,
      title: movie.title,
      poster: movie.poster,
      backdrop: movie.backdrop,
      description: movie.description,
      genre: movie.genre,
      year: movie.year,
      rating: movie.rating,
      streamUrl: movie.streamUrl,
      downloadUrl: movie.downloadUrl || ""
    });
    setSearchTitle(movie.title);
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setMovieForm({
      id: "",
      title: "",
      poster: "",
      backdrop: "",
      description: "",
      genre: "",
      year: new Date().getFullYear(),
      rating: "7.5",
      streamUrl: "",
      downloadUrl: ""
    });
    setSearchTitle("");
    setIsEditing(false);
    setMetadataWarning(null);
  };

  // Show Loading splash screen when token verification initializes
  if (isVerifyingToken) {
    return (
      <div className="min-h-screen bg-plex-dark flex items-center justify-center font-sans">
        <Loader2 className="w-12 h-12 text-plex animate-spin" />
      </div>
    );
  }

  // --- UNPROTECTED AREA: LOGIN VIEW ---
  if (!isAuthenticated) {
    return (
      <main id="admin-login-screen" className="min-h-screen bg-plex-dark flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-plex-gray/65 border border-white/10 rounded-2xl p-8 md:p-10 shadow-2xl relative">
          
          {/* Back key decoration */}
          <button 
            id="btn-login-back-home"
            onClick={onClose}
            className="absolute top-6 left-6 text-gray-400 hover:text-white flex items-center gap-1.5 text-xs transition duration-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>

          <div className="flex flex-col items-center mt-6">
            <div className="w-12 h-12 rounded-xl bg-plex/10 border border-plex/30 flex items-center justify-center text-plex mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-display text-2xl font-black text-white uppercase tracking-tight text-center">
              Admin Gateway
            </h2>
            <p className="text-gray-500 text-xs text-center mt-1 leading-snug">
              Protected credential validation required. Please provide the streaming key below.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-8 flex flex-col gap-5">
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-[10px] uppercase font-mono tracking-wider font-extrabold text-gray-400">
                Administration Password
              </label>
              <input
                id="input-admin-password"
                type="password"
                placeholder="Enter password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs bg-black text-white px-4 py-3 border border-white/10 rounded-xl focus:border-plex/60 focus:ring-1 focus:ring-plex/60 transition outline-none"
                required
              />
            </div>

            {loginError && (
              <div className="bg-red-500/10 border border-red-500/35 text-red-400 text-xs rounded-xl p-3 text-left">
                {loginError}
              </div>
            )}

            <button
              id="btn-admin-submit-login"
              type="submit"
              disabled={isLoggingIn}
              className="mt-2 py-3 px-6 rounded-xl bg-plex text-black font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-plex-hover active:scale-95 disabled:opacity-50 transition cursor-pointer"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Stream Key
                </>
              ) : (
                "Authenticate Session"
              )}
            </button>
          </form>
          
          <div className="mt-8 border-t border-white/5 pt-6 text-center">
            <p className="text-[10px] text-gray-500 font-mono">
              Default password: <span className="text-plex">admin1234</span>
            </p>
          </div>

        </div>
      </main>
    );
  }

  // --- PROTECTED AREA: ADMIN PANEL VIEW ---
  return (
    <main id="admin-panel-screen" className="min-h-screen bg-plex-dark py-12 px-6 md:px-12 font-sans text-left">
      <div className="max-w-6xl mx-auto">
        
        {/* Top Header section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-white/10 pb-6 mb-8 gap-4">
          <div className="flex items-center gap-4">
            <button
              id="btn-admin-panel-close"
              onClick={onClose}
              className="w-10 h-10 rounded-lg bg-plex-gray border border-white/10 text-gray-300 hover:text-white flex items-center justify-center cursor-pointer hover:bg-white/5 transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-black text-white uppercase tracking-tight flex items-center gap-3">
                <Settings className="w-6 h-6 text-plex" />
                Library Dashboard
              </h2>
              <p className="text-gray-500 text-xs">Manage movie nodes, stream connections, and resolve cover metadata.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] bg-plex-gray px-4 py-2 border border-white/5 rounded-lg">
            <span className="text-gray-500">Global catalog inventory:</span>
            <span className="text-plex font-bold font-mono">{movies.length} units</span>
          </div>
        </div>

        {/* Dynamic Warning logs */}
        {formSuccess && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl p-4 mb-6 flex items-center gap-2.5">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            {formSuccess}
          </div>
        )}
        {formError && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl p-4 mb-6">
            {formError}
          </div>
        )}

        {/* Grid: Left Column is the Add Film Form, Right Column is the Active catalog lists table */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          
          {/* Form container left-slot */}
          <div className="lg:col-span-2 bg-plex-gray/40 border border-white/10 rounded-xl p-6 md:p-8 flex flex-col gap-6 self-start">
            
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <MovieIcon className="w-5 h-5 text-plex" />
                {isEditing ? "Alter Movie State" : "Add Movie to Catalog"}
              </h3>
              {isEditing && (
                <button
                  id="btn-admin-cancel-edit"
                  onClick={resetForm}
                  className="text-xs text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  Cancel Alter
                </button>
              )}
            </div>

            {/* AUTO FILL RESOLVER CARD */}
            <div className="bg-black/45 rounded-xl p-4 border border-white/5 flex flex-col gap-3">
              <h4 className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-plex flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-bounce" />
                AI Smart Auto-Populate Resolver
              </h4>
              <p className="text-gray-400 text-[10px] leading-snug">
                Provide a standard title below. Our Gemini assistant resolves description details, cover images, IMDb ratings, and years instantly.
              </p>
              
              <div className="flex gap-2 mt-1">
                <input
                  id="input-auto-search-title"
                  type="text"
                  placeholder="e.g. Interstellar, Finding Nemo..."
                  value={searchTitle}
                  onChange={(e) => setSearchTitle(e.target.value)}
                  className="flex-1 text-xs bg-plex-gray text-white px-3.5 py-2.5 rounded-lg border border-white/15 outline-none focus:border-plex"
                />
                <button
                  id="btn-admin-meta-fetch"
                  type="button"
                  onClick={handleAutoFillMetadata}
                  disabled={isFetchingMetadata}
                  className="bg-plex text-black font-bold text-xs px-4 rounded-lg flex items-center gap-1 hover:bg-plex-hover cursor-pointer disabled:opacity-50 transition"
                  title="Resolve Using Gemini"
                >
                  {isFetchingMetadata ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Auto Fill"
                  )}
                </button>
              </div>

              {metadataWarning && (
                <p className="text-[9px] text-plex/85 bg-orange-500/5 p-2 rounded border border-orange-500/10 leading-relaxed max-h-16 overflow-y-auto">
                  {metadataWarning}
                </p>
              )}
            </div>

            {/* CORE FILM ATTRIBUTES INPUT FIELDS */}
            <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Movie Title</label>
                  <input
                    id="input-form-title"
                    type="text"
                    value={movieForm.title}
                    onChange={(e) => setMovieForm(prev => ({ ...prev, title: e.target.value }))}
                    className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Genres (Comma list)</label>
                  <input
                    id="input-form-genre"
                    type="text"
                    placeholder="Sci-Fi, Adventure"
                    value={movieForm.genre}
                    onChange={(e) => setMovieForm(prev => ({ ...prev, genre: e.target.value }))}
                    className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Release Year</label>
                  <input
                    id="input-form-year"
                    type="number"
                    value={movieForm.year}
                    onChange={(e) => setMovieForm(prev => ({ ...prev, year: Number(e.target.value) }))}
                    className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">IMDb Rating score</label>
                  <input
                    id="input-form-rating"
                    type="text"
                    placeholder="8.3"
                    value={movieForm.rating}
                    onChange={(e) => setMovieForm(prev => ({ ...prev, rating: e.target.value }))}
                    className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Description</label>
                <textarea
                  id="textarea-form-desc"
                  rows={3}
                  value={movieForm.description}
                  onChange={(e) => setMovieForm(prev => ({ ...prev, description: e.target.value }))}
                  className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex resize-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Poster cover image URL</label>
                <input
                  id="input-form-poster"
                  type="text"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={movieForm.poster}
                  onChange={(e) => setMovieForm(prev => ({ ...prev, poster: e.target.value }))}
                  className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                />
                {movieForm.poster && (
                  <div className="mt-1 flex items-center gap-2 bg-black/30 p-1.5 rounded-lg border border-white/5">
                    <img 
                      src={movieForm.poster} 
                      alt="Mini Preview" 
                      referrerPolicy="no-referrer"
                      className="w-8 h-10 object-cover rounded border border-white/10"
                      onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600'; }}
                    />
                    <span className="text-[9px] text-gray-400 truncate">Thumb verification preview.</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Horizontal Scene Backdrop image URL</label>
                <input
                  id="input-form-backdrop"
                  type="text"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={movieForm.backdrop}
                  onChange={(e) => setMovieForm(prev => ({ ...prev, backdrop: e.target.value }))}
                  className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-plex">Direct Play Stream URL (.mp4, .m3u8 index)</label>
                <input
                  id="input-form-stream"
                  type="text"
                  placeholder="e.g. http://server.com/folder/movie.mp4"
                  value={movieForm.streamUrl}
                  onChange={(e) => setMovieForm(prev => ({ ...prev, streamUrl: e.target.value }))}
                  className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex font-mono"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-mono uppercase tracking-wider font-bold text-gray-400">Download URL (Optional file download)</label>
                <input
                  id="input-form-download"
                  type="text"
                  placeholder="http://server.com/folder/movie.mp4"
                  value={movieForm.downloadUrl}
                  onChange={(e) => setMovieForm(prev => ({ ...prev, downloadUrl: e.target.value }))}
                  className="text-xs bg-black text-white px-3 py-2.5 rounded-lg border border-white/10 outline-none focus:border-plex focus:ring-1 focus:ring-plex font-mono"
                />
              </div>

              <button
                id="btn-admin-submit-movie"
                type="submit"
                disabled={isSubmitting}
                className="mt-4 py-3 rounded-xl bg-plex text-black font-extrabold text-xs tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-plex-hover disabled:opacity-50 transition cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Committing Database Index
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    {isEditing ? "Alter and Commit" : "Confirm and Upload Movie"}
                  </>
                )}
              </button>
            </form>

          </div>

          {/* Table list container right-slot */}
          <div className="lg:col-span-3 bg-plex-gray/20 border border-white/10 rounded-xl p-6 md:p-8 flex flex-col gap-6">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2 mb-2">
              <Eye className="w-5 h-5 text-plex animate-pulse" />
              Direct Action catalog
            </h3>

            {movies.length === 0 ? (
              <div className="text-center py-16 bg-black/20 rounded-xl border border-white/5">
                <MovieIcon className="w-12 h-12 text-gray-500 mx-auto mb-2" />
                <p className="text-gray-400 text-sm font-semibold">Database Catalog is empty.</p>
                <p className="text-gray-500 text-xs mt-1">Use the left panel to insert records dynamically.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-gray-400 text-[10px] uppercase font-mono tracking-wider">
                      <th className="pb-3 pl-2">Asset Details</th>
                      <th className="pb-3">Genre</th>
                      <th className="pb-3">Score & Year</th>
                      <th className="pb-3 text-right pr-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movies.map((mov) => (
                      <tr 
                        id={`admin-table-row-${mov.id}`}
                        key={mov.id} 
                        className="border-b border-white/5 hover:bg-white/5 transition duration-150"
                      >
                        <td className="py-3.5 pl-2 flex items-center gap-3.5 max-w-[240px]">
                          <img
                            src={mov.poster}
                            alt={mov.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-14 object-cover rounded border border-white/10 shrink-0"
                            onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600'; }}
                          />
                          <div className="min-w-0 flex flex-col gap-0.5">
                            <span className="text-white font-bold tracking-tight truncate block">{mov.title}</span>
                            <span className="text-[10px] text-gray-500 truncate block font-mono" title={mov.streamUrl}>
                              {mov.streamUrl}
                            </span>
                          </div>
                        </td>
                        
                        <td className="py-3.5 text-gray-300">
                          <span className="truncate max-w-[120px] block" title={mov.genre}>
                            {mov.genre}
                          </span>
                        </td>
                        
                        <td className="py-3.5 font-mono">
                          <div className="flex flex-col gap-1">
                            <span className="text-plex font-bold">★ {mov.rating}</span>
                            <span className="text-gray-400 text-[10px]">{mov.year}</span>
                          </div>
                        </td>

                        <td className="py-3.5 text-right pr-2">
                          <div className="inline-flex gap-2.5">
                            <button
                              id={`btn-admin-record-edit-${mov.id}`}
                              onClick={() => startEditMovie(mov)}
                              className="w-8 h-8 rounded-lg bg-plex/10 border border-plex/35 text-plex flex items-center justify-center hover:bg-plex hover:text-black transition cursor-pointer"
                              title="Edit Movie Details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              id={`btn-admin-record-delete-${mov.id}`}
                              onClick={() => handleDeleteMovie(mov.id, mov.title)}
                              className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/35 text-red-400 flex items-center justify-center hover:bg-red-500 hover:text-white transition cursor-pointer"
                              title="Delete Movie"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>

        </div>

      </div>
    </main>
  );
}
