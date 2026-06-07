// src/Context/Context.jsx
import React, { createContext, useContext, useState } from 'react';
import { useAudioPlayer } from '../hooks/useAudioPlayer';

const PlayerContext = createContext();

export const PlayerProvider = ({ children }) => {
  const audioState = useAudioPlayer(); // Injects all audio mechanics cleanly

  const [isOpen, setIsOpen] = useState(false);
  const [isArtistOpen, setIsArtistOpen] = useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);

  const toggleDrawer = () => setIsOpen(!isOpen);
  const toggleArtistDrawer = () => setIsArtistOpen(!isArtistOpen);
  const toggleCategoryDrawer = () => setIsCategoryOpen(!isCategoryOpen);

  return (
    <PlayerContext.Provider value={{ 
      ...audioState,
      isOpen, toggleDrawer,
      isArtistOpen, toggleArtistDrawer,
      isCategoryOpen, toggleCategoryDrawer
    }}>
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => useContext(PlayerContext);