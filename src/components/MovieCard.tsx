import React, { useEffect, useState } from "react";
import { Play, Star, Clock, Film } from "lucide-react";
import { Movie } from "../types";

interface MovieCardProps {
  movie: Movie;
  onPlay: (movie: Movie) => void;
  onOpenDetails: (movie: Movie) => void;
}

export default function MovieCard({ movie, onPlay, onOpenDetails }: MovieCardProps) {
  const [watchPercent, setWatchPercent] = useState<number | null>(null);
  const [imgError, setImgError] = useState(false);

  // Read saved watching progress on browser to draw Plex-style timeline bars
  useEffect(() => {
    const savedProgressRaw = localStorage.getItem("plex_continue_watching");
    if (savedProgressRaw) {
      try {
        const progressList = JSON.parse(savedProgressRaw);
        const findMovieProgress = progressList.find((item: any) => item.movieId === movie.id);
        if (findMovieProgress && findMovieProgress.percentage > 0) {
          setWatchPercent(Math.min(100, Math.max(1, Math.round(findMovieProgress.percentage))));
        } else {
          setWatchPercent(null);
        }
      } catch (err) {
        setWatchPercent(null);
      }
    }
  }, [movie.id]);

  return (
    <div 
      id={`movie-card-${movie.id}`}
      className="group relative flex flex-col bg-plex-gray rounded-xl overflow-hidden movie-card-scale border border-white/5 shadow-lg select-none"
    >
      {/* Poster Image Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden cursor-pointer bg-black" onClick={() => onOpenDetails(movie)}>
        {imgError || !movie.poster ? (
          <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-black flex flex-col items-center justify-center p-5 text-center gap-3">
            <Film className="w-10 h-10 text-plex/80" />
            <span className="text-[11px] font-display font-extrabold uppercase text-gray-300 tracking-wide line-clamp-3 px-2">
              {movie.title}
            </span>
            <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded border border-white/5">
              No Cover
            </span>
          </div>
        ) : (
          <img
            src={movie.poster}
            alt={movie.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}

        {/* Dynamic Dark Plex Overlay on Hover */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-3">
          <button
            id={`btn-card-direct-play-${movie.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay(movie);
            }}
            className="w-11 h-11 rounded-full bg-plex text-black flex items-center justify-center hover:scale-110 transition active:scale-95 shadow-xl shadow-plex/20 cursor-pointer"
            title="Instant Play"
          >
            <Play className="w-5 h-5 fill-current text-black ml-0.5" />
          </button>
        </div>

        {/* IMDb Badge sitting on upper-right corner */}
        <div className="absolute top-2.5 right-2.5 bg-black/85 backdrop-blur-md px-2 py-1 rounded-md border border-white/10 flex items-center gap-1">
          <Star className="w-3 h-3 text-plex fill-current" />
          <span className="text-[10px] font-mono font-black text-white">{movie.rating}</span>
        </div>

        {/* Release Year sitting on upper-left corner */}
        <div className="absolute top-2.5 left-2.5 bg-black/75 backdrop-blur-md px-2 py-1 rounded-md border border-white/5">
          <span className="text-[9px] font-mono font-bold text-gray-300">{movie.year}</span>
        </div>

        {/* Continue watching Plex-style orange horizontal track bar */}
        {watchPercent !== null && (
          <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/50 z-10">
            <div 
              style={{ width: `${watchPercent}%` }}
              className="h-full bg-plex shadow-lg shadow-plex/40 rounded-r-sm"
              title={`Progress: ${watchPercent}%`}
            />
          </div>
        )}
      </div>

      {/* Card Metadata Footer information */}
      <div className="p-3.5 flex flex-col gap-1 text-left">
        <h3 
          onClick={() => onOpenDetails(movie)}
          className="text-white text-xs font-bold leading-tight truncate tracking-wide hover:text-plex transition cursor-pointer"
        >
          {movie.title}
        </h3>
        
        <div className="flex items-center justify-between text-[10px] text-gray-500 mt-0.5">
          <span className="truncate max-w-[80%] font-medium">{movie.genre}</span>
          
          {/* Progress clock indicator if watch activity tracks */}
          {watchPercent !== null && (
            <span className="flex items-center gap-0.5 text-plex font-bold font-mono">
              <Clock className="w-2.5 h-2.5 text-plex" />
              {watchPercent}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
