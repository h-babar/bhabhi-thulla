import { useVoiceOptions } from "@/store/voiceOptions";
import type {
  BasicResponse,
  VoiceConnectionState,
  VoiceIceServer,
  VoiceParticipantState
} from "@getaway-cards/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  mediaDevices,
  MediaStream,
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription
} from "react-native-webrtc";

import { getNativeSocket } from "@/store/gameStore";

type RemoteTrack = { enabled: boolean; _setVolume?:(volume:number)=>void };
type Peer = {
  connection: RTCPeerConnection;
  pending: RTCIceCandidate[];
  offered: boolean;
  restartTimer?: ReturnType<typeof setTimeout>;
};

export type NativeVoiceStatus = "off" | "requesting" | "connecting" | "connected" | "muted" | "error";

export function useNativeVoice(roomId?: string, playerId?: string, allowed = false, volume = .9) {
  const options=useVoiceOptions();
  const volumeRef=useRef(volume);
  const [speaking,setSpeaking]=useState(false);
  const [status, setStatus] = useState<NativeVoiceStatus>("off");
  const [error, setError] = useState<string>();
  const [participants, setParticipants] = useState<VoiceParticipantState[]>([]);
  const [mutedRemoteIds, setMutedRemoteIds] = useState<string[]>([]);
  const streamRef = useRef<MediaStream | undefined>(undefined);
  const peersRef = useRef(new Map<string, Peer>());
  const remoteStreamsRef = useRef(new Map<string, MediaStream[]>());
  const remoteTracksRef = useRef(new Map<string, RemoteTrack[]>());
  useEffect(()=>{
    volumeRef.current=volume;
    for(const tracks of remoteTracksRef.current.values()) for(const track of tracks) track._setVolume?.(volume);
  },[volume]);
  useEffect(()=>{
    if(status!=="connected"){setSpeaking(false);return;}
    let disposed=false, busy=false,last=0;
    const timer=setInterval(async ()=>{
      const peer=peersRef.current.values().next().value;
      if(!peer || busy) return;
      busy=true;
      try {
        const stats=await peer.connection.getStats();
        if(disposed) return;
        stats.forEach((report:any)=>{
          if(report.type==="media-source" && report.audioLevel>.012+options.sensitivity*.12) last=Date.now();
        });
        setSpeaking(Date.now()-last<450);
      } catch { /* Peer disconnected. */ } finally {busy=false;}
    },220);
    return ()=>{disposed=true;clearInterval(timer);};
  },[status,options.sensitivity]);
  const mutedRemoteIdsRef = useRef(new Set<string>());
  const iceRef = useRef<VoiceIceServer[]>([]);
  const activeRef = useRef(false);
  const offerPeerRef = useRef<(remoteId: string, restart?: boolean) => Promise<void>>(async () => undefined);
  const socket = getNativeSocket();

  const setVoiceError = useCallback((message: string) => {
    setStatus("error");
    setError(message);
  }, []);

  const closePeer = useCallback((remoteId: string) => {
    const peer = peersRef.current.get(remoteId);
    if (peer?.restartTimer) clearTimeout(peer.restartTimer);
    peer?.connection.close();
    peersRef.current.delete(remoteId);
    remoteStreamsRef.current.delete(remoteId);
    remoteTracksRef.current.delete(remoteId);
  }, []);

  const closePeers = useCallback(() => {
    for (const remoteId of [...peersRef.current.keys()]) closePeer(remoteId);
  }, [closePeer]);

  const ensurePeer = useCallback((remoteId: string) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;

    const connection = new RTCPeerConnection({ iceServers: iceRef.current as never });
    const peer: Peer = { connection, pending: [], offered: false };
    peersRef.current.set(remoteId, peer);
    for (const track of streamRef.current?.getTracks() ?? []) {
      connection.addTrack(track, streamRef.current!);
    }

    (connection as any).addEventListener("icecandidate", (event: any) => {
      if (!event.candidate || !roomId || !activeRef.current) return;
      socket.emit("voice:ice-candidate", {
        roomId,
        intendedRecipientPlayerId: remoteId,
        candidate: event.candidate.toJSON()
      }, (response) => {
        if (!response.ok) setVoiceError(response.error ?? "Voice relay negotiation failed.");
      });
    });

    (connection as any).addEventListener("connectionstatechange", () => {
      const connectionState = connection.connectionState as VoiceConnectionState | "new" | "closed";
      if (["disconnected", "connecting", "connected", "failed"].includes(connectionState) && roomId) {
        socket.emit("voice:connection-state", {
          roomId,
          connectionState: connectionState as VoiceConnectionState
        }, () => undefined);
      }
      if (connectionState === "connected") {
        if (peer.restartTimer) clearTimeout(peer.restartTimer);
        peer.restartTimer = undefined;
        setError(undefined);
        const localTrack = streamRef.current?.getAudioTracks()[0];
        setStatus(localTrack?.enabled === false ? "muted" : "connected");
        return;
      }
      if ((connectionState === "disconnected" || connectionState === "failed") && activeRef.current) {
        setStatus("connecting");
        if (!playerId || playerId.localeCompare(remoteId) >= 0 || peer.restartTimer) return;
        peer.restartTimer = setTimeout(() => {
          if (!activeRef.current || peersRef.current.get(remoteId) !== peer) return;
          closePeer(remoteId);
          void offerPeerRef.current(remoteId, true);
        }, connectionState === "failed" ? 250 : 1_500);
      }
    });

    (connection as any).addEventListener("track", (event: any) => {
      const streams = (event.streams ?? []) as MediaStream[];
      const tracks = streams.flatMap((stream) => stream.getAudioTracks()) as RemoteTrack[];
      if (!tracks.length && event.track) tracks.push(event.track as RemoteTrack);
      remoteStreamsRef.current.set(remoteId, streams);
      remoteTracksRef.current.set(remoteId, tracks);
      const shouldMute = mutedRemoteIdsRef.current.has(remoteId);
      for (const track of tracks) {track.enabled = !shouldMute;track._setVolume?.(volumeRef.current);}
      setError(undefined);
      setStatus((current) => current === "muted" ? current : "connected");
    });
    return peer;
  }, [closePeer, playerId, roomId, setVoiceError, socket]);

  const offerPeer = useCallback(async (remoteId: string, restart = false) => {
    if (!roomId || !activeRef.current) return;
    const peer = ensurePeer(remoteId);
    if ((!restart && peer.offered) || peer.connection.signalingState !== "stable") return;
    peer.offered = true;
    try {
      const offer = await peer.connection.createOffer(restart ? { iceRestart: true } : undefined);
      await peer.connection.setLocalDescription(offer);
      socket.emit("voice:offer", {
        roomId,
        intendedRecipientPlayerId: remoteId,
        description: { type: "offer", sdp: offer.sdp! }
      }, (response) => {
        if (!response.ok) {
          peer.offered = false;
          setVoiceError(response.error ?? "Voice offer could not reach the other player.");
        }
      });
    } catch (cause) {
      peer.offered = false;
      setVoiceError(cause instanceof Error ? cause.message : "Voice negotiation failed.");
    }
  }, [ensurePeer, roomId, setVoiceError, socket]);
  offerPeerRef.current = offerPeer;

  const applyParticipants = useCallback((next: VoiceParticipantState[]) => {
    setParticipants(next);
    const remoteIds = new Set(next
      .filter((participant) => participant.playerId !== playerId)
      .map((participant) => participant.playerId));
    for (const remoteId of [...peersRef.current.keys()]) {
      if (!remoteIds.has(remoteId)) closePeer(remoteId);
    }
    if (!remoteIds.size) {
      setStatus(streamRef.current?.getAudioTracks()[0]?.enabled === false ? "muted" : "connected");
      return;
    }
    for (const remoteId of remoteIds) {
      if (playerId && playerId.localeCompare(remoteId) < 0) void offerPeer(remoteId);
    }
  }, [closePeer, offerPeer, playerId]);

  const joinSignaling = useCallback(() => {
    if (!allowed || !roomId || !playerId || !streamRef.current || !activeRef.current) return;
    setStatus("connecting");
    socket.emit("voice:join", { roomId }, (response) => {
      if (!activeRef.current) return;
      if (!response.ok) {
        setVoiceError(response.error ?? "Voice could not start.");
        return;
      }
      iceRef.current = response.iceServers ?? [];
      closePeers();
      applyParticipants(response.participants ?? []);
    });
  }, [allowed, applyParticipants, closePeers, playerId, roomId, setVoiceError, socket]);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (roomId && socket.connected) socket.emit("voice:leave", { roomId }, () => undefined);
    closePeers();
    remoteStreamsRef.current.clear();
    remoteTracksRef.current.clear();
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = undefined;
    mutedRemoteIdsRef.current.clear();
    setParticipants([]);
    setMutedRemoteIds([]);
    setStatus("off");
    setError(undefined);
  }, [closePeers, roomId, socket]);

  useEffect(()=>{if(!allowed) stop();},[allowed,stop]);
  useEffect(()=>()=>stop(),[options.noiseSuppression,options.echoCancellation,options.autoGainControl,options.pushToTalk,stop]);
  const start = useCallback(async () => {
    if (!allowed || !roomId || !playerId) {
      setVoiceError("Voice is unavailable at this table.");
      return;
    }
    try {
      activeRef.current = true;
      setStatus("requesting");
      setError(undefined);
      if (!streamRef.current) {
        const settings=useVoiceOptions.getState();
        const stream = await mediaDevices.getUserMedia({ audio: {
          googNoiseSuppression:String(settings.noiseSuppression),
          googEchoCancellation:String(settings.echoCancellation),
          googAutoGainControl:String(settings.autoGainControl)
        } as any, video:false });
        if(!activeRef.current){stream.getTracks().forEach(t=>t.stop());return;}
        if(settings.pushToTalk) stream.getAudioTracks().forEach(t=>t.enabled=false);
        streamRef.current=stream;
      }
      joinSignaling();
    } catch (cause) {
      activeRef.current = false;
      setVoiceError(cause instanceof Error ? cause.message : "Microphone permission was not granted.");
    }
  }, [allowed, joinSignaling, playerId, roomId, setVoiceError]);

  const toggleMute = useCallback((talk?:boolean) => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track || !roomId) return;
    track.enabled = talk ?? !track.enabled;
    const muted = !track.enabled;
    setStatus(muted ? "muted" : "connected");
    socket.emit("voice:mute-state", { roomId, isSelfMuted: muted }, (response) => {
      if (!response.ok) setVoiceError(response.error ?? "Mute state could not be updated.");
    });
  }, [roomId, setVoiceError, socket]);

  const muteParticipant = useCallback((remoteId: string) => {
    const nextMuted = !mutedRemoteIdsRef.current.has(remoteId);
    if (nextMuted) mutedRemoteIdsRef.current.add(remoteId);
    else mutedRemoteIdsRef.current.delete(remoteId);
    for (const track of remoteTracksRef.current.get(remoteId) ?? []) track.enabled = !nextMuted;
    setMutedRemoteIds([...mutedRemoteIdsRef.current]);
  }, []);

  const muteAll = useCallback(() => {
    const remoteIds = participants
      .filter((participant) => participant.playerId !== playerId)
      .map((participant) => participant.playerId);
    const shouldMute = remoteIds.some((id) => !mutedRemoteIdsRef.current.has(id));
    mutedRemoteIdsRef.current = shouldMute ? new Set(remoteIds) : new Set();
    for (const [remoteId, tracks] of remoteTracksRef.current) {
      for (const track of tracks) track.enabled = !mutedRemoteIdsRef.current.has(remoteId);
    }
    setMutedRemoteIds([...mutedRemoteIdsRef.current]);
  }, [participants, playerId]);

  useEffect(() => {
    const offer = async (payload: any) => {
      if (!activeRef.current || !streamRef.current || payload.roomId !== roomId) return;
      try {
        const peer = ensurePeer(payload.senderPlayerId);
        await peer.connection.setRemoteDescription(new RTCSessionDescription(payload.description));
        for (const candidate of peer.pending.splice(0)) await peer.connection.addIceCandidate(candidate);
        const answer = await peer.connection.createAnswer();
        await peer.connection.setLocalDescription(answer);
        socket.emit("voice:answer", {
          roomId: roomId!,
          intendedRecipientPlayerId: payload.senderPlayerId,
          description: { type: "answer", sdp: answer.sdp! }
        }, (response: BasicResponse) => {
          if (!response.ok) setVoiceError(response.error ?? "Voice answer could not reach the other player.");
        });
      } catch (cause) {
        setVoiceError(cause instanceof Error ? cause.message : "Voice answer negotiation failed.");
      }
    };
    const answer = async (payload: any) => {
      const peer = peersRef.current.get(payload.senderPlayerId);
      if (!peer || payload.roomId !== roomId) return;
      try {
        await peer.connection.setRemoteDescription(new RTCSessionDescription(payload.description));
        for (const candidate of peer.pending.splice(0)) await peer.connection.addIceCandidate(candidate);
      } catch (cause) {
        setVoiceError(cause instanceof Error ? cause.message : "Voice answer could not be applied.");
      }
    };
    const ice = async (payload: any) => {
      if (!activeRef.current || !streamRef.current || payload.roomId !== roomId) return;
      try {
        const peer = ensurePeer(payload.senderPlayerId);
        const candidate = new RTCIceCandidate(payload.candidate);
        if (!peer.connection.remoteDescription) peer.pending.push(candidate);
        else await peer.connection.addIceCandidate(candidate);
      } catch (cause) {
        setVoiceError(cause instanceof Error ? cause.message : "A voice relay candidate failed.");
      }
    };
    const participantsUpdate = (payload: any) => {
      if (activeRef.current && payload.roomId === roomId) applyParticipants(payload.participants);
    };
    const peerLeft = (payload: any) => {
      if (payload.roomId === roomId) closePeer(payload.senderPlayerId);
    };
    const serverError = (message: string) => setVoiceError(message);
    const disconnected = () => {
      if (!activeRef.current) return;
      closePeers();
      setStatus("connecting");
      setError("Voice reconnecting...");
    };
    const connected = () => {
      if (activeRef.current && streamRef.current) joinSignaling();
    };

    socket.on("voice:offer", offer);
    socket.on("voice:answer", answer);
    socket.on("voice:ice-candidate", ice);
    socket.on("voice:participants", participantsUpdate);
    socket.on("voice:peer-left", peerLeft);
    socket.on("voice:error", serverError);
    socket.on("disconnect", disconnected);
    socket.on("connect", connected);
    return () => {
      socket.off("voice:offer", offer);
      socket.off("voice:answer", answer);
      socket.off("voice:ice-candidate", ice);
      socket.off("voice:participants", participantsUpdate);
      socket.off("voice:peer-left", peerLeft);
      socket.off("voice:error", serverError);
      socket.off("disconnect", disconnected);
      socket.off("connect", connected);
      stop();
    };
  }, [applyParticipants, closePeer, closePeers, ensurePeer, joinSignaling, roomId, setVoiceError, socket, stop]);

  return {
    speaking, status,
    error,
    participants,
    mutedRemoteIds,
    start,
    stop,
    toggleMute,
    muteParticipant,
    muteAll
  };
}
