// src/Components/MusicDiscover.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FaTimes, FaPlay, FaPause, FaHeadphones, FaHeart as FaHeartRegular, FaHeart as FaHeartSolid} from 'react-icons/fa';
import { MdOutlineVolumeOff, MdOutlineVolumeUp } from "react-icons/md";
import { usePlayer } from '../Context/Context';
import Loader from './loader/Loader';
import './player.css';
import './flip.css';
import './playlist.css';
import Animation from './Animation';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSwipeable } from 'react-swipeable';
import axios from 'axios';

// Static Data Imports
import { Latest, TopArtists } from '../data/staticData';

// Google Authentication & Firebase
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { auth, provider, db } from '../firebase';
import { collection, addDoc, getDocs, query, where, deleteDoc, doc, updateDoc, arrayUnion, getDoc, arrayRemove } from 'firebase/firestore';

let myFavorites = [];

const MusicDiscover = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [songs, setSongs] = useState([]);
  const [favorite, setFavorite] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeTab, setActiveTab] = useState('Songs');
  const [searchArtist, setSearchArtist] = useState('');
  const [artistSongs, setArtistSongs] = useState([]);
  const [isPlayerVisible, setIsPlayerVisible] = useState(false);
  
  const {
    audioQuality, setAudioQuality, currentSong, setCurrentSong, 
    musicDuration, currentTime, progress, audioRef, 
    isPlaying, setIsPlaying, playSong, togglePlayPause, 
    handleMuteToggle, handleProgressChange, isMuted,
    isOpen, toggleDrawer, isArtistOpen, toggleArtistDrawer, 
    isCategoryOpen, toggleCategoryDrawer 
  } = usePlayer();

  const [isLoading, setIsLoading] = useState(false);
  const [categoryData, setCategoryData] = useState([]);
  const [CategorySongs, setCategorySongs] = useState([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [recomandationSongs, setRecomandationSongs] = useState([]);

  const base_url = import.meta.env.VITE_API_URL;
  const navigate = useNavigate();
  const location = useLocation();

  // Preventing going back 
  useEffect(() => {
    const handleBackButton = (event) => {
      if (isPlayerVisible) {
        event.preventDefault(); 
        setIsPlayerVisible(false);
        window.history.pushState(null, "", location.pathname); 
      } else {
        navigate(-1); 
      }
    };
    window.history.pushState(null, "", location.pathname); 
    window.addEventListener("popstate", handleBackButton);
    return () => {
      window.removeEventListener("popstate", handleBackButton);
    };
  }, [isPlayerVisible, navigate, location.pathname]);


  async function FetchRecomandationSong(id = 'zDzWQVkb') {
    try {
      const res = await axios.get(`https://saavn-api-r2hu1.vercel.app/api/songs/${id}/suggestions`);
      const result = await res.data.data;
      setRecomandationSongs(result);
    } catch (error) {
      console.error('Error fetching category songs:', error);
    }
  }

  const qualities = [
    { id: 0, label: 'Poor Quality' },
    { id: 1, label: 'Low Quality' },
    { id: 2, label: 'Medium Quality' },
    { id: 3, label: 'High Quality' },
  ];

  const handleQualityChange = (id) => {
    setAudioQuality(id);
    localStorage.setItem('quality', id);
  };

  const isChecked = (id) => audioQuality === id;
  const modal = useRef(null);

  const showModal = () => {
    if (modal.current) {
      modal.current.classList.remove('translate-x-full');
      modal.current.classList.add('transform-none');
    }
  }

  const hideModal = () => {
    if (modal.current) {
      modal.current.classList.remove('transform-none');
      modal.current.classList.add('translate-x-full');
    }
  }

  const qualityRef = useRef(null);

  const toggleQualityRef = () => {
      if (qualityRef.current) {
        qualityRef.current.classList.toggle('hidden')
      }
  }

  useEffect(()=> {
    if (myFavorites.length == 0) {
      const fetchDataFromLocalStorage = localStorage.getItem('last_played');
      if (fetchDataFromLocalStorage) {
        const fetchedSongs = JSON.parse(fetchDataFromLocalStorage);
        myFavorites = fetchedSongs;
      }
    }
  }, []);
  
  const [darkMode, setDarkMode] = useState(() => {
    const savedMode = localStorage.getItem('dark-mode');
    return savedMode === 'true' || false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('dark-mode', darkMode);
  }, [darkMode]);

  const formatTime = (time) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  // Centralized Play/Pause handler for lists
  const handlePlayPauseClick = (song) => {
    if (currentSong && currentSong.id === song.id) {
      togglePlayPause();
    } else {
      handleSongClick(song);
    }
  };

  const handleSongClick = (song) => {
    try {
      if (!song) throw new Error('Invalid song object');

      const getDownloadUrl = (song) => {
        if (song.downloadUrl) {
          if (typeof song.downloadUrl === 'string') return song.downloadUrl;
          if (song.downloadUrl[audioQuality]?.link) return song.downloadUrl[audioQuality].link;
          if (song.downloadUrl[audioQuality]?.url) return song.downloadUrl[audioQuality].url;
        }
        return null;
      };

      const getAlbumArt = (song) => {
        if (song.image?.[2]?.link) return song.image[2].link;
        if (song.image?.[2]?.url) return song.image[2].url;
        if (song.albumArt) return song.albumArt;
        return null;
      };

      const formattedSong = {
        id: song.id,
        albumName: song.album?.name || 'Unknown Album',
        duration: song.duration,
        title: song.name || song.title || 'Unknown Title',
        name: song.primaryArtists || (song.artists?.primary?.[0]?.name) || song.artist || 'Unknown Artist',
        albumArt: getAlbumArt(song) || 'default-album-art.jpg',
        downloadUrl: getDownloadUrl(song)
      };

      if (!formattedSong.downloadUrl) {
        throw new Error('No valid download URL found for the song');
      }

      playSong(formattedSong);
      setIsPlayerVisible(true);
      if (formattedSong.id) {
        FetchRecomandationSong(formattedSong.id);
      }
    } catch (error) {
      console.error('Error in handleSongClick:', error.message);
    }
  };
    
  const CACHE_NAME = 'musicCache-v1';
  
 const fetchData = useCallback(async function getData() {
    try {
      setIsLoading(true); // 1. Set loading to true before fetching
      const search = searchQuery || 'mitraz';
      const cacheKey = `/search/songs?query=${search}&limit=20&page=1`;
      
      const cache = await caches.open(CACHE_NAME);
      const cachedResponse = await cache.match(cacheKey);
      
      if (cachedResponse) {
        const cachedData = await cachedResponse.json();
        setSongs(cachedData.map((song) => ({
          ...song, formattedDuration: formatDuration(song.duration)
        })));
        return; // Exits to the finally block
      }
      
      const response  = await axios.get(`${base_url}${cacheKey}`);
      const data =  response.data;
      const formattedSongs = data.data.results.map((song) => ({
        ...song,
        formattedDuration: formatDuration(song.duration),
      }));
      cache.put(cacheKey, new Response(JSON.stringify(data.data.results)));
      setSongs(formattedSongs);
      
    } catch (error) {
      console.error("Error fetching songs:", error);
    } finally {
      setIsLoading(false); // 2. Always set loading to false when done
    }
  }, [searchQuery]);

  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery); 
    }, 500); 
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (debouncedQuery) {
      fetchData();
    }
  }, [debouncedQuery]);

  useEffect(() => {
    fetchData();
   // handleCategories('hindi');
  }, []);

  const inputRef = useRef(null);

  const handleSearch = () => {
    setSearchQuery('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const formatDuration = (duration) => {
    const minutes = Math.floor(duration / 60);
    const seconds = Math.floor(duration % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')} min`;
  };

  useEffect(() => {
    try {
      const storedFavorites = localStorage.getItem('favoriteSongs');
      const favoriteSongs = storedFavorites ? JSON.parse(storedFavorites) : [];
      setFavorite(favoriteSongs);
    } catch (error) {
      console.error('Error parsing favorite songs from localStorage:', error);
      setFavorite([]);
    }
  }, []);

  useEffect(() => {
    if (currentSong) {
      const isSongFavorite = favorite.some(fav => fav.id === currentSong.id);
      setIsFavorite(isSongFavorite);
    }
  }, [currentSong, favorite]);

  const handleFavorite = (song) => {
    try {
      const storedFavorites = localStorage.getItem('favoriteSongs');
      const favoriteSongs = storedFavorites ? JSON.parse(storedFavorites) : [];
      const isAlreadyFavorite = favoriteSongs.some(fav => fav.id === song.id);

      const updatedFavorites = isAlreadyFavorite
        ? favoriteSongs.filter(fav => fav.id !== song.id)
        : [...favoriteSongs, song];

      localStorage.setItem('favoriteSongs', JSON.stringify(updatedFavorites));
      setFavorite(updatedFavorites);
      setIsFavorite(!isAlreadyFavorite);
    } catch (error) {
      console.error('Error handling favorite status:', error);
    }
  };

  const isSongFavorite = (songId) => favorite.some(fav => fav.id === songId);

  async function getArtistSongs(search) {
    try {
      setIsLoading(true);
      const response = await axios.get(`${base_url}/search/songs?query=${search}&limit=20&page=1`);
      const data = await response.data;
      setArtistSongs(data.data.results)
      setIsLoading(false);
    } catch (error) {
      console.error("Error fetching songs:", error);
      setArtistSongs([]);
      setIsLoading(false);
    }
  }

  async function handleCategories(category) {
    try {
      const res = await axios.get(`${base_url}/modules?language=${category}`)
      const data = await res.data;
      setCategoryData(data.data.charts);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  }

  async function getCategorySongs(id) {
    try {
      setIsLoading(true);
      const res = await axios.get(`${base_url}/playlists?id=${id}`)
      const data = await res.data;
      setCategorySongs(data.data.songs)
      setIsLoading(false);
    } catch (error) {
      console.error('Error fetching category songs:', error);
    }
  }

  const handleDownload = (song) => {
    const fileUrl = song.downloadUrl;
    fetch(fileUrl)
      .then(response => response.blob())
      .then(blob => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = song.title; 
          document.body.appendChild(a);
          a.click();
          a.remove();
      })
      .catch(err => console.error('Error downloading the file:', err));
  };

  const [isScrolling, setIsScrolling] = useState(false);
  const swipeHandlers = useSwipeable({
    onSwipedDown: (eventData) => {
      if (!isScrolling) setIsPlayerVisible(false);
    }
  });

  const handleTouchStart = (e) => {
    const target = e.target.closest('.scrollable-container');
    if (target) setIsScrolling(target.scrollTop > 0); 
  };

  const handleTouchMove = (e) => {
    const target = e.target.closest('.scrollable-container');
    if (target) setIsScrolling(target.scrollTop > 0);
  };
 
  const [isDrawerOpen, setIsDrawerOpen] = useState(isOpen);
  const swipeFavorites = useSwipeable({
    onSwipedDown: () => setIsDrawerOpen(false),
    onSwipedUp: () => setIsDrawerOpen(true),
  });
 
  // Authentication & Playlist
  const [ user, setUser ] = useState(null);
 
  async function HandleGoogleLogin() {
    try {
      const result = await signInWithPopup(auth, provider);
      setUser(result.user);
    } catch (error) {
      console.error('Error logging in with Google:', error);
    }
  }

  async function HandleSignOut() {
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser ? currentUser : null);
    });
    return () => unsubscribe();
  }, [])

  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const togglePlaylist = () => setIsPlaylistOpen(!isPlaylistOpen);
 
  const [playlists, setPlaylists] = useState([]);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistCategory, setPlaylistCategory] = useState('Public');
  const [publicPlaylistLink, setPublicPlaylistLink] = useState(null);
  const [addToPlaylistDropDown, setAddToPlaylistDropDown] = useState(false);
  const [playlistSongs, setPlaylistSongs] = useState([]);
  const [playlistSongsDrawer, setPlaylistSongsDrawer] = useState(false);
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);

  const togglePlaylistSongsDrawer = () => setPlaylistSongsDrawer((prev) => !prev);

  const createPlaylist = async (imageUrl) => {
    if (!playlistName.trim()) {
      alert("Playlist name cannot be empty");
      return;
    }
    const existingPlaylist = playlists.find(p => p.name.toLowerCase() === playlistName.toLowerCase());
    if (existingPlaylist) {
      alert("A playlist with this name already exists.");
      return;
    }
    try {
      const docRef = await addDoc(collection(db, "playlists"), {
        name: playlistName || `MyPlaylist ${playlists.length + 1}`,
        category: playlistCategory,
        imageUrl: imageUrl || null,
        userId: user.uid,
        username: user.displayName, 
        createdAt: new Date(),
        songs: [],
      });
      setPlaylists((prev) => [
        ...prev,
        { id: docRef.id, name: playlistName, category: playlistCategory, songs: [] },
      ]);
      setPlaylistName(''); 
      setPlaylistCategory('Public'); 
    } catch (e) {
      console.error("Error creating playlist: ", e);
    }
  };

  const handleCreatingPlaylist = (e) => {
    const getRandomHexColor = () => {
      let randomColor;
      do {
        randomColor = `${Math.floor(Math.random() * 16777215).toString(16)}`;
      } while (randomColor === "#ffffff" || randomColor === "#FFFFFF");
      return randomColor;
    };
    if (e.key === 'Enter') {
      const imageUrl = `https://ui-avatars.com/api/?name=${playlistName.split(' ').join('+')}&rounded=true&background=${getRandomHexColor()}&color=ffffff`
      createPlaylist(imageUrl);
      togglePlaylist();
    }
  }

  const getPlaylists = async () => {
    try {
      const q = query(collection(db, "playlists"), where("userId", "==", user.uid));
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setPlaylists(data);
    } catch (e) {
      console.error("Error fetching playlists: ", e);
    }
  };

  const getPlaylistSongs = async (playlistId, userId) => {
    try {
      const q = query(
        collection(db, "playlists"),
        where("userId", "==", userId),
        where("__name__", "==", playlistId)
      );
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const playlist = querySnapshot.docs[0].data();
        setPlaylistSongs(playlist.songs || []);
      } else {
        setPlaylistSongs([]);
      }
    } catch (error) {
      console.error("Error fetching playlist songs:", error);
    }
  };

  const deletePlaylist = async (playlistId) => {
    try {
      const playlistRef = doc(db, 'playlists', playlistId);
      await deleteDoc(playlistRef);
      setPlaylists((prev) => prev.filter((playlist) => playlist.id !== playlistId));
    } catch (error) {
      console.error('Error deleting playlist:', error);
    }
  }

  const addSongToPlaylist = async (playlistId, song) => {
    try {
      const playlistRef = doc(db, "playlists", playlistId);
      await updateDoc(playlistRef, {
        songs: arrayUnion(song),
      });
      const updatedPlaylists = playlists.map((playlist) => {
        if (playlist.id === playlistId) {
          return { ...playlist, songs: [...playlist.songs, song] };
        }
        return playlist;
      });
      setPlaylists(updatedPlaylists);
    } catch (error) {
      console.error("Error adding song to playlist: ", error);
    }
  };

  const deleteSongFromPlaylist = async (playlistId, song) => {
    try {
      const playlistRef = doc(db, "playlists", playlistId);
      await updateDoc(playlistRef, {
        songs: arrayRemove(song),
      });
      getPlaylistSongs(selectedPlaylist?.id, user.uid);
    } catch (error) {
      console.error("Error removing song from playlist: ", error);
    }
  };

  const sharePlaylist = (playlistId) => {
    const link = `${window.location.origin}/playlist/${playlistId}`;
    setPublicPlaylistLink(link);
    navigator.clipboard.writeText(link);
    alert("Playlist link copied to clipboard!");
  };

  const [isPlaylistSongsDrawerOpen, setPlaylistSongsDrawerOpen] = useState(false);
  const [isPlaylistCreationDrawerOpen, setPlaylistCreationDrawerOpen] = useState(false);
  const [isImportPlaylistOpen, setIsImportPlaylistOpen] = useState(false);

  const handlePlaylistSongsDrawer = () => setPlaylistSongsDrawerOpen(!isPlaylistSongsDrawerOpen);
  const togglePlaylistCreationDrawer = () => setPlaylistCreationDrawerOpen(!isPlaylistCreationDrawerOpen);
  const toggleImportPlaylistDrawer = () => setIsImportPlaylistOpen(!isImportPlaylistOpen);

  const [dropdownVisibility, setDropdownVisibility] = useState({});

  const toggleAddToPlaylistDropDown = (songId) => {
    setDropdownVisibility((prevState) => ({
      ...prevState,
      [songId]: !prevState[songId],
    }));
  };

  useEffect(() => {
    if (user) getPlaylists();
  }, [user]);

  function handleImportingPlaylist(e) {
    if (e.key === 'Enter') {
      let url = e.target.value;
      const id = url.split('/')[4];
      if (id) {
        importPlaylistSongs(id);
      }
    }
  }

  const [ importedSongs, setImportedSongs ] = useState([]);
  const [ importedPlaylist, setImportedPlaylist ] = useState([]);

  const importPlaylistSongs = async (playlistId) => {
    try {
      const playlistRef = doc(db, "playlists", playlistId);
      const playlistDoc = await getDoc(playlistRef);
      if (playlistDoc.exists()) {
        const playlist = playlistDoc.data();
        setImportedPlaylist(playlist);
        setImportedSongs(playlist.songs)
      } else {
        setImportedSongs([]);
      }
    } catch (error) {
      console.error("Error fetching playlist songs:", error);
    }
  };

  const { songId } = useParams();
  async function playSharedSong(id) {
    try {
        const getSong = await axios.get(`https://saavn.dev/api/songs?ids=${id}`);
        if (getSong.data.data[0]) {
          handleSongClick(getSong.data.data[0])
        }
    } catch (err) {
        console.error('Error playing song:', err);
    }
  }

  useEffect(() => {
    if (songId) {
      const playAfterUserInteraction = () => {
        playSharedSong(songId);
        document.removeEventListener("click", playAfterUserInteraction);
        document.removeEventListener("scroll", playAfterUserInteraction);
      };
      document.addEventListener("click", playAfterUserInteraction);
      document.addEventListener("scroll", playAfterUserInteraction);

      return () => {
        document.removeEventListener("click", playAfterUserInteraction);
        document.removeEventListener("scroll", playAfterUserInteraction);
      };
    }
  }, []);

  async function ShareSong(song) {
    if (!song) return null;
    if (navigator.share) {
      try {
        await navigator.share({
          title: song.title,
          text: `Listen  ${song.title} on Syncy`,
          url: `${window.location.origin}/${song.id}`
        });
      } catch (error) {
        console.log("Error sharing", error);
      }
    }
  }

  return (
    <div className="flex flex-col items-center justify-between min-h-screen px-4 py-2 bg-gray-50 dark:text-slate-400 dark:bg-zinc-900">
      <div className="w-full max-w-md">
        <div className='w-full overflow-x-auto sticky top-0 bg-gray-50 dark:text-slate-400 dark:bg-zinc-900'>
          <div className="one">
            <div className="two">
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center space-x-4">
                  <a onClick={() => window.location.reload()} className="logo cursor-pointer text-indigo-600 text-xl font-bold">Syncy</a>
                  <div className="relative h-[2rem] overflow-hidden "><Animation /></div>
                </div>
                <button
                  onClick={() => { setIsPlayerVisible(false); showModal(); }}
                  type="button" 
                  className="rounded-full z-50 border-0 px-3 py-2 text-sm font-medium text-slate-700 bg-gray-300 dark:bg-slate-800 dark:text-yellow-400 transition-all duration-700"
                >
                  <i className="fa-solid fa-ellipsis-vertical"></i>
                </button>
              </div>
              { currentSong && (
                <div style={{position: 'fixed', right: '-10px', borderRadius: '18px 0 0 18px', top: '60%' }} 
                     onClick={()=> setIsPlayerVisible(!isPlayerVisible)} 
                     className=' overflow-hidden z-50 cursor-pointer border-0 player-btn px-4 py-2 text-sm font-medium text-white bg-indigo-600'>
                  <i className="fa-solid fa-headphones cursor-pointer"></i>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center mt-4 mb-8 bg-gray-100 rounded-full dark:text-slate-400 dark:bg-zinc-900">
            <FaTimes onClick={handleSearch} className="w-5 h-5 ml-3 text-gray-500 cursor-pointer" />
            <input ref={inputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setIsPlayerVisible(false)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Mitraz"
              className="w-full py-2 pl-4 pr-4 text-sm bg-gray-100 rounded-full focus:outline-none placeholder:italic placeholder:text-slate-500"
            />
            <FaHeadphones onClick={()=> setIsPlayerVisible(!isPlayerVisible)} className='cursor-pointer' />
          </div>
        </div>

        <div className="flex items-center justify-between w-full pb-2 mb-4 text-sm font-semibold border-b overflow-x-auto dark:text-slate-400 dark:bg-zinc-900">
          <span onClick={() =>{ setActiveTab('Songs'); setIsPlayerVisible(false)} } className={`cursor-pointer ${activeTab === 'Songs' ? 'border-b-2 border-yellow-400' : 'text-gray-400 hover:text-gray-800'}`}>Songs</span>
          <span onClick={() => {setActiveTab('Favorite'); setIsPlayerVisible(false); setTimeout(() => {toggleDrawer(); setIsDrawerOpen(true);}, 200); }} className={`cursor-pointer ${activeTab === 'Favorite' ? 'border-b-2 border-yellow-400' : 'text-gray-400 hover:text-gray-800'}`}>Favorite</span>
          <span onClick={() => {setActiveTab('Artists'), setIsPlayerVisible(false)} } className={`cursor-pointer ${activeTab === 'Artists' ? 'border-b-2 border-yellow-400' : 'text-gray-400 hover:text-gray-800'}`}>Artists</span>
         {/* <span onClick={() => {setActiveTab('Categories'), setIsPlayerVisible(false)} } className={`cursor-pointer ${activeTab === 'Categories' ? 'border-b-2 border-yellow-400' : 'text-gray-400 hover:text-gray-800'}`}>Categories</span> */}
          <span onClick={() => {setActiveTab('Playlist'), setIsPlayerVisible(false)} } className={`cursor-pointer ${activeTab === 'Playlist' ? 'border-b-2 border-yellow-400' : 'text-gray-400 hover:text-gray-800'}`}>Playlist</span>
        </div>
{activeTab === 'Songs' && (
          <div className="mb-12">
            <div className='w-full sticky top-[88px] bg-gray-50 dark:text-slate-400 dark:bg-zinc-900 z-30 pt-2'>
              <h3 className="mb-4 text-lg font-semibold">Latest Releases</h3>
              <div className="overflow-x-auto pb-4 scrollbar-hide">
                <div className="flex gap-4 mb-4" >
                  {Latest.length > 0 ? Latest.map((song, index) => (
                    <div key={index} className="min-w-[130px]">
                      <div className="relative cursor-pointer group" onClick={() => handleSongClick(song)}>
                        <img src={song.image[2].link} alt="Popular Song" className="rounded-lg w-full object-cover"/>
                        <div className="absolute bottom-0 left-0 right-0 flex items-center justify-center w-full bg-gray-900 bg-opacity-50 h-9 rounded-b-lg opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                          <button onClick={(e) => { e.stopPropagation(); handlePlayPauseClick(song); }} className="text-gray-200 hover:text-white transition-colors cursor-pointer">
                            {isPlaying && currentSong?.id === song.id ? <FaPause /> : <FaPlay />}
                          </button>
                        </div>
                      </div>
                    </div>
                  )) : <Loader />}
                </div>
              </div>
            </div>
            
            <div className='overflow-y-auto max-h-[60vh] pb-32 scrollbar-hide mt-4'>
              <ul className="space-y-3">
              {isLoading ? (
                <div className="flex justify-center py-10 w-full"><Loader /></div>
              ) : songs.length > 0 ? (
                songs.map((song, index) => (
                  <li key={index} className="relative flex items-center justify-between p-2 bg-white rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 dark:text-slate-400 dark:bg-zinc-800 hover:shadow-md transition-shadow">
                    
                    {/* min-w-0 is absolutely required here for text truncation to work inside flex */}
                    <div className="flex items-center flex-1 min-w-0 cursor-pointer" onClick={() => handleSongClick(song)}>
                      {/* shrink-0 prevents the image from being squished by long text */}
                      <img src={song.image[0].link || song.image[0].url} alt={song.title} className="w-10 h-10 rounded-lg shrink-0 object-cover" />
                      
                      <div className="ml-3 truncate pr-4">
                        <h4 className="text-base font-semibold text-gray-900 dark:text-gray-100 truncate block">
                          {song.name}
                        </h4>
                        <p className="text-sm text-gray-500 flex items-center gap-2 truncate">
                          <span className="truncate max-w-[120px]">{song.primaryArtists}</span> 
                          <span className="text-xs text-gray-400 shrink-0">{song.formattedDuration}</span>
                          <span className="cursor-pointer shrink-0 ml-1" onClick={(e) => { e.stopPropagation(); handleFavorite(song); }}>
                            {isSongFavorite(song.id) ? <FaHeartSolid color="#dc2626" /> : <FaHeartRegular />}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button onClick={(e) => { e.stopPropagation(); toggleAddToPlaylistDropDown(song.id); }} className="px-3 py-2 text-slate-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded-full transition-colors flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-ellipsis-vertical"></i>
                    </button>

                    {dropdownVisibility[song.id] && (
                      <div className="absolute right-12 top-8 z-[60] mt-2 w-48 bg-white rounded-md shadow-xl ring-1 ring-black ring-opacity-5 dark:bg-zinc-700 origin-top-right">
                        <ul className="py-1">
                          {playlists.length > 0 ? (
                            playlists.map((playlist) => (
                              <li key={playlist.id} onClick={() => { addSongToPlaylist(playlist.id, song); setDropdownVisibility((prevState) => ({ ...prevState, [song.id]: false })); }} className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-zinc-600 cursor-pointer">
                                Add to {playlist.name}
                              </li>
                            ))
                          ) : (
                            <li className="px-4 py-2 text-sm text-gray-500">No playlists available</li>
                          )}
                        </ul>
                      </div>
                    )}
                  </li>
                ))
              ) : (
                <div className="text-center py-10 text-gray-500">
                  <p>No songs found for "{searchQuery}"</p>
                </div>
              )}
              </ul>
            </div>
          </div>
        )} 

      {activeTab === 'Favorite' && (
          <div {...swipeFavorites}>
            <h3 className="mb-4 text-lg font-semibold cursor-pointer" onClick={() => { toggleDrawer(); setIsDrawerOpen(true); }}>
              Favorites <i className="fa-solid fa-star text-yellow-400"></i>
            </h3>
            
            {/* Main Favorites Content Here (Optional: if you want them visible behind the drawer) */}
            <p className="text-sm text-gray-500">Click the header above to open your favorites drawer.</p>

            {/* Fixed Tailwind Drawer */}
            <div className={`fixed bottom-0 left-0 w-full h-[85vh] bg-white shadow-[0_-10px_40px_rgba(0,0,0,0.15)] rounded-t-3xl z-[70] dark:bg-zinc-900 transform ${isDrawerOpen ? 'translate-y-0' : 'translate-y-full'} transition-transform duration-300 flex flex-col`}>
              <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center">
                <h2 className="text-lg font-bold dark:text-slate-200">Heart Beats</h2>
                <button onClick={() => setIsDrawerOpen(false)} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center hover:bg-gray-200 transition-colors">
                  <i className="fa-solid fa-chevron-down text-gray-500"></i>
                </button>
              </div>
              <ul className="overflow-y-auto p-4 pb-32 space-y-3">
                {favorite.length > 0 ? favorite.map((song, index) => (
                  <li key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg shadow-sm border border-gray-100 cursor-pointer dark:border-gray-700 dark:text-slate-400 dark:bg-zinc-800">
                    <div className="flex items-center flex-1" onClick={() => handleSongClick(song)}>
                      <img src={song.image[0].link} alt={song.title} className="w-10 h-10 rounded-lg object-cover" />
                      <div className="ml-3 truncate pr-2">
                       <h4 className="text-base font-semibold truncate max-w-[150px]">
  {song.name}
</h4>
                        <p className="text-sm text-gray-500 flex items-center gap-2 truncate">
                          <span className="truncate max-w-[120px]">{song.primaryArtists}</span> 
                          <span className="text-xs text-gray-400">{song.formattedDuration}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <i className="fa-heart fa-solid text-red-600 text-lg"></i>
                      <button onClick={(e) => { e.stopPropagation(); handlePlayPauseClick(song); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-100 text-indigo-600 hover:bg-indigo-200 transition-colors">
                        {isPlaying && currentSong?.id === song.id ? <FaPause className="text-xs" /> : <FaPlay className="text-xs ml-0.5" />}
                      </button>
                    </div>
                  </li>
                )) : <p className="text-center text-gray-500 mt-10">No favorites yet.</p>}
              </ul>
            </div>
          </div>
        )}

       {activeTab === 'Artists' && (
          <div>
            <h3 className="mb-4 text-lg font-semibold">Top Artists</h3>
            <div className='overflow-y-auto max-h-[60vh] pb-32 scrollbar-hide'>
              {TopArtists.length > 0 ? (
                  <section className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-10'>
                      {TopArtists.map((artist, index) => (
                          <div key={index} className='relative flex flex-col items-center mt-2'>
                              <div className='relative group cursor-pointer' onClick={() => {getArtistSongs(artist.name); toggleArtistDrawer();}} >
                                  <img src={artist.image[2].link} alt={artist.name} className='w-24 h-24 md:w-32 md:h-32 object-cover rounded-full shadow-md border-2 border-transparent hover:border-indigo-500 transition-all' />
                                  <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 rounded-full'>
                                      <button className='text-white text-2xl'><FaPlay /></button>
                                  </div>
                              </div>
                              <span className='mt-2 text-sm font-semibold text-center truncate w-24'>{artist.name}</span>
                          </div>
                      ))}
                  </section>
              ) : <Loader />}
            </div>
            
            {/* Fixed Tailwind Drawer */}
            <div className={`fixed bottom-0 left-0 w-full h-[85vh] bg-white shadow-[0_-10px_40px_rgba(0,0,0,0.15)] rounded-t-3xl z-[70] dark:bg-zinc-900 transform ${isArtistOpen ? 'translate-y-0' : 'translate-y-full'} transition-transform duration-300 flex flex-col`}>
              <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center">
                <h2 className="text-lg font-bold dark:text-slate-200">Artist Tracks</h2>
                <button onClick={toggleArtistDrawer} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center hover:bg-gray-200 transition-colors">
                  <i className="fa-solid fa-chevron-down text-gray-500"></i>
                </button>
              </div>
              <ul className='overflow-y-auto p-4 pb-32 space-y-3'>
                {artistSongs.length > 0 ? artistSongs.map((song, index) => (
                  <li key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg shadow-sm border border-gray-100 cursor-pointer dark:border-gray-700 dark:text-slate-400 dark:bg-zinc-800">
                    <div className="flex items-center flex-1" onClick={() => handleSongClick(song)}>
                      <img src={song.image[0].link || song.image[0].url} alt={song.title} className="w-10 h-10 rounded-lg object-cover" />
                      <div className="ml-3 truncate pr-2">
                       <h4 className="text-base font-semibold truncate max-w-[150px]">
  {song.name}
</h4>
                        <p className="text-sm text-gray-500 flex items-center gap-2 truncate">
                          <span className="truncate max-w-[120px]">{song.primaryArtists}</span> 
                          <span className="text-xs text-gray-400">{song.formattedDuration}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className='cursor-pointer text-lg' onClick={(e) => { e.stopPropagation(); handleFavorite(song); }}>
                          {isSongFavorite(song.id) ? <FaHeartSolid color="#dc2626" /> : <FaHeartRegular className="text-gray-400" />}
                      </span>
                      <button onClick={(e) => { e.stopPropagation(); handlePlayPauseClick(song); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-100 text-indigo-600 hover:bg-indigo-200 transition-colors">
                        {isPlaying && currentSong?.id === song.id ? <FaPause className="text-xs" /> : <FaPlay className="text-xs ml-0.5" />}
                      </button>
                    </div>
                  </li>
                )) : <div className="mt-10"><Loader /></div>}
              </ul>
            </div>
          </div>
        )}
    {/*
        {activeTab === 'Categories' && (
          <div>
             <h3 className="mb-4 text-lg font-semibold">Find Categories</h3>
             <div className="flex items-center justify-start overflow-x-auto pb-4 mb-2 scrollbar-hide space-x-2">
               <button className="px-4 py-1.5 rounded-full bg-gray-200 dark:bg-zinc-800 text-sm whitespace-nowrap hover:bg-gray-300 transition-colors" onClick={() => handleCategories('hindi')}>Hindi</button>
               <button className="px-4 py-1.5 rounded-full bg-gray-200 dark:bg-zinc-800 text-sm whitespace-nowrap hover:bg-gray-300 transition-colors" onClick={() => handleCategories('english')}>English</button>
               <button className="px-4 py-1.5 rounded-full bg-gray-200 dark:bg-zinc-800 text-sm whitespace-nowrap hover:bg-gray-300 transition-colors" onClick={() => handleCategories('punjabi')}>Punjabi</button>
               <button className="px-4 py-1.5 rounded-full bg-gray-200 dark:bg-zinc-800 text-sm whitespace-nowrap hover:bg-gray-300 transition-colors" onClick={() => handleCategories('haryanvi')}>Haryanvi</button>
             </div>

             <div className='overflow-y-auto max-h-[60vh] pb-32 scrollbar-hide'>
               {categoryData.length > 0 ? (
                  <section className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-10'>
                      {categoryData.map((chart, index) => (
                          <div key={index} className='relative flex flex-col items-center mt-2'>
                              <div className='relative group cursor-pointer' onClick={() => { getCategorySongs(chart.id); toggleCategoryDrawer();}} >
                                  <img src={chart.image[2].link} alt={chart.name} className='w-24 h-24 md:w-32 md:h-32 object-cover rounded-xl shadow-md border-2 border-transparent hover:border-indigo-500 transition-all'/>
                                  <div className='absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 rounded-xl'>
                                      <button className='text-white text-2xl'><FaPlay /></button>
                                  </div>
                              </div>
                              <span className='mt-2 text-sm font-semibold text-center truncate w-24'>{chart.title}</span>
                          </div>
                      ))}
                  </section>
              ) : <Loader />}
             </div>

             
             <div className={`fixed bottom-0 left-0 w-full h-[85vh] bg-white shadow-[0_-10px_40px_rgba(0,0,0,0.15)] rounded-t-3xl z-[70] dark:bg-zinc-900 transform ${isCategoryOpen ? 'translate-y-0' : 'translate-y-full'} transition-transform duration-300 flex flex-col`}>
               <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center">
                 <h2 className="text-lg font-bold dark:text-slate-200">Category Tracks</h2>
                 <button onClick={toggleCategoryDrawer} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center hover:bg-gray-200 transition-colors">
                   <i className="fa-solid fa-chevron-down text-gray-500"></i>
                 </button>
               </div>
               <ul className='overflow-y-auto p-4 pb-32 space-y-3'>
                 {CategorySongs.length > 0 ? (
                   CategorySongs.map((song, index) => (
                     <li key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg shadow-sm border border-gray-100 cursor-pointer dark:border-gray-700 dark:text-slate-400 dark:bg-zinc-800">
                       <div className="flex items-center flex-1" onClick={() => handleSongClick(song)}>
                         <img src={song.image[0].link || song.image[0].url} alt={song.title} className="w-10 h-10 rounded-lg object-cover" />
                         <div className="ml-3 truncate pr-2">
                           <h4 className="text-base font-semibold truncate max-w-[150px]">
  {song.name}
</h4>
                           <p className="text-sm text-gray-500 flex items-center gap-2 truncate">
                             <span className="truncate max-w-[120px]">{song.primaryArtists}</span> 
                             <span className="text-xs text-gray-400">{song.formattedDuration}</span>
                           </p>
                         </div>
                       </div>
                       <div className="flex items-center gap-3">
                         <span onClick={(e) => { e.stopPropagation(); handleFavorite(song); }} className="cursor-pointer text-lg">
                             {isSongFavorite(song.id) ? <FaHeartSolid color="#dc2626" /> : <FaHeartRegular className="text-gray-400" />}
                         </span>
                         <button onClick={(e) => { e.stopPropagation(); handlePlayPauseClick(song); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-indigo-100 text-indigo-600 hover:bg-indigo-200 transition-colors">
                           {isPlaying && currentSong?.id === song.id ? <FaPause className="text-xs" /> : <FaPlay className="text-xs ml-0.5" />}
                         </button>
                       </div>
                     </li>
                   ))
                 ) : <div className="mt-10"><Loader /></div>}
               </ul>
             </div>
          </div>
        )}

        */}

      {activeTab === 'Playlist' && (
        <div>
          {user ? (
            <div>
              <div className='flex  items-center justify-between'>
                <h3 className="mb-4 text-lg font-semibold">
                  Playlists <i className="fa-solid fa-guitar ps-2 text-blue-300"></i>
                </h3>
                <div className='mb-4 ring-slate-600 ring-1 p-1 px-2 rounded-lg cursor-pointer' onClick={toggleImportPlaylistDrawer}>
                  <span className='font-bold'> Import Playlist</span>
                </div>
              </div>

              {playlists.length > 0 ? (
                playlists.map((playlist) => (
                  <div key={playlist.id}>
                    <div className="flex items-center justify-between p-2 bg-white rounded-lg shadow cursor-pointer dark:text-slate-400 dark:bg-zinc-900"
                         onClick={() => { getPlaylistSongs(playlist.id, user?.uid); handlePlaylistSongsDrawer(); setSelectedPlaylist(playlist); }}>
                      <div className="flex items-center">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" color="#eabd11" fill="none">
                            <path d="M7 9.5C7 10.8807 5.88071 12 4.5 12C3.11929 12 2 10.8807 2 9.5C2 8.11929 3.11929 7 4.5 7C5.88071 7 7 8.11929 7 9.5ZM7 9.5V2C7.33333 2.5 7.6 4.6 10 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            <circle cx="10.5" cy="19.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                            <circle cx="20" cy="18" r="2" stroke="currentColor" strokeWidth="1.5" />
                            <path d="M13 19.5L13 11C13 10.09 13 9.63502 13.2466 9.35248C13.4932 9.06993 13.9938 9.00163 14.9949 8.86504C18.0085 8.45385 20.2013 7.19797 21.3696 6.42937C21.6498 6.24509 21.7898 6.15295 21.8949 6.20961C22 6.26627 22 6.43179 22 6.76283V17.9259" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            <path d="M13 13C17.8 13 21 10.6667 22 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <div className="ml-3">
                          <h4 className="text-base font-semibold">{playlist.name}</h4>
                          <p className="text-sm text-gray-500">
                            {playlist.songs.length} songs &nbsp; &nbsp;
                            <span className="text-sm text-gray-400">{playlist.category}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-12">
                        <button onClick={(e) => { e.stopPropagation(); sharePlaylist(playlist.id); }} className="text-gray-400 cursor-pointer">
                          <i className="fa-solid fa-share"></i>
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deletePlaylist(playlist.id); }} className="text-gray-400 cursor-pointer">
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : <p>No playlists found</p>}

              <div className="absolute right-6 bottom-10">
                <button title="Add New" className="group cursor-pointer outline-none hover:rotate-90 duration-300" onClick={togglePlaylistCreationDrawer}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="50px" height="50px" viewBox="0 0 24 24" className="stroke-zinc-400 fill-none group-hover:fill-zinc-800 group-active:stroke-zinc-200 group-active:fill-zinc-600 duration-300">
                    <path d="M12 22C17.5 22 22 17.5 22 12C22 6.5 17.5 2 12 2C6.5 2 2 6.5 2 12C2 17.5 6.5 22 12 22Z" strokeWidth="1.5"></path>
                    <path d="M8 12H16" strokeWidth="1.5"></path>
                    <path d="M12 16V8" strokeWidth="1.5"></path>
                  </svg>
                </button>
              </div>

              <div className={`fixed top-0 right-0 h-full w-80 bg-white shadow-lg dark:bg-zinc-900 transform ${isPlaylistSongsDrawerOpen ? 'translate-x-0' : 'translate-x-full'} transition-transform duration-300`}>
                <div className="p-4 border-b dark:border-gray-700">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold dark:text-slate-400">Playlist Songs</h3>
                    <button onClick={handlePlaylistSongsDrawer}><i className="fa-solid fa-times text-gray-400"></i></button>
                  </div>
                </div>
                <div className="p-4">
                  {playlistSongs.length > 0 ? (
                    <ul className="space-y-3">
                      {playlistSongs.map((song, index) => (
                        <li key={index} className="flex items-center justify-between p-2 bg-gray-100 rounded-lg shadow dark:bg-gray-800">
                          <div className="flex items-center gap-2" onClick={() => handleSongClick(song)}>
                            <img src={song.imageUrl || song.image[1].link || song.albumArt || 'default_song_thumbnail.jpg'} alt="Song" className="w-10 h-10 rounded-lg"/>
                            <div>
                              <h4 className="text-base font-semibold truncate max-w-[150px]">
  {song.name}
</h4>
                              <p className="text-xs text-gray-500">{song.artist}</p>
                            </div>
                          </div>
                          <button className="text-gray-400" onClick={() => deleteSongFromPlaylist(selectedPlaylist.id, song)}>
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-center text-gray-500">No songs in this playlist</p>}
                </div>
              </div>

              <div className={`fixed bottom-0 left-0 w-full bg-white shadow-lg dark:bg-zinc-900 transform ${isPlaylistCreationDrawerOpen ? 'translate-y-0' : 'translate-y-full'} transition-transform duration-300`}>
                <div className="p-4 border-b dark:border-gray-700">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold dark:text-slate-400">Create Playlist</h3>
                    <button onClick={togglePlaylistCreationDrawer}><i className="fa-solid fa-times text-gray-400"></i></button>
                  </div>
                </div>
                <div className="p-4">
                  <input type="text" placeholder="Playlist Name" value={playlistName} onChange={(e) => setPlaylistName(e.target.value)} onKeyDown={handleCreatingPlaylist} className="w-full p-2 bg-gray-100 rounded-lg dark:bg-gray-800 dark:text-slate-400"/>
                </div>
              </div>

              <div className={`fixed bottom-0 left-0 w-full shadow-lg transform transition-transform duration-300 ${isImportPlaylistOpen ? 'translate-y-0' : 'translate-y-full '} bg-white dark:bg-zinc-900`}>
                <div className="p-4 border-b border-gray-300 dark:border-gray-700">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold text-gray-800 dark:text-slate-400">Import Playlist</h3>
                    <button onClick={toggleImportPlaylistDrawer}><i className="fa-solid fa-times text-gray-600 dark:text-gray-400"></i></button>
                  </div>
                </div>
                <div className="p-4 ">
                  <input type="text" placeholder="Paste playlist url here ..." onKeyDown={handleImportingPlaylist} className="w-full p-2 bg-gray-100 text-gray-700 placeholder-gray-400 rounded-lg ring-1 ring-slate-600 dark:bg-gray-800 dark:text-slate-400 dark:placeholder-gray-500" />
                </div>
                <div>
                  {importedSongs.length > 0 ? (
                    <div>
                      <div className="flex items-center justify-between p-2 bg-white rounded-lg shadow cursor-pointer dark:text-slate-400 dark:bg-zinc-900">
                        <div className="flex items-center">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" color="#eabd11" fill="none">
                              <path d="M7 9.5C7 10.8807 5.88071 12 4.5 12C3.11929 12 2 10.8807 2 9.5C2 8.11929 3.11929 7 4.5 7C5.88071 7 7 8.11929 7 9.5ZM7 9.5V2C7.33333 2.5 7.6 4.6 10 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                              <circle cx="10.5" cy="19.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
                              <circle cx="20" cy="18" r="2" stroke="currentColor" strokeWidth="1.5" />
                              <path d="M13 19.5L13 11C13 10.09 13 9.63502 13.2466 9.35248C13.4932 9.06993 13.9938 9.00163 14.9949 8.86504C18.0085 8.45385 20.2013 7.19797 21.3696 6.42937C21.6498 6.24509 21.7898 6.15295 21.8949 6.20961C22 6.26627 22 6.43179 22 6.76283V17.9259" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M13 13C17.8 13 21 10.6667 22 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          <div className="ml-3">
                            <h3 className='font-bold text-base'>{importedPlaylist.username}</h3>
                            <h4 className="text-sm font-medium ">{importedPlaylist.name}</h4>
                            <p className="text-sm text-gray-500">
                              {importedPlaylist.songs.length} songs &nbsp; &nbsp;
                              <span className="text-sm text-gray-400">{importedPlaylist.category}</span>
                            </p>
                          </div>
                        </div>
                      </div>
                      <ul className="space-y-3 px-3 overflow-y-auto h-96">
                        {importedSongs.map((song, index) => (
                          <li key={index} className="flex items-center justify-between p-2 bg-gray-100 rounded-lg shadow dark:bg-gray-800">
                            <div className="flex items-center gap-2" onClick={() => handleSongClick(song)}>
                              <img src={song.imageUrl || song.image[1].link || song.albumArt || 'default_song_thumbnail.jpg'} alt="Song" className="w-10 h-10 rounded-lg" />
                              <div>
                               <h4 className="text-base font-semibold truncate max-w-[150px]">
  {song.name}
</h4>
                                <p className="text-xs text-gray-500">{song.artist}</p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : <p className="text-center text-gray-500">No songs in this playlist</p>}
                </div>  
              </div>
            </div>
          ) : (
            <div className="flex items-center flex-col gap-6 justify-center h-96">
              <div className="min-h-24 bg-gray-200 flex items-center justify-center rounded-lg shadow-white dark:shadow-slate-600 dark:bg-zinc-600 px-6">
                <div className="flex items-center flex-col gap-2 justify-center">
                  <h1 className="dark:text-white text-slate-900">Welcome to Syncy</h1>
                  <p className="dark:text-white text-slate-900">Sign in to access Playlists</p>
                </div>
              </div>
              <button onClick={HandleGoogleLogin} className="tooltip-container">
                <div className="button-content"><span className="text">Login to access playlist feature 🫡</span></div>
              </button>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Settings Modal */}
      <div ref={modal} id="drawer-right-example" className="fixed top-0 right-0 z-40 h-screen p-4 overflow-y-auto transition-transform translate-x-full bg-white w-80 dark:bg-gray-800" tabIndex="-1">
        <h5 className="inline-flex items-center mb-4 text-base font-semibold text-gray-500 dark:text-gray-400">Manage</h5>
        <button onClick={hideModal} type="button" className="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm w-8 h-8 absolute top-2.5 end-2.5 inline-flex items-center justify-center dark:hover:bg-gray-600 dark:hover:text-white">
          <i className="fa-solid fa-times"></i>
        </button>
        <div className="py-4 overflow-y-auto">
          <ul className="space-y-2 font-medium">
            <li>
              {user && (
                <a className="flex items-center p-2 text-gray-900 rounded-lg dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 group">
                  <i className="fa-solid fa-user"></i><span className="ms-3">{user.displayName}</span>
                </a>
              )}
            </li>
            <li>
              <button onClick={toggleQualityRef} type="button" className="flex items-center w-full p-2 text-base text-gray-900 transition duration-75 rounded-lg group hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700">
                <i className="fa-solid fa-music text-gray-500"></i><span className="flex-1 ms-3 text-left whitespace-nowrap">Audio Quality</span>
              </button>
              <ul ref={qualityRef} id="dropdown-example" className="hidden py-2 space-y-2">
                {qualities.map((quality) => (
                  <li key={quality.id}>
                    <a onClick={() => handleQualityChange(quality.id)} className="flex items-center w-full p-2 text-gray-900 transition-all duration-75 rounded-lg pl-11 group hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700">
                      <div className="flex items-center gap-3">
                        <input type="radio" value={quality.id} className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300" checked={isChecked(quality.id)} readOnly/>
                        <label className="text-gray-900 dark:text-gray-300"><div className="font-semibold text-md">{quality.label}</div></label>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </li>
            <li onClick={user ? HandleSignOut : HandleGoogleLogin}>
              <a className="flex items-center p-2 text-gray-900 rounded-lg dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 group cursor-pointer">
                <i className="fa-solid fa-arrow-right-to-bracket text-gray-500"></i><span className="flex-1 ms-3 whitespace-nowrap">{user ? 'Log out' : 'Sign in'}</span>
              </a>
            </li>
            <li>
              <a className="flex items-center p-2 gap-3 text-gray-900 rounded-lg dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 group">
                <button onClick={() => setDarkMode(!darkMode)} className="rounded-full z-50 border-0 px-3 py-2 text-sm font-medium text-slate-700 bg-gray-300 dark:bg-slate-800 dark:text-yellow-400 transition-all duration-700">
                  <i className={`${darkMode ? "fa-regular fa-sun" : "fa-solid fa-moon"} transform transition-transform duration-700 ease-in-out ${darkMode ? "rotate-180 scale-110" : "rotate-0 scale-100"}`}></i>
                </button>
                Toggle Theme
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Main Bottom Audio Player */}
      <div {...swipeHandlers}
        style={{
          zIndex: '1002',
          transform: isPlayerVisible ? 'translateY(0)' : 'translateY(100%)',
          opacity: isPlayerVisible ? 1 : 0, 
          transition: 'transform 0.3s ease-in-out, opacity 0.3s ease-in-out', 
        }}
        className="fixed bottom-0 w-full max-w-md px-4 bg-white rounded-t-xl shadow-md dark:text-slate-400 dark:bg-zinc-900"
        onTouchStart={handleTouchStart} onTouchMove={handleTouchMove}
      >
        {currentSong && (
          <>
            <div className="flex items-center justify-between mt-2 relative">
              <button onClick={() => setIsPlayerVisible(false)} className="w-10 h-10 rounded-full bg-gray-800 text-white shadow-md hover:bg-gray-700 ml-2">
                <i className="fa-solid fa-chevron-down"></i>
              </button>
              <div className="relative inline-block text-left">
                {addToPlaylistDropDown && (
                  <div className="absolute left-0 top-3 z-40 mt-2 w-32 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 dark:bg-gray-800">
                    <ul className="py-1">
                      {playlists.length > 0 ? (
                        playlists.map((playlist) => (
                          <li key={playlist.id} onClick={() => { addSongToPlaylist(playlist.id, currentSong); setAddToPlaylistDropDown(false); }} className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 cursor-pointer">
                            {playlist.name}
                          </li>
                        ))
                      ) : <li className="px-4 py-2 text-sm text-gray-500">No playlists available</li>}
                    </ul>
                  </div>
                )}
              </div>
              <button onClick={() => ShareSong(currentSong)} className="w-10 h-10 rounded-full bg-gray-800 text-white shadow-md hover:bg-gray-700 ml-2 flex items-center justify-center">
                <i className="fa-solid fa-share"></i>
              </button>
            </div>

            <div className="flex flex-col items-center py-4">
              <div className='flex flex-col items-center h-[23.4rem] overflow-y-auto scrollable-container'>
                <div className="flip-card w-72 h-72 rounded-lg shadow-lg">
                  <div className={`flip-card-inner w-72 h-72 rounded-lg shadow-lg ${isFlipped ? 'rotate' : 'rotate-back'}`}>
                    <div className="flip-card-front w-72 h-72 rounded-lg shadow-lg" onClick={() => setIsFlipped(true)}>
                      <img src={currentSong.albumArt} alt="Album Art" className="w-100 h-100 rounded-lg shadow-lg img cursor-pointer" />
                    </div>
                    <div className="flip-card-back w-72 h-72 rounded-lg shadow-lg" onClick={() => setIsFlipped(false)}></div>
                  </div>
                </div>

                <h3 className="text-2xl font-bold mt-4">{currentSong.title}</h3>
                <p className="text-gray-500 cursor-pointer" onClick={() => { setSearchQuery(currentSong.name); setIsPlayerVisible(false); }}>
                  {currentSong.name}
                </p>

                
              </div>

              <div className="flex justify-between w-full mt-4 px-6">
                <button onClick={() => handleDownload(currentSong)} className="w-10 h-10 rounded-full bg-gray-800 text-white shadow-md hover:bg-gray-700 flex items-center justify-center">
                  <i className="fa-solid fa-download"></i>
                </button>
                <button onClick={() => togglePlayPause()} className="w-14 h-14 rounded-full bg-indigo-600 text-white shadow-md hover:bg-indigo-500 flex items-center justify-center">
                  {isPlaying ? <FaPause className="text-xl" /> : <FaPlay className="text-xl" />}
                </button>
                <button onClick={handleMuteToggle} className="w-10 h-10 rounded-full bg-gray-800 text-white shadow-md hover:bg-gray-700 flex items-center justify-center">
                  {isMuted ? <MdOutlineVolumeOff /> : <MdOutlineVolumeUp />}
                </button>
              </div>

              <label className="w-full flex mt-4 items-center justify-center gap-3 px-1">
                <span className="text-xs text-gray-500">{formatTime(currentTime)}</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progress}
                  onChange={handleProgressChange}
                  className="flex-grow h-1 bg-gray-200 rounded-lg appearance-none thumb cursor-pointer"
                  style={{ background: `linear-gradient(to right, #4f46e5 ${progress}%, #e5e7eb ${progress}%)` }}
                />
                <span className="text-xs text-gray-500">{formatTime(musicDuration)}</span>
              </label>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default MusicDiscover;
