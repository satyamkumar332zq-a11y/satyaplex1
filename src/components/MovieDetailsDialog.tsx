import React, { useState } from "react";
import { X, Play, Download, Calendar, Star, Tag, Info, Film } from "lucide-react";
import { Movie } from "../types";

interface MovieDetailsDialogProps {
  movie: Movie | null;
  onClose: () => void;
  onPlay: (movie: Movie) => void;
}

export default function MovieDetailsDialog({ movie, onClose, onPlay }: MovieDetailsDialogProps) {
  if (!movie) return null;

  const [posterError, setPosterError] = useState(false);
  const [backdropError, setBackdropError] = useState(false);

  return (
    <div 
      id="modal-movie-details-backdrop"
      className="fixed inset-0 bg-black/85 backdrop-blur-md z-45 flex items-center justify-center p-4 overflow-y-auto animate-fade-in select-none"
      onClick={onClose}
    >
      <div 
        id="modal-movie-details-content"
        className="relative bg-plex-dark border border-white/10 rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Backdrop Visual header banner */}
        <div className="absolute top-0 left-0 right-0 h-48 md:h-64 z-0 opacity-20 overflow-hidden bg-zinc-950">
          {!backdropError && movie.backdrop ? (
            <img
              src={movie.backdrop}
              alt={movie.title}
              referrerPolicy="no-referrer"
              onError={() => setBackdropError(true)}
              className="w-full h-full object-cover filter blur"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-plex-gray to-zinc-900" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-plex-dark to-transparent" />
        </div>

        {/* Close Button Trigger */}
        <button
          id="btn-details-modal-close"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-black/40 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-black/85 hover:border-white/20 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Interactive Main Layout content */}
        <div className="relative z-10 p-6 md:p-10 flex flex-col md:flex-row gap-8 pt-24 md:pt-32">
          
          {/* Vertical Movie Poster */}
          <div className="w-48 md:w-64 shrink-0 mx-auto md:mx-0 shadow-2xl border border-white/15 rounded-xl overflow-hidden aspect-[2/3] max-h-96 bg-black flex items-center justify-center">
            {posterError || !movie.poster ? (
              <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-black flex flex-col items-center justify-center p-6 text-center gap-4">
                <Film className="w-12 h-12 text-plex/80" />
                <span className="text-white text-sm font-display font-extrabold uppercase tracking-wide leading-tight px-3 line-clamp-3">
                  {movie.title}
                </span>
                <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest bg-white/5 border border-white/5 px-2.5 py-0.5 rounded">
                  No Cover
                </span>
              </div>
            ) : (
              <img
                src={movie.poster}
                alt={movie.title}
                referrerPolicy="no-referrer"
                onError={() => setPosterError(true)}
                className="w-full h-full object-cover animate-fade-in"
              />
            )}
          </div>

          {/* Descriptive narrative column */}
          <div className="flex flex-col gap-5 text-left flex-1 min-w-0 justify-between">
            <div className="flex flex-col gap-3">
              {/* Category, Year & Rating Row */}
              <div className="flex items-center flex-wrap gap-2 text-xs">
                <span className="flex items-center gap-1 text-plex font-bold font-mono bg-plex/10 px-2 py-0.5 rounded border border-plex/20">
                  <Star className="w-3.5 h-3.5 fill-current text-plex" />
                  {movie.rating} Rating
                </span>
                <span className="flex items-center gap-1 text-gray-400 font-mono bg-white/5 px-2 py-0.5 rounded border border-white/5">
                  <Calendar className="w-3.5 h-3.5" />
                  {movie.year}
                </span>
              </div>

              {/* Title */}
              <h2 className="font-display text-2xl md:text-4xl font-extrabold text-white tracking-tight leading-tight mt-1">
                {movie.title}
              </h2>

              {/* Genres list cards */}
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {movie.genres.map((g, i) => (
                  <span 
                    key={i}
                    className="text-[10px] font-semibold text-gray-300 bg-plex-gray px-2.5 py-1 rounded-full border border-white/5"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>

            {/* Plot/Description text and layout */}
            <div className="mt-2.5">
              <h4 className="text-[11px] font-mono tracking-wider font-extrabold uppercase text-gray-500 mb-1.5">Plot Overview</h4>
              <p className="text-gray-300 text-xs md:text-sm leading-relaxed tracking-wide font-sans">
                {movie.description}
              </p>
            </div>

            {/* Action Buttons list */}
            <div className="flex flex-col sm:flex-row gap-3 mt-6 sm:mt-10 border-t border-white/5 pt-6">
              <button
                id="btn-modal-action-play"
                onClick={() => {
                  onPlay(movie);
                  onClose();
                }}
                className="flex-1 py-3 px-6 rounded-xl bg-plex text-black font-extrabold text-xs tracking-wide uppercase flex items-center justify-center gap-2 hover:bg-plex-hover active:scale-95 transition cursor-pointer shadow-lg shadow-plex/20"
              >
                <Play className="w-4 h-4 fill-current text-black" />
                Play Presentation
              </button>

              {movie.downloadUrl && (
                <a
                  id="btn-modal-action-download"
                  href={movie.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-6 rounded-xl bg-white/5 text-white font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-2 border border-white/10 hover:bg-white/10 active:scale-95 transition text-center"
                >
                  <Download className="w-4 h-4 text-gray-300" />
                  Direct Download
                </a>
              )}
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}
