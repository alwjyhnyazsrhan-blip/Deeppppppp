export interface ShipState {
  id: string;
  name: string;
  status: 'docked' | 'fishing';
  left: string;
  top: string;
  scaleX: number;
  moving: boolean;
  exists: boolean;
  crewPower: number;
  hasNetUpgrade: boolean;
  hasEngineUpgrade: boolean;
  level?: number;
  hook?: number;
  cargo?: number;
  heart?: number;
  maxHeart?: number;
  durationStr?: string;
  power?: number;
  armor?: number;
  fishTypes?: string[];
  imgEmoji?: string;
  speedLevel?: number;
  capacityLevel?: number;
  defenseLevel?: number;
  transitionDuration?: string;
  assignedCrew?: string[];
  crewExpirations?: Record<string, number>;
  autoFishingPaused?: boolean;
  expectedFish?: string;
  lastMoveTime?: number;
  progress?: number;
  fishingStartTime?: number;
  fishingEndTime?: number;
  fishingDurationMs?: number;
  upgradeFailStreak?: number;
  energySyncedToCargo?: boolean;
  isStealing?: boolean;
  stealStartTime?: number;
  stealEndTime?: number;
  stealDurationMs?: number;
  stealTargetUid?: string;
  stealTargetName?: string;
  stealRewardAmount?: number;
  stealCreditedAmount?: number;
  stealFishName?: string;
  stealFishShipLevel?: number;
  stealTargetShipId?: string;
  stealTargetPos?: { l: string; t: string };
  stealRaidId?: string;
  isCargoShip?: boolean;
  customImage?: string;
}

export interface ShipTowerUpgradeState {
  targetLevel: number;
  startTime: number;
  endTime: number;
  durationMs: number;
}

export type FishStorageUpgradeState = ShipTowerUpgradeState;

export interface ChatMessage {
  id: string;
  sender: string;
  senderId?: string;
  avatar: string;
  text: string;
  time: string;
  userId?: string;
  createdAt?: string;
  isMe?: boolean;
  channel?: 'general' | 'private' | 'tribe' | 'friends' | 'broadcast';
  recipientId?: string;
  recipientName?: string;
  dmChannel?: string;
  status?: 'pending' | 'sent' | 'failed';
  errorMsg?: string;
}

export interface FriendRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt?: string;
}

export interface HarborEvent {
  id: string;
  attackerId: string;
  attackerName: string;
  attackerAvatar?: string;
  defenderId: string;
  type: string;
  payload: Record<string, any>;
  status: 'PENDING' | 'PROCESSED';
  createdAt?: string;
}

export interface Tribe {
  name: string;
  members: number;
  power: number;
  rank: number;
  joined: boolean;
  level: number;
  donations: number;
}

export interface CrewMember {
  id: string;
  name: string;
  role: string;
  power: number;
  cost: number;
  avatar: string;
  image?: string;
  hired: boolean;
  shipId?: string;
}

export interface Quest {
  id: string;
  title: string;
  target: string;
  progress: number;
  max: number;
  rewardGold: number;
  rewardGems: number;
  completed: boolean;
  claimed: boolean;
}

export interface BattleReport {
  id: string;
  opponentName: string;
  opponentAvatar: string;
  isVictory: boolean;
  goldChange: number;
  gemsChange: number;
  expGained: number;
  time: string;
  log: string[];
}

export interface TribeJoinRequest {
  id: string;
  tribeId: string;
  tribeName: string;
  tribeEmblem?: string;
  leaderId: string;
  leaderName?: string;
  applicantId: string;
  applicantName: string;
  applicantAvatar?: string;
  applicantLevel?: number;
  applicantPower?: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt?: string;
}

export interface TribeInvitation {
  id: string;
  tribeId: string;
  tribeName: string;
  tribeEmblem?: string;
  tribeLevel?: number;
  leaderId: string;
  leaderName?: string;
  inviterId: string;
  inviterName: string;
  inviterAvatar?: string;
  recipientId: string;
  recipientName?: string;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt?: string;
}

export type NotificationEventType = 'ATTACK' | 'SUPPORT' | 'MILESTONE' | 'TRIBE_INVITE';

export interface GlobalNotification {
  id?: string;
  type: NotificationEventType;
  title: string;
  message: string;
  icon?: string;
  authorId?: string;
  senderId?: string;
  authorName?: string;
  senderName?: string;
  targetId?: string;
  targetName?: string;
  details?: string;
  tribeInviteId?: string;
  createdAt: string;
}
