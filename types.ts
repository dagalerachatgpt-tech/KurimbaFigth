
export enum PlayerAction {
  IDLE = 'IDLE',
  WALK = 'WALK',
  ATTACK = 'ATTACK',
  BLOCK = 'BLOCK',
  HIT = 'HIT',
  WIN = 'WIN',
  DEAD = 'DEAD',
  SPIN = 'SPIN',   // Physical special
  MAGIC = 'MAGIC', // Projectile
  SMOKE = 'SMOKE', // Stun/Effect
  INTRO = 'INTRO'  // Cinematic entrance
}

export enum GameScreen {
  MENU = 'MENU',
  SELECT = 'SELECT',
  INSTRUCTIONS = 'INSTRUCTIONS',
  GAME = 'GAME',
  GAMEOVER = 'GAMEOVER'
}

export type CharacterType = 'MAE' | 'FILHA' | 'PAI' | 'FILHO';

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  ownerId: 'player1' | 'player2';
  active: boolean;
  type: 'TRIDENT' | 'SMOKE';
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number;
  action: PlayerAction;
  facingRight: boolean;
  velocity: { x: number; y: number };
  isAttacking: boolean;
  hasHit: boolean;
  cooldown: number;
  assistCooldown: number;
  invincibleTimer: number;
  name: string;
  characterType: CharacterType;
  phrase?: string;
  showPhraseTimer?: number;
}

export interface StrikerState {
  active: boolean;
  x: number;
  y: number;
  facingRight: boolean;
  ownerId: 'player1' | 'player2';
  frame: number;
}

export interface GameState {
  screen: GameScreen;
  player1: PlayerState;
  player2: PlayerState;
  striker: StrikerState;
  projectiles: Projectile[];
  winner: 'player1' | 'player2' | null;
  timeLeft: number;
  isPlaying: boolean;
  isPaused: boolean;
  introTimer: number;
  startDelay: number;
  smokeEffectTimer: number;
}

export interface HitBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
