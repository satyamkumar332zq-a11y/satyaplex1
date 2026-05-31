import React, { useEffect, useRef, useState } from "react";
import { 
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Maximize2, Minimize2, 
  ChevronLeft, Settings, Info, Loader2
} from "lucide-react";
import { Movie } from "../types";

interface VideoPlayerProps {
  movie: Movie;
  onClose: () => void;
  onMovieEnded?: () => void;
}

declare global {
  interface Window {
    Hls?: any;
  }
}

export default function VideoPlayer({ movie, onClose, onMovieEnded }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showSpeedControls, setShowSpeedControls] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [savedTime, setSavedTime] = useState(0);

  // Load Hls.js CDN if needed
  useEffect(() => {
    const isM3U8 = movie.streamUrl.toLowerCase().includes(".m3u8");

    const initializeVideo = () => {
      const video = videoRef.current;
      if (!video) return;

      setIsLoading(true);

      // Check for saved watch history to offer resume playback
      const savedProgress = localStorage.getItem(`plex_progress_${movie.id}`);
      if (savedProgress) {
        const time = parseFloat(savedProgress);
        if (time > 10 && time < video.duration - 15) {
          setSavedTime(time);
          setShowResumePrompt(true);
        }
      }

      if (isM3U8) {
        if (window.Hls) {
          if (window.Hls.isSupported()) {
            const hls = new window.Hls();
            hls.loadSource(movie.streamUrl);
            hls.attachMedia(video);
            hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
              setIsLoading(false);
              video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            });
          } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
            // Safari native support
            video.src = movie.streamUrl;
            video.addEventListener("loadedmetadata", () => {
              setIsLoading(false);
              video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            });
          }
        } else {
          // Dynamically fetch Hls.js CDN
          const script = document.createElement("script");
          script.src = "https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.4.12/hls.min.js";
          script.onload = () => {
            if (window.Hls && window.Hls.isSupported()) {
              const hls = new window.Hls();
              hls.loadSource(movie.streamUrl);
              hls.attachMedia(video);
              hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
                setIsLoading(false);
                video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
              });
            } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
              video.src = movie.streamUrl;
              setIsLoading(false);
            }
          };
          document.head.appendChild(script);
        }
      } else {
        // Standard MP4
        video.src = movie.streamUrl;
        video.addEventListener("loadedmetadata", () => {
          setIsLoading(false);
        });
        video.play().then(() => setIsPlaying(true)).catch(() => {
          setIsPlaying(false);
          setIsLoading(false);
        });
      }
    };

    initializeVideo();

    return () => {
      // Cleanup source on unmount
      if (videoRef.current) {
        videoRef.current.src = "";
      }
    };
  }, [movie]);

  // Handle controls visibility timer
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3000);
  };

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying]);

  // Handle keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;

      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        seekForward();
      } else if (e.key === "ArrowLeft") {
        seekBackward();
      } else if (e.key === "f") {
        toggleFullscreen();
      } else if (e.key === "Escape") {
        if (isFullscreen) toggleFullscreen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen, isPlaying]);

  // Update progress bar & persist tracking
  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;

    setCurrentTime(video.currentTime);
    
    // Save progress to watch history periodically
    if (video.duration) {
      localStorage.setItem(`plex_progress_${movie.id}`, video.currentTime.toString());
      
      // Also write in a unified format for recent progress displaying on dashboard
      const unifiedProgress = {
        movieId: movie.id,
        movieTitle: movie.title,
        moviePoster: movie.poster,
        currentTime: video.currentTime,
        duration: video.duration,
        percentage: (video.currentTime / video.duration) * 100,
        lastUpdated: new Date().toISOString()
      };

      const allProgressRaw = localStorage.getItem("plex_continue_watching");
      let progressList = allProgressRaw ? JSON.parse(allProgressRaw) : [];
      
      // Filter out existing entries for same movie
      progressList = progressList.filter((item: any) => item.movieId !== movie.id);
      
      // Only keep in Continue Watching if it's not finished (95% rule)
      if ((video.currentTime / video.duration) < 0.95 && video.currentTime > 5) {
        progressList.unshift(unifiedProgress);
      }
      
      localStorage.setItem("plex_continue_watching", JSON.stringify(progressList.slice(0, 10)));
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play();
      setIsPlaying(true);
    }
  };

  const resumePlaybackAt = (time: number) => {
    const video = videoRef.current;
    if (video) {
      video.currentTime = time;
      video.play().then(() => setIsPlaying(true));
    }
    setShowResumePrompt(false);
  };

  const skipResumePrompt = () => {
    setShowResumePrompt(false);
    if (videoRef.current) {
      videoRef.current.play().then(() => setIsPlaying(true));
    }
  };

  const seekForward = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.min(videoRef.current.currentTime + 10, duration);
    }
  };

  const seekBackward = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(videoRef.current.currentTime - 10, 0);
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (videoRef.current) {
      const val = parseFloat(e.target.value);
      videoRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      videoRef.current.muted = nextMute;
      videoRef.current.volume = nextMute ? 0 : volume;
    }
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error("Fullscreen error", err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    }
  };

  // Monitor fullscreen change inside container
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedControls(false);
  };

  const handleVideoEnded = () => {
    setIsPlaying(false);
    // Delete progress for this movie when completed
    localStorage.removeItem(`plex_progress_${movie.id}`);
    
    // Remove from Continue Watching list
    const allProgressRaw = localStorage.getItem("plex_continue_watching");
    if (allProgressRaw) {
      let progressList = JSON.parse(allProgressRaw);
      progressList = progressList.filter((item: any) => item.movieId !== movie.id);
      localStorage.setItem("plex_continue_watching", JSON.stringify(progressList));
    }

    if (onMovieEnded) {
      onMovieEnded();
    } else {
      onClose();
    }
  };

  // Format seconds to string time
  const formatTime = (secs: number) => {
    if (isNaN(secs)) return "00:00";
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);

    const mStr = m < 10 ? `0${m}` : m;
    const sStr = s < 10 ? `0${s}` : s;

    if (h > 0) {
      return `${h}:${mStr}:${sStr}`;
    }
    return `${mStr}:${sStr}`;
  };

  return (
    <div 
      id="plex-video-overlay"
      ref={containerRef}
      className="fixed inset-0 bg-black z-50 flex items-center justify-center font-sans overflow-hidden select-none"
      onMouseMove={handleMouseMove}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleVideoEnded}
        onClick={togglePlay}
        playsInline
      />

      {/* Loading Spinner */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-20">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-plex animate-spin" />
            <p className="text-gray-400 font-display text-sm tracking-wide">Buffering high-quality streams...</p>
          </div>
        </div>
      )}

      {/* Resume Playback Prompt Overlay */}
      {showResumePrompt && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-30">
          <div className="max-w-md w-full bg-plex-dark/95 border border-white/10 rounded-xl p-8 shadow-2xl mx-4">
            <h3 className="font-display text-xl font-bold text-white mb-2">Resume Playback</h3>
            <p className="text-gray-400 text-sm mb-6">
              You watched this movie recently. Would you like to pick up where you left off at{" "}
              <span className="text-plex font-medium">{formatTime(savedTime)}</span>?
            </p>
            <div className="flex gap-4">
              <button
                id="btn-resume-play"
                onClick={() => resumePlaybackAt(savedTime)}
                className="flex-1 py-3 rounded-lg bg-plex text-black font-semibold text-sm hover:bg-plex-hover transition"
              >
                Resume from {formatTime(savedTime)}
              </button>
              <button
                id="btn-restart-play"
                onClick={skipResumePrompt}
                className="flex-1 py-3 rounded-lg bg-white/10 text-white font-semibold text-sm hover:bg-white/20 transition border border-white/5"
              >
                Start Over
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Control Layers */}
      <div 
        className={`absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/60 flex flex-col justify-between p-6 transition-opacity duration-300 z-10 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Header Bar */}
        <div className="flex justify-between items-center w-full">
          <button 
            id="btn-player-close"
            onClick={onClose}
            className="flex items-center gap-2 text-white/80 hover:text-white transition duration-200 cursor-pointer text-sm font-medium bg-black/40 px-4 py-2 rounded-lg border border-white/5"
          >
            <ChevronLeft className="w-5 h-5" />
            Back to Catalog
          </button>
          
          <div className="text-right">
            <h2 className="text-white font-display text-lg font-bold tracking-tight">{movie.title}</h2>
            <p className="text-gray-400 text-xs mt-0.5">{movie.year} &bull; {movie.genre}</p>
          </div>
        </div>

        {/* Floating Quick Action Keys on Center Screen for Double Click or Click indicator */}
        <div className="absolute inset-0 m-auto w-32 h-32 flex items-center justify-center pointer-events-none">
          {/* We do not add clutter here */}
        </div>

        {/* Footer Controls Group */}
        <div className="flex flex-col gap-4 w-full max-w-5xl mx-auto">
          
          {/* Progress / Seek bar */}
          <div className="flex items-center gap-3 w-full">
            <span className="text-gray-400 font-mono text-xs">{formatTime(currentTime)}</span>
            <input
              id="player-seekbar"
              style={{ accentColor: "#e5a93b" }}
              type="range"
              min="0"
              max={duration || 0}
              value={currentTime}
              onChange={handleScrub}
              className="flex-1 h-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition cursor-pointer appearance-none"
            />
            <span className="text-gray-400 font-mono text-xs">
              -{formatTime(duration - currentTime)}
            </span>
          </div>

          {/* Action Bar */}
          <div className="flex justify-between items-center w-full">
            
            {/* Play, seek, backward buttons */}
            <div className="flex items-center gap-4">
              <button 
                id="btn-player-seek-back"
                onClick={seekBackward}
                className="text-white/80 hover:text-white transition text-xs flex flex-col items-center cursor-pointer"
                title="Backward 10 Seconds"
              >
                <RotateCcw className="w-5 h-5 mb-1" />
              </button>

              <button
                id="btn-player-toggle"
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-plex text-black flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer shadow-lg outline-none"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </button>

              <button 
                id="btn-player-seek-forward"
                onClick={seekForward}
                className="text-white/80 hover:text-white transition text-xs flex flex-col items-center cursor-pointer"
                title="Forward 10 Seconds"
              >
                <RotateCw className="w-5 h-5 mb-1" />
              </button>
            </div>

            {/* Volume controls, Speed controls, Fullscreen */}
            <div className="flex items-center gap-6">
              
              {/* Playback speed controller */}
              <div className="relative">
                <button
                  id="btn-speed-toggle"
                  onClick={() => setShowSpeedControls(!showSpeedControls)}
                  className="text-white/80 hover:text-white transition text-xs font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-gray-400" />
                  {playbackSpeed === 1 ? "1.0x" : `${playbackSpeed}x`}
                </button>

                {showSpeedControls && (
                  <div className="absolute bottom-10 right-0 bg-plex-dark border border-white/10 rounded-lg p-2 shadow-xl flex flex-col gap-1 w-24">
                    {[0.5, 1, 1.25, 1.5, 2].map((speed) => (
                      <button
                        key={speed}
                        onClick={() => changeSpeed(speed)}
                        className={`text-left text-xs px-3 py-1.5 rounded-md transition ${
                          playbackSpeed === speed 
                            ? "bg-plex text-black font-semibold" 
                            : "text-white/80 hover:bg-white/5"
                        }`}
                      >
                        {speed === 1 ? "Normal" : `${speed}x`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Volume Scrubber with speaker icon */}
              <div className="flex items-center gap-2 group">
                <button 
                  id="btn-player-mute"
                  onClick={toggleMute}
                  className="text-white/80 hover:text-white transition cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-5 h-5 text-red-500" />
                  ) : (
                    <Volume2 className="w-5 h-5 text-white" />
                  )}
                </button>
                <input
                  id="player-volume-control"
                  style={{ accentColor: "#e5a93b" }}
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={handleVolumeChange}
                  className="w-0 group-hover:w-16 h-1 rounded bg-white/20 cursor-pointer appearance-none transition-all duration-300 outline-none"
                />
              </div>

              {/* Fullscreen Button */}
              <button 
                id="btn-player-fullscreen"
                onClick={toggleFullscreen}
                className="text-white/80 hover:text-white transition cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-5 h-5" />
                ) : (
                  <Maximize2 className="w-5 h-5" />
                )}
              </button>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}
