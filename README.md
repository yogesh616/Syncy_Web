Syncy - Music Discovery Application
Syncy is a feature-rich, React-based web application for streaming, discovering, and managing music. It integrates with a custom audio API for fetching tracks and utilizes Firebase for user authentication and cloud-based playlist management.

🚀 Core Features
🎧 Music Playback & Discovery
Debounced Search: Search for songs, artists, and albums in real-time. Search queries are debounced by 500ms to reduce unnecessary API calls.

Interactive Audio Player: A sticky, swipeable bottom player that displays album art (with a flip animation), track progress, and playback controls.

Audio Quality Selector: Users can toggle between Poor, Low, Medium, and High audio streaming qualities, which persists via local storage.

Playback Controls: Play, pause, seek, mute/unmute, and track duration formatting.

Artist Exploration: Dedicated section to view top artists and load their specific discography.

Smart Recommendations: Automatically fetches and queues suggested songs based on the currently playing track.

💾 User Customization & Data Management
Local Favorites System: Users can "heart" songs to add them to a Favorites list. This data is cached in the browser's localStorage and does not require an account.

Dark/Light Mode: A toggleable theme that saves the user's preference locally and updates the UI's DOM classes accordingly.

Service Worker Caching: API responses for searches are cached locally to dramatically speed up load times for repeated queries and save bandwidth.

☁️ Cloud Playlists (Requires Authentication)
Google OAuth Integration: Users can log in using their Google account via Firebase Authentication.

Create & Manage: Authenticated users can create custom playlists (with auto-generated avatar thumbnails), add songs directly from the search or player, and delete songs/playlists.

Import & Export: Playlists can be shared via a unique URL. Users can also import other public playlists into their own dashboard by pasting the shared link.

Cloud Sync: All playlist data is synchronized and stored in Firebase Firestore.

📱 UI & Accessibility
Mobile-First Swipe Mechanics: Uses react-swipeable to allow users to swipe down to close the music player or swipe to navigate drawers.

Dynamic Drawers: Settings, playlists, artist tracks, and favorite lists are housed in clean, bottom-up or side-sliding drawer modals.

Progressive Loading: Implements loading spinners/skeletons while data is being fetched.

🛠 Utility Features
Native Sharing: Integrates the Web Share API to easily text or airDrop specific tracks to friends.

Direct Downloads: Allows users to download MP3 files of the currently playing track directly to their device.