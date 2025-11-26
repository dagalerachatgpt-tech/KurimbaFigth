
import { PlayerState, PlayerAction, StrikerState, CharacterType } from './types';

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 450;
export const GROUND_Y = 380; 
export const GRAVITY = 0.8;
export const JUMP_FORCE = -17;
export const MOVE_SPEED = 10;

// Balancing
export const MAX_HEALTH = 300; 
export const ATTACK_COOLDOWN = 10; 
export const SPECIAL_COOLDOWN = 60; 
export const SMOKE_COOLDOWN = 180; 
export const ATTACK_DAMAGE = 25; 
export const SPIN_DAMAGE = 20; 
export const MAGIC_DAMAGE = 15; 
export const HIT_STUN = 15; 
export const INVINCIBILITY_FRAMES = 45; 
export const ASSIST_COOLDOWN = 150; 
export const ASSIST_DAMAGE = 50; 

// Hitbox Config
export const ATTACK_RANGE = 120; 
export const ATTACK_HEIGHT = 80;

// AI Balancing
export const AI_ATTACK_CHANCE = 0.02; 
export const AI_SPIN_CHANCE = 0.01; 

// --- PHRASES (AUDIO TEXT) ---

export const PHRASES_MAE = [
  "ME RESPEITA!",
  "SOU SUA MÃE!",
  "CALA A BOCA!",
  "OLHA O CHINELO!",
  "VAGABUNDA!",
  "NÃO FALA ASSIM!",
  "EU TE CRIEI!",
  "ABUSADA!"
];

export const PHRASES_FILHA = [
  "ME SOLTA!",
  "SAI DAQUI!",
  "INSUPORTÁVEL!",
  "NÃO ENCOSTA!",
  "QUE SACO!",
  "PAI, OLHA ELA!",
  "ME DEIXA!",
  "LOUCA!"
];

export const PHRASES_PAI = [
  "PAREM COM ISSO!",
  "ACABOU A PALHAÇADA!",
  "VOU DESLIGAR A NET!",
  "CAROL, VEM CÁ!",
  "FERNANDA, PARA!",
  "QUE VERGONHA!",
  "SILÊNCIO!",
  "TÔ CANSADO!"
];

export const PHRASES_FILHO = [
  "EITA!",
  "BRIGA! BRIGA!",
  "MÃE, TÔ COM FOME!",
  "VOU GRAVAR!",
  "WORLDSTAR!",
  "IIIIIH!",
  "TOMA ESSA!",
  "VAI DAR RUIM!"
];

// --- CHARACTER STATS ---

const BASE_MAE = {
  width: 90,
  height: 160,
  name: 'Fernanda (Mãe)',
  characterType: 'MAE' as CharacterType
};

const BASE_FILHA = {
  width: 80,
  height: 155,
  name: 'Carol (Filha)',
  characterType: 'FILHA' as CharacterType
};

const BASE_PAI = {
  width: 100,
  height: 165,
  name: 'Thiago (Pai)',
  characterType: 'PAI' as CharacterType
};

const BASE_FILHO = {
  width: 70,
  height: 130, // Smaller hitbox
  name: 'Filho',
  characterType: 'FILHO' as CharacterType
};

export const createPlayer = (type: CharacterType, isPlayer1: boolean): PlayerState => {
  let base;
  switch (type) {
    case 'MAE': base = BASE_MAE; break;
    case 'FILHA': base = BASE_FILHA; break;
    case 'PAI': base = BASE_PAI; break;
    case 'FILHO': base = BASE_FILHO; break;
    default: base = BASE_MAE;
  }

  const x = isPlayer1 ? -150 : GAME_WIDTH + 150;
  
  return {
    x,
    y: GROUND_Y - base.height,
    z: 10,
    width: base.width,
    height: base.height,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    action: PlayerAction.INTRO,
    facingRight: isPlayer1,
    velocity: { x: 0, y: 0 },
    isAttacking: false,
    hasHit: false,
    cooldown: 0,
    assistCooldown: 0,
    invincibleTimer: 0,
    name: base.name,
    characterType: base.characterType
  };
};

export const INITIAL_STRIKER: StrikerState = {
  active: false,
  x: -100,
  y: GROUND_Y,
  facingRight: true,
  ownerId: 'player1',
  frame: 0
};
