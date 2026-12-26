import { SyncEnvelope, SyncEventType, UserProfile } from '../types/game';

type EventListener = (envelope: SyncEnvelope) => void;
type PresenceListener = (players: UserProfile[]) => void;
type ModeListener = (mode: RealtimeMode) => void;

export type RealtimeMode = 'supabase_realtime' | 'local_broadcast';

const PRESENCE_STORAGE_PREFIX = 'dupla_diaria_presence_v1';
const PRESENCE_TTL_MS = 25000;
const MAX_SEEN_IDS = 500;

class RealtimeClient {
  private roomCode = 'SALA-HOJE';
  private dateKey = '';
  private channelName = '';
  private currentProfile: UserProfile | null = null;
  private channel: BroadcastChannel | null = null;
  private socket: WebSocket | null = null;
  private heartbeatTimer: number | null = null;
  private socketHeartbeatTimer: number | null = null;
  private eventListeners = new Set<EventListener>();
  private presenceListeners = new Set<PresenceListener>();
  private modeListeners = new Set<ModeListener>();
  private playersMap = new Map<string, UserProfile>();
  private seenMessageIds = new Set<string>();
  private mode: RealtimeMode = 'local_broadcast';

  connect(roomCode: string, dateKey: string, profile: UserProfile): void {
    this.disconnect();
    this.roomCode = roomCode.trim().toUpperCase() || 'SALA-HOJE';
    this.dateKey = dateKey;
    this.channelName = `dupla_diaria_${this.roomCode}_${this.dateKey}`;
    this.currentProfile = {
      ...profile,
      online: true,
      lastSeenAt: new Date().toISOString(),
    };

    this.loadStoredPresence();
    this.playersMap.set(profile.uid, this.currentProfile);
    this.persistPresence();

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(this.channelName);
      this.channel.onmessage = (event: MessageEvent<SyncEnvelope>) => {
        this.handleIncomingEnvelope(event.data);
      };
    }

    this.tryConnectSupabaseRealtime(this.channelName);
    this.emit('PLAYER_JOINED', { profile: this.currentProfile });
    this.notifyPresence();

    this.heartbeatTimer = window.setInterval(() => {
      if (!this.currentProfile) return;
      this.currentProfile = {
        ...this.currentProfile,
        online: true,
        lastSeenAt: new Date().toISOString(),
      };
      this.playersMap.set(this.currentProfile.uid, this.currentProfile);
      this.pruneStalePlayers();
      this.persistPresence();
      this.emit('PLAYER_PRESENCE_PING', { profile: this.currentProfile });
      this.notifyPresence();
    }, 5000);
  }

  disconnect(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.socketHeartbeatTimer !== null) {
      window.clearInterval(this.socketHeartbeatTimer);
      this.socketHeartbeatTimer = null;
    }
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.setMode('local_broadcast');
  }

  getConnectionMode(): RealtimeMode {
    return this.mode;
  }

  getOnlinePlayers(): UserProfile[] {
    this.pruneStalePlayers();
    return Array.from(this.playersMap.values()).sort((a, b) =>
      a.nickname.localeCompare(b.nickname)
    );
  }

  updateProfile(profile: UserProfile): void {
    this.currentProfile = {
      ...profile,
      online: true,
      lastSeenAt: new Date().toISOString(),
    };
    this.playersMap.set(profile.uid, this.currentProfile);
    this.persistPresence();
    this.emit('PLAYER_PRESENCE_PING', { profile: this.currentProfile });
    this.notifyPresence();
  }

  addDemoBot(): UserProfile {
    const existingBots = Array.from(this.playersMap.values()).filter((p) => p.isBot);
    const botIndex = existingBots.length + 1;
    const botUid = `bot_${Date.now().toString(36)}_${botIndex}`;
    const pairSample = this.currentProfile?.pairCode ?? null;
    const avatarPool: UserProfile['avatarId'][] = [
      'avatar_02',
      'avatar_05',
      'avatar_03',
      'avatar_07',
      'avatar_06',
    ];
    const botNames = ['Par Demo', 'Convidado 2', 'Convidado 3', 'Convidado 4'];
    const botProfile: UserProfile = {
      uid: botUid,
      nickname: botNames[botIndex - 1] ?? `Convidado ${botIndex}`,
      avatarId: avatarPool[(botIndex - 1) % avatarPool.length],
      pairCode: botIndex === 1 ? pairSample : null,
      online: true,
      lastSeenAt: new Date().toISOString(),
      isBot: true,
    };
    this.playersMap.set(botUid, botProfile);
    this.persistPresence();
    this.emit('PLAYER_JOINED', { profile: botProfile });
    this.notifyPresence();
    return botProfile;
  }

  removeDemoBots(): void {
    for (const [uid, player] of this.playersMap.entries()) {
      if (player.isBot) {
        this.playersMap.delete(uid);
      }
    }
    this.persistPresence();
    this.notifyPresence();
  }

  emit<T>(type: SyncEventType, payload: T): SyncEnvelope<T> {
    const envelope: SyncEnvelope<T> = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      type,
      roomCode: this.roomCode,
      dateKey: this.dateKey,
      senderUid: this.currentProfile?.uid ?? 'anonymous',
      timestamp: new Date().toISOString(),
      payload,
    };

    this.markSeen(envelope.id);
    if (this.channel) {
      this.channel.postMessage(envelope);
    }
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(
        JSON.stringify({
          topic: `realtime:${this.channelName}`,
          event: 'broadcast',
          payload: { type: 'broadcast', event: 'sync', payload: envelope },
          ref: envelope.id,
        })
      );
    }

    return envelope;
  }

  onEvent(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  onPresenceChange(listener: PresenceListener): () => void {
    this.presenceListeners.add(listener);
    listener(this.getOnlinePlayers());
    return () => {
      this.presenceListeners.delete(listener);
    };
  }

  onModeChange(listener: ModeListener): () => void {
    this.modeListeners.add(listener);
    listener(this.mode);
    return () => {
      this.modeListeners.delete(listener);
    };
  }

  private setMode(nextMode: RealtimeMode): void {
    if (this.mode === nextMode) return;
    this.mode = nextMode;
    this.modeListeners.forEach((listener) => listener(nextMode));
  }

  private markSeen(id: string): void {
    if (this.seenMessageIds.size >= MAX_SEEN_IDS) {
      const first = this.seenMessageIds.values().next().value;
      if (first) this.seenMessageIds.delete(first);
    }
    this.seenMessageIds.add(id);
  }

  private handleIncomingEnvelope(envelope: SyncEnvelope): void {
    if (!envelope || !envelope.id || this.seenMessageIds.has(envelope.id)) {
      return;
    }
    this.markSeen(envelope.id);

    if (
      envelope.type === 'PLAYER_JOINED' ||
      envelope.type === 'PLAYER_PRESENCE_PING'
    ) {
      const payload = envelope.payload as { profile?: UserProfile } | undefined;
      if (payload?.profile) {
        this.playersMap.set(payload.profile.uid, {
          ...payload.profile,
          online: true,
          lastSeenAt: envelope.timestamp,
        });
        this.persistPresence();
        this.notifyPresence();
      }
    }

    this.eventListeners.forEach((listener) => listener(envelope));
  }

  private tryConnectSupabaseRealtime(channelName: string): void {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      this.setMode('local_broadcast');
      return;
    }

    try {
      const wsBase = supabaseUrl.replace(/^http/, 'ws').replace(/\/$/, '');
      const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(
        supabaseAnonKey
      )}&vsn=1.0.0`;
      const socket = new WebSocket(wsUrl);
      this.socket = socket;

      socket.onopen = () => {
        this.setMode('supabase_realtime');
        socket.send(
          JSON.stringify({
            topic: `realtime:${channelName}`,
            event: 'phx_join',
            payload: { config: { broadcast: { self: false, ack: false } } },
            ref: 'join_1',
          })
        );

        if (this.currentProfile) {
          this.emit('PLAYER_JOINED', { profile: this.currentProfile });
        }

        this.socketHeartbeatTimer = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: `hb_${Date.now()}`,
              })
            );
          }
        }, 30000);
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.event === 'broadcast' && msg?.payload?.payload) {
            this.handleIncomingEnvelope(msg.payload.payload as SyncEnvelope);
          }
        } catch {
          // Ignore malformed realtime frames
        }
      };

      socket.onerror = () => {
        this.setMode('local_broadcast');
      };

      socket.onclose = () => {
        if (this.socketHeartbeatTimer !== null) {
          window.clearInterval(this.socketHeartbeatTimer);
          this.socketHeartbeatTimer = null;
        }
        this.setMode('local_broadcast');
      };
    } catch {
      this.setMode('local_broadcast');
    }
  }

  private getPresenceKey(): string {
    return `${PRESENCE_STORAGE_PREFIX}:${this.roomCode}:${this.dateKey}`;
  }

  private loadStoredPresence(): void {
    this.playersMap.clear();
    try {
      const raw = localStorage.getItem(this.getPresenceKey());
      if (!raw) return;
      const list = JSON.parse(raw) as UserProfile[];
      list.forEach((player) => {
        this.playersMap.set(player.uid, player);
      });
      this.pruneStalePlayers();
    } catch {
      // Ignore storage read failures
    }
  }

  private persistPresence(): void {
    try {
      localStorage.setItem(
        this.getPresenceKey(),
        JSON.stringify(Array.from(this.playersMap.values()))
      );
    } catch {
      // Ignore storage quota failures
    }
  }

  private pruneStalePlayers(): void {
    const now = Date.now();
    for (const [uid, player] of this.playersMap.entries()) {
      if (player.isBot) continue;
      if (this.currentProfile && uid === this.currentProfile.uid) continue;
      const last = new Date(player.lastSeenAt).getTime();
      if (Number.isNaN(last) || now - last > PRESENCE_TTL_MS) {
        this.playersMap.delete(uid);
      }
    }
  }

  private notifyPresence(): void {
    const list = this.getOnlinePlayers();
    this.presenceListeners.forEach((listener) => listener(list));
  }
}

export const realtimeClient = new RealtimeClient();
