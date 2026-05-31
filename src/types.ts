export interface Movie {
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

export interface WatchProgress {
  movieId: string;
  movieTitle: string;
  moviePoster: string;
  currentTime: number;
  duration: number;
  percentage: number;
  lastUpdated: string;
}

export interface AdminSession {
  token: string;
  username: string;
}

export interface MetadataFetchResult {
  title: string;
  year: number;
  genre: string;
  rating: string;
  description: string;
  poster: string;
  backdrop: string;
}
