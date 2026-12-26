import { useState, useEffect, useRef } from 'react';

export function useWebRTC(peer, localUser, participants) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [mediaError, setMediaError] = useState(null);

  const callsRef = useRef({});

  // 1. Get Local Media
  useEffect(() => {
    let stream;
    const initMedia = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(stream);
      } catch (err) {
        console.error("Media access denied or error:", err);
        setMediaError("Could not access camera/microphone.");
      }
    };
    initMedia();

    return () => {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  // 2. Handle incoming calls
  useEffect(() => {
    if (!peer || !localStream) return;

    const handleCall = (call) => {
      call.answer(localStream);
      call.on('stream', (remoteStream) => {
        setRemoteStreams(prev => ({ ...prev, [call.peer]: remoteStream }));
      });
      callsRef.current[call.peer] = call;
    };

    peer.on('call', handleCall);
    return () => {
      peer.off('call', handleCall);
    };
  }, [peer, localStream]);

  // 3. Call new participants
  useEffect(() => {
    if (!peer || !localStream) return;

    Object.keys(participants).forEach(participantId => {
      // Don't call ourselves, and don't call if we already have a stream
      if (participantId === peer.id || remoteStreams[participantId] || callsRef.current[participantId]) return;

      const call = peer.call(participantId, localStream);
      if (call) {
        call.on('stream', (remoteStream) => {
          setRemoteStreams(prev => ({ ...prev, [participantId]: remoteStream }));
        });
        callsRef.current[participantId] = call;
      }
    });
  }, [peer, participants, localStream, remoteStreams]);

  // Handle participant leaving
  useEffect(() => {
    const currentIds = Object.keys(participants);
    Object.keys(remoteStreams).forEach(id => {
      if (!currentIds.includes(id)) {
        // Participant left
        const newStreams = { ...remoteStreams };
        delete newStreams[id];
        setRemoteStreams(newStreams);

        if (callsRef.current[id]) {
          callsRef.current[id].close();
          delete callsRef.current[id];
        }
      }
    });
  }, [participants, remoteStreams]);

  const toggleMic = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setMicEnabled(audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setCameraEnabled(videoTrack.enabled);
      }
    }
  };

  return {
    localStream,
    remoteStreams,
    micEnabled,
    cameraEnabled,
    toggleMic,
    toggleCamera,
    mediaError
  };
}
