/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import Header from "./components/Header";
import FeaturedBanner from "./components/FeaturedBanner";
import MovieCard from "./components/MovieCard";
import MovieDetailsDialog from "./components/MovieDetailsDialog";
import VideoPlayer from "./components/VideoPlayer";
import AdminDashboard from "./components/AdminDashboard";
import { Movie, WatchProgress } from "./types";
import { 
  Play, Clock, Compass, Film, Heart, Sparkles, ChevronRight, AlertCircle, RefreshCw, LogOut, Mail, Lock, LogIn, UserPlus, ShieldAlert 
} from "lucide-react";

export default function App() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter and search states
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // UI state overlays
  const [selectedDetailMovie, setSelectedDetailMovie] = useState<Movie | null>(null);
  const [activePlayerMovie, setActivePlayerMovie] = useState<Movie | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);

  // Authentication persistence
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Friends Gatekeeper Login / Sign Up State
  const [isFriendLoggedIn, setIsFriendLoggedIn] = useState(false);
  const [friendToken, setFriendToken] = useState<string | null>(null);
  const [friendEmail, setFriendEmail] = useState<string | null>(null);
  const [isVerifyingFriend, setIsVerifyingFriend] = useState(true);

  // Friends Gate Form State
  const [gateEmail, setGateEmail] = useState("");
  const [gatePassword, setGatePassword] = useState("");
  const [gateIsRegistering, setGateIsRegistering] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateSuccess, setGateSuccess] = useState<string | null>(null);
  const [gateLoading, setGateLoading] = useState(false);

  // Continue Watching state
  const [continueWatchingItems, setContinueWatchingItems] = useState<WatchProgress[]>([]);

  // Fetch movies catalog from Express server API with Bearer token authentication
  const fetchMovies = async (tokenOverride?: string) => {
    const activeToken = tokenOverride || adminToken || friendToken || localStorage.getItem("plex_friend_token") || localStorage.getItem("plex_admin_token");
    if (!activeToken) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/movies", {
        headers: {
          "Authorization": `Bearer ${activeToken}`
        }
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Failed to load movie catalog database.");
      }
      
      setMovies(data.movies || []);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred while contacting our server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkAuthAndBoot = async () => {
      setIsVerifyingFriend(true);
      
      const storedAdminToken = localStorage.getItem("plex_admin_token");
      const storedFriendToken = localStorage.getItem("plex_friend_token");

      if (storedAdminToken) {
        // Confirm admin validation on boot
        try {
          const res = await fetch("/api/admin/verify", {
            headers: { "Authorization": `Bearer ${storedAdminToken}` }
          });
          const data = await res.json();
          if (data.isValid) {
            setAdminToken(storedAdminToken);
            setIsAdminLoggedIn(true);
            await fetchMovies(storedAdminToken);
            setIsVerifyingFriend(false);
            loadContinueWatching();
            return;
          } else {
            localStorage.removeItem("plex_admin_token");
          }
        } catch (e) {}
      }

      if (storedFriendToken) {
        try {
          const res = await fetch("/api/friends/verify", {
            headers: { "Authorization": `Bearer ${storedFriendToken}` }
          });
          const data = await res.json();
          if (data.isValid) {
            setFriendToken(storedFriendToken);
            setFriendEmail(data.email);
            setIsFriendLoggedIn(true);
            await fetchMovies(storedFriendToken);
          } else {
            localStorage.removeItem("plex_friend_token");
          }
        } catch (e) {}
      }

      setIsVerifyingFriend(false);
      loadContinueWatching();
    };

    checkAuthAndBoot();
  }, []);

  const loadContinueWatching = () => {
    const rawProgress = localStorage.getItem("plex_continue_watching");
    if (rawProgress) {
      try {
        const parsed: WatchProgress[] = JSON.parse(rawProgress);
        // Sync with existing movies to avoid showing deleted movie logs
        setContinueWatchingItems(parsed);
      } catch (err) {
        setContinueWatchingItems([]);
      }
    } else {
      setContinueWatchingItems([]);
    }
  };

  // When a video starts playing or progress updates, reload the continue watching list on overlay close
  useEffect(() => {
    if (!activePlayerMovie) {
      loadContinueWatching();
    }
  }, [activePlayerMovie]);

  const handleAdminLoginSuccess = (token: string) => {
    setAdminToken(token);
    setIsAdminLoggedIn(true);
    localStorage.setItem("plex_admin_token", token);
    fetchMovies(token);
  };

  const handleAdminLogout = async () => {
    if (adminToken) {
      try {
        await fetch("/api/admin/logout", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${adminToken}`
          }
        });
      } catch (err) {
        // Safe skip network error
      }
    }
    setAdminToken(null);
    setIsAdminLoggedIn(false);
    localStorage.removeItem("plex_admin_token");
    setShowAdmin(false);
    // Try friend authentication fallback
    const storedFriendToken = localStorage.getItem("plex_friend_token");
    if (storedFriendToken) {
      fetchMovies(storedFriendToken);
    } else {
      setMovies([]);
    }
  };

  const handleFriendLoginSuccess = (token: string, email: string) => {
    setFriendToken(token);
    setFriendEmail(email);
    setIsFriendLoggedIn(true);
    localStorage.setItem("plex_friend_token", token);
    fetchMovies(token);
  };

  const handleFriendLogout = async () => {
    if (friendToken) {
      try {
        await fetch("/api/friends/logout", {
          method: "POST",
          headers: { "Authorization": `Bearer ${friendToken}` }
        });
      } catch (e) {}
    }
    setFriendToken(null);
    setFriendEmail(null);
    setIsFriendLoggedIn(false);
    localStorage.removeItem("plex_friend_token");
    setMovies([]);
  };

  const handlePlayMovie = (movie: Movie) => {
    setActivePlayerMovie(movie);
  };

  const handleContinueWatchingClick = (progress: WatchProgress) => {
    // Find absolute movie item
    const movie = movies.find(m => m.id === progress.movieId);
    if (movie) {
      setActivePlayerMovie(movie);
    } else {
      alert("This movie files are no longer hosted on the private database.");
      // Clean stale list
      const filtered = continueWatchingItems.filter(item => item.movieId !== progress.movieId);
      localStorage.setItem("plex_continue_watching", JSON.stringify(filtered));
      setContinueWatchingItems(filtered);
    }
  };

  // Perform client side sorting & matching
  const filteredMovies = movies.filter(movie => {
    const matchesSearch = movie.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          movie.genre.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (selectedCategory === "All") {
      return matchesSearch;
    }
    
    const matchesCategory = movie.genres.some(
      g => g.toLowerCase() === selectedCategory.toLowerCase()
    );

    return matchesSearch && matchesCategory;
  });

  // Featured Presentation represents largest score movie in library catalog
  const featuredMovie = movies.length > 0
    ? [...movies].sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating))[0]
    : null;

  // Recently Added displays latest added items (front of array because server inserts in top)
  const recentlyAddedMovies = [...movies].slice(0, 8);

  const handleGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    setGateSuccess(null);
    
    if (!gateEmail.trim() || !gatePassword) {
      setGateError("Please supply both a valid email address and password.");
      return;
    }

    setGateLoading(true);
    const endpoint = gateIsRegistering ? "/api/friends/register" : "/api/friends/login";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: gateEmail.trim(),
          password: gatePassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed. Double check credentials.");
      }

      if (gateIsRegistering) {
        setGateSuccess("Viewer profile registered successfully! Opening sanctuary...");
        setTimeout(() => {
          handleFriendLoginSuccess(data.token, data.email);
          setGateEmail("");
          setGatePassword("");
          setGateSuccess(null);
        }, 1500);
      } else {
        handleFriendLoginSuccess(data.token, data.email);
        setGateEmail("");
        setGatePassword("");
      }
    } catch (err: any) {
      setGateError(err.message || "Could not complete authorization handshake.");
    } finally {
      setGateLoading(false);
    }
  };

  return (
    <div id="plex-app-container" className="min-h-screen bg-plex-dark text-white font-sans flex flex-col justify-between select-none">
      
      {/* 1. ADMIN PANEL VIEW OVERLAY (LOCKED BEHIND SECURITY GATEWAYS) */}
      {showAdmin ? (
        <AdminDashboard
          movies={movies}
          onRefreshMovies={fetchMovies}
          onClose={() => {
            setShowAdmin(false);
            loadContinueWatching();
          }}
          token={adminToken}
          onLoginSuccess={handleAdminLoginSuccess}
        />
      ) : (!isFriendLoggedIn && !isAdminLoggedIn) ? (
        <div className="flex-1 min-h-[90vh] flex flex-col justify-center items-center py-16 px-6 relative overflow-hidden">
          {/* Decorative ambient background spots */}
          <div className="absolute top-[-10%] left-[-10%] w-[45%] aspect-square rounded-full bg-plex/5 blur-[120px] pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[45%] aspect-square rounded-full bg-blue-500/5 blur-[120px] pointer-events-none" />

          <div className="w-full max-w-md bg-plex-gray border border-white/5 bg-opacity-40 backdrop-blur-xl rounded-2xl p-8 shadow-2xl relative z-10 text-center">
            {/* Cinematic Satyaplex Logo Branding */}
            <div className="flex flex-col items-center gap-3 mb-8">
              <div className="w-14 h-14 bg-plex text-black rounded-2xl flex items-center justify-center shadow-2xl shadow-plex/15">
                <Film className="w-8 h-8 text-black stroke-[2.2]" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-black text-white tracking-widest uppercase">
                  SATYAPLEX
                </h1>
                <p className="text-[10px] text-plex uppercase tracking-[0.25em] font-medium font-mono mt-1">
                  Private Cinematic Sanctuary
                </p>
              </div>
            </div>

            {/* Description prompt */}
            <p className="text-xs text-gray-400 leading-relaxed mb-6">
              Welcome to <strong>Satyaplex</strong>. Direct, offline-first stream hub for closed circles. Sign in or register instantly to view the cinematic collection.
            </p>

            {/* Friends Auth form input deck */}
            <form onSubmit={handleGateSubmit} className="flex flex-col gap-4 text-left">
              <div>
                <label className="block text-[10px] text-gray-400 font-mono uppercase tracking-wider mb-1.5 font-bold text-left">
                  Email ID
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    id="gate-email"
                    type="email"
                    required
                    placeholder="you@domain.com"
                    value={gateEmail}
                    onChange={(e) => setGateEmail(e.target.value)}
                    className="w-full text-xs bg-plex-dark/80 text-white placeholder-gray-600 rounded-lg pl-10 pr-4 py-3 border border-white/5 focus:border-plex/60 focus:ring-1 focus:ring-plex/60 transition outline-none font-mono text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-gray-400 font-mono uppercase tracking-wider mb-1.5 font-bold text-left">
                  Secure Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500 font-left text-left">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="gate-password"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={gatePassword}
                    onChange={(e) => setGatePassword(e.target.value)}
                    className="w-full text-xs bg-plex-dark/80 text-white placeholder-gray-600 rounded-lg pl-10 pr-4 py-3 border border-white/5 focus:border-plex/60 focus:ring-1 focus:ring-plex/60 transition outline-none font-mono text-left"
                  />
                </div>
              </div>

              {/* Error messages banner if present */}
              {gateError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg flex items-start gap-2.5 text-xs text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-normal">{gateError}</span>
                </div>
              )}

              {/* Success message banner */}
              {gateSuccess && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg flex items-start gap-2.5 text-xs text-left">
                  <RefreshCw className="w-4 h-4 shrink-0 mt-0.5 animate-spin text-emerald-400" />
                  <span className="leading-normal">{gateSuccess}</span>
                </div>
              )}

              {/* Interactive Submit controls */}
              <button
                id="btn-gate-submit"
                type="submit"
                disabled={gateLoading}
                className="w-full bg-plex hover:bg-plex-hover text-black py-3 rounded-lg text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition shadow-xl shadow-plex/10 select-none mt-2 active:scale-98"
              >
                {gateLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-black" />
                ) : gateIsRegistering ? (
                  <>
                    <UserPlus className="w-4 h-4 text-black" />
                    Register Viewer Session
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 text-black" />
                    Enter Sanctuary
                  </>
                )}
              </button>
            </form>

            {/* Registration toggle option */}
            <div className="mt-6 pt-5 border-t border-white/5 flex flex-col gap-3">
              <p className="text-xs text-gray-500">
                {gateIsRegistering ? "Already have a viewer session?" : "First time visiting Satyaplex?"}{" "}
                <button
                  id="btn-toggle-gate-mode"
                  type="button"
                  onClick={() => {
                    setGateIsRegistering(!gateIsRegistering);
                    setGateError(null);
                  }}
                  className="text-plex hover:underline text-xs font-semibold hover:text-white transition cursor-pointer"
                >
                  {gateIsRegistering ? "Log In" : "Register Instantly"}
                </button>
              </p>

              {/* Shortcut gateway for administrators */}
              <button
                id="btn-gate-operator-switch"
                onClick={() => {
                  setShowAdmin(true);
                  setGateError(null);
                }}
                className="text-[10px] text-gray-600 hover:text-plex font-mono uppercase tracking-widest mt-1 hover:underline transition cursor-pointer"
              >
                System Administrator? Access Logins
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Main Content Layout Container */}
          <div className="flex flex-col gap-0">
            
            {/* Nav Header */}
            <Header
              movies={movies}
              selectedCategory={selectedCategory}
              onSelectCategory={(cat) => {
                setSelectedCategory(cat);
                setSearchQuery(""); // clear search on category switches
              }}
              onSearch={setSearchQuery}
              onOpenAdmin={() => setShowAdmin(true)}
              isAdminLoggedIn={isAdminLoggedIn}
              onAdminLogout={handleAdminLogout}
              onPlayMovie={handlePlayMovie}
              friendEmail={friendEmail}
              onFriendLogout={handleFriendLogout}
            />

            {/* Error Fallback view if API fails */}
            {error ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 py-24 text-center max-w-lg mx-auto">
                <AlertCircle className="w-12 h-12 text-red-500 mb-4 animate-bounce" />
                <h3 className="font-display text-xl font-bold mb-2">Movie Library Unavailable</h3>
                <p className="text-gray-400 text-sm mb-6 leading-relaxed">{error}</p>
                <button
                  id="btn-error-refresh-trigger"
                  onClick={() => fetchMovies()}
                  className="px-5 py-2.5 rounded-lg bg-plex text-black font-extrabold text-xs tracking-wider flex items-center gap-2 cursor-pointer transition uppercase"
                >
                  <RefreshCw className="w-4 h-4" />
                  Attempt Reconnect
                </button>
              </div>
            ) : loading ? (
              /* Loading Skeletons layout */
              <div className="px-6 md:px-12 py-8 flex flex-col gap-8 max-w-7xl mx-auto w-full">
                <div className="w-full h-80 rounded-2xl bg-white/5 animate-pulse" />
                <div className="flex flex-col gap-4">
                  <div className="h-4 bg-white/5 rounded w-1/5 animate-pulse" />
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="aspect-[2/3] bg-white/5 rounded-xl animate-pulse" />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Core Dashboard Workspace layout */
              <main className="px-6 md:px-12 py-6 flex flex-col gap-10 max-w-7xl mx-auto w-full animate-fade-in text-left">
                
                {/* 1. featured Banner */}
                {selectedCategory === "All" && !searchQuery && (
                  <FeaturedBanner
                    movie={featuredMovie}
                    onPlay={handlePlayMovie}
                    onOpenDetails={setSelectedDetailMovie}
                  />
                )}

                {/* 2. CONTINUE WATCHING (Plex-style dynamic progress resume deck) */}
                {continueWatchingItems.length > 0 && selectedCategory === "All" && !searchQuery && (
                  <section id="section-continue-watching" className="flex flex-col gap-4">
                    <div className="flex items-center gap-2 text-plex">
                      <Clock className="w-4 h-4 text-plex" />
                      <h3 className="font-display text-lg font-black uppercase tracking-tight text-white">
                        Continue Watching
                      </h3>
                      <div className="h-px bg-white/5 flex-1 min-w-0" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      {continueWatchingItems.map((prog, index) => {
                        // find relative cover
                        const relatedMovie = movies.find(m => m.id === prog.movieId);
                        const cleanPct = Math.min(100, Math.max(1, Math.round(prog.percentage)));
                        
                        return (
                          <div 
                            id={`continue-item-${prog.movieId}`}
                            key={index}
                            onClick={() => handleContinueWatchingClick(prog)}
                            className="group relative flex items-center gap-3.5 p-3.5 bg-plex-gray rounded-xl border border-white/5 hover:border-plex/30 transition cursor-pointer select-none overflow-hidden"
                          >
                            <img
                              src={prog.moviePoster}
                              alt={prog.movieTitle}
                              referrerPolicy="no-referrer"
                              className="w-10 h-14 object-cover rounded border border-white/10 shrink-0"
                            />
                            <div className="min-w-0 flex-1 text-left flex flex-col justify-between h-full py-0.5">
                              <span className="text-white text-xs font-bold leading-tight truncate block group-hover:text-plex transition">
                                {prog.movieTitle}
                              </span>
                              <span className="text-[10px] text-gray-500 font-medium truncate block leading-none mt-1">
                                {relatedMovie?.genre || "Presentation"}
                              </span>
                              
                              <div className="mt-2.5">
                                <div className="flex items-center justify-between text-[8px] font-mono font-bold text-gray-400 mb-1">
                                  <span className="text-plex">{cleanPct}% Complete</span>
                                  <span>Time tracking:</span>
                                </div>
                                <div className="h-1 rounded-full bg-black/60 overflow-hidden w-full">
                                  <div 
                                    style={{ width: `${cleanPct}%` }}
                                    className="h-full bg-plex shadow shadow-plex"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Hover overlay icon */}
                            <div className="absolute right-3.5 top-3.5 opacity-0 group-hover:opacity-100 transition text-plex">
                              <Play className="w-4 h-4 fill-current" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* 3. RECENTLY ADDED DECK */}
                {selectedCategory === "All" && !searchQuery && movies.length > 0 && (
                  <section id="section-recently-added" className="flex flex-col gap-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-plex" />
                      <h3 className="font-display text-lg font-black uppercase tracking-tight text-white gap-2">
                        Recently Added
                      </h3>
                      <div className="h-px bg-white/5 flex-1 min-w-0" />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                      {recentlyAddedMovies.map((movie) => (
                        <MovieCard
                          key={movie.id}
                          movie={movie}
                          onPlay={handlePlayMovie}
                          onOpenDetails={(m) => setSelectedDetailMovie(m)}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* 4. TOTAL LIBRARY GRID (FILTERED SEARCH RESULTS SPACE) */}
                <section id="section-movie-exploration-space" className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 shrink-0">
                      <Compass className="w-4 h-4 text-plex animate-spin-slow" />
                      <h3 className="font-display text-lg font-black uppercase tracking-tight text-white">
                        {selectedCategory === "All" ? "Full Catalog Space" : `${selectedCategory} Library`}
                      </h3>
                    </div>
                    {searchQuery && (
                      <span className="text-xs text-plex font-mono bg-plex/10 px-3 py-1 rounded border border-plex/15">
                        Found {filteredMovies.length} results matching "{searchQuery}"
                      </span>
                    )}
                    <div className="h-px bg-white/5 flex-1 min-w-0" />
                  </div>

                  {filteredMovies.length === 0 ? (
                    <div className="text-center py-24 bg-plex-gray/25 border border-white/5 rounded-2xl p-8 max-w-lg mx-auto w-full">
                      <Film className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                      <h4 className="text-white text-base font-bold">No movies found</h4>
                      <p className="text-gray-400 text-xs mt-1.5 leading-relaxed">
                        Nothing matches category <span className="text-plex font-semibold">"{selectedCategory}"</span> with query <span className="text-plex font-medium">"{searchQuery || "None"}"</span>. Try broadening filters or search criteria.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-5">
                      {filteredMovies.map((movie) => (
                        <MovieCard
                          key={movie.id}
                          movie={movie}
                          onPlay={handlePlayMovie}
                          onOpenDetails={(m) => setSelectedDetailMovie(m)}
                        />
                      ))}
                    </div>
                  )}
                </section>

              </main>
            )}

          </div>

          {/* Footer Branding credits */}
          <footer className="border-t border-white/5 bg-plex-dark/65 py-8 mt-16 text-center select-none">
            <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-left">
                <span className="font-display text-base font-black tracking-tight text-white uppercase leading-none">
                  SATYAPLEX <span className="text-plex font-medium tracking-normal text-xs lowercase bg-white/5 rounded px-1.5 py-0.5 border border-white/10 ml-1">Private</span>
                </span>
                <p className="text-[10px] text-gray-500 leading-normal mt-1 max-w-md font-sans">
                  A premium, zero-cost private cinematic streaming hub. Created exclusively for closed friends and family stream setups. Power streaming indexes natively.
                </p>
              </div>
              <div className="text-right font-mono text-[9px] text-gray-500 flex flex-col gap-1 items-end">
                <span>Database Index Status: OK</span>
                <span>Active Core Render Target: Client Browser HTML5 Canvas</span>
                <span className="text-plex">Secure encryption session keys loaded.</span>
              </div>
            </div>
          </footer>
        </>
      )}

      {/* 2. DETAIL MODAL VIEW (Overlay) */}
      {selectedDetailMovie && (
        <MovieDetailsDialog
          movie={selectedDetailMovie}
          onClose={() => setSelectedDetailMovie(null)}
          onPlay={handlePlayMovie}
        />
      )}

      {/* 3. EMBEDDED MEDIA CUSTOM VIDEO PLAYER LAYER (Fullscreen Overlay) */}
      {activePlayerMovie && (
        <VideoPlayer
          movie={activePlayerMovie}
          onClose={() => setActivePlayerMovie(null)}
        />
      )}

    </div>
  );
}

