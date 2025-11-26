
import React, { useEffect, useRef, useState } from 'react';
import { GameState, PlayerAction, PlayerState, HitBox, Projectile, GameScreen, CharacterType } from './types';
import { 
  GAME_WIDTH, GAME_HEIGHT, GROUND_Y, GRAVITY, 
  JUMP_FORCE, MOVE_SPEED, ATTACK_COOLDOWN, SPECIAL_COOLDOWN, ATTACK_DAMAGE, 
  createPlayer, INITIAL_STRIKER, HIT_STUN, 
  ASSIST_COOLDOWN, ASSIST_DAMAGE,
  SPIN_DAMAGE, MAGIC_DAMAGE, AI_ATTACK_CHANCE, AI_SPIN_CHANCE, INVINCIBILITY_FRAMES,
  ATTACK_RANGE, SMOKE_COOLDOWN
} from './constants';
import Fighter from './components/Fighter';
import HealthBar from './components/HealthBar';
import Striker from './components/Striker';
import { generateAnnouncerCommentary } from './services/geminiService';
import { playSpinSound, playBlockSound, playHitSound, playJumpSound, playSpeech } from './services/soundService';

export default function App() {
  const [scale, setScale] = useState(1);
  const [selectedChar, setSelectedChar] = useState<CharacterType>('MAE');
  const [gameState, setGameState] = useState<GameState>({
    screen: GameScreen.MENU,
    player1: createPlayer('MAE', true),
    player2: createPlayer('FILHA', false),
    striker: { ...INITIAL_STRIKER },
    projectiles: [],
    winner: null,
    timeLeft: 99,
    isPlaying: false,
    isPaused: false,
    introTimer: 0,
    startDelay: 0,
    smokeEffectTimer: 0
  });

  const [announcement, setAnnouncement] = useState<string>("");
  const [keysPressed, setKeysPressed] = useState<Set<string>>(new Set());
  
  const joystickRef = useRef<{ active: boolean, startX: number, startY: number, currentX: number, currentY: number }>({
    active: false, startX: 0, startY: 0, currentX: 0, currentY: 0
  });
  
  const stateRef = useRef<GameState>(gameState);
  const requestRef = useRef<number>();
  const timerIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const projectileIdRef = useRef(0);

  // --- RESIZE HANDLER FOR SCALING ---
  useEffect(() => {
    const handleResize = () => {
      const scaleX = window.innerWidth / GAME_WIDTH;
      const scaleY = window.innerHeight / GAME_HEIGHT;
      const finalScale = Math.min(scaleX, scaleY); 
      setScale(finalScale);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const checkCollision = (rect1: HitBox, rect2: HitBox) => {
    return (
      rect1.x < rect2.x + rect2.width &&
      rect1.x + rect1.width > rect2.x &&
      rect1.y < rect2.y + rect2.height &&
      rect1.y + rect1.height > rect2.y
    );
  };

  const callAssist = (state: GameState, owner: 'player1' | 'player2') => {
    if (state.striker.active) return;
    
    const caller = owner === 'player1' ? state.player1 : state.player2;
    if (caller.assistCooldown > 0) return;

    caller.assistCooldown = ASSIST_COOLDOWN;
    state.striker.active = true;
    state.striker.ownerId = owner;
    state.striker.facingRight = caller.facingRight;
    state.striker.x = caller.facingRight ? -150 : GAME_WIDTH + 150;
    state.striker.y = GROUND_Y - 50;
  };

  const spawnProjectile = (state: GameState, owner: PlayerState, ownerId: 'player1' | 'player2') => {
      const p: Projectile = {
          id: projectileIdRef.current++,
          x: owner.facingRight ? owner.x + owner.width : owner.x,
          y: owner.y + 40,
          vx: owner.facingRight ? 12 : -12,
          vy: 0,
          width: 40,
          height: 10,
          ownerId: ownerId,
          active: true,
          type: 'TRIDENT'
      };
      state.projectiles.push(p);
  };

  const activateSmoke = (state: GameState, owner: PlayerState) => {
    owner.action = PlayerAction.SMOKE;
    owner.isAttacking = true;
    owner.hasHit = false;
    owner.cooldown = SMOKE_COOLDOWN;
    state.smokeEffectTimer = 180; // 3 seconds of smoke
    playSpinSound(); // Reuse sound or add new
  };

  const processPlayerInput = (
    player: PlayerState, 
    inputs: { left: boolean, right: boolean, up: boolean, down: boolean, attack: boolean, special: boolean },
    state: GameState
  ) => {
    if (player.action === PlayerAction.HIT || player.action === PlayerAction.DEAD || player.action === PlayerAction.WIN || player.action === PlayerAction.INTRO || player.action === PlayerAction.SMOKE) return;

    // --- MOVEMENT ---
    const canMove = player.action !== PlayerAction.SPIN && player.action !== PlayerAction.MAGIC;
    
    player.velocity.x = 0; 

    if (canMove) {
        if (inputs.down && player.y + player.height >= GROUND_Y - 5) {
            player.action = PlayerAction.BLOCK;
            return;
        } else if (player.action === PlayerAction.BLOCK) {
            player.action = PlayerAction.IDLE;
        }

        if (inputs.left) {
            player.velocity.x = -MOVE_SPEED;
            player.facingRight = false;
            if(player.action !== PlayerAction.ATTACK) player.action = PlayerAction.WALK;
        } else if (inputs.right) {
            player.velocity.x = MOVE_SPEED;
            player.facingRight = true;
            if(player.action !== PlayerAction.ATTACK) player.action = PlayerAction.WALK;
        } else {
            if(player.action !== PlayerAction.ATTACK) player.action = PlayerAction.IDLE;
        }

        if (inputs.up && player.y + player.height >= GROUND_Y - 20) {
            player.velocity.y = JUMP_FORCE;
            playJumpSound();
        }
    }

    // --- ACTIONS ---
    if (inputs.special && player.cooldown <= 0) {
        // Filha and Filho use Magic/Smoke, Mae and Pai use Physical Spin
        if (player.characterType === 'FILHA' || player.characterType === 'FILHO') {
            const roll = Math.random();
            if (roll < 0.5) activateSmoke(state, player);
            else {
              player.action = PlayerAction.MAGIC;
              player.isAttacking = true;
              player.hasHit = false;
              player.cooldown = SPECIAL_COOLDOWN;
              spawnProjectile(state, player, 'player1'); // Assume controlled by p1
            }
        } else {
            player.action = PlayerAction.SPIN;
            player.isAttacking = true;
            player.hasHit = false;
            player.cooldown = SPECIAL_COOLDOWN;
            player.velocity.x = player.facingRight ? 10 : -10; 
            playSpinSound();
        }
    } else if (inputs.attack && player.cooldown <= 0 && player.action !== PlayerAction.SPIN) {
      // Attack (Basic)
      player.action = PlayerAction.ATTACK;
      player.isAttacking = true;
      player.hasHit = false;
      player.cooldown = ATTACK_COOLDOWN;
      // Sliding attack - preserves momentum for easier hits
      if (inputs.right) player.velocity.x = 6;
      else if (inputs.left) player.velocity.x = -6;
      else player.velocity.x = player.facingRight ? 6 : -6;
      
      playHitSound(false); 
    }
  };

  const handleCombatLogic = (attacker: PlayerState, defender: PlayerState) => {
      if (!attacker.isAttacking && attacker.action !== PlayerAction.SPIN) return;
      if (attacker.hasHit) return; 
      if (defender.invincibleTimer > 0) return; 
      if (attacker.action === PlayerAction.SMOKE) return; // Smoke doesn't hit directly, just FX

      const isSpin = attacker.action === PlayerAction.SPIN;
      const range = isSpin ? 160 : ATTACK_RANGE; 
      const damage = isSpin ? SPIN_DAMAGE : ATTACK_DAMAGE;

      // Generous Hitbox calculations
      const attackBox: HitBox = {
          x: attacker.facingRight ? attacker.x + 20 : attacker.x - range + attacker.width - 20,
          y: attacker.y - 20,
          width: range,
          height: 140 
      };

      const defenderBox: HitBox = {
          x: defender.x,
          y: defender.y,
          width: defender.width,
          height: defender.height
      };

      if (checkCollision(attackBox, defenderBox)) {
          attacker.hasHit = true; 

          if (defender.action === PlayerAction.BLOCK) {
              defender.health -= Math.floor(damage * 0.1); 
              defender.velocity.x = attacker.facingRight ? 15 : -15; 
              playBlockSound();
          } else {
              defender.health -= damage;
              defender.action = PlayerAction.HIT;
              defender.cooldown = HIT_STUN;
              defender.invincibleTimer = INVINCIBILITY_FRAMES; 
              defender.velocity.x = attacker.facingRight ? 10 : -10; // Knockback
              defender.velocity.y = -5; 
              playHitSound(true);
          }
      }
  };

  const updateInputs = (state: GameState, keys: Set<string>) => {
    if (!state.isPlaying || state.isPaused || state.introTimer > 0 || state.startDelay > 0) return;

    let joyLeft = false;
    let joyRight = false;
    let joyUp = false;

    if (joystickRef.current.active) {
        const diffX = joystickRef.current.currentX - joystickRef.current.startX;
        const diffY = joystickRef.current.currentY - joystickRef.current.startY;
        
        if (diffX < -30) joyLeft = true;
        if (diffX > 30) joyRight = true;
        if (diffY < -40) joyUp = true;
    }

    const p1Inputs = {
        left: keys.has('a') || keys.has('ArrowLeft') || joyLeft,
        right: keys.has('d') || keys.has('ArrowRight') || joyRight,
        up: keys.has('w') || keys.has('ArrowUp') || joyUp, 
        down: keys.has('s') || keys.has('ArrowDown'), 
        attack: keys.has(' ') || keys.has('f') || keys.has('z'),
        special: keys.has('r') || keys.has('x')
    };

    processPlayerInput(state.player1, p1Inputs, state);
    
    if (keys.has('e') || keys.has('c')) callAssist(state, 'player1');

    handleCombatLogic(state.player1, state.player2);
  };

  const updateStriker = (state: GameState) => {
    if (state.isPaused) return;
    const s = state.striker;
    if (!s.active) return;

    const speed = 20; 
    s.x += s.facingRight ? speed : -speed;

    const enemy = s.ownerId === 'player1' ? state.player2 : state.player1;
    if(enemy.invincibleTimer > 0) return;

    const strikerBox = { x: s.x, y: s.y, width: 80, height: 80 };
    const enemyBox = { x: enemy.x, y: enemy.y, width: enemy.width, height: enemy.height };

    if (checkCollision(strikerBox, enemyBox) && enemy.action !== PlayerAction.HIT && enemy.action !== PlayerAction.DEAD) {
        enemy.health -= ASSIST_DAMAGE;
        enemy.action = PlayerAction.HIT;
        enemy.cooldown = HIT_STUN + 20; 
        enemy.invincibleTimer = INVINCIBILITY_FRAMES;
        enemy.velocity.x = s.facingRight ? 20 : -20; 
        enemy.velocity.y = -10;
        playHitSound(true);
    }

    if (s.x > GAME_WIDTH + 250 || s.x < -250) {
        s.active = false;
    }
  };

  const updateProjectiles = (state: GameState) => {
    if (state.isPaused) return;
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        p.x += p.vx;
        
        const enemy = p.ownerId === 'player1' ? state.player2 : state.player1;
        const pBox = { x: p.x, y: p.y, width: p.width, height: p.height };
        const eBox = { x: enemy.x, y: enemy.y, width: enemy.width, height: enemy.height };

        if (checkCollision(pBox, eBox) && enemy.action !== PlayerAction.HIT && enemy.action !== PlayerAction.DEAD && enemy.invincibleTimer <= 0) {
             if(enemy.action === PlayerAction.BLOCK) {
                 enemy.health -= Math.floor(MAGIC_DAMAGE * 0.1);
                 playBlockSound();
             } else {
                 enemy.health -= MAGIC_DAMAGE;
                 enemy.action = PlayerAction.HIT;
                 enemy.cooldown = HIT_STUN;
                 enemy.invincibleTimer = INVINCIBILITY_FRAMES;
                 playHitSound(false);
             }
             p.active = false;
        }

        if (p.x < -100 || p.x > GAME_WIDTH + 100) {
            p.active = false;
        }

        if (!p.active) {
            state.projectiles.splice(i, 1);
        }
    }
  };

  const updateAI = (state: GameState) => {
    if (state.isPaused || state.introTimer > 0 || state.startDelay > 0) return;

    const p2 = state.player2;
    const p1 = state.player1;

    if (!state.isPlaying || p2.action === PlayerAction.HIT || p2.action === PlayerAction.DEAD || p2.action === PlayerAction.WIN) return;

    const dist = p1.x - p2.x;
    const absDist = Math.abs(dist);
    const attackRange = 130; 

    if (p2.cooldown > 0) p2.cooldown--;
    if (p2.assistCooldown > 0) p2.assistCooldown--;
    if (p2.invincibleTimer > 0) p2.invincibleTimer--;
    if (p2.showPhraseTimer && p2.showPhraseTimer > 0) p2.showPhraseTimer--;

    if ((p2.action === PlayerAction.ATTACK || p2.action === PlayerAction.SPIN || p2.action === PlayerAction.MAGIC || p2.action === PlayerAction.SMOKE) && p2.cooldown > 0) return;

    // AI Friction
    if (p2.action !== PlayerAction.ATTACK) p2.velocity.x = 0;

    if (absDist > attackRange) {
        // Long Range Logic
        if (absDist > 300 && Math.random() < (AI_ATTACK_CHANCE / 2) && p2.cooldown <= 0) {
            // Filha/Filho use magic at range, others walk
            if (p2.characterType === 'FILHA' || p2.characterType === 'FILHO') {
                const roll = Math.random();
                if (roll < 0.5) {
                    p2.action = PlayerAction.MAGIC;
                    p2.isAttacking = true;
                    p2.hasHit = false;
                    p2.cooldown = ATTACK_COOLDOWN + 30;
                    p2.facingRight = dist > 0;
                    spawnProjectile(state, p2, 'player2');
                    playHitSound(false);
                } else {
                     activateSmoke(state, p2);
                }
            } else {
                p2.velocity.x = dist > 0 ? MOVE_SPEED : -MOVE_SPEED;
                p2.facingRight = dist > 0;
                p2.action = PlayerAction.WALK;
            }
        } else {
            p2.velocity.x = dist > 0 ? MOVE_SPEED * 0.7 : -MOVE_SPEED * 0.7; 
            p2.facingRight = dist > 0;
            p2.action = PlayerAction.WALK;
        }
    } else {
        // Close Range Logic
        p2.facingRight = dist > 0;
        
        if(p1.invincibleTimer > 0) {
             p2.velocity.x = dist > 0 ? -MOVE_SPEED : MOVE_SPEED; 
             p2.action = PlayerAction.WALK;
             return;
        }

        if (p2.cooldown <= 0) {
            const roll = Math.random();
            if (roll < AI_ATTACK_CHANCE) {
                p2.action = PlayerAction.ATTACK;
                p2.isAttacking = true;
                p2.hasHit = false;
                p2.cooldown = ATTACK_COOLDOWN + 10;
                p2.velocity.x = p2.facingRight ? 5 : -5;
            } else if (roll < (AI_ATTACK_CHANCE + AI_SPIN_CHANCE)) {
                if (p2.characterType === 'MAE' || p2.characterType === 'PAI') {
                    p2.action = PlayerAction.SPIN;
                    p2.isAttacking = true;
                    p2.hasHit = false;
                    p2.cooldown = SPECIAL_COOLDOWN; 
                    playSpinSound();
                } else {
                    activateSmoke(state, p2);
                }
            } else {
                p2.action = PlayerAction.IDLE;
            }
            handleCombatLogic(p2, p1);
        } else {
             p2.action = PlayerAction.IDLE;
        }
    }
  };

  const updatePhysics = (p: PlayerState) => {
    if (stateRef.current.isPaused) return;

    p.velocity.y += GRAVITY;
    p.y += p.velocity.y;
    p.x += p.velocity.x;

    // --- STRICT BOUNDARY ---
    if (p.x < 0) {
        p.x = 0;
        if (p.action === PlayerAction.HIT) p.velocity.x = 0; 
    }
    if (p.x + p.width > GAME_WIDTH) {
        p.x = GAME_WIDTH - p.width;
        if (p.action === PlayerAction.HIT) p.velocity.x = 0;
    }

    if (p.y + p.height >= GROUND_Y) {
      p.y = GROUND_Y - p.height;
      p.velocity.y = 0;
    }

    if (p.cooldown > 0) {
        p.cooldown--;
        if ((p.action === PlayerAction.ATTACK || p.action === PlayerAction.SPIN || p.action === PlayerAction.MAGIC || p.action === PlayerAction.SMOKE) && p.cooldown <= 0) {
            p.action = PlayerAction.IDLE;
            p.isAttacking = false;
            p.velocity.x = 0;
        }
        if (p.action === PlayerAction.HIT && p.cooldown <= 0) {
            p.action = PlayerAction.IDLE;
        }
    }
    
    if (p.assistCooldown > 0) p.assistCooldown--;
    if (p.invincibleTimer > 0) p.invincibleTimer--;

    p.z = Math.floor(p.y);
  };

  const checkWinner = async (state: GameState) => {
    if (state.winner) return;

    let newWinner: 'player1' | 'player2' | null = null;

    if (state.player1.health <= 0) {
      newWinner = 'player2';
      state.player1.action = PlayerAction.DEAD;
      state.player2.action = PlayerAction.WIN;
    } else if (state.player2.health <= 0) {
      newWinner = 'player1';
      state.player2.action = PlayerAction.DEAD;
      state.player1.action = PlayerAction.WIN;
    } else if (state.timeLeft <= 0) {
      if (state.player1.health > state.player2.health) {
        newWinner = 'player1';
        state.player2.action = PlayerAction.DEAD;
        state.player1.action = PlayerAction.WIN;
      } else {
        newWinner = 'player2';
        state.player1.action = PlayerAction.DEAD;
        state.player2.action = PlayerAction.WIN;
      }
    }

    if (newWinner) {
      state.winner = newWinner;
      state.isPlaying = false;
      state.screen = GameScreen.GAMEOVER;
      clearInterval(timerIntervalRef.current);
      
      const winnerName = newWinner === 'player1' ? state.player1.name : state.player2.name;
      const loserName = newWinner === 'player1' ? state.player2.name : state.player1.name;
      
      setAnnouncement("Aguardando fofoca final...");
      const comment = await generateAnnouncerCommentary(winnerName, loserName);
      setAnnouncement(comment);
    }
  };

  const gameLoop = (time: number) => {
    if (stateRef.current.screen !== GameScreen.GAME && stateRef.current.screen !== GameScreen.GAMEOVER) {
        // Stop the loop gracefully if we are in menus
        if(requestRef.current) cancelAnimationFrame(requestRef.current);
        return;
    }

    if (stateRef.current.isPaused) {
        requestRef.current = requestAnimationFrame(gameLoop);
        return;
    }

    const currentState = stateRef.current;
    
    if (currentState.introTimer > 0) {
      currentState.introTimer--;
      if (currentState.player1.x < 100) currentState.player1.x += 6;
      if (currentState.player2.x > 600) currentState.player2.x -= 6;
      
      if (currentState.introTimer === 10) {
         currentState.player1.action = PlayerAction.IDLE;
         currentState.player2.action = PlayerAction.IDLE;
         currentState.startDelay = 180; // 3 seconds delay after intro
      }
    } else if (currentState.startDelay > 0) {
       currentState.startDelay--;
    } else {
      updateInputs(currentState, keysPressed);
      updateAI(currentState);
      updateStriker(currentState);
      updateProjectiles(currentState);
      updatePhysics(currentState.player1);
      updatePhysics(currentState.player2);
      checkWinner(currentState);
      
      if (currentState.smokeEffectTimer > 0) currentState.smokeEffectTimer--;
    }

    setGameState({ ...currentState });

    if (currentState.screen === GameScreen.GAME || currentState.screen === GameScreen.GAMEOVER) {
        requestRef.current = requestAnimationFrame(gameLoop);
    }
  };

  const startGame = () => {
    // Determine who is who based on selection
    const p1Type = selectedChar;
    
    // Pick random opponent that isn't player 1
    const types: CharacterType[] = ['MAE', 'FILHA', 'PAI', 'FILHO'];
    const opponents = types.filter(t => t !== p1Type);
    const p2Type = opponents[Math.floor(Math.random() * opponents.length)];

    stateRef.current = {
      screen: GameScreen.GAME,
      player1: createPlayer(p1Type, true),
      player2: createPlayer(p2Type, false),
      striker: { ...INITIAL_STRIKER },
      projectiles: [],
      winner: null,
      timeLeft: 99,
      isPlaying: true,
      isPaused: false,
      introTimer: 180,
      startDelay: 0,
      smokeEffectTimer: 0
    };
    stateRef.current.player1.x = -100; // Reset positions for intro
    stateRef.current.player2.x = GAME_WIDTH + 100;

    setAnnouncement("");
    setGameState(stateRef.current);
    
    playSpeech("A LUTA DO SÉCULO! PREPARAR!", 'narrator');

    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = setInterval(() => {
      if (stateRef.current.isPlaying && !stateRef.current.isPaused && stateRef.current.timeLeft > 0 && stateRef.current.introTimer === 0 && stateRef.current.startDelay === 0) {
        stateRef.current.timeLeft -= 1;
      }
    }, 1000);

    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(gameLoop);
  };

  const handleSelectChar = (char: CharacterType) => {
    setSelectedChar(char);
    // Directly update stateRef so logic sees the change immediately
    stateRef.current.screen = GameScreen.INSTRUCTIONS;
    setGameState(prev => ({ ...prev, screen: GameScreen.INSTRUCTIONS })); 
  };
  
  const handleReadyToFight = () => {
      startGame();
  };

  // --- MENU HANDLERS ---
  const handleRestart = () => {
      stateRef.current.screen = GameScreen.SELECT;
      stateRef.current.winner = null;
      stateRef.current.isPlaying = false;
      stateRef.current.projectiles = [];
      setGameState({ ...stateRef.current });
  };

  const handleBackToMenu = () => {
      stateRef.current.screen = GameScreen.MENU;
      stateRef.current.winner = null;
      stateRef.current.isPlaying = false;
      stateRef.current.projectiles = [];
      setGameState({ ...stateRef.current });
  };

  const togglePause = () => {
      if (!stateRef.current.isPlaying || stateRef.current.winner) return;
      stateRef.current.isPaused = !stateRef.current.isPaused;
      setGameState({ ...stateRef.current });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
      const touch = e.changedTouches[0];
      const bounds = (e.target as HTMLElement).getBoundingClientRect();
      const x = touch.clientX - bounds.left;
      const y = touch.clientY - bounds.top;

      joystickRef.current = {
          active: true,
          startX: x,
          startY: y,
          currentX: x,
          currentY: y
      };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
      if (!joystickRef.current.active) return;
      const touch = e.changedTouches[0];
      const bounds = (e.target as HTMLElement).getBoundingClientRect();
      joystickRef.current.currentX = touch.clientX - bounds.left;
      joystickRef.current.currentY = touch.clientY - bounds.top;
  };

  const handleTouchEnd = () => {
      joystickRef.current.active = false;
  };

  const triggerAttack = () => {
      if (!stateRef.current.isPlaying || stateRef.current.isPaused) return;
      const p = stateRef.current.player1;
      if (p.cooldown <= 0 && p.action !== PlayerAction.SPIN && p.action !== PlayerAction.SMOKE) {
          p.action = PlayerAction.ATTACK;
          p.isAttacking = true;
          p.hasHit = false;
          p.cooldown = ATTACK_COOLDOWN;
          p.velocity.x = p.facingRight ? 6 : -6; 
          playHitSound(false);
      }
  };

  const triggerSpecial = () => {
      if (!stateRef.current.isPlaying || stateRef.current.isPaused) return;
      const p = stateRef.current.player1;
      if (p.cooldown <= 0) {
          if (p.characterType === 'FILHA' || p.characterType === 'FILHO') {
              activateSmoke(stateRef.current, p);
          } else {
              p.action = PlayerAction.SPIN;
              p.isAttacking = true;
              p.hasHit = false;
              p.cooldown = SPECIAL_COOLDOWN;
              p.velocity.x = p.facingRight ? 10 : -10;
              playSpinSound();
          }
      }
  };

  const handleAssistClick = () => {
      if (!stateRef.current.isPlaying || stateRef.current.isPaused) return;
      callAssist(stateRef.current, 'player1');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'Escape') togglePause();
      setKeysPressed(prev => new Set(prev).add(e.key));
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      setKeysPressed(prev => {
        const next = new Set(prev);
        next.delete(e.key);
        return next;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-stone-900 relative overflow-hidden select-none">
      
      {/* Container with dynamic scaling */}
      <div 
        className="relative overflow-hidden bg-black shadow-2xl origin-center"
        style={{ 
           width: GAME_WIDTH, 
           height: GAME_HEIGHT, 
           transform: `scale(${scale})`,
           transformOrigin: 'top center',
        }}
      >
          {/* Background: Pixel Art City */}
          <div className="absolute inset-0 bg-sky-900">
             {/* Moon */}
             <div className="absolute top-4 right-10 w-16 h-16 bg-yellow-100 rounded-full opacity-80 blur-[2px]"></div>
             <div className="absolute bottom-10 left-0 w-full h-48 bg-gray-800 opacity-50 clip-path-jagged"></div>
             <div className="absolute bottom-0 w-full h-64 flex items-end">
                <div className="w-20 h-40 bg-purple-900 mx-2"></div>
                <div className="w-32 h-64 bg-indigo-900 mx-1 relative">
                   <div className="w-4 h-4 bg-yellow-600 absolute top-4 left-4 box-content border-4 border-indigo-900"></div>
                   <div className="w-4 h-4 bg-yellow-600 absolute top-4 right-4 box-content border-4 border-indigo-900"></div>
                </div>
                <div className="w-24 h-52 bg-slate-900 mx-4"></div>
                <div className="w-40 h-32 bg-purple-950 mx-0"></div>
                <div className="w-full h-20 bg-black absolute bottom-0"></div>
             </div>
             <div className="absolute bottom-[80px] w-full h-20 opacity-60">
                {Array.from({length: 40}).map((_, i) => (
                    <div key={i} className="absolute w-4 h-8 bg-white/30 rounded-t-lg animate-pulse" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 20}px`}} />
                ))}
             </div>
             <div className="absolute bottom-0 w-full h-[80px] bg-gradient-to-b from-[#333] to-[#111] border-t-4 border-gray-500">
                <div className="w-full h-full bg-[repeating-linear-gradient(90deg,transparent,transparent_49px,#555_50px),repeating-linear-gradient(0deg,transparent,transparent_20px,#444_21px)] opacity-30"></div>
             </div>
          </div>
          
          {/* MAIN MENU */}
          {gameState.screen === GameScreen.MENU && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-[100] p-4 text-center">
              <h1 className="text-5xl md:text-7xl text-yellow-500 font-black tracking-tighter mb-4" style={{ textShadow: '4px 4px 0px #900' }}>
                 KURIMBA FIGHT
              </h1>
              <p className="text-gray-300 mb-8 max-w-md text-sm md:text-base">
                 A FAMÍLIA CHEGOU! <br/>Uma batalha no barracão que parou a internet.
              </p>
              <button 
                onClick={() => setGameState(prev => ({ ...prev, screen: GameScreen.SELECT }))}
                className="px-8 py-4 bg-red-600 hover:bg-red-500 text-white font-black text-2xl uppercase tracking-widest border-4 border-white shadow-[0_0_20px_red] animate-pulse"
              >
                INSERT COIN
              </button>
            </div>
          )}

          {/* CHARACTER SELECT */}
          {gameState.screen === GameScreen.SELECT && (
            <div className="absolute inset-0 bg-indigo-950 flex flex-col items-center justify-center z-[100]">
                <h2 className="text-3xl text-white font-bold mb-6 uppercase tracking-widest">Escolha seu Lutador</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 max-w-4xl px-4">
                    
                    {/* Mãe */}
                    <div 
                        onClick={() => handleSelectChar('MAE')}
                        className="w-36 h-48 bg-blue-900 border-4 border-white hover:border-yellow-400 cursor-pointer relative overflow-hidden group hover:scale-105 transition-transform"
                    >
                        <div className="absolute bottom-0 w-full bg-black/80 text-white text-center font-bold py-1 text-xs">MÃE (FERNANDA)</div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-24 bg-blue-500 border-2 border-white rounded-t-xl"></div>
                    </div>

                    {/* Filha */}
                    <div 
                        onClick={() => handleSelectChar('FILHA')}
                        className="w-36 h-48 bg-pink-900 border-4 border-white hover:border-yellow-400 cursor-pointer relative overflow-hidden group hover:scale-105 transition-transform"
                    >
                        <div className="absolute bottom-0 w-full bg-black/80 text-white text-center font-bold py-1 text-xs">FILHA (CAROL)</div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-24 bg-white border-2 border-gray-400"></div>
                    </div>

                    {/* Pai */}
                    <div 
                        onClick={() => handleSelectChar('PAI')}
                        className="w-36 h-48 bg-slate-800 border-4 border-white hover:border-yellow-400 cursor-pointer relative overflow-hidden group hover:scale-105 transition-transform"
                    >
                        <div className="absolute bottom-0 w-full bg-black/80 text-white text-center font-bold py-1 text-xs">PAI (THIAGO)</div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-24 bg-blue-800 border-2 border-white"></div>
                    </div>

                    {/* Filho */}
                    <div 
                        onClick={() => handleSelectChar('FILHO')}
                        className="w-36 h-48 bg-red-900 border-4 border-white hover:border-yellow-400 cursor-pointer relative overflow-hidden group hover:scale-105 transition-transform"
                    >
                        <div className="absolute bottom-0 w-full bg-black/80 text-white text-center font-bold py-1 text-xs">FILHO</div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-16 bg-red-600 border-2 border-white rounded"></div>
                    </div>

                </div>
                <div className="text-white/50 text-sm">Toque para selecionar</div>
            </div>
          )}
          
          {/* INSTRUCTIONS SCREEN */}
          {gameState.screen === GameScreen.INSTRUCTIONS && (
              <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center z-[100] text-center p-6">
                  <h2 className="text-3xl text-yellow-400 font-bold mb-4 uppercase">Como Jogar</h2>
                  <div className="flex flex-col md:flex-row gap-8 mb-8 items-center">
                      <div className="bg-white/10 p-4 rounded border border-white/30 w-full max-w-xs">
                          <h3 className="text-xl font-bold mb-2">Esquerda</h3>
                          <div className="w-16 h-16 bg-white/20 rounded-full mx-auto mb-2 border-2 border-dashed border-white flex items-center justify-center text-xs">Deslize</div>
                          <p className="text-sm">Use o polegar esquerdo para <strong>MOVER</strong> e <strong>PULAR</strong> (Deslize para cima).</p>
                      </div>
                      <div className="bg-white/10 p-4 rounded border border-white/30 w-full max-w-xs">
                          <h3 className="text-xl font-bold mb-2">Direita</h3>
                          <div className="flex justify-center gap-2 mb-2">
                             <div className="w-10 h-10 bg-red-600 rounded-full border border-white flex items-center justify-center">👊</div>
                             <div className="w-10 h-10 bg-orange-600 rounded-full border border-white flex items-center justify-center text-[8px]">ESP</div>
                          </div>
                          <p className="text-sm">Botão Grande: <strong>BATER</strong><br/>Botão Laranja: <strong>PODER</strong></p>
                      </div>
                  </div>
                  
                  <button 
                    onClick={handleReadyToFight}
                    className="px-10 py-5 bg-green-600 hover:bg-green-500 text-white font-black text-2xl uppercase tracking-widest border-4 border-white shadow-lg animate-bounce"
                  >
                    ESTOU PRONTO!
                  </button>
              </div>
          )}

          {/* GAMEPLAY LAYERS */}
          <div className="absolute inset-0 preserve-3d">
            <Fighter state={gameState.player1} isPlayer1={true} />
            <Fighter state={gameState.player2} isPlayer1={false} />
            <Striker state={gameState.striker} />
            
            {/* SMOKE EFFECT OVERLAY */}
            {gameState.smokeEffectTimer > 0 && (
                <div className="absolute inset-0 bg-gray-500/50 mix-blend-hard-light pointer-events-none animate-pulse z-40 flex items-center justify-center">
                    <div className="text-white font-black text-4xl opacity-50 rotate-12">CONFUSÃO!</div>
                </div>
            )}
            
            {gameState.projectiles.map(p => (
                <div key={p.id} className="absolute z-40" style={{ left: p.x, top: p.y, width: p.width, height: p.height }}>
                   {p.type === 'TRIDENT' && (
                       <div className={`w-12 h-4 bg-red-600 border-2 border-yellow-400 ${p.vx < 0 ? 'scale-x-[-1]' : ''}`}></div>
                   )}
                </div>
            ))}
          </div>

          {/* HUD */}
          {(gameState.screen === GameScreen.GAME || gameState.screen === GameScreen.GAMEOVER) && (
            <div className="absolute top-0 left-0 w-full p-4 z-50 flex justify-between items-start pointer-events-none">
                <HealthBar health={gameState.player1.health} maxHealth={gameState.player1.maxHealth} name={gameState.player1.name} isLeft={true} />
                <div className="flex flex-col items-center">
                <div className="bg-black/50 px-4 py-2 rounded border-2 border-white">
                    <span className="text-4xl text-yellow-400 font-black font-mono tracking-widest">{gameState.timeLeft}</span>
                </div>
                </div>
                <HealthBar health={gameState.player2.health} maxHealth={gameState.player2.maxHealth} name={gameState.player2.name} isLeft={false} />
            </div>
          )}

          {/* INTRO OVERLAY */}
          {(gameState.introTimer > 0) && gameState.isPlaying && (
              <div className="absolute inset-0 z-[60] flex items-center justify-center flex-col pointer-events-none">
                  <div className="text-8xl font-black text-yellow-400 italic animate-bounce" style={{ textShadow: '5px 5px 0px red' }}>
                      {gameState.introTimer > 60 ? "VS" : "FIGHT!"}
                  </div>
              </div>
          )}
          
          {/* COUNTDOWN TIMER (Start Delay) */}
          {gameState.startDelay > 0 && gameState.introTimer === 0 && (
               <div className="absolute inset-0 z-[65] flex items-center justify-center bg-black/20 pointer-events-none">
                  <div className="text-[120px] font-black text-white drop-shadow-xl animate-ping">
                      {Math.ceil(gameState.startDelay / 60)}
                  </div>
               </div>
          )}

          {/* MOBILE CONTROLS */}
          {gameState.isPlaying && !gameState.isPaused && (
            <div className="absolute inset-0 z-[70] flex pointer-events-none md:hidden">
              <div className="w-1/2 h-full pointer-events-auto" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
                 {joystickRef.current.active && (
                     <div className="absolute w-20 h-20 bg-white/20 rounded-full border-2 border-white/50 -translate-x-1/2 -translate-y-1/2" style={{ left: joystickRef.current.startX, top: joystickRef.current.startY }} />
                 )}
                 <div className="absolute bottom-10 left-10 text-white/30 text-sm">DESLIZE PARA MOVER/PULAR</div>
              </div>
              <div className="w-1/2 h-full pointer-events-none relative">
                 <button className="absolute bottom-6 right-6 w-32 h-32 bg-red-600/80 rounded-full border-4 border-white active:bg-red-500 shadow-xl flex items-center justify-center pointer-events-auto" onTouchStart={(e) => { e.preventDefault(); triggerAttack(); }}>
                     <span className="text-4xl">👊</span>
                 </button>
                 <button className="absolute bottom-40 right-4 w-20 h-20 bg-orange-600/80 rounded-full border-2 border-white active:bg-orange-500 shadow-lg flex items-center justify-center pointer-events-auto" onTouchStart={(e) => { e.preventDefault(); triggerSpecial(); }}>
                     <span className="text-xs font-bold text-white uppercase">PODER</span>
                 </button>
                 <button disabled={gameState.player1.assistCooldown > 0} className="absolute bottom-6 right-44 w-16 h-16 bg-purple-600/80 rounded-full border-2 border-white flex items-center justify-center pointer-events-auto" onTouchStart={(e) => { e.preventDefault(); handleAssistClick(); }}>
                     <span className="text-2xl">💣</span>
                 </button>
              </div>
            </div>
          )}

          {/* PAUSE BUTTON */}
          {gameState.isPlaying && !gameState.winner && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
                 <button onClick={togglePause} className="text-white/50 hover:text-white font-bold text-xs uppercase tracking-widest bg-black/50 px-2 py-1 rounded">
                    {gameState.isPaused ? "RESUME" : "PAUSE"}
                 </button>
              </div>
          )}

          {/* PAUSE MENU */}
          {gameState.isPaused && (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-[80]">
                 <h2 className="text-4xl text-white font-black mb-6">PAUSADO</h2>
                 <button onClick={togglePause} className="mb-4 px-6 py-3 bg-white text-black font-bold uppercase hover:bg-gray-200">Continuar</button>
                 <button onClick={handleBackToMenu} className="px-6 py-3 bg-red-600 text-white font-bold uppercase hover:bg-red-500">Sair para Menu</button>
            </div>
          )}

          {/* GAME OVER SCREEN */}
          {gameState.winner && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-[90] animate-in fade-in zoom-in duration-500 p-4">
              <h2 className="text-4xl text-yellow-400 font-black italic mb-4 uppercase text-center">
                {gameState.winner === 'player1' ? gameState.player1.name : gameState.player2.name} VENCEU!
              </h2>
              <div className="bg-white/10 p-6 rounded-lg border-2 border-white max-w-lg text-center mb-8">
                <p className="text-white font-bold text-xl italic">"{announcement}"</p>
              </div>
              <button 
                  onClick={handleRestart}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded border-2 border-blue-300 mb-4"
              >
                  JOGAR NOVAMENTE
              </button>
              <button 
                  onClick={handleBackToMenu}
                  className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded border-2 border-red-300"
              >
                  MENU PRINCIPAL
              </button>
            </div>
          )}

      </div>
    </div>
  );
}
