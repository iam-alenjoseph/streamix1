import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Peer from 'peerjs';
import { useApp } from '../context/AppContext';
import { useLocation } from 'react-router-dom';

function getOrCreateGuestUser() {
  let local = localStorage.getItem('streamix_guest');
  if (!local) {
    const suffix = crypto.getRandomValues(new Uint16Array(1))[0] % 1000;
    local = JSON.stringify({ id: crypto.randomUUID(), name: `Guest ${suffix}`, avatar: 'G' });
    localStorage.setItem('streamix_guest', local);
  }
  return JSON.parse(local);
}

export function useRoom(roomId) {
  const location = useLocation();
  const initialMovie = location.state?.initialMovie || null;
  const { user: authUser } = useApp();

  const localUser = useMemo(() => {
    if (authUser) return { id: authUser.id, name: authUser.name, avatar: authUser.name[0].toUpperCase() };
    return getOrCreateGuestUser();
  }, [authUser]);

  const [peer, setPeer] = useState(null);
  const [participants, setParticipants] = useState({});
  const [messages, setMessages] = useState([]);
  const [movie, setMovie] = useState(initialMovie);
  const [isHost, setIsHost] = useState(!!initialMovie);
  const [connectionState, setConnectionState] = useState('connecting');
  const [roomError, setRoomError] = useState(null);

  // References for mutable state inside callbacks
  const participantsRef = useRef({});
  const messagesRef = useRef([]);
  const movieRef = useRef(initialMovie);
  const connectionsRef = useRef({}); // Host stores connections to guests
  const hostConnectionRef = useRef(null); // Guest stores connection to host
  const myPeerIdRef = useRef(null);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    movieRef.current = movie;
  }, [movie]);

  // --- HOST LOGIC ---
  const broadcast = useCallback((data) => {
    Object.values(connectionsRef.current).forEach(conn => {
      if (conn.open) conn.send(data);
    });
  }, []);

  const handleDataFromGuest = useCallback((peerId, data) => {
    if (data.type === 'GUEST_JOIN') {
      const newParticipants = { ...participantsRef.current, [peerId]: data.user };
      setParticipants(newParticipants);

      const sysMsg = { id: crypto.randomUUID(), type: 'system', text: `${data.user.name} joined`, timestamp: Date.now() };
      setMessages(prev => [...prev, sysMsg]);

      broadcast({ type: 'UPDATE_PARTICIPANTS', participants: newParticipants });
      broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
    }
    else if (data.type === 'CHAT_MESSAGE') {
      const newMsg = data.message;
      setMessages(prev => [...prev, newMsg]);
      broadcast({ type: 'NEW_MESSAGE', message: newMsg });
    }
    else if (data.type === 'PLAYBACK_SYNC' || data.type === 'WEBRTC_SIGNAL') {
      broadcast(data);
    }
  }, [broadcast]);

  const handleGuestLeft = useCallback((peerId) => {
    const p = participantsRef.current[peerId];
    if (p) {
      const newP = { ...participantsRef.current };
      delete newP[peerId];
      setParticipants(newP);
      delete connectionsRef.current[peerId];

      const sysMsg = { id: crypto.randomUUID(), type: 'system', text: `${p.name} left`, timestamp: Date.now() };
      setMessages(prev => [...prev, sysMsg]);

      broadcast({ type: 'UPDATE_PARTICIPANTS', participants: newP });
      broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
    }
  }, [broadcast]);

  // --- GUEST LOGIC ---
  const handleDataFromHost = useCallback((data) => {
    if (data.type === 'PLAYBACK_SYNC') {
      window.dispatchEvent(new CustomEvent('peerjs_sync', { detail: data }));
    }
    else if (data.type === 'INIT_STATE') {
      setMovie(data.movie);
      setParticipants(data.participants);
      setMessages(data.messages);
    }
    else if (data.type === 'UPDATE_PARTICIPANTS') {
      setParticipants(data.participants);
    }
    else if (data.type === 'NEW_MESSAGE') {
      setMessages(prev => [...prev, data.message]);
    }
    else if (data.type === 'UPDATE_MOVIE') {
      setMovie(data.movie);
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;

    // Determine if we are trying to create the room (host) or join it
    const isCreating = !!initialMovie;
    const peerInstance = new Peer(isCreating ? roomId : undefined, {
      debug: 1,
    });

    peerInstance.on('open', (id) => {
      myPeerIdRef.current = id;
      setPeer(peerInstance);

      const me = { ...localUser, peerId: id, isHost: isCreating, joinedAt: Date.now() };
      setParticipants({ [id]: me });

      if (isCreating) {
        // I am the host, waiting for connections
        setIsHost(true);
        setConnectionState('connected');

        peerInstance.on('connection', (conn) => {
          conn.on('open', () => {
            connectionsRef.current[conn.peer] = conn;

            // Send welcome state to the new guest
            conn.send({
              type: 'INIT_STATE',
              movie: movieRef.current,
              participants: participantsRef.current,
              messages: messagesRef.current
            });

            conn.on('data', (data) => {
              handleDataFromGuest(conn.peer, data);
            });

            conn.on('close', () => {
              handleGuestLeft(conn.peer);
            });
          });
        });

      } else {
        // I am a guest, connect to the host's roomId
        setIsHost(false);
        const conn = peerInstance.connect(roomId, { reliable: true });

        conn.on('open', () => {
          hostConnectionRef.current = conn;
          setConnectionState('connected');

          // Tell host about me
          conn.send({
            type: 'GUEST_JOIN',
            user: me
          });

          conn.on('data', (data) => {
            handleDataFromHost(data);
          });
        });

        conn.on('error', () => {
          setRoomError("Failed to connect to host. Room might not exist.");
          setConnectionState('error');
        });
      }
    });

    peerInstance.on('error', (err) => {
      console.error("PeerJS Error", err);
      if (err.type === 'unavailable-id') {
        setRoomError("Room code already in use.");
      } else {
        setRoomError("Connection failed: " + err.type);
      }
      setConnectionState('error');
    });

    return () => {
      peerInstance.destroy();
    };
  }, [roomId, initialMovie, localUser, handleDataFromGuest, handleGuestLeft, handleDataFromHost]);

  // --- ACTIONS ---
  const sendChatMessage = (text) => {
    if (!text.trim()) return;
    const msg = {
      id: crypto.randomUUID(),
      type: 'user',
      userId: localUser.id,
      userName: localUser.name,
      userAvatar: localUser.avatar,
      text: text.trim(),
      timestamp: Date.now()
    };

    if (isHost) {
      setMessages(prev => [...prev, msg]);
      broadcast({ type: 'NEW_MESSAGE', message: msg });
    } else {
      hostConnectionRef.current?.send({ type: 'CHAT_MESSAGE', message: msg });
    }
  };

  const changeMovie = (newMovie) => {
    if (!isHost) return;
    setMovie(newMovie);
    broadcast({ type: 'UPDATE_MOVIE', movie: newMovie });

    const sysMsg = { id: crypto.randomUUID(), type: 'system', text: `Host changed movie to ${newMovie.title}`, timestamp: Date.now() };
    setMessages(prev => [...prev, sysMsg]);
    broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
  };

  // Mock a channel for usePlaybackSync compatibility
  const channel = {
    send: (data) => {
      if (isHost) {
        broadcast({ type: 'PLAYBACK_SYNC', payload: data.payload });
      }
    },
    on: (event, callback) => {
      window.__playbackSyncCallback = callback;
    }
  };

  // Call the callback if we get a PLAYBACK_SYNC
  useEffect(() => {
    const handleEvent = (e) => {
      if (e.detail?.type === 'PLAYBACK_SYNC' && window.__playbackSyncCallback) {
        window.__playbackSyncCallback({ payload: e.detail.payload });
      }
    };
    window.addEventListener('peerjs_sync', handleEvent);
    return () => window.removeEventListener('peerjs_sync', handleEvent);
  }, []);


  return {
    peer, // expose peer to useWebRTC
    channel,
    localUser,
    participants,
    messages,
    movie,
    isHost,
    connectionState,
    roomError,
    sendChatMessage,
    changeMovie,
  };
}
