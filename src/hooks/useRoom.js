import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Peer from 'peerjs';
import { useApp } from '../context/AppContext';

const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

function getOrCreateGuestUser() {
  let local = localStorage.getItem('streamix_guest');
  if (!local) {
    const suffix = crypto.getRandomValues(new Uint16Array(1))[0] % 1000;
    local = JSON.stringify({
      id: crypto.randomUUID(),
      name: `Guest ${suffix}`,
      avatar: 'G',
    });
    localStorage.setItem('streamix_guest', local);
  }
  return JSON.parse(local);
}

export function useRoom(rawRoomId, initialMovie = null) {
  const roomId = (rawRoomId || '').trim().toUpperCase();
  const { user: authUser } = useApp();

  const localUser = useMemo(() => {
    if (authUser) {
      return {
        id: authUser.id,
        name: authUser.name,
        avatar: authUser.name?.[0]?.toUpperCase() || 'U',
      };
    }
    return getOrCreateGuestUser();
  }, [authUser]);

  const [peer, setPeer] = useState(null);
  const [myPeerId, setMyPeerId] = useState(null);
  const [participants, setParticipants] = useState({});
  const [messages, setMessages] = useState([]);
  const [movie, setMovie] = useState(initialMovie);
  const [isHost, setIsHost] = useState(Boolean(initialMovie));
  const [connectionState, setConnectionState] = useState('connecting');
  const [roomError, setRoomError] = useState(null);

  const participantsRef = useRef({});
  const messagesRef = useRef([]);
  const movieRef = useRef(initialMovie);
  const connectionsRef = useRef({});
  const hostConnectionRef = useRef(null);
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

  const broadcast = useCallback((data) => {
    Object.values(connectionsRef.current).forEach((conn) => {
      if (conn.open) conn.send(data);
    });
  }, []);

  const handleDataFromGuest = useCallback(
    (peerId, data) => {
      if (data.type === 'GUEST_JOIN') {
        const guestEntry = {
          ...data.user,
          peerId,
          isHost: false,
          joinedAt: data.user?.joinedAt || Date.now(),
        };
        const newParticipants = {
          ...participantsRef.current,
          [peerId]: guestEntry,
        };
        participantsRef.current = newParticipants;
        setParticipants(newParticipants);

        const sysMsg = {
          id: crypto.randomUUID(),
          type: 'system',
          text: `${guestEntry.name} joined`,
          timestamp: Date.now(),
        };
        messagesRef.current = [...messagesRef.current, sysMsg];
        setMessages((prev) => [...prev, sysMsg]);

        broadcast({ type: 'UPDATE_PARTICIPANTS', participants: newParticipants });
        broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
      } else if (data.type === 'CHAT_MESSAGE') {
        const newMsg = data.message;
        messagesRef.current = [...messagesRef.current, newMsg];
        setMessages((prev) => [...prev, newMsg]);
        broadcast({ type: 'NEW_MESSAGE', message: newMsg });
      } else if (data.type === 'PLAYBACK_SYNC' || data.type === 'WEBRTC_SIGNAL') {
        broadcast(data);
      }
    },
    [broadcast]
  );

  const handleGuestLeft = useCallback(
    (peerId) => {
      const p = participantsRef.current[peerId];
      if (!p) return;
      const newP = { ...participantsRef.current };
      delete newP[peerId];
      participantsRef.current = newP;
      setParticipants(newP);
      delete connectionsRef.current[peerId];

      const sysMsg = {
        id: crypto.randomUUID(),
        type: 'system',
        text: `${p.name} left`,
        timestamp: Date.now(),
      };
      messagesRef.current = [...messagesRef.current, sysMsg];
      setMessages((prev) => [...prev, sysMsg]);

      broadcast({ type: 'UPDATE_PARTICIPANTS', participants: newP });
      broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
    },
    [broadcast]
  );

  const handleDataFromHost = useCallback((data) => {
    if (data.type === 'PLAYBACK_SYNC') {
      window.dispatchEvent(new CustomEvent('peerjs_sync', { detail: data }));
    } else if (data.type === 'INIT_STATE') {
      setMovie(data.movie || null);
      if (data.participants) {
        participantsRef.current = data.participants;
        setParticipants(data.participants);
      }
      if (data.messages) {
        messagesRef.current = data.messages;
        setMessages(data.messages);
      }
    } else if (data.type === 'UPDATE_PARTICIPANTS') {
      participantsRef.current = data.participants || {};
      setParticipants(data.participants || {});
    } else if (data.type === 'NEW_MESSAGE') {
      setMessages((prev) => [...prev, data.message]);
    } else if (data.type === 'UPDATE_MOVIE') {
      setMovie(data.movie);
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;

    let cancelled = false;
    let peerInstance = null;
    let retryTimer = null;
    const isCreating = Boolean(initialMovie);
    let retriedOnce = false;

    const connectPeer = () => {
      if (cancelled) return;
      peerInstance = new Peer(isCreating ? roomId : undefined, PEER_CONFIG);

      peerInstance.on('open', (id) => {
        if (cancelled) {
          peerInstance.destroy();
          return;
        }
        myPeerIdRef.current = id;
        setMyPeerId(id);
        setPeer(peerInstance);
        setRoomError(null);

        const me = {
          ...localUser,
          peerId: id,
          isHost: isCreating,
          joinedAt: Date.now(),
        };

        const initialParticipants = { [id]: me };
        participantsRef.current = initialParticipants;
        setParticipants(initialParticipants);

        if (isCreating) {
          setIsHost(true);
          setConnectionState('connected');

          peerInstance.on('connection', (conn) => {
            conn.on('open', () => {
              connectionsRef.current[conn.peer] = conn;

              conn.send({
                type: 'INIT_STATE',
                movie: movieRef.current,
                participants: participantsRef.current,
                messages: messagesRef.current,
              });
            });

            conn.on('data', (data) => {
              handleDataFromGuest(conn.peer, data);
            });

            conn.on('close', () => {
              handleGuestLeft(conn.peer);
            });

            conn.on('error', () => {
              handleGuestLeft(conn.peer);
            });
          });
        } else {
          setIsHost(false);
          const conn = peerInstance.connect(roomId, { reliable: true });
          hostConnectionRef.current = conn;

          const connectTimeout = setTimeout(() => {
            if (!cancelled && !conn.open) {
              setRoomError('Could not reach host. Check the room code and ensure the host is online.');
              setConnectionState('error');
            }
          }, 10000);

          conn.on('open', () => {
            clearTimeout(connectTimeout);
            if (cancelled) return;
            setConnectionState('connected');
            conn.send({ type: 'GUEST_JOIN', user: me });
          });

          conn.on('data', (data) => {
            handleDataFromHost(data);
          });

          conn.on('close', () => {
            clearTimeout(connectTimeout);
            if (!cancelled) {
              setRoomError('Host closed the room.');
              setConnectionState('error');
            }
          });

          conn.on('error', () => {
            clearTimeout(connectTimeout);
            if (!cancelled) {
              setRoomError('Failed to connect to host. Room might not exist.');
              setConnectionState('error');
            }
          });
        }
      });

      peerInstance.on('error', (err) => {
        if (cancelled) return;
        // Handle React StrictMode double-mount gracefully when PeerJS still holds the room ID briefly
        if (isCreating && err.type === 'unavailable-id' && !retriedOnce) {
          retriedOnce = true;
          try {
            peerInstance.destroy();
          } catch {
            // ignore
          }
          retryTimer = setTimeout(connectPeer, 1200);
          return;
        }
        console.error('PeerJS Error', err);
        if (err.type === 'unavailable-id') {
          setRoomError('Room code already in use.');
        } else if (err.type === 'peer-unavailable') {
          setRoomError('Room not found. Ask the host to verify the code.');
        } else {
          setRoomError(`Connection failed: ${err.type}`);
        }
        setConnectionState('error');
      });
    };

    connectPeer();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      hostConnectionRef.current = null;
      connectionsRef.current = {};
      if (peerInstance) {
        try {
          peerInstance.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, [roomId, initialMovie, localUser, handleDataFromGuest, handleGuestLeft, handleDataFromHost]);

  const sendChatMessage = useCallback(
    (text) => {
      if (!text.trim()) return;
      const msg = {
        id: crypto.randomUUID(),
        type: 'user',
        userId: myPeerIdRef.current || localUser.id,
        userName: localUser.name,
        userAvatar: localUser.avatar,
        text: text.trim(),
        timestamp: Date.now(),
      };

      if (isHost) {
        messagesRef.current = [...messagesRef.current, msg];
        setMessages((prev) => [...prev, msg]);
        broadcast({ type: 'NEW_MESSAGE', message: msg });
      } else {
        hostConnectionRef.current?.send({ type: 'CHAT_MESSAGE', message: msg });
      }
    },
    [isHost, localUser, broadcast]
  );

  const changeMovie = useCallback(
    (newMovie) => {
      if (!isHost) return;
      movieRef.current = newMovie;
      setMovie(newMovie);
      broadcast({ type: 'UPDATE_MOVIE', movie: newMovie });

      const title = newMovie.title || newMovie.name || 'Untitled';
      const sysMsg = {
        id: crypto.randomUUID(),
        type: 'system',
        text: `Host changed title to ${title}`,
        timestamp: Date.now(),
      };
      messagesRef.current = [...messagesRef.current, sysMsg];
      setMessages((prev) => [...prev, sysMsg]);
      broadcast({ type: 'NEW_MESSAGE', message: sysMsg });
    },
    [isHost, broadcast]
  );

  const channel = useMemo(
    () => ({
      send: (data) => {
        if (isHost) {
          broadcast({ type: 'PLAYBACK_SYNC', payload: data.payload });
        }
      },
      on: (event, callback) => {
        window.__playbackSyncCallback = callback;
      },
    }),
    [isHost, broadcast]
  );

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
    peer,
    myPeerId,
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
