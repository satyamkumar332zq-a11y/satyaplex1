import React from "react";
import { Play, Info, Calendar, Star, HelpCircle } from "lucide-react";
import { Movie } from "../types";

interface FeaturedBannerProps {
  movie: Movie | null;
  onPlay: (movie: Movie) => void;
  onOpenDetails: (movie: Movie) => void;
}

export default function FeaturedBanner({ movie, onPlay, onOpenDetails }: FeaturedBannerProps) {
  if (!movie) {
    // Elegant loading skeletons for banner
    return (
      <div className="w-full h-[65vh] bg-plex-dark/80 relative flex items-end p-8 md:p-24 animate-pulse overflow-hidden rounded-2xl border border-white/5 shadow-2xl">
        <div className="flex flex-col gap-4 max-w-2xl w-full z-10">
          <div className="h-4 bg-white/10 rounded w-1/4" />
          <div className="h-12 bg-white/10 rounded w-4/5" />
          <div className="h-4 bg-white/10 rounded w-1/2" />
          <div className="h-20 bg-white/10 rounded w-full" />
          <div className="flex gap-4">
            <div className="h-11 bg-white/10 rounded-lg w-32" />
            <div className="h-11 bg-white/10 rounded-lg w-32" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      id="plex-featured-banner"
      className="relative w-full h-[60vh] md:h-[65vh] flex items-end rounded-2xl overflow-hidden border border-white/5 shadow-2xl"
    >
      {/* Background Image Layer */}
      <div className="absolute inset-0 z-0">
        <img
          src={movie.backdrop}
          alt={movie.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top filter brightness-85 transition-transform duration-700 hover:scale-105"
        />
        {/* Soft, rich cinematic gradient overlay fades to backdrops */}
        <div className="absolute inset-0 bg-gradient-to-t from-plex-dark via-plex-dark/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-plex-dark/90 via-transparent to-transparent hidden md:block" />
      </div>

      {/* Narrative Metadata Overlay Layer */}
      <div className="relative z-10 p-8 md:p-16 max-w-3xl flex flex-col gap-4">
        
        {/* Genre Tags, Year and Rating indicators */}
        <div className="flex items-center flex-wrap gap-3">
          <span className="text-[10px] font-mono tracking-wider font-extrabold uppercase bg-plex/10 text-plex px-2.5 py-1 rounded border border-plex/20">
            Featured Presentation
          </span>
          <span className="text-gray-300 font-mono text-xs flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            {movie.year}
          </span>
          <span className="text-plex text-xs flex items-center gap-1 font-bold font-mono">
            <Star className="w-3.5 h-3.5 fill-current text-plex" />
            {movie.rating} IMDb
          </span>
          <span className="text-gray-400 text-xs font-medium">
            &bull; &nbsp;{movie.genre}
          </span>
        </div>

        {/* Cinematic Title text */}
        <h2 className="font-display text-3xl md:text-5xl font-black text-white leading-tight tracking-tight drop-shadow-md">
          {movie.title}
        </h2>

        {/* Narrative Description text */}
        <p className="text-gray-300 text-xs md:text-sm leading-relaxed drop-shadow line-clamp-3 md:line-clamp-none max-w-2xl font-sans tracking-wide">
          {movie.description}
        </p>

        {/* Buttons Action Triggers */}
        <div className="flex gap-4 mt-2">
          {/* Play Button */}
          <button 
            id="btn-featured-banner-play"
            onClick={() => onPlay(movie)}
            className="px-6 py-3 rounded-xl bg-plex text-black font-extrabold text-sm tracking-wide flex items-center gap-2 hover:bg-plex-hover active:scale-95 transition cursor-pointer shadow-lg shadow-plex/25"
          >
            <Play className="w-4 h-4 fill-current text-black" />
            Play Stream
          </button>

          {/* Details / Info Button */}
          <button 
            id="btn-featured-banner-details"
            onClick={() => onOpenDetails(movie)}
            className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm tracking-wide flex items-center gap-2 border border-white/10 active:scale-95 transition cursor-pointer"
          >
            <Info className="w-4 h-4 text-gray-300" />
            Movie Details
          </button>
        </div>

      </div>
    </div>
  );
}
