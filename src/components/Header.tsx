import React, { useState } from "react";
import { Film, Search, Settings, User, X, SlidersHorizontal, LogOut } from "lucide-react";
import { Movie } from "../types";

interface HeaderProps {
  movies: Movie[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onSearch: (query: string) => void;
  onOpenAdmin: () => void;
  isAdminLoggedIn: boolean;
  onAdminLogout: () => void;
  onPlayMovie: (movie: Movie) => void;
  friendEmail: string | null;
  onFriendLogout: () => void;
}

const POPULAR_GENRES = [
  "All",
  "Animation",
  "Action",
  "Comedy",
  "Drama",
  "Sci-Fi",
  "Kids",
  "Fantasy",
  "Romance"
];

export default function Header({
  movies,
  selectedCategory,
  onSelectCategory,
  onSearch,
  onOpenAdmin,
  isAdminLoggedIn,
  onAdminLogout,
  onPlayMovie,
  friendEmail,
  onFriendLogout
}: HeaderProps) {
  const [searchVal, setSearchVal] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchVal(val);
    onSearch(val);
    setShowSuggestions(val.trim().length > 0);
  };

  const clearSearch = () => {
    setSearchVal("");
    onSearch("");
    setShowSuggestions(false);
  };

  // Filter movies for immediate drop-down search suggestions
  const suggestedMovies = movies
    .filter(m => m.title.toLowerCase().includes(searchVal.toLowerCase()))
    .slice(0, 5);

  return (
    <header 
      id="plex-header"
      className="sticky top-0 z-40 bg-plex-dark/90 backdrop-blur-md border-b border-white/5 py-4 px-6 md:px-12 flex flex-col md:flex-row md:items-center justify-between gap-4"
    >
      {/* Brand Logo and Title */}
      <div className="flex items-center justify-between">
        <div 
          className="flex items-center gap-3 cursor-pointer select-none"
          onClick={() => {
            onSelectCategory("All");
            clearSearch();
          }}
        >
          <div className="w-10 h-10 rounded-lg bg-plex flex items-center justify-center shadow-lg shadow-plex/20">
            <Film className="w-6 h-6 text-black" />
          </div>
          <div className="leading-tight">
            <h1 className="font-display text-xl font-black tracking-tight text-white flex items-center gap-1.5 uppercase">
              SATYAPLEX <span className="text-plex font-medium tracking-wide text-xs lowercase px-1.5 py-0.5 bg-white/5 rounded border border-white/10">Private</span>
            </h1>
            <p className="text-[10px] text-gray-500 font-mono tracking-wider">FRIENDS & FAMILY HUB &bull; v1.0</p>
          </div>
        </div>

        {/* Small Admin shortcut tool for mobile */}
        <div className="flex md:hidden items-center gap-3">
          <button
            id="btn-admin-mobile-direct"
            onClick={onOpenAdmin}
            className={`w-9 h-9 rounded-lg flex items-center justify-center border hover:bg-white/5 transition duration-200 cursor-pointer ${
              isAdminLoggedIn 
                ? "bg-plex/10 border-plex/30 text-plex" 
                : "bg-white/5 border-white/10 text-gray-400 hover:text-white"
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Categories Horizontal Scrolling Filter Tag Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none max-w-full md:max-w-xl">
        {POPULAR_GENRES.map((genre) => (
          <button
            id={`btn-genre-tab-${genre}`}
            key={genre}
            onClick={() => onSelectCategory(genre)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition duration-150 cursor-pointer text-nowrap select-none ${
              selectedCategory === genre
                ? "bg-plex text-black font-bold shadow-md shadow-plex/15"
                : "bg-plex-gray hover:bg-white/5 text-gray-400 border border-white/5"
            }`}
          >
            {genre}
          </button>
        ))}
      </div>

      {/* Search Input Box & System Profile Trigger */}
      <div className="flex items-center gap-4 w-full md:w-auto">
        <div className="relative flex-1 md:flex-initial md:w-64">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500">
            <Search className="w-4 h-4" />
          </div>
          <input
            id="input-global-movie-search"
            type="text"
            placeholder="Search by movie title..."
            value={searchVal}
            onChange={handleSearchChange}
            onFocus={() => setShowSuggestions(searchVal.trim().length > 0)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            className="w-full text-xs bg-plex-gray hover:bg-plex-gray/80 text-white placeholder-gray-500 rounded-lg pl-10 pr-10 py-2.5 border border-white/5 focus:border-plex/55 focus:ring-1 focus:ring-plex/55 transition outline-none"
          />
          {searchVal && (
            <button
              id="btn-clear-global-search"
              onClick={clearSearch}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Search Suggestions Dropdown Overlay */}
          {showSuggestions && suggestedMovies.length > 0 && (
            <div className="absolute top-11 left-0 right-0 max-h-80 bg-plex-gray border border-white/10 rounded-xl shadow-2xl p-2 z-50 flex flex-col gap-1 overflow-y-auto">
              {suggestedMovies.map((movie) => (
                <div
                  id={`suggestion-item-${movie.id}`}
                  key={movie.id}
                  onClick={() => {
                    onPlayMovie(movie);
                    setShowSuggestions(false);
                  }}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition"
                >
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    referrerPolicy="no-referrer"
                    className="w-9 h-12 rounded object-cover border border-white/5 shrink-0"
                    onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=100'; }}
                  />
                  <div className="text-left flex-1 min-w-0">
                    <h4 className="text-white text-xs font-semibold truncate leading-snug">{movie.title}</h4>
                    <p className="text-[10px] text-gray-500 leading-none mt-1">{movie.year} &bull; {movie.genre}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-mono font-bold text-plex bg-plex/10 px-1.5 py-0.5 rounded border border-plex/20">
                      ★ {movie.rating}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Global Admin Link Shortcut */}
        <div className="hidden md:flex items-center gap-3">
          {isAdminLoggedIn ? (
            <div className="flex items-center gap-1 bg-plex/10 border border-plex/20 rounded-lg p-1 pr-3">
              <button
                id="btn-admin-desktop-active"
                onClick={onOpenAdmin}
                className="px-3 py-1.5 rounded-md bg-plex text-black font-semibold text-xs tracking-wide flex items-center gap-1.5 cursor-pointer shadow hover:bg-plex-hover transition"
                title="Go to Admin Dashboard"
              >
                <Settings className="w-3.5 h-3.5 animate-spin-slow" />
                Dashboard
              </button>
              <button
                id="btn-admin-logout"
                onClick={onAdminLogout}
                className="w-7 h-7 rounded flex items-center justify-center hover:bg-white/10 text-gray-400 hover:text-red-400 transition cursor-pointer"
                title="Log Out Session"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              id="btn-admin-desktop-login"
              onClick={onOpenAdmin}
              className="px-3.5 py-2 rounded-lg border border-white/10 bg-white/5 text-gray-300 hover:text-white hover:bg-white/10 text-xs font-semibold tracking-wide flex items-center gap-1.5 cursor-pointer transition duration-150"
            >
              <Settings className="w-4 h-4" />
              Admin Access
            </button>
          )}

          {/* User badge */}
          {friendEmail ? (
            <div className="flex items-center gap-2 bg-plex-gray/60 border border-white/10 rounded-lg p-1 pr-3 max-w-[200px]">
              <div className="w-7 h-7 rounded-full bg-plex/10 border border-plex/20 flex items-center justify-center text-plex font-bold text-xs shrink-0 select-none">
                {friendEmail[0].toUpperCase()}
              </div>
              <div className="text-left min-w-0 flex-1">
                <p className="text-[10px] text-gray-400 font-medium truncate leading-none">{friendEmail}</p>
                <button
                  id="btn-friend-user-logout"
                  onClick={onFriendLogout}
                  className="text-[9px] text-red-400 hover:text-red-300 transition duration-150 underline cursor-pointer leading-none mt-1 select-none"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white transition" title="Anonymous Friend">
              <User className="w-4 h-4 text-gray-400" />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
