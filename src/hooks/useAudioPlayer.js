// src/hooks/useAudioPlayer.js
import { useState, useRef, useEffect, useCallback } from 'react';

export const useAudioPlayer = () => {
  const audioRef = useRef(new Audio());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSong, setCurrentSong] = useState(null);
  const [musicDuration, setMusicDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const [audioQuality, setAudioQuality] = useState(() => {
    const getAudioQuality = localStorage.getItem('quality');
    return getAudioQuality ? parseInt(getAudioQuality, 10) : 2;
  });

  // Handle Audio Element Event Listeners
  useEffect(() => {
    const audio = audioRef.current;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress((audio.currentTime / audio.duration) * 100 || 0);
    };

    const handleLoadedMetadata = () => {
      setMusicDuration(audio.duration);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      audio.currentTime = 0;
      setProgress(0);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  // Handle Playback Mechanics and Offline Blob Processing
  useEffect(() => {
    let blobUrl;
    let playPromise = null;

    const setupAudio = async () => {
      if (isPlaying && currentSong) {
        try {
          let sourceUrl;
          if (currentSong.downloadUrl && typeof currentSong.downloadUrl === 'string') {
            sourceUrl = currentSong.downloadUrl;
          } else if (currentSong.audioBlob) {
            blobUrl = URL.createObjectURL(currentSong.audioBlob);
            sourceUrl = blobUrl;
          } else {
            throw new Error('Invalid audio source.');
          }

          // Only force a reload if the song source actually changed
          if (audioRef.current.src !== sourceUrl) {
            audioRef.current.src = sourceUrl;
            await new Promise((resolve) => {
              const handleLoaded = () => {
                audioRef.current.removeEventListener('loadedmetadata', handleLoaded);
                resolve();
              };
              audioRef.current.addEventListener('loadedmetadata', handleLoaded);
              audioRef.current.load();
            });
          }

          if (playPromise) await playPromise;
          playPromise = audioRef.current.play();
          await playPromise;
        } catch (error) {
          if (error.name !== 'AbortError') {
            console.error('Playback Error:', error);
          }
        }
      } else {
        audioRef.current.pause();
      }
    };

    setupAudio();

    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [isPlaying, currentSong]);

  // Expose clean, decoupled actions
  const togglePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const playSong = useCallback((song) => {
    setCurrentSong(song);
    setIsPlaying(true);
  }, []);

  const handleMuteToggle = useCallback(() => {
    setIsMuted((prev) => {
      audioRef.current.muted = !prev;
      return !prev;
    });
  }, []);

  const handleProgressChange = useCallback((e) => {
    const newTime = (e.target.value / 100) * audioRef.current.duration;
    audioRef.current.currentTime = newTime;
    setProgress(e.target.value);
  }, []);

  return {
    audioRef,
    isPlaying,
    setIsPlaying,
    currentSong,
    setCurrentSong,
    musicDuration,
    currentTime,
    progress,
    isMuted,
    audioQuality,
    setAudioQuality,
    togglePlayPause,
    playSong,
    handleMuteToggle,
    handleProgressChange
  };
};