import { useState, useEffect, useRef, useCallback } from 'react';

export function useWebRTC(peer, participants, { callActive = true } = {}) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [mediaError, setMediaError] = useState(null);

  const callsRef = useRef({});
  const localStreamRef = useRef(null);

  // 1. Acquire local media only while call is active (releasing camera/mic when closed)
  useEffect(() => {
    if (!callActive) {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      Object.values(callsRef.current).forEach((call) => {
        try {
          call.close();
        } catch {
          // ignore
        }
      });
      callsRef.current = {};
      const id = requestAnimationFrame(() => {
        setLocalStream(null);
        setRemoteStreams({});
        setMediaError(null);
      });
      return () => cancelAnimationFrame(id);
    }

    let cancelled = false;
    let acquired = null;

    const initMedia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          if (!cancelled) setMediaError('Camera/mic requires HTTPS or localhost.');
          return;
        }
        try {
          acquired = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          if (!cancelled) {
            setCameraEnabled(true);
            setMicEnabled(true);
            setMediaError(null);
          }
        } catch {
          // Fallback to audio-only when no camera is available or video permission is denied
          acquired = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          if (!cancelled) {
            setCameraEnabled(false);
            setMicEnabled(true);
            setMediaError('Audio-only mode (no camera access).');
          }
        }

        if (cancelled) {
          acquired.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = acquired;
        setLocalStream(acquired);
      } catch {
        if (!cancelled) {
          setCameraEnabled(false);
          setMicEnabled(false);
          setMediaError('Camera & mic blocked. You can still watch & chat.');
        }
      }
    };

    initMedia();

    return () => {
      cancelled = true;
      if (acquired) {
        acquired.getTracks().forEach((t) => t.stop());
      }
      if (localStreamRef.current === acquired) {
        localStreamRef.current = null;
      }
    };
  }, [callActive]);

  // 2. Handle incoming WebRTC calls (keyed by call.peer = peerId)
  useEffect(() => {
    if (!peer || !callActive) return;

    const handleCall = (call) => {
      if (callsRef.current[call.peer]) {
        try {
          callsRef.current[call.peer].close();
        } catch {
          // ignore
        }
      }
      call.answer(localStreamRef.current || undefined);
      call.on('stream', (remoteStream) => {
        setRemoteStreams((prev) => ({ ...prev, [call.peer]: remoteStream }));
      });
      call.on('close', () => {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[call.peer];
          return next;
        });
        delete callsRef.current[call.peer];
      });
      callsRef.current[call.peer] = call;
    };

    peer.on('call', handleCall);
    return () => {
      peer.off('call', handleCall);
    };
  }, [peer, callActive]);

  // 3. Call new participants using a deterministic tie-breaker to prevent glare
  useEffect(() => {
    if (!peer || !localStream || !callActive) return;

    Object.keys(participants).forEach((participantId) => {
      if (!participantId || participantId === peer.id) return;
      if (callsRef.current[participantId]) return;
      // Only the lexicographically smaller peerId initiates the call to avoid duplicate glare
      if (peer.id > participantId) return;

      const call = peer.call(participantId, localStream);
      if (!call) return;

      call.on('stream', (remoteStream) => {
        setRemoteStreams((prev) => ({ ...prev, [participantId]: remoteStream }));
      });
      call.on('close', () => {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[participantId];
          return next;
        });
        delete callsRef.current[participantId];
      });
      callsRef.current[participantId] = call;
    });
  }, [peer, participants, localStream, callActive]);

  // 4. Clean up streams when a participant leaves
  useEffect(() => {
    const currentIds = new Set(Object.keys(participants));
    const staleIds = Object.keys(callsRef.current).filter((id) => !currentIds.has(id));
    if (staleIds.length === 0) return;

    staleIds.forEach((id) => {
      try {
        callsRef.current[id]?.close();
      } catch {
        // ignore
      }
      delete callsRef.current[id];
    });

    const rafId = requestAnimationFrame(() => {
      setRemoteStreams((prev) => {
        const next = { ...prev };
        staleIds.forEach((id) => delete next[id]);
        return next;
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [participants]);

  const toggleMic = useCallback(() => {
    const track = localStreamRef.current?.getAudioTracks()?.[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicEnabled(track.enabled);
  }, []);

  const toggleCamera = useCallback(() => {
    const track = localStreamRef.current?.getVideoTracks()?.[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCameraEnabled(track.enabled);
  }, []);

  return {
    localStream,
    remoteStreams,
    micEnabled,
    cameraEnabled,
    toggleMic,
    toggleCamera,
    mediaError,
  };
}
