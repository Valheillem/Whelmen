import { ELEMENT_COLORS, ELEMENT_HEX, isWeakenedByCycle } from '../data/ElementConstants.js';
import { getSpellFromCombo, findSpellInMessage, SPELLS } from '../data/SpellCatalog.js';
import { AudioSynthHelper } from '../audio/AudioSynthHelper.js';
import { SpellEffectsPlayer } from '../effects/SpellEffectsPlayer.js?v=1.2.73';
import { SynergySystem } from '../systems/SynergySystem.js?v=1.2.68';
import { CombatSystem } from '../systems/CombatSystem.js?v=1.2.68';
import { AIAgent } from '../systems/AIAgent.js';
import { ContestAIAgent } from '../systems/ContestAIAgent.js';
import { DuelHistory } from '../ui/DuelHistory.js?v=1.2.68';
import { GameOverScreen } from '../ui/GameOverScreen.js?v=1.2.68';
import { SandboxDashboard } from '../ui/SandboxDashboard.js?v=1.2.68';
import { OnlineManager } from '../online/OnlineManager.js?v=1.2.68';

export class Game extends Phaser.Scene {
    constructor() {
        super('Game');
    }

    init(data) {
        document.body.classList.add('in-game');
        // Attempt to lock orientation to landscape for the game board
        try { screen.orientation.lock('landscape').catch(() => {}); } catch(e) {}
        
        // Mode: 'ai' (default, single-player), 'online' (multiplayer via Firebase), or 'test' (Sandbox Test Range)
        this.mode = data?.mode || 'ai';
        this.lobbyCode = data?.lobbyCode || null;
        this.myRole = data?.myRole || 'host'; // 'host' or 'guest'
        this.playerId = data?.playerId || null;
        this.lobbyPlayers = data?.players || null;
        this.firebaseUnsub = null;
        this.isOnlineInitialized = false;
        this.gameOverShown = false;
        
        // Setup Player IDs
        if (this.mode === 'online' && this.lobbyPlayers) {
            this.playerIds = Object.values(this.lobbyPlayers).map(p => p.role).sort();
        } else if (this.mode === 'ai_contest') {
            this.playerIds = ['player', 'ai1', 'ai2', 'ai3'];
        } else {
            this.playerIds = ['player', 'ai'];
        }
        
        if (this.mode === 'test') {
            this.dummyMode = 'passive'; // 'passive' or 'active'
        }
    }

    getLocalPlayerId() {
        return this.mode === 'online' ? this.myRole : 'player';
    }

    toRoman(num) {
        if (num <= 0) return '';
        const lookup = {M:1000,CM:900,D:500,CD:400,C:100,XC:90,L:50,XL:40,X:10,IX:9,V:5,IV:4,I:1};
        let roman = '';
        for (let i in lookup) {
            while (num >= lookup[i]) {
                roman += i;
                num -= lookup[i];
            }
        }
        return roman;
    }

    preload() {
        this.load.image('icon_fire', 'assets/icons/Fire.png');
        this.load.image('icon_earth', 'assets/icons/Earth.png');
        this.load.image('icon_water', 'assets/icons/Water.png');
        this.load.image('icon_air', 'assets/icons/Air.png');
        this.load.image('game-bg', './assets/WHELMEN_background_horizontal.png');
        this.load.image('sigil', './assets/WHELMEN_sigil.png');
        // Preload Audio SFX
        this.load.audio('magic_spell_fire_01', 'assets/SFX/magic_spell_fire_01.wav');

        // Preload Unified Hand-Inked Arcane Cel-Shaded Spell VFX Spritesheets (4x2 grids, 512x512 frames)
        this.spriteMeta = [
            // Tier 1: Pure 1-Mana (4)
            { key: 'vfx_spark',    path: 'assets/spritesheets/vfx/vfx_spark.png?v=1.2.69',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_shell',    path: 'assets/spritesheets/vfx/vfx_shell.png?v=1.2.69',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_stream',   path: 'assets/spritesheets/vfx/vfx_stream.png?v=1.2.69',   w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_breeze',   path: 'assets/spritesheets/vfx/vfx_breeze.png?v=1.2.69',   w: 512, h: 512, f: 8, fps: 12 },
            // Tier 2: Pure 2-Mana (4)
            { key: 'vfx_blast',    path: 'assets/spritesheets/vfx/vfx_blast.png?v=1.2.69',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_carapace', path: 'assets/spritesheets/vfx/vfx_carapace.png?v=1.2.69', w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_splash',   path: 'assets/spritesheets/vfx/vfx_splash.png?v=1.2.69',   w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_gust',     path: 'assets/spritesheets/vfx/vfx_gust.png?v=1.2.69',     w: 512, h: 512, f: 8, fps: 12 },
            // Tier 2: Prestructive 2-Mana (6)
            { key: 'vfx_ignition', path: 'assets/spritesheets/vfx/vfx_ignition.png?v=1.2.69', w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_haze',     path: 'assets/spritesheets/vfx/vfx_haze.png?v=1.2.69',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_quake',    path: 'assets/spritesheets/vfx/vfx_quake.png?v=1.2.69',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_dust',     path: 'assets/spritesheets/vfx/vfx_dust.png?v=1.2.69',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_typhoon',   path: 'assets/spritesheets/vfx/vfx_typhoon.png?v=1.2.70',   w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_enrich',    path: 'assets/spritesheets/vfx/vfx_enrich.png?v=1.2.70',    w: 512, h: 512, f: 8, fps: 12 },
            // Tier 3: Constructive 3-Mana (4)
            { key: 'vfx_firestorm', path: 'assets/spritesheets/vfx/vfx_firestorm.png?v=1.2.70', w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_fortress',  path: 'assets/spritesheets/vfx/vfx_fortress.png?v=1.2.70',  w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_wildfire',  path: 'assets/spritesheets/vfx/vfx_wildfire.png?v=1.2.70',  w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_quagmire',  path: 'assets/spritesheets/vfx/vfx_quagmire.png?v=1.2.70',  w: 512, h: 512, f: 8, fps: 12 },
            // Tier 3: Destructive 3-Mana (8)
            { key: 'vfx_billow',    path: 'assets/spritesheets/vfx/vfx_billow.png?v=1.2.70',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_vaporize',  path: 'assets/spritesheets/vfx/vfx_vaporize.png?v=1.2.70',  w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_surge',     path: 'assets/spritesheets/vfx/vfx_surge.png?v=1.2.70',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_crucible',  path: 'assets/spritesheets/vfx/vfx_crucible.png?v=1.2.70',  w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_hurricane', path: 'assets/spritesheets/vfx/vfx_hurricane.png?v=1.2.73', w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_flood',     path: 'assets/spritesheets/vfx/vfx_flood.png?v=1.2.73',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_tower',     path: 'assets/spritesheets/vfx/vfx_tower.png?v=1.2.71',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_scour',     path: 'assets/spritesheets/vfx/vfx_scour.png?v=1.2.73',     w: 512, h: 512, f: 8, fps: 12 },
            // Tier 3: Force Cycle & Prestructive 3-Mana (8)
            { key: 'vfx_tempest',   path: 'assets/spritesheets/vfx/vfx_tempest.png?v=1.2.71',   w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_pillar',    path: 'assets/spritesheets/vfx/vfx_pillar.png?v=1.2.71',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_blaze',     path: 'assets/spritesheets/vfx/vfx_blaze.png?v=1.2.71',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_deluge',    path: 'assets/spritesheets/vfx/vfx_deluge.png?v=1.2.71',    w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_mudslide',  path: 'assets/spritesheets/vfx/vfx_mudslide.png?v=1.2.73',  w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_tide',      path: 'assets/spritesheets/vfx/vfx_tide.png?v=1.2.71',      w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_aegis',     path: 'assets/spritesheets/vfx/vfx_aegis.png?v=1.2.71',     w: 512, h: 512, f: 8, fps: 12 },
            { key: 'vfx_cataclysm', path: 'assets/spritesheets/vfx/vfx_cataclysm.png?v=1.2.73', w: 512, h: 512, f: 8, fps: 12 }
        ];
        
        this.spriteMeta.forEach(meta => {
            const url = meta.path || `assets/spritesheets/${meta.key}.png`;
            this.load.spritesheet(meta.key, url, { frameWidth: meta.w, frameHeight: meta.h });
        });
    }

    createCardCanvas(key, w, h, drawFn) {
        if (this.textures.exists(key)) return;
        let canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        let ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        drawFn(ctx);
        this.textures.addCanvas(key, canvas);
    }

    create() {
        // Hide the main menu overlay
        document.getElementById('main-menu-overlay').classList.add('hidden');

        // Ensure game size is strictly landscape for the main game board
        this.scale.setGameSize(1560, 720);

        // Generate hand-inked arcane grimoire card textures dynamically using canvas
        const cardWidth = 100;
        const cardHeight = 150;
        const cardRadius = 10;

        const traceRoundedRect = (ctx, x, y, cw, ch, r) => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + cw - r, y);
            ctx.quadraticCurveTo(x + cw, y, x + cw, y + r);
            ctx.lineTo(x + cw, y + ch - r);
            ctx.quadraticCurveTo(x + cw, y + ch, x + cw - r, y + ch);
            ctx.lineTo(x + r, y + ch);
            ctx.quadraticCurveTo(x, y + ch, x, y + ch - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        const drawDiamond = (ctx, cx, cy, r, fill, stroke) => {
            ctx.beginPath();
            ctx.moveTo(cx, cy - r);
            ctx.lineTo(cx + r, cy);
            ctx.lineTo(cx, cy + r);
            ctx.lineTo(cx - r, cy);
            ctx.closePath();
            if (fill) { ctx.fillStyle = fill; ctx.fill(); }
            if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
        };

        // Branded Whelmen Leather & Burnished Gold Card Back
        this.createCardCanvas('card_back', cardWidth, cardHeight, (ctx) => {
            ctx.save();
            traceRoundedRect(ctx, 2, 2, cardWidth - 4, cardHeight - 4, cardRadius);
            ctx.clip();

            // Rich dark walnut leather fill
            const grad = ctx.createLinearGradient(0, 0, cardWidth, cardHeight);
            grad.addColorStop(0, '#302016');
            grad.addColorStop(0.5, '#22160f');
            grad.addColorStop(1, '#140c07');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, cardWidth, cardHeight);

            // Subtle cel-shaded diagonal sheen
            ctx.fillStyle = 'rgba(212, 175, 55, 0.06)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(cardWidth * 0.75, 0);
            ctx.lineTo(0, cardHeight * 0.65);
            ctx.closePath();
            ctx.fill();

            // Inner double gold filigree frame
            traceRoundedRect(ctx, 8, 8, cardWidth - 16, cardHeight - 16, 6);
            ctx.strokeStyle = '#d4af37';
            ctx.lineWidth = 1.75;
            ctx.stroke();

            traceRoundedRect(ctx, 12, 12, cardWidth - 24, cardHeight - 24, 4);
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Corner filigree diamonds
            drawDiamond(ctx, 13, 13, 3.5, '#d4af37', '#161010');
            drawDiamond(ctx, cardWidth - 13, 13, 3.5, '#d4af37', '#161010');
            drawDiamond(ctx, 13, cardHeight - 13, 3.5, '#d4af37', '#161010');
            drawDiamond(ctx, cardWidth - 13, cardHeight - 13, 3.5, '#d4af37', '#161010');

            // Center Whelmen compass sigil tinted burnished gold
            const sigilSrc = this.textures.get('sigil')?.getSourceImage();
            if (sigilSrc) {
                const off = document.createElement('canvas');
                off.width = 64;
                off.height = 64;
                const octx = off.getContext('2d');
                octx.drawImage(sigilSrc, 0, 0, 64, 64);
                octx.globalCompositeOperation = 'source-in';
                octx.fillStyle = '#d4af37';
                octx.fillRect(0, 0, 64, 64);
                ctx.drawImage(off, cardWidth / 2 - 32, cardHeight / 2 - 32, 64, 64);
            }
            ctx.restore();

            // Bold hand-inked outer outline
            traceRoundedRect(ctx, 2, 2, cardWidth - 4, cardHeight - 4, cardRadius);
            ctx.strokeStyle = '#161010';
            ctx.lineWidth = 3.5;
            ctx.stroke();
        });

        // Register Spell Animations
        if (this.spriteMeta) {
            this.spriteMeta.forEach(meta => {
                if (!this.anims.exists(`anim_${meta.key}`)) {
                    // Only projectiles that travel across the screen should loop infinitely
                    const isLooping = meta.key.includes('ball') || meta.key.includes('arrow') || meta.key.includes('spell') || meta.key.includes('shield') || meta.key === 'typhoon';
                    this.anims.create({
                        key: `anim_${meta.key}`,
                        frames: this.anims.generateFrameNumbers(meta.key, { start: 0, end: meta.f - 1 }),
                        frameRate: meta.fps || 15,
                        repeat: isLooping ? -1 : 0,
                        hideOnComplete: !isLooping
                    });
                }
            });
        }

        // Helper for Hand-Inked Arcane Elemental Cards
        const createElementalCard = (key, iconKey, palette) => {
            this.createCardCanvas(key, cardWidth, cardHeight, (ctx) => {
                ctx.save();
                traceRoundedRect(ctx, 2, 2, cardWidth - 4, cardHeight - 4, cardRadius);
                ctx.clip();

                // Base 2-tone cel-shaded card surface
                const grad = ctx.createLinearGradient(0, 0, 0, cardHeight);
                grad.addColorStop(0, palette.top);
                grad.addColorStop(0.55, palette.mid);
                grad.addColorStop(1, palette.bot);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, cardWidth, cardHeight);

                // Crisp diagonal cel-highlight band
                ctx.fillStyle = 'rgba(255, 248, 232, 0.08)';
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(cardWidth * 0.85, 0);
                ctx.lineTo(0, cardHeight * 0.72);
                ctx.closePath();
                ctx.fill();

                // Inner vellum/elemental border frame
                traceRoundedRect(ctx, 7, 7, cardWidth - 14, cardHeight - 14, 6);
                ctx.strokeStyle = palette.border;
                ctx.lineWidth = 2.2;
                ctx.stroke();

                traceRoundedRect(ctx, 10, 10, cardWidth - 20, cardHeight - 20, 4);
                ctx.strokeStyle = 'rgba(22, 16, 16, 0.65)';
                ctx.lineWidth = 1;
                ctx.stroke();

                // Center inked medallion behind elemental icon
                ctx.beginPath();
                ctx.arc(cardWidth / 2, cardHeight / 2, 36, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(22, 16, 16, 0.52)';
                ctx.fill();
                ctx.lineWidth = 2.5;
                ctx.strokeStyle = '#161010';
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(cardWidth / 2, cardHeight / 2, 33, 0, Math.PI * 2);
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = palette.accent;
                ctx.stroke();

                // Center elemental icon
                const img = this.textures.get(iconKey).getSourceImage();
                ctx.drawImage(img, cardWidth / 2 - 29, cardHeight / 2 - 29, 58, 58);

                // Mini corner pips for clear fanned-hand readability
                ctx.drawImage(img, 12, 12, 16, 16);
                ctx.drawImage(img, cardWidth - 28, cardHeight - 28, 16, 16);
                drawDiamond(ctx, cardWidth - 18, 20, 3.5, palette.accent, '#161010');
                drawDiamond(ctx, 18, cardHeight - 20, 3.5, palette.accent, '#161010');
                ctx.restore();

                // Bold hand-inked outer border matching spell VFX
                traceRoundedRect(ctx, 2, 2, cardWidth - 4, cardHeight - 4, cardRadius);
                ctx.strokeStyle = '#161010';
                ctx.lineWidth = 3.5;
                ctx.stroke();
            });
        };

        createElementalCard('card_fire', 'icon_fire', {
            top: '#4a0c12', mid: '#6e141d', bot: '#220508', border: '#df1b2d', accent: '#ffd23f'
        });
        createElementalCard('card_earth', 'icon_earth', {
            top: '#422a14', mid: '#5e3c1c', bot: '#211408', border: '#a67032', accent: '#e5b869'
        });
        createElementalCard('card_water', 'icon_water', {
            top: '#0c2947', mid: '#123e6b', bot: '#061526', border: '#1084e9', accent: '#7cd0ff'
        });
        createElementalCard('card_air', 'icon_air', {
            top: '#2e1d4a', mid: '#452b70', bot: '#170d26', border: '#bf8cff', accent: '#e7d6ff'
        });

        // Pre-baked Overwhelmed warning aura texture (replaces expensive per-card postFX.addGlow shaders)
        const glowPad = 24;
        this.createCardCanvas('card_overwhelm_glow', cardWidth + glowPad * 2, cardHeight + glowPad * 2, (ctx) => {
            ctx.save();
            ctx.shadowColor = '#4aa5ff';
            ctx.shadowBlur = 20;
            ctx.strokeStyle = 'rgba(74, 165, 255, 0.95)';
            ctx.lineWidth = 6;
            traceRoundedRect(ctx, glowPad, glowPad, cardWidth, cardHeight, cardRadius);
            ctx.stroke();
            ctx.shadowBlur = 12;
            ctx.strokeStyle = 'rgba(136, 204, 255, 0.95)';
            ctx.lineWidth = 3;
            traceRoundedRect(ctx, glowPad, glowPad, cardWidth, cardHeight, cardRadius);
            ctx.stroke();
            ctx.restore();
        });

        // Hand-inked cel-shaded Heater Shield emblem for UI badges
        this.createCardCanvas('ui_shield_emblem', 44, 48, (ctx) => {
            const traceShield = () => {
                ctx.beginPath();
                ctx.moveTo(22, 4);
                ctx.lineTo(38, 10);
                ctx.lineTo(36, 26);
                ctx.quadraticCurveTo(34, 38, 22, 44);
                ctx.quadraticCurveTo(10, 38, 8, 26);
                ctx.lineTo(6, 10);
                ctx.closePath();
            };
            ctx.save();
            traceShield();
            const grad = ctx.createLinearGradient(6, 4, 38, 44);
            grad.addColorStop(0, '#e0b05e');
            grad.addColorStop(0.5, '#a67032');
            grad.addColorStop(1, '#5c3a1a');
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.clip();

            // Left cel-shaded highlight facet
            ctx.fillStyle = 'rgba(255, 236, 184, 0.28)';
            ctx.beginPath();
            ctx.moveTo(22, 4);
            ctx.lineTo(6, 10);
            ctx.lineTo(8, 26);
            ctx.quadraticCurveTo(10, 38, 22, 44);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Inner brass rim
            ctx.save();
            ctx.translate(22, 24);
            ctx.scale(0.82, 0.82);
            ctx.translate(-22, -24);
            traceShield();
            ctx.strokeStyle = '#ffdd88';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();

            // Bold dark ink outer stroke
            traceShield();
            ctx.strokeStyle = '#161010';
            ctx.lineWidth = 3;
            ctx.stroke();
        });

        const w = this.scale.width;
        const h = this.scale.height;

        this.synth = new AudioSynthHelper();
        this.spellEffects = new SpellEffectsPlayer(this);
        this.synergy = new SynergySystem(this);
        this.combat = new CombatSystem(this);
        this.aiAgent = new AIAgent(this);
        this.contestAiAgent = new ContestAIAgent(this);
        this.duelHistory = new DuelHistory(this);
        this.gameOverScreen = new GameOverScreen(this);
        this.sandboxDashboard = new SandboxDashboard(this);
        this.onlineManager = new OnlineManager(this);

        // Background space
        this.add.rectangle(0, 0, w, h, 0x1a1410).setOrigin(0);
        const bgImg = this.add.image(w / 2, h / 2, 'game-bg');
        bgImg.setAlpha(1);
        bgImg.setDisplaySize(w, h);

        // Grid overlay
        this.grid = this.add.grid(w/2, h/2, w, h, 80, 80, 0x4a4a4a, 0.03, 0xffffff, 0.01);

        // Core Game variables
        this.sharedDeck = [];
        this.sharedDiscard = [];
        this.cycleElements = ['neutral', 'fire', 'earth', 'air', 'water'];
        this.cycleIndex = 0; // Neutral start
        this.firstCycleIndex = Math.floor(Math.random() * 4) + 1; // 1 to 4
        this.turn = this.playerIds[0]; // First player starts
        this.round = 1; // Round 1 starts
        this.phase = 'action'; // Starting action phase
        this.manaPlacedThisTurn = false; this.spellCastThisTurn = false; // Player can do 1 action per turn

        this.players = {};
        for (let pid of this.playerIds) {
            this.players[pid] = {
                hand: [],
                board: [],
                shield: 0,
                life: 8,
                maxHand: 8,
                consecutiveDiscards: 0,
                shieldG: null,
                shieldT: null,
                steamDebuff: false,
                status: { bonusManaPlays: 0, loseManaOnDraw: 0, shieldDamageDebuff: 0, missChance: 0, autoPlayDraw: 0, everyoneDraw3: 0, discardReplaceHand: 0, rotateHands: 0, damageImmunity: 0, randomTargeting: 0, manaPlayDamage: 0, extraDrawIfShield: 0, bonusSpellPlays: 0, redrawMana: 0, oppManaPlayDamage: 0, retaliationDamage: 0, noDrawDebuff: 0, oppDraw4: 0, spellFailChance: 0, shieldFailChance: 0, oppSpellReflect: 0, drainFailChance: 0, rotateShields: 0 }
            };
        }
        
        // For backwards compatibility in other modules until refactored:
        Object.defineProperty(this, 'player', { configurable: true, get: () => this.players[this.getLocalPlayerId()] });
        Object.defineProperty(this, 'ai', { configurable: true, get: () => { const local = this.getLocalPlayerId(); const oppId = this.playerIds.find(p => p !== local) || this.playerIds[1]; return this.players[oppId]; }});

        // Spells Selected by player for casting
        this.selectedBoardMana = [];
        this.pendingExtraAction = false;

        // Particles
        this.setupParticles();

        // Drawing fields FIRST (UI must exist before game logic references it)
        this.duelHistory.drawActionLog();

        
        this.drawCycleIndicator();
        this.drawAllStats();
        this.drawDeckDiscardPiles();
        this.drawUIControls();
        this.createTopRightUI();

        // ONLINE MODE: show waiting indicator and set up differently
        if (this.mode === 'online') {
            this.onlineManager.setupOnlineGame();
        } else {
            // AI MODE: initialize locally as before
            this.initSharedDeck();
            this.dealStartingHands();
            this.startTurn('player');
            if (this.mode === 'test') {
                this.sandboxDashboard.buildSandboxDashboard();
            }
        }
    }

    // --- SOUND ENGINE ---
    playSound(type, volume = 0.25) {
        if (this.cache.audio.exists(type)) {
            const vol = (volume !== null && volume !== undefined) ? volume : 0.25;
            this.sound.play(type, { volume: vol });
        } else {
            this.synth.play(type);
        }
    }

    // --- GAME ENGINE SETUP ---
    initSharedDeck() {
        // 88 cards, 22 of each element
        const elements = ['fire', 'earth', 'water', 'air'];
        elements.forEach(el => {
            for (let i = 0; i < 22; i++) {
                this.sharedDeck.push(el);
            }
        });
        this.shuffle(this.sharedDeck);
        this.duelHistory.logMessage("Initialized 88-card shared deck.");
    }

    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    drawCard(silent = false) {
        if (this.sharedDeck.length === 0) {
            if (this.sharedDiscard.length === 0) {
                this.duelHistory.logMessage("Deck and Discard are empty!");
                return null;
            }
            this.duelHistory.logMessage("Deck dry! Reshuffling Discard Pile...");
            this.sharedDeck = [...this.sharedDiscard];
            this.sharedDiscard = [];
            this.shuffle(this.sharedDeck);
            this.updateDeckDiscardDisplay();
        }
        if (!silent) this.playSound('draw');
        const card = this.sharedDeck.pop();
        this.updateDeckDiscardDisplay();
        return card;
    }

    dealStartingHands() {
        for (let i = 0; i < 4; i++) {
            this.playerIds.forEach(pid => {
                this.players[pid].hand.push(this.drawCard(true));
            });
        }
        this.playerIds.forEach(pid => {
            this.updatePlayerHandDisplay(pid);
            this.updatePlayerLifeDisplay(pid);
        });
    }

    // --- STATE MACHINE TURNS ---
    startTurn(who) {
        this.turn = who;
        let char = this.players[who];
        
        this.updateTurnHighlights();

        // C17 fix: decrement THIS player's status counters at the start of their own turn.
        // Previously this happened in startRound() for ALL players at once, which was unfair
        // (the first player's statuses lasted longer than the last player's).
        for (let k in char.status) {
            if (char.status[k] > 0) char.status[k]--;
        }

        // Apply start of turn effects AFTER decrementing
        if (char.status.everyoneDraw3 > 0) {
            for(let i=0;i<3;i++) { 
                this.playerIds.forEach(pid => {
                    let d = this.drawCard(); 
                    if(d) this.players[pid].hand.push(d);
                });
            }
            this.duelHistory.logMessage("Everyone draws 3 mana!");
            this.playerIds.forEach(pid => this.players[pid].status.everyoneDraw3 = 0);
            this.playerIds.forEach(pid => {
                this.updatePlayerHandDisplay(pid); 
                this.updatePlayerLifeDisplay(pid);
            });
        }
        
        if (char.status.discardReplaceHand > 0) {
            this.playerIds.forEach(pid => {
                let pChar = this.players[pid];
                let count = pChar.hand.length;
                while(pChar.hand.length > 0) this.sharedDiscard.push(pChar.hand.pop());
                for(let i=0;i<count;i++) { let d = this.drawCard(); if(d) pChar.hand.push(d); }
                pChar.status.discardReplaceHand = 0;
                this.updatePlayerHandDisplay(pid); 
                this.updatePlayerLifeDisplay(pid);
            });
            this.duelHistory.logMessage("Hands were discarded and replaced!");
        }

        if (char.status.rotateHands > 0) {
            // Rotate hands clockwise
            const firstHand = [...this.players[this.playerIds[0]].hand];
            for (let i = 0; i < this.playerIds.length - 1; i++) {
                this.players[this.playerIds[i]].hand = [...this.players[this.playerIds[i+1]].hand];
            }
            this.players[this.playerIds[this.playerIds.length - 1]].hand = firstHand;
            
            this.playerIds.forEach(pid => {
                this.players[pid].status.rotateHands = 0;
                this.updatePlayerHandDisplay(pid);
                this.updatePlayerLifeDisplay(pid);
            });
            this.duelHistory.logMessage("Hands were rotated!");
        }
        
        if (char.status.oppDraw4 > 0) {
            for(let i=0;i<4;i++) { let d = this.drawCard(); if(d) char.hand.push(d); }
            char.status.oppDraw4 = 0;
            this.duelHistory.logMessage(`${who.toUpperCase()} is flooded with 4 extra mana!`);
            this.updatePlayerHandDisplay(who); this.updatePlayerLifeDisplay(who);
        }
        
        if (char.status.extraDrawIfShield > 0 && char.shield > 0) {
            let d = this.drawCard(); if(d) char.hand.push(d);
            this.duelHistory.logMessage(`${who.toUpperCase()} draws extra mana from Shield!`);
            this.updatePlayerHandDisplay(who); this.updatePlayerLifeDisplay(who);
        }

        // Quagmire redrawMana: discard up to 2 hand cards and draw replacements
        if (char.status.redrawMana > 0 && char.hand.length > 0) {
            const redrawCount = Math.min(2, char.hand.length);
            for (let i = 0; i < redrawCount; i++) {
                const discIdx = Math.floor(Math.random() * char.hand.length);
                this.sharedDiscard.push(char.hand.splice(discIdx, 1)[0]);
            }
            for (let i = 0; i < redrawCount; i++) {
                let d = this.drawCard(); if(d) char.hand.push(d);
            }
            char.status.redrawMana = 0;
            this.duelHistory.logMessage(`${who.toUpperCase()} redraws ${redrawCount} mana!`);
            this.updatePlayerHandDisplay(who); this.updatePlayerLifeDisplay(who);
        }
        
        this.phase = 'action';
        this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
        this.selectedBoardMana = [];
        this.updateComboPreview();

        const isLocal = who === this.getLocalPlayerId();
        const displayName = (this.mode === 'online' && isLocal) ? 'YOUR' : who.toUpperCase() + "'S";
        // Turn announcement removed per request

        // Draw phase
        
        let card = null;
        if (char.status.noDrawDebuff > 0) {
            this.duelHistory.logMessage(`${who.toUpperCase()} cannot draw this turn!`);
        } else {
            card = this.drawCard();
        }
    
        if (card) {
            // Check autoPlayDraw: drawn mana goes to board instead of hand
            if (char.status.autoPlayDraw > 0 && char.board.length < 3) {
                char.board.push(card);
                this.animateCardMovement(card, 'deck', 'board', who);
                this.duelHistory.logMessage(`${who.toUpperCase()}'s drawn mana is auto-played to board!`);
            } else {
                char.hand.push(card);
                this.animateCardMovement(card, 'deck', 'hand', who);
            }

            // Check loseManaOnDraw: lose a hand card when drawing
            if (char.status.loseManaOnDraw > 0 && char.hand.length > 0) {
                const lostIdx = Math.floor(Math.random() * char.hand.length);
                const lost = char.hand.splice(lostIdx, 1)[0];
                this.sharedDiscard.push(lost);
                this.duelHistory.logMessage(`${who.toUpperCase()} lost a hand mana from drawing!`);
            }

            if (who === this.getLocalPlayerId()) {
                this.updatePlayerHandDisplay(this.getLocalPlayerId());
                this.updatePlayerBoardDisplay(this.getLocalPlayerId());
                this.updatePlayerLifeDisplay(this.getLocalPlayerId());
            } else {
                this.updatePlayerHandDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
                this.updatePlayerBoardDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
                this.updatePlayerLifeDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
            }
        }

        // Toggle action controls
        if (who === this.getLocalPlayerId()) {
            this.enablePlayerControls(true);
            if (this.mode === 'online') {
                this.duelHistory.logMessage('It is your turn. Choose an action.');
            }
        } else {
            this.enablePlayerControls(false);
            if (this.mode === 'ai') {
                this.time.delayedCall(1200, () => {
                    this.aiAgent.runAITurn();
                });
            } else if (this.mode === 'ai_contest') {
                this.time.delayedCall(1200, () => {
                    this.contestAiAgent.runAITurn(this.turn);
                });
            } else if (this.mode === 'test') {
                if (this.dummyMode === 'passive') {
                    this.duelHistory.logMessage("Dummy is passive. Passing turn back to Player.");
                    this.time.delayedCall(800, () => {
                        this.endTurn();
                    });
                } else {
                    this.time.delayedCall(1200, () => {
                        this.aiAgent.runAITurn();
                    });
                }
            } else {
                // ONLINE: wait for opponent — Firebase listener handles it
                this.duelHistory.logMessage('Waiting for opponent...');
            }
        }
    }

    startRound() {
        const alivePlayers = this.playerIds.filter(pid => this.players[pid].hand.length > 0 || this.players[pid].board.length > 0);

        // Aegis: Rotate Shields (round-level event — stays here)
        if (alivePlayers.some(pid => this.players[pid].status.rotateShields > 0)) {
            // Rotate clockwise
            const firstShield = this.players[alivePlayers[0]].shield;
            for (let i = 0; i < alivePlayers.length - 1; i++) {
                this.players[alivePlayers[i]].shield = this.players[alivePlayers[i+1]].shield;
            }
            this.players[alivePlayers[alivePlayers.length - 1]].shield = firstShield;
            
            alivePlayers.forEach(pid => this.players[pid].status.rotateShields = 0);
            this.duelHistory.logMessage("Aegis rotates the Shields clockwise!");
        }
        // C17 fix: per-player status decrements moved to startTurn() so each player's
        // status expires relative to their own turn, not the global round boundary.
    }

    endTurn() {
        // Rotate Cycle
        this.rotateCycle();

        // Enforce hand limit cleanup (can still loop over playerIds since it just caps arrays)
        this.playerIds.forEach(pid => {
            this.cleanupHandLimit(pid);
        });

        // Check defeat
        this.playerIds.forEach(pid => {
            if (this.checkDefeatCondition(pid)) {
                // Logged inside checkDefeatCondition
            }
        });
        
        const alivePlayers = this.playerIds.filter(pid => this.players[pid].hand.length > 0 || this.players[pid].board.length > 0);
        
        if (alivePlayers.length <= 1) {
            this.phase = 'gameover';
            this.enablePlayerControls(false);
            if (!this.gameOverShown) {
                this.gameOverShown = true;
                if (alivePlayers.length === 1) {
                    const winner = alivePlayers[0];
                    this.gameOverScreen.showGameOver(winner === (this.getLocalPlayerId()) ? 'VICTORY' : 'DEFEAT');
                } else {
                    this.gameOverScreen.showGameOver('DEFEAT'); // Draw/All dead
                }
            }
            if (this.mode === 'online') {
                this.onlineManager.syncToFirebase('gameover');
            }
            return;
        }

        // Toggle turn (skipping dead players)
        let currentIndex = this.playerIds.indexOf(this.turn);
        let nextIndex = currentIndex + 1;

        while (true) {
            if (nextIndex >= this.playerIds.length) {
                nextIndex = 0;
                this.time.delayedCall(400, () => {
                this.round++;
                if (this.roundText) this.roundText.setText(`ROUND ${this.round}`);
                if (this.cycleRoundText) this.cycleRoundText.setText(this.toRoman(this.round));
                this.duelHistory.logMessage(`=== ROUND ${this.round} ===`);
                this.startRound();
            });
            }
            const nextTurn = this.playerIds[nextIndex];
            const char = this.players[nextTurn];
            if ((char.hand.length + char.board.length) > 0) {
                break; // Found the next alive player
            }
            nextIndex++;
        }

        const nextTurn = this.playerIds[nextIndex];
        this.startTurn(nextTurn);

        // ONLINE: sync state to Firebase AFTER transitioning to opponent's turn.
        // This ensures the opponent's newly drawn card and correct turn flag are synced.
        // C2 fix: in online mode, this.turn holds 'host'/'guest' role keys, never 'ai'
        if (this.mode === 'online' && this.turn !== this.myRole) {
            this.onlineManager.syncToFirebase('endTurn');
        }
    }

    cleanupHandLimit(pid) {
        const char = this.players[pid];
        if (char.hand.length > char.maxHand) {
            const discardCount = char.hand.length - char.maxHand;
            this.duelHistory.logMessage(`${pid.toUpperCase()} discards ${discardCount} card(s) to match Hand Limit.`);
            for (let i = 0; i < discardCount; i++) {
                const discarded = char.hand.pop();
                this.sharedDiscard.push(discarded);
            }
            if (this.turn === pid) {
                char.consecutiveDiscards++;
                if (char.consecutiveDiscards >= 2) {
                    char.maxHand = Math.max(1, char.maxHand - 1);
                    char.consecutiveDiscards = 0;
                    this.duelHistory.logMessage(`OVERWHELMED! ${pid.toUpperCase()}'s Max Hand Size decreases by 1!`);
                    this.playSound('damage');
                }
            }
            this.updatePlayerHandDisplay(pid);
            this.updatePlayerLifeDisplay(pid);
            this.updateDeckDiscardDisplay();
        } else {
            if (this.turn === pid) {
                char.consecutiveDiscards = 0;
            }
        }
    }

    rotateCycle() {
        if (this.cycleIndex === 0) {
            this.cycleIndex = this.firstCycleIndex || 1;
        } else {
            this.cycleIndex = (this.cycleIndex + 1) % this.cycleElements.length;
            if (this.cycleIndex === 0) this.cycleIndex = 1;
        }
        
        const el = this.cycleElements[this.cycleIndex];

        // Rotate graphic dial
        this.tweens.add({
            targets: this.cycleContainer,
            rotation: -(this.cycleIndex - 1) * (Math.PI / 2),
            duration: 500,
            ease: 'Cubic.easeOut'
        });

        // Pulsing active particle flash
        this.triggerCycleParticles(el);
    }

    checkDefeatCondition(who) {
        const char = this.players[who];
        if (char.isEliminated) return true;

        const totalCards = char.hand.length + char.board.length;
        if (totalCards === 0) {
            if (this.mode === 'test') {
                if (who === 'ai') {
                    this.sandboxDashboard.showSandboxNotification("Dummy Defeated! Reviving...");
                    this.duelHistory.logMessage("--- DUMMY DEFEATED! Reviving Dummy... ---");
                    this.sandboxDashboard.resetDummyState();
                } else {
                    this.sandboxDashboard.showSandboxNotification("You Died! Reviving...");
                    this.duelHistory.logMessage("--- PLAYER DEFEATED! Reviving Player... ---");
                    this.sandboxDashboard.resetPlayerState();
                }
                
                // Clear any locked sandbox phases
                this.phase = 'action';
                this.cardsToDiscardCount = 0;
                this.selectedBoardMana = [];
                if (this.discardPromptText) this.discardPromptText.setVisible(false);
                this.updateComboPreview();
                this.enablePlayerControls(true);

                // Advance turn cleanly
                this.time.delayedCall(800, () => {
                    this.endTurn();
                });
                return true;
            }

            // C3 fix: Don't immediately call showGameOver here — that was premature in FFA
            // (ai_contest) where multiple players can still be alive. Just log elimination
            // and return true; endTurn() already handles the final win check via
            // `this.playerIds.length <= 1` after filtering out dead players.
            char.isEliminated = true;
            const localId = this.getLocalPlayerId();
            if (who === localId) {
                this.duelHistory.logMessage(`--- YOU HAVE BEEN ELIMINATED ---`);
            } else {
                this.duelHistory.logMessage(`--- ${who.toUpperCase()} HAS BEEN ELIMINATED ---`);
            }
            return true;
        }
        return false;
    }

    // --- RENDER VISUAL LAYOUT ---
    setupParticles() {
        this.spellEffects.setupParticles();
    }

    triggerSpellCastAnimation(spell, startX, startY, onComplete) {
        this.spellEffects.playCastAnimation(spell, startX, startY, onComplete);
    }

    fireSpellProjectiles(attackerId, defenderId, attackerSpell, defenderSpell, drainTargets, onComplete) {
        const w = this.scale.width;
        const h = this.scale.height;

        let completed = 0;
        let expected = 0;

        const checkDone = () => {
            completed++;
            if (completed >= expected && onComplete) onComplete();
        };

        const getPos = (id) => {
            if (id === this.getLocalPlayerId()) return { x: w / 2, y: h - 50, avatarX: w / 2, avatarY: h - 150 };
            const targetPos = this.getPlayerPositionIndex(id);
            if (targetPos === 1) return { x: 50, y: h / 2, avatarX: 100, avatarY: h / 2 };
            if (targetPos === 2) return { x: w / 2, y: 50, avatarX: w / 2, avatarY: 150 };
            if (targetPos === 3) return { x: w - 50, y: h / 2, avatarX: w - 100, avatarY: h / 2 };
            return { x: w / 2, y: h / 2, avatarX: w / 2, avatarY: h / 2 }; 
        };

        const attPos = getPos(attackerId);
        const defPos = getPos(defenderId);

        if (attackerSpell) {
            let tx = defPos.avatarX;
            let ty = defPos.avatarY;
            if (drainTargets && drainTargets.length > 0) {
                expected += drainTargets.length;
                drainTargets.forEach(elementStr => {
                    let targetX = defPos.x;
                    let targetY = defPos.y;
                    
                    const defChar = this.players[defenderId];
                    if (defChar) {
                        const uniqueElements = [...new Set(defChar.board)];
                        const elIndex = uniqueElements.indexOf(elementStr);
                        if (elIndex !== -1) {
                            const centerX = w / 2 - 20;
                            const centerY = h / 2 - 40;
                            const spaceX = 75;
                            const pos = this.getPlayerPositionIndex(defenderId);
                            
                            if (pos === 0) {
                                targetX = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                                targetY = centerY + 180;
                            } else if (pos === 1) {
                                targetX = centerX - 250;
                                targetY = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                            } else if (pos === 2) {
                                targetX = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                                targetY = centerY - 180;
                            } else if (pos === 3) {
                                targetX = centerX + 250;
                                targetY = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                            }
                        }
                    }
                    this.spellEffects.playProjectileAndImpact(attackerSpell, attPos.x, attPos.y, targetX, targetY, checkDone);
                });
            } else {
                expected++;
                let sx = attPos.x;
                let sy = attPos.y;
                if (attackerSpell.damage === 0 && attackerSpell.drain === 0 && attackerSpell.name !== 'Scour' && attackerSpell.name !== 'Hurricane') {
                    tx = attPos.avatarX;
                    ty = attPos.avatarY;
                    sx = tx;
                    sy = ty;
                }
                this.spellEffects.playProjectileAndImpact(attackerSpell, sx, sy, tx, ty, checkDone);
            }
        }

        if (defenderSpell) {
            expected++;
            let tx = attPos.avatarX;
            let ty = attPos.avatarY;
            let sx = defPos.x;
            let sy = defPos.y;
            if (defenderSpell.damage === 0 && defenderSpell.drain === 0 && defenderSpell.name !== 'Scour' && defenderSpell.name !== 'Hurricane') {
                tx = defPos.avatarX;
                ty = defPos.avatarY;
                sx = tx;
                sy = ty;
            }
            this.spellEffects.playProjectileAndImpact(defenderSpell, sx, sy, tx, ty, checkDone);
        }

        if (expected === 0 && onComplete) onComplete();
    }

    drawCycleIndicator() {
        const w = this.scale.width;
        const h = this.scale.height;
        const cx = w / 2 - 20;
        const cy = h / 2 - 40;

        this.cycleContainer = this.add.container(cx, cy);
        this.cycleLabels = [];

        // Sigil overlay
        this.bgSigil = this.add.image(0, 0, 'sigil').setScale(440 / 864);
        this.bgSigil.setAlpha(0.35);
        this.cycleContainer.add(this.bgSigil);
        
        // Subtle breathing animation for the sigil
        this.tweens.add({
            targets: this.bgSigil,
            alpha: 0.16,
            duration: 2000,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        // Inked brass astrolabe rings & degree ticks (rotates with the Cycle)
        const astrolabeG = this.add.graphics();
        astrolabeG.lineStyle(2.5, 0x161010, 0.55);
        astrolabeG.strokeCircle(0, 0, 86);
        astrolabeG.lineStyle(1.5, 0xd4af37, 0.65);
        astrolabeG.strokeCircle(0, 0, 83);
        astrolabeG.lineStyle(1.5, 0x161010, 0.45);
        astrolabeG.strokeCircle(0, 0, 60);

        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const inner = (i % 4 === 0) ? 74 : 78;
            astrolabeG.lineStyle(i % 4 === 0 ? 2 : 1, 0x161010, 0.5);
            astrolabeG.beginPath();
            astrolabeG.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
            astrolabeG.lineTo(Math.cos(a) * 85, Math.sin(a) * 85);
            astrolabeG.strokePath();
        }
        this.cycleContainer.add(astrolabeG);

        // 4 Elements around the astrolabe ring
        const ringPositions = [
            { x: 0, y: -60, color: 0xdf1b2d, icon: 'icon_fire', label: 'FIRE' },
            { x: 60, y: 0, color: 0xa67032, icon: 'icon_earth', label: 'EARTH' },
            { x: 0, y: 60, color: 0xbf8cff, icon: 'icon_air', label: 'AIR' },
            { x: -60, y: 0, color: 0x1084e9, icon: 'icon_water', label: 'WATER' }
        ];

        ringPositions.forEach((pos) => {
            const medallion = this.add.graphics();
            medallion.fillStyle(0x1c130d, 0.88);
            medallion.fillCircle(pos.x, pos.y, 24);
            medallion.lineStyle(2.5, 0x161010, 0.95);
            medallion.strokeCircle(pos.x, pos.y, 24);
            medallion.lineStyle(1.5, pos.color, 0.9);
            medallion.strokeCircle(pos.x, pos.y, 21.5);
            this.cycleContainer.add(medallion);

            const label = this.add.image(pos.x, pos.y, pos.icon).setDisplaySize(38, 38);
            this.cycleContainer.add(label);
            this.cycleLabels.push(label);
        });

        // Fixed 12-o'clock Active Cycle Halo (does not spin; frames the currently active element)
        this.activeCycleCrownG = this.add.graphics().setDepth(18);

        // Center round medallion + Roman numeral
        const centerHub = this.add.graphics().setDepth(19);
        centerHub.fillStyle(0x1e140e, 0.92);
        centerHub.fillCircle(cx, cy, 32);
        centerHub.lineStyle(3, 0x161010, 1);
        centerHub.strokeCircle(cx, cy, 32);
        centerHub.lineStyle(1.5, 0xd4af37, 0.9);
        centerHub.strokeCircle(cx, cy, 28.5);

        this.cycleRoundText = this.add.text(cx, cy, this.toRoman(this.round), {
            fontFamily: '"Cinzel", serif',
            fontSize: '34px',
            fontWeight: '800',
            color: '#f4ebd8',
            stroke: '#161010',
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(20);

        this.updateCycleDisplayColor(this.cycleElements[this.cycleIndex]);
    }

    updateCycleDisplayColor(element) {
        if (!this.bgSigil) return;

        const color = ELEMENT_COLORS[element] || 0x4a4a4a;
        this.bgSigil.setTintFill(color);

        if (this.activeCycleCrownG) {
            const cx = this.scale.width / 2 - 20;
            const cy = this.scale.height / 2 - 40;
            const topY = cy - 60;
            this.activeCycleCrownG.clear();
            if (element && element !== 'neutral') {
                // Burnished gold + elemental halo around the active top slot
                this.activeCycleCrownG.lineStyle(4, 0x161010, 0.95);
                this.activeCycleCrownG.strokeCircle(cx, topY, 27);
                this.activeCycleCrownG.lineStyle(2.5, 0xffdd77, 1);
                this.activeCycleCrownG.strokeCircle(cx, topY, 26);

                // Top diamond pointer indicating active cycle
                this.activeCycleCrownG.fillStyle(color, 1);
                this.activeCycleCrownG.lineStyle(2, 0x161010, 1);
                this.activeCycleCrownG.beginPath();
                this.activeCycleCrownG.moveTo(cx, topY - 38);
                this.activeCycleCrownG.lineTo(cx + 7, topY - 30);
                this.activeCycleCrownG.lineTo(cx, topY - 24);
                this.activeCycleCrownG.lineTo(cx - 7, topY - 30);
                this.activeCycleCrownG.closePath();
                this.activeCycleCrownG.fillPath();
                this.activeCycleCrownG.strokePath();
            }
        }
    }

    triggerCycleParticles(element) {
        if (element === 'neutral') return;
        const emitter = this.spellEffects.emitters[element];
        emitter.explode(40, this.scale.width / 2, this.scale.height / 2 - 40);
        this.updateCycleDisplayColor(element);
    }

    playElementalBurst(x, y, element) {
        this.spellEffects.playElementalBurst(x, y, element);
    }


    getPlayerPositionIndex(pid) {
        const localId = this.getLocalPlayerId();
        if (pid === localId) return 0;
        
        let localIdx = this.playerIds.indexOf(localId);
        if (localIdx === -1) localIdx = 0; // Fallback
        let pidIdx = this.playerIds.indexOf(pid);
        
        // Return 0 for bottom, 1 for left, 2 for top, 3 for right
        let diff = (pidIdx - localIdx + this.playerIds.length) % this.playerIds.length;
        if (this.playerIds.length === 2 && diff === 1) return 2; // In 1v1, opponent is top
        return diff;
    }

    formatPlayerLabel(pid) {
        if (pid === 'ai') return this.mode === 'test' ? 'TEST GOLEM' : 'GOLEM';
        if (pid === 'ai1') return 'GOLEM I';
        if (pid === 'ai2') return 'GOLEM II';
        if (pid === 'ai3') return 'GOLEM III';
        if (pid === 'host') return 'HOST';
        if (pid && pid.startsWith('guest')) return `MAGE ${pid.replace('guest', '')}`;
        return String(pid || '').toUpperCase();
    }

    drawAllStats() {
        const w = this.scale.width;
        const h = this.scale.height;
        this.playerGroups = {};

        this.playerIds.forEach(pid => {
            const char = this.players[pid];
            const pos = this.getPlayerPositionIndex(pid);
            
            let containerX = 0, containerY = 0;
            if (pos === 0) { containerX = w / 2 - 20; containerY = h - 200; } // Bottom
            else if (pos === 1) { containerX = 40; containerY = h / 2 - 50; } // Left
            else if (pos === 2) { containerX = w / 2 - 20; containerY = 30; } // Top (mirrors bottom)
            else if (pos === 3) { containerX = w - 120; containerY = h / 2 - 50; } // Right

            const zone = this.add.container(containerX, containerY);
            
            char.shieldG = this.add.graphics();
            zone.add(char.shieldG);

            char.shieldIcon = this.add.image(0, 0, 'ui_shield_emblem')
                .setDisplaySize(26, 28)
                .setVisible(false);
            zone.add(char.shieldIcon);

            char.shieldT = this.add.text(0, 0, '', {
                fontFamily: '"Cinzel", serif',
                fontSize: '15px',
                fontWeight: '800',
                color: '#ffdd88',
                stroke: '#161010',
                strokeThickness: 3
            });
            zone.add(char.shieldT);

            // Framed nameplate backing + highlight
            char.nameHighlightG = this.add.graphics();
            zone.add(char.nameHighlightG);
            
            const isLocal = pos === 0;
            char.displayName = isLocal ? '' : this.formatPlayerLabel(pid);
            let nx = 0, ny = 0;
            if (pos === 0) { nx = 0; ny = 0; }
            else if (pos === 1) { nx = -20; ny = -150; }
            else if (pos === 2) { nx = -265; ny = 8; }
            else if (pos === 3) { nx = -10; ny = -150; }

            char.nameT = this.add.text(nx, ny, char.displayName, {
                fontFamily: '"Cinzel", serif',
                fontSize: '15px',
                fontWeight: '800',
                color: '#f4ebd8',
                letterSpacing: 1
            });
            
            zone.add(char.nameT);

            this.playerGroups[pid] = { zone: zone, handGroup: null, boardGroup: null };
        });
    }

    drawNameplatePlaque(pid, isActiveTurn) {
        const char = this.players[pid];
        if (!char || !char.nameHighlightG || !char.nameT) return;
        const pos = this.getPlayerPositionIndex(pid);
        char.nameHighlightG.clear();
        if (pos === 0) return;

        const padX = 12;
        const padY = 6;
        const bw = Math.max(96, char.nameT.width + padX * 2);
        const bh = char.nameT.height + padY * 2;
        const bx = char.nameT.x - padX;
        const by = char.nameT.y - padY;

        char.nameHighlightG.fillStyle(isActiveTurn ? 0x332214 : 0x1e140e, 0.94);
        char.nameHighlightG.fillRoundedRect(bx, by, bw, bh, 6);
        char.nameHighlightG.lineStyle(3, 0x161010, 1);
        char.nameHighlightG.strokeRoundedRect(bx, by, bw, bh, 6);
        char.nameHighlightG.lineStyle(1.5, isActiveTurn ? 0xffdd77 : 0x7a5c38, 0.95);
        char.nameHighlightG.strokeRoundedRect(bx + 3, by + 3, bw - 6, bh - 6, 4);
        char.nameT.setColor(isActiveTurn ? '#ffdd77' : '#f4ebd8');
    }

    updateTurnHighlights() {
        if (!this.turnIndicatorG) {
            this.turnIndicatorG = this.add.graphics();
            this.turnIndicatorG.setDepth(15);
        }
        this.turnIndicatorG.clear();

        this.playerIds.forEach(pid => {
            const pos = this.getPlayerPositionIndex(pid);
            const isActive = (this.turn === pid);
            this.drawNameplatePlaque(pid, isActive);
            
            if (isActive) {
                // Draw inked two-tone brass compass needle pointing to the active player
                const cx = this.scale.width / 2 - 20;
                const cy = this.scale.height / 2 - 40;
                let angle = 0;
                if (pos === 0) angle = Math.PI / 2; // Bottom (South)
                else if (pos === 1) angle = Math.PI; // Left (West)
                else if (pos === 2) angle = -Math.PI / 2; // Top (North)
                else if (pos === 3) angle = 0; // Right (East)

                const tipR = 112;
                const baseR = 90;
                const notchR = 95;
                const tx = cx + Math.cos(angle) * tipR;
                const ty = cy + Math.sin(angle) * tipR;
                const nx = cx + Math.cos(angle) * notchR;
                const ny = cy + Math.sin(angle) * notchR;
                const bx = cx + Math.cos(angle) * baseR;
                const by = cy + Math.sin(angle) * baseR;
                const perpX = Math.cos(angle + Math.PI / 2) * 11;
                const perpY = Math.sin(angle + Math.PI / 2) * 11;

                // Bright gold facet
                this.turnIndicatorG.fillStyle(0xffdd77, 1);
                this.turnIndicatorG.fillTriangle(tx, ty, bx + perpX, by + perpY, nx, ny);
                // Shaded brass facet
                this.turnIndicatorG.fillStyle(0xb88424, 1);
                this.turnIndicatorG.fillTriangle(tx, ty, bx - perpX, by - perpY, nx, ny);
                // Bold dark ink outline
                this.turnIndicatorG.lineStyle(2.5, 0x161010, 1);
                this.turnIndicatorG.beginPath();
                this.turnIndicatorG.moveTo(tx, ty);
                this.turnIndicatorG.lineTo(bx + perpX, by + perpY);
                this.turnIndicatorG.lineTo(nx, ny);
                this.turnIndicatorG.lineTo(bx - perpX, by - perpY);
                this.turnIndicatorG.closePath();
                this.turnIndicatorG.strokePath();
            }
        });
    }

    createPlaqueButton(x, y, btnW, btnH, label, onClick, variant = 'default') {
        const container = this.add.container(x, y).setDepth(2000);
        const g = this.add.graphics();
        const isDanger = variant === 'danger';
        const text = this.add.text(0, 0, label, {
            fontFamily: '"Cinzel", serif',
            fontSize: '13.5px',
            fontWeight: '800',
            color: isDanger ? '#ff8a8a' : '#f4ebd8',
            letterSpacing: 1.2
        }).setOrigin(0.5);
        container.add([g, text]);

        let enabled = true;
        const drawPlaque = (fill, innerStroke, txtColor) => {
            g.clear();
            g.fillStyle(fill, 0.95);
            g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
            g.lineStyle(3, 0x161010, 1);
            g.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
            g.lineStyle(1.2, innerStroke, 0.85);
            g.strokeRoundedRect(-btnW / 2 + 3, -btnH / 2 + 3, btnW - 6, btnH - 6, 4);
            // Tiny corner rivets
            g.fillStyle(innerStroke, 0.85);
            g.fillCircle(-btnW / 2 + 7, -btnH / 2 + 7, 1.5);
            g.fillCircle(btnW / 2 - 7, -btnH / 2 + 7, 1.5);
            g.fillCircle(-btnW / 2 + 7, btnH / 2 - 7, 1.5);
            g.fillCircle(btnW / 2 - 7, btnH / 2 - 7, 1.5);
            text.setColor(txtColor);
        };

        const drawNormal = () => drawPlaque(0x241811, isDanger ? 0xa3262e : 0x8f7142, isDanger ? '#ff8a8a' : '#f4ebd8');
        const drawHover = () => drawPlaque(isDanger ? 0x7a1820 : 0x382517, isDanger ? 0xff6b6b : 0xffdd77, isDanger ? '#ffffff' : '#ffdd77');

        drawNormal();

        const zone = this.add.zone(0, 0, btnW, btnH).setInteractive({ useHandCursor: true });
        container.add(zone);

        zone.on('pointerover', () => {
            if (!enabled) return;
            drawHover();
            this.playSound('click');
        });
        zone.on('pointerout', () => {
            if (!enabled) return;
            drawNormal();
        });
        zone.on('pointerdown', () => {
            if (!enabled) return;
            onClick();
        });

        return {
            container,
            setEnabled: (state) => {
                enabled = state;
                container.setAlpha(state ? 1 : 0.48);
                if (state) zone.setInteractive({ useHandCursor: true });
                else zone.disableInteractive();
            },
            setText: (t) => text.setText(t)
        };
    }

    createTopRightUI() {
        const w = this.scale.width;
        
        // Resign Button (Crimson-accented dark-oak plaque)
        this.btnResign = this.createPlaqueButton(w - 76, 36, 108, 36, 'RESIGN', () => {
            if (this.mode === 'online') {
                this.cleanupOnline();
            }
            this.scene.start('Start');
        }, 'danger');
    }



    updatePlayerLifeDisplay(pid) {
        if (!pid) return;
        const char = this.players[pid];
        char.life = char.hand.length + char.board.length;
        const pos = this.getPlayerPositionIndex(pid);
        if (pos !== 0 && char.nameT && char.displayName) {
            char.nameT.setText(`${char.displayName}  ·  ${char.life}`);
            this.drawNameplatePlaque(pid, this.turn === pid);
        }
    }

    updateShieldDisplay(pid) {
        if (!pid) return;
        const char = this.players[pid];
        if (!char.shieldG) return;
        char.shieldG.clear();
        if (char.shield > 0) {
            const pos = this.getPlayerPositionIndex(pid);
            let sx = 0, sy = 0;
            if (pos === 0) { sx = -68; sy = 166; }
            else if (pos === 1) { sx = 120; sy = -150; }
            else if (pos === 2) { sx = -265; sy = 44; }
            else if (pos === 3) { sx = -120; sy = -150; }

            const bw = 136;
            const bh = 32;
            char.shieldG.fillStyle(0x241811, 0.94);
            char.shieldG.fillRoundedRect(sx, sy, bw, bh, 7);
            char.shieldG.lineStyle(3, 0x161010, 1);
            char.shieldG.strokeRoundedRect(sx, sy, bw, bh, 7);
            char.shieldG.lineStyle(1.5, 0xd4af37, 0.9);
            char.shieldG.strokeRoundedRect(sx + 3, sy + 3, bw - 6, bh - 6, 5);

            if (char.shieldIcon) {
                char.shieldIcon.setPosition(sx + 20, sy + bh / 2).setVisible(true);
            }
            char.shieldT.setPosition(sx + 38, sy + 7);
            char.shieldT.setText(`SHIELD ${char.shield}`);
        } else {
            if (char.shieldIcon) char.shieldIcon.setVisible(false);
            char.shieldT.setText('');
        }
    }

    drawDeckDiscardPiles() {
        const w = this.scale.width;
        const h = this.scale.height;

        // Create actual image representations for Deck and Discard
        this.deckCardImg = this.add.image(w / 2 - 180, h / 2 - 40, 'card_back')
            .setScale(0.75)
            .setVisible(true);

        this.discardCardImg = this.add.image(w / 2 + 140, h / 2 - 40, 'card_back')
            .setScale(0.75)
            .setVisible(false);

        // Graphics to draw empty slot outline + inked label plaques
        this.discardOutlineG = this.add.graphics();
        this.pileLabelsG = this.add.graphics();

        const drawPileTag = (cx, cy, tw) => {
            this.pileLabelsG.fillStyle(0x1e140e, 0.9);
            this.pileLabelsG.fillRoundedRect(cx - tw / 2, cy - 2, tw, 24, 5);
            this.pileLabelsG.lineStyle(2, 0x161010, 1);
            this.pileLabelsG.strokeRoundedRect(cx - tw / 2, cy - 2, tw, 24, 5);
            this.pileLabelsG.lineStyle(1, 0xd4af37, 0.55);
            this.pileLabelsG.strokeRoundedRect(cx - tw / 2 + 2, cy, tw - 4, 20, 3);
        };
        drawPileTag(w / 2 - 180, h / 2 + 28, 96);
        drawPileTag(w / 2 + 140, h / 2 + 28, 114);

        // Text labels positioned on inked oak tags under the card images
        this.deckT = this.add.text(w / 2 - 180, h / 2 + 38, '', {
            fontFamily: '"Cinzel", serif',
            fontSize: '12px',
            fontWeight: '700',
            color: '#f4ebd8',
            letterSpacing: 0.8,
            align: 'center'
        }).setOrigin(0.5);

        this.discardT = this.add.text(w / 2 + 140, h / 2 + 38, '', {
            fontFamily: '"Cinzel", serif',
            fontSize: '12px',
            fontWeight: '700',
            color: '#f4ebd8',
            letterSpacing: 0.8,
            align: 'center'
        }).setOrigin(0.5);

        this.updateDeckDiscardDisplay();
    }

    updateDeckDiscardDisplay() {
        const w = this.scale.width;
        const h = this.scale.height;

        if (!this.deckCardImg || !this.discardCardImg) return;

        // Update Deck representation
        if (this.sharedDeck.length > 0) {
            this.deckCardImg.setVisible(true);
            this.deckT.setText(`DECK · ${this.sharedDeck.length}`);
        } else {
            this.deckCardImg.setVisible(false);
            this.deckT.setText('DECK · 0');
        }

        // Update Discard representation
        this.discardOutlineG.clear();
        if (this.sharedDiscard.length > 0) {
            const topEl = this.sharedDiscard[this.sharedDiscard.length - 1];
            this.discardCardImg.setTexture(`card_${topEl}`);
            this.discardCardImg.setVisible(true);
            this.discardT.setText(`DISCARD · ${this.sharedDiscard.length}`);
        } else {
            this.discardCardImg.setVisible(false);
            this.discardT.setText('DISCARD · 0');

            // Draw a crisp inked & brass empty discard slot outline
            const cardW = 100 * 0.75;
            const cardH = 150 * 0.75;
            const sx = w / 2 + 140 - cardW / 2;
            const sy = h / 2 - 40 - cardH / 2;
            this.discardOutlineG.fillStyle(0x1e140e, 0.12);
            this.discardOutlineG.fillRoundedRect(sx, sy, cardW, cardH, 8);
            this.discardOutlineG.lineStyle(2.5, 0x161010, 0.55);
            this.discardOutlineG.strokeRoundedRect(sx, sy, cardW, cardH, 8);
            this.discardOutlineG.lineStyle(1, 0xa67032, 0.55);
            this.discardOutlineG.strokeRoundedRect(sx + 4, sy + 4, cardW - 8, cardH - 8, 5);
        }
    }

    drawUIControls() {
        const w = this.scale.width;
        const h = this.scale.height;

        // Primed & Incoming Spell Grimoire Panels (native 396x198 for crisp typography)
        const panelW = 396;
        const panelH = 198;
        this.spellPanelW = panelW;
        this.spellPanelH = panelH;

        const buildGrimoirePanel = (px, py, isIncoming) => {
            const container = this.add.container(px, py).setVisible(false).setDepth(50);
            const bg = this.add.graphics();
            container.add(bg);

            const watermark = this.add.image(panelW - 62, panelH / 2 - 4, 'icon_fire')
                .setDisplaySize(108, 108)
                .setAlpha(0.18)
                .setVisible(false);
            container.add(watermark);

            const headerTag = this.add.text(panelW - 18, 14, isIncoming ? 'INCOMING SPELL' : '', {
                fontFamily: '"Cinzel", serif',
                fontSize: '11px',
                fontWeight: '700',
                color: '#ff9a9e',
                letterSpacing: 1
            }).setOrigin(1, 0);
            container.add(headerTag);

            const title = this.add.text(18, 14, '', {
                fontFamily: '"Cinzel", serif',
                fontSize: '23px',
                fontWeight: '800',
                color: '#f4ebd8',
                stroke: '#161010',
                strokeThickness: 3
            });
            container.add(title);

            // Up to 3 elemental combo icon pips + combo label
            const pipIcons = [];
            for (let i = 0; i < 3; i++) {
                const pip = this.add.image(28 + i * 24, 54, 'icon_fire')
                    .setDisplaySize(19, 19)
                    .setVisible(false);
                container.add(pip);
                pipIcons.push(pip);
            }

            const combo = this.add.text(18, 45, '', {
                fontFamily: '"Inter", sans-serif',
                fontSize: '12px',
                fontWeight: '700',
                color: '#c9b79c',
                letterSpacing: 0.6
            });
            container.add(combo);

            const desc = this.add.text(18, 74, '', {
                fontFamily: '"Inter", sans-serif',
                fontSize: '14.5px',
                fontWeight: '500',
                color: '#f0e4d0',
                lineSpacing: 3,
                wordWrap: { width: panelW - 96 }
            });
            container.add(desc);

            const advantage = this.add.text(18, isIncoming ? 166 : 134, '', {
                fontFamily: '"Cinzel", serif',
                fontSize: '13px',
                fontWeight: '700',
                color: '#d4af37',
                letterSpacing: 0.8
            });
            container.add(advantage);

            let castCta = null;
            if (!isIncoming) {
                castCta = this.add.text(panelW / 2, panelH - 22, '✦ CLICK TO CAST ✦', {
                    fontFamily: '"Cinzel", serif',
                    fontSize: '14px',
                    fontWeight: '800',
                    color: '#ffdd77',
                    letterSpacing: 2,
                    stroke: '#161010',
                    strokeThickness: 3
                }).setOrigin(0.5);
                container.add(castCta);
            }

            return { container, bg, watermark, headerTag, title, pipIcons, combo, desc, advantage, castCta };
        };

        const primed = buildGrimoirePanel(w - 550, h / 2 + 10, false);
        this.primedSpellPanel = primed.container;
        this.primedSpellBg = primed.bg;
        this.primedSpellIcon = primed.watermark;
        this.primedSpellTitle = primed.title;
        this.primedSpellPips = primed.pipIcons;
        this.primedSpellCombo = primed.combo;
        this.primedSpellDesc = primed.desc;
        this.primedSpellAdvantage = primed.advantage;
        this.primedSpellCastCta = primed.castCta;
        this.primedSpellHovered = false;

        const incoming = buildGrimoirePanel(w - 550, h / 2 - 204, true);
        this.incomingSpellPanel = incoming.container;
        this.incomingSpellBg = incoming.bg;
        this.incomingSpellIcon = incoming.watermark;
        this.incomingSpellTitle = incoming.title;
        this.incomingSpellPips = incoming.pipIcons;
        this.incomingSpellCombo = incoming.combo;
        this.incomingSpellDesc = incoming.desc;
        this.incomingSpellAdvantage = incoming.advantage;

        // Top-right Grimoire Utility Plaque Buttons (matching RESIGN)
        this.btnHowToPlay = this.createPlaqueButton(w - 214, 36, 144, 36, 'HOW TO PLAY', () => this.handleHowToPlayOption());
        this.btnSpellBook = this.createPlaqueButton(w - 362, 36, 128, 36, 'SPELL BOOK', () => this.handleSpellBookOption());

        this.btnCastSpell = { setEnabled: () => {} };

        this.btnPassDraw = this.createActionButton(480, h - 70, 'PASS & DRAW', () => this.handlePassDrawOption());

        // Make primedSpellPanel clickable to replace CAST SPELL (matches native 396x198 size)
        this.primedSpellPanel.setInteractive({
            hitArea: new Phaser.Geom.Rectangle(0, 0, panelW, panelH),
            hitAreaCallback: Phaser.Geom.Rectangle.Contains,
            useHandCursor: true
        });
        this.primedSpellPanel.on('pointerover', () => {
            this.primedSpellHovered = true;
            if (this.currentPrimedSpell) {
                this.updatePanelVisuals(false, this.currentPrimedSpell);
            }
        });
        this.primedSpellPanel.on('pointerout', () => {
            this.primedSpellHovered = false;
            if (this.currentPrimedSpell) {
                this.updatePanelVisuals(false, this.currentPrimedSpell);
            }
        });
        this.primedSpellPanel.on('pointerdown', () => {
            let canCast = false;
            // Allow casting during reaction phase bypassing spellCastThisTurn
            if (this.phase === 'reaction' || this.phase === 'reaction_request_active') {
                canCast = (this.selectedBoardMana.length > 0 && this.selectedBoardMana.length <= 3);
            } else if (this.phase === 'action') {
                canCast = (!this.spellCastThisTurn && this.selectedBoardMana.length > 0 && this.selectedBoardMana.length <= 3);
            }
            
            if (canCast) {
                this.primedSpellHovered = false;
                this.handleCastSpellOption();
            }
        });

        // Select Discard prompt overlay container
        this.discardPromptText = this.add.text(w / 2 - 20, h / 2 + 250, '', {
            fontFamily: '"Cinzel", serif',
            fontSize: '20px',
            fontWeight: '800',
            color: '#ff8a8a',
            backgroundColor: '#1e140e',
            stroke: '#161010',
            strokeThickness: 3,
            padding: { x: 16, y: 8 },
            align: 'center'
        }).setOrigin(0.5).setVisible(false).setDepth(200);

        // Defend Reaction Alert/Countdown timer
        this.reactionTimerBg = this.add.graphics();
        this.reactionTimerText = this.add.text(w / 2 - 20, h / 2 - 240, '', {
            fontFamily: '"Cinzel", serif',
            fontSize: '26px',
            fontWeight: '800',
            color: '#ffdd77',
            stroke: '#161010',
            strokeThickness: 4,
            align: 'center'
        }).setOrigin(0.5).setVisible(false).setDepth(200);
    }

    createActionButton(x, y, label, onClick) {
        const g = this.add.graphics();
        const text = this.add.text(x, y, label, {
            fontFamily: '"Cinzel", serif',
            fontSize: '15px',
            fontWeight: '800',
            color: '#f4ebd8',
            letterSpacing: 1.5
        }).setOrigin(0.5);

        const btnW = 204;
        const btnH = 46;

        const drawState = (innerColor, fill, textColor) => {
            g.clear();
            g.fillStyle(fill, 0.95);
            g.fillRoundedRect(x - btnW / 2, y - btnH / 2, btnW, btnH, 7);
            g.lineStyle(3.5, 0x161010, 1);
            g.strokeRoundedRect(x - btnW / 2, y - btnH / 2, btnW, btnH, 7);
            g.lineStyle(1.5, innerColor, 0.9);
            g.strokeRoundedRect(x - btnW / 2 + 4, y - btnH / 2 + 4, btnW - 8, btnH - 8, 4);
            
            // Corner brass rivets
            g.fillStyle(innerColor, 0.9);
            g.fillCircle(x - btnW / 2 + 9, y - btnH / 2 + 9, 2);
            g.fillCircle(x + btnW / 2 - 9, y - btnH / 2 + 9, 2);
            g.fillCircle(x - btnW / 2 + 9, y + btnH / 2 - 9, 2);
            g.fillCircle(x + btnW / 2 - 9, y + btnH / 2 - 9, 2);
            text.setColor(textColor);
        };

        drawState(0x4a3d30, 0x1c140e, '#7d7063'); // Default disabled state style

        const zone = this.add.zone(x, y, btnW, btnH).setInteractive({ useHandCursor: true });

        let enabled = false;

        zone.on('pointerover', () => {
            if (!enabled) return;
            drawState(0xffdd77, 0x3b2718, '#ffdd77');
            this.playSound('click');
        });

        zone.on('pointerout', () => {
            if (!enabled) return;
            drawState(0xd4af37, 0x241811, '#f4ebd8');
        });

        zone.on('pointerdown', () => {
            if (!enabled) return;
            drawState(0xffffff, 0x5c3c1c, '#ffffff');
            this.time.delayedCall(100, () => {
                onClick();
                if (enabled) drawState(0xd4af37, 0x241811, '#f4ebd8');
            });
        });

        return {
            setEnabled: (state) => {
                enabled = state;
                if (state) {
                    drawState(0xd4af37, 0x241811, '#f4ebd8');
                    zone.setInteractive({ useHandCursor: true });
                } else {
                    drawState(0x4a3d30, 0x1c140e, '#7d7063');
                    zone.disableInteractive();
                }
            },
            setText: (t) => text.setText(t)
        };
    }

    enablePlayerControls(state) {
        if (this.phase === 'discard' || this.phase === 'discard_request_active') {
            this.btnHowToPlay.setEnabled(true);
            this.btnSpellBook.setEnabled(true);
            this.btnCastSpell.setEnabled(false);
            this.btnPassDraw.setEnabled(false);
            return;
        }

        if (this.phase === 'reaction' || this.phase === 'reaction_request_active') {
            this.btnHowToPlay.setEnabled(true);
            this.btnSpellBook.setEnabled(true);
            this.btnCastSpell.setEnabled(this.selectedBoardMana.length > 0 && this.selectedBoardMana.length <= 3);
            this.btnPassDraw.setText('PASS REACTION');
            this.btnPassDraw.setEnabled(true); // Serve as "Pass Reaction" option!
            return;
        }
        if (!state) {
            this.btnHowToPlay.setEnabled(true);
            this.btnSpellBook.setEnabled(true);
            this.btnCastSpell.setEnabled(false);
            this.btnPassDraw.setEnabled(false);
        } else {
            this.btnHowToPlay.setEnabled(true);
            this.btnSpellBook.setEnabled(true);
            
            if (this.manaPlacedThisTurn || this.spellCastThisTurn) {
                this.btnPassDraw.setText('END TURN');
            } else {
                this.btnPassDraw.setText('PASS & DRAW');
            }
            this.btnPassDraw.setEnabled(true);

            this.btnCastSpell.setEnabled(!this.spellCastThisTurn && this.selectedBoardMana.length > 0 && this.selectedBoardMana.length <= 3);
        }
    }

    drawActionLog() {
        const w = this.scale.width;
        this.add.text(w - 370, 25, 'DUEL HISTORY:', {
            fontFamily: '"Inter", sans-serif',
            fontSize: '13px',
            color: '#8a8a9e'
        });

        this.roundText = this.add.text(w / 2, 25, 'ROUND 1', {
            fontFamily: '"Outfit", sans-serif',
            fontSize: '16px',
            fontWeight: '700',
            color: '#ffffff',
            backgroundColor: 'rgba(13,11,28,0.85)',
            padding: { x: 12, y: 6 }
        }).setOrigin(0.5, 0).setDepth(2000);

        this.allLogTextLines = [];
        this.logContainer = this.add.container(w - 370, 50);

        // Drawer backing
        const logBg = this.add.graphics();
        logBg.fillStyle(0x1a1410, 0.8);
        logBg.lineStyle(1, 0x4a4a4a, 0.25);
        logBg.fillRoundedRect(0, 0, 340, 380, 8);
        logBg.strokeRoundedRect(0, 0, 340, 380, 8);
        this.logContainer.add(logBg);

        // Scrolling container for log lines
        this.logScrollContainer = this.add.container(0, 0);
        this.logContainer.add(this.logScrollContainer);

        // Mask to restrict visible area to the inside of the history box
        // Viewport bounds: X = w - 370 + 8, Y = 50 + 10, Width = 324, Height = 360
        const maskShape = this.make.graphics();
        maskShape.fillStyle(0xffffff);
        maskShape.fillRoundedRect(w - 370 + 8, 50 + 10, 324, 360, 8);
        const mask = maskShape.createGeometryMask();
        this.logScrollContainer.setMask(mask);

        // Scrollbar track and handle graphics
        this.logScrollbarGraphics = this.add.graphics();
        this.logContainer.add(this.logScrollbarGraphics);

        // Setup global pointer listeners for drag-scrolling and scrollbar dragging
        this.isDraggingHistory = false;
        this.isDraggingScrollbar = false;
        this.dragStartY = 0;
        this.dragStartScrollY = 0;

        // Mouse wheel scrolling bounds checking
        this.input.on('wheel', (pointer, gameObjects, deltaX, deltaY, deltaZ) => {
            const w = this.scale.width;
            const relativeX = pointer.x - (w - 370);
            const relativeY = pointer.y - 50;
            // Check if pointer is inside the history box
            if (relativeX >= 0 && relativeX <= 340 && relativeY >= 0 && relativeY <= 380) {
                this.duelHistory.scrollDuelHistory(deltaY);
            }
        });

        this.input.on('pointerdown', (pointer) => {
            const w = this.scale.width;
            const relativeX = pointer.x - (w - 370);
            const relativeY = pointer.y - 50;

            // Check if pointer is inside the history box
            if (relativeX >= 0 && relativeX <= 340 && relativeY >= 0 && relativeY <= 380) {
                // If it is inside the scrollbar area (X: 320 to 338, Y: 10 to 370)
                if (relativeX >= 320 && relativeX <= 338 && relativeY >= 10 && relativeY <= 370) {
                    const totalHeight = this.duelHistory.getLogTotalHeight();
                    const viewportHeight = 180;
                    if (totalHeight > viewportHeight) {
                        this.isDraggingScrollbar = true;
                        const handleHeight = Math.max(30, (viewportHeight / totalHeight) * viewportHeight);
                        this.duelHistory.scrollHistoryByScrollbarY(relativeY, handleHeight);
                    }
                } else {
                    // Otherwise, it is a drag-scroll on the text area
                    this.isDraggingHistory = true;
                    this.dragStartY = pointer.y;
                    this.dragStartScrollY = this.logScrollContainer.y;
                }
            }
        });

        this.input.on('pointermove', (pointer) => {
            if (this.isDraggingScrollbar) {
                const relativeY = pointer.y - 50;
                const totalHeight = this.duelHistory.getLogTotalHeight();
                const viewportHeight = 180;
                const handleHeight = Math.max(30, (viewportHeight / totalHeight) * viewportHeight);
                this.duelHistory.scrollHistoryByScrollbarY(relativeY, handleHeight);
            } else if (this.isDraggingHistory) {
                const deltaY = pointer.y - this.dragStartY;
                this.duelHistory.scrollDuelHistoryTo(this.dragStartScrollY + deltaY);
            }
        });

        this.input.on('pointerup', () => {
            this.isDraggingHistory = false;
            this.isDraggingScrollbar = false;
        });
    }

    logMessage(msg) {
        if (this.duelHistory) {
            this.duelHistory.logMessage(msg);
        } else {
            console.log(`[Whelmen] ${msg}`);
        }
    }

    // --- CARD HAND RENDERING ---
    updatePlayerHandDisplay(pid) {
        if (!pid) return;
        const char = this.players[pid];
        const pos = this.getPlayerPositionIndex(pid);
        const pGroup = this.playerGroups[pid];
        
        if (pGroup.overwhelmTween) {
            pGroup.overwhelmTween.stop();
            pGroup.overwhelmTween = null;
        }
        if (pGroup.handGroup) {
            pGroup.handGroup.destroy(true);
        }

        pGroup.handGroup = this.add.group();
        const overwhelmGlowSprites = [];
        const startX = 60;
        const spaceX = pos === 0 ? 55 : 40;

        const count = char.hand.length;
        const totalW = Math.max(0, (count - 1) * spaceX);
        const middle = (count - 1) / 2;
        const curveAmount = 4;
        const rotAmount = 3;

        char.hand.forEach((el, index) => {
            const t = index - middle;
            const curveY = Math.abs(t) * Math.abs(t) * curveAmount;
            const rotDeg = t * rotAmount;

            let x = 0, y = 0, angle = 0;
            if (pos === 0) {
                const startX = 0;
                x = startX - totalW / 2 + index * spaceX;
                y = 90 + curveY;
                angle = rotDeg;
            } else if (pos === 2) {
                x = -totalW / 2 + index * spaceX;
                y = 20 - curveY;
                angle = 180 - rotDeg;
            } else if (pos === 1) {
                y = -totalW / 2 + index * spaceX;
                x = 30 - curveY;
                angle = 90 + rotDeg;
            } else if (pos === 3) {
                y = -totalW / 2 + index * spaceX;
                x = 50 + curveY;
                angle = -90 - rotDeg;
            }

            const isLocal = pid === (this.getLocalPlayerId());
            const tex = isLocal ? `card_${el}` : 'card_back';
            const scaleAmt = isLocal ? 0.8 : 0.55;

            // Lightweight pre-baked blue aura behind card when at risk of being Overwhelmed
            let glowObj = null;
            if (char.consecutiveDiscards === 1) {
                glowObj = this.add.image(x, y, 'card_overwhelm_glow')
                    .setScale(scaleAmt)
                    .setAngle(angle)
                    .setAlpha(0.45);
                pGroup.zone.add(glowObj);
                pGroup.handGroup.add(glowObj);
                overwhelmGlowSprites.push(glowObj);
            }

            const cardObj = this.add.image(x, y, tex).setScale(scaleAmt).setAngle(angle);

            if (isLocal) {
                cardObj.setInteractive({ useHandCursor: true, draggable: true });
                const incoming = this.playerIncomingHandCards || 0;
                if (index >= char.hand.length - incoming) {
                    cardObj.setAlpha(0);
                    if (glowObj) glowObj.setVisible(false);
                }

                cardObj.on('pointerdown', () => {
                    if (this.phase === 'discard' || this.phase === 'discard_request_active') {
                        this.discardCardFromZone('hand', index, pid);
                    }
                });

                cardObj.on('dragstart', (pointer, dragX, dragY) => {
                    if (this.phase === 'action' && !this.manaPlacedThisTurn && this.turn === pid) {
                        cardObj.setData('isDragging', true);
                        cardObj.setData('origX', cardObj.x);
                        cardObj.setData('origY', cardObj.y);
                        cardObj.setData('origAngle', cardObj.angle);
                        cardObj.setData('origDepth', cardObj.depth);
                        cardObj.setDepth(100);
                        cardObj.setAngle(0);
                        if (glowObj) {
                            glowObj.setDepth(99);
                            glowObj.setAngle(0);
                        }
                    }
                });

                cardObj.on('drag', (pointer, dragX, dragY) => {
                    if (cardObj.getData('isDragging')) {
                        cardObj.x = dragX;
                        cardObj.y = dragY;
                        if (glowObj) {
                            glowObj.x = dragX;
                            glowObj.y = dragY;
                        }
                    }
                });

                cardObj.on('dragend', (pointer, dragX, dragY) => {
                    if (cardObj.getData('isDragging')) {
                        cardObj.setData('isDragging', false);
                        const w = this.scale.width;
                        const h = this.scale.height;
                        const sigilX = w / 2 - 20;
                        const sigilY = h / 2 - 40;
                        
                        // Use pointer.x and pointer.y (world coordinates) instead of cardObj.x/y (local container coordinates)
                        const dist = Phaser.Math.Distance.Between(pointer.x, pointer.y, sigilX, sigilY);
                        
                        if (dist < 180) {
                            this.playHandCardToBoard(index);
                        } else {
                            cardObj.setDepth(cardObj.getData('origDepth'));
                            if (glowObj) glowObj.setDepth(cardObj.getData('origDepth'));
                            this.tweens.add({
                                targets: glowObj ? [cardObj, glowObj] : cardObj,
                                x: cardObj.getData('origX'),
                                y: cardObj.getData('origY'),
                                angle: cardObj.getData('origAngle'),
                                scaleX: 0.8,
                                scaleY: 0.8,
                                duration: 250,
                                ease: 'Back.easeOut'
                            });
                        }
                    }
                });

                cardObj.on('pointerover', () => {
                    if (cardObj.getData('isDragging')) return;
                    this.playSound('click');
                    this.tweens.add({
                        targets: glowObj ? [cardObj, glowObj] : cardObj,
                        y: y - 30,
                        scaleX: 0.88,
                        scaleY: 0.88,
                        duration: 100,
                        ease: 'Quad.easeOut'
                    });
                });

                cardObj.on('pointerout', () => {
                    if (cardObj.getData('isDragging')) return;
                    this.tweens.add({
                        targets: glowObj ? [cardObj, glowObj] : cardObj,
                        y: y,
                        scaleX: 0.8,
                        scaleY: 0.8,
                        duration: 100,
                        ease: 'Quad.easeOut'
                    });
                });
            }

            pGroup.zone.add(cardObj);
            pGroup.handGroup.add(cardObj);
        });

        if (overwhelmGlowSprites.length > 0) {
            pGroup.overwhelmTween = this.tweens.add({
                targets: overwhelmGlowSprites,
                alpha: 1,
                yoyo: true,
                repeat: -1,
                duration: 800,
                ease: 'Sine.easeInOut'
            });
        }
    }


    // --- BOARD MANA DISPLAY ---
    updatePlayerBoardDisplay(pid) {
        if (!pid) return;
        const char = this.players[pid];
        const pos = this.getPlayerPositionIndex(pid);
        const pGroup = this.playerGroups[pid];
        
        if (pGroup.boardGroup) {
            pGroup.boardGroup.destroy(true);
        }

        pGroup.boardGroup = this.add.group();

        const w = this.scale.width;
        const h = this.scale.height;
        const centerX = w / 2 - 20;
        const centerY = h / 2 - 40;

        const uniqueElements = [...new Set(char.board)];
        const spaceX = 75;

        uniqueElements.forEach((el, elIndex) => {
            const count = char.board.filter(b => b === el).length;
            const indicesForEl = [];
            char.board.forEach((bEl, i) => { if (bEl === el) indicesForEl.push(i); });

            let x = 0, y = 0, angle = 0;
            if (pos === 0) {
                x = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                y = centerY + 180;
                angle = 0;
            } else if (pos === 1) {
                x = centerX - 250;
                y = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                angle = 90;
            } else if (pos === 2) {
                x = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                y = centerY - 180;
                angle = 180;
            } else if (pos === 3) {
                x = centerX + 250;
                y = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                angle = -90;
            }

            const cardObj = this.add.image(x, y, `card_${el}`).setScale(0.8).setAngle(angle);

            let badgeBg, badgeTxt;
            if (count > 1) {
                let bx = x + 25, by = y - 35;
                if (pos === 1) { bx = x + 35; by = y + 25; }
                else if (pos === 2) { bx = x - 25; by = y + 35; }
                else if (pos === 3) { bx = x - 35; by = y - 25; }

                badgeBg = this.add.circle(bx, by, 12, 0xff0000).setDepth(10);
                badgeTxt = this.add.text(bx, by, count.toString(), {
                    fontFamily: '"Outfit", sans-serif',
                    fontSize: '14px',
                    fontWeight: 'bold',
                    color: '#ffffff'
                }).setOrigin(0.5).setDepth(11);
            }

            const isLocal = pid === (this.getLocalPlayerId());
            if (isLocal) {
                cardObj.setInteractive({ useHandCursor: true });
                const selectedCount = indicesForEl.filter(i => this.selectedBoardMana.includes(i)).length;
                if (selectedCount > 0) {
                    cardObj.setTint(selectedCount === count ? 0x88ff88 : 0xffff88);
                    if (pos === 0) cardObj.y -= 15;
                    else if (pos === 1) cardObj.x -= 15;
                    else if (pos === 2) cardObj.y += 15;
                    else if (pos === 3) cardObj.x += 15;
                    
                    if (badgeBg) {
                        if (pos === 0) { badgeBg.y -= 15; badgeTxt.y -= 15; }
                        else if (pos === 1) { badgeBg.x -= 15; badgeTxt.x -= 15; }
                        else if (pos === 2) { badgeBg.y += 15; badgeTxt.y += 15; }
                        else if (pos === 3) { badgeBg.x += 15; badgeTxt.x += 15; }
                    }
                }

                cardObj.on('pointerdown', () => {
                    if (this.phase === 'discard' || this.phase === 'discard_request_active') {
                        this.discardCardFromZone('board', indicesForEl[0], pid);
                    } else if ((this.phase === 'action' && this.turn === pid) || this.phase === 'reaction' || this.phase === 'reaction_request_active') {
                        if (selectedCount < count) {
                            const toSelect = indicesForEl.find(i => !this.selectedBoardMana.includes(i));
                            this.selectedBoardMana.push(toSelect);
                        } else {
                            indicesForEl.forEach(i => {
                                const idx = this.selectedBoardMana.indexOf(i);
                                if (idx > -1) this.selectedBoardMana.splice(idx, 1);
                            });
                        }
                        this.updatePlayerBoardDisplay(pid);
                        this.updateComboPreview();
                        this.enablePlayerControls(true);
                    }
                });
            }

            // DO NOT ADD TO pGroup.zone because we are using global center coordinates!
            pGroup.boardGroup.add(cardObj);
            if (badgeBg) pGroup.boardGroup.add(badgeBg);
            if (badgeTxt) pGroup.boardGroup.add(badgeTxt);
        });
    }


    updatePanelVisuals(isAI, spell) {
        const panelW = this.spellPanelW || 396;
        const panelH = this.spellPanelH || 198;
        const titleObj = isAI ? this.incomingSpellTitle : this.primedSpellTitle;
        const comboObj = isAI ? this.incomingSpellCombo : this.primedSpellCombo;
        const descObj = isAI ? this.incomingSpellDesc : this.primedSpellDesc;
        const advObj = isAI ? this.incomingSpellAdvantage : this.primedSpellAdvantage;
        const bgObj = isAI ? this.incomingSpellBg : this.primedSpellBg;
        const panelObj = isAI ? this.incomingSpellPanel : this.primedSpellPanel;
        const iconObj = isAI ? this.incomingSpellIcon : this.primedSpellIcon;
        const pipObjs = isAI ? this.incomingSpellPips : this.primedSpellPips;

        if (!isAI) this.currentPrimedSpell = spell;

        const cycle = this.cycleElements[this.cycleIndex];
        const isEmp = this.synergy.calculateSynergy(spell, cycle);
        const colorHex = ELEMENT_COLORS[spell.element] || 0xa67032;

        if (spell.element === 'n/a' || !spell.element) {
            iconObj.setVisible(false);
        } else {
            iconObj.setVisible(true);
            iconObj.setTexture(`icon_${spell.element}`).setDisplaySize(108, 108);
        }

        titleObj.setText(spell.name.toUpperCase());
        titleObj.setColor(
            spell.element === 'fire' ? '#ff645c' :
            spell.element === 'earth' ? '#e5b064' :
            spell.element === 'water' ? '#5cb8ff' :
            spell.element === 'air' ? '#d4b3ff' : '#f4ebd8'
        );

        const comboArr = spell.combo || [];
        if (pipObjs) {
            pipObjs.forEach((pip, i) => {
                if (i < comboArr.length) {
                    pip.setTexture(`icon_${comboArr[i]}`).setDisplaySize(19, 19).setVisible(true);
                } else {
                    pip.setVisible(false);
                }
            });
        }
        const comboOffsetX = comboArr.length > 0 ? 22 + comboArr.length * 24 : 18;
        comboObj.setPosition(comboOffsetX, 46);
        comboObj.setText(comboArr.map(el => el.toUpperCase()).join(' · '));

        descObj.setText(spell.desc);

        if (isEmp) {
            advObj.setText('✦ SYNERGY EMPOWERED');
            advObj.setColor('#ffdd77');
            advObj.setVisible(true);
        } else {
            advObj.setText('✧ STANDARD CAST');
            advObj.setColor('#9c8c78');
            advObj.setVisible(true);
        }

        const isHovered = !isAI && this.primedSpellHovered;
        const frameColor = isAI ? 0xdf1b2d : (isEmp || isHovered ? 0xd4af37 : colorHex);

        bgObj.clear();
        // Dark oak/leather grimoire card fill
        bgObj.fillStyle(isHovered ? 0x2b1d14 : 0x1e140e, 0.96);
        bgObj.fillRoundedRect(0, 0, panelW, panelH, 10);

        // Inner accent border + bold hand-inked outer border
        bgObj.lineStyle(4, 0x161010, 1);
        bgObj.strokeRoundedRect(0, 0, panelW, panelH, 10);
        bgObj.lineStyle(isEmp || isHovered ? 2 : 1.5, frameColor, 0.92);
        bgObj.strokeRoundedRect(5, 5, panelW - 10, panelH - 10, 7);

        // Corner brass studs
        const studColor = isAI ? 0xdf1b2d : 0xd4af37;
        bgObj.fillStyle(studColor, 0.9);
        bgObj.fillCircle(10, 10, 2.2);
        bgObj.fillCircle(panelW - 10, 10, 2.2);
        bgObj.fillCircle(10, panelH - 10, 2.2);
        bgObj.fillCircle(panelW - 10, panelH - 10, 2.2);

        // Inked backing rings under elemental combo pips
        comboArr.forEach((_, i) => {
            bgObj.fillStyle(0x120c08, 0.9);
            bgObj.fillCircle(28 + i * 24, 54, 11);
            bgObj.lineStyle(1.5, 0x161010, 1);
            bgObj.strokeCircle(28 + i * 24, 54, 11);
        });

        // Subtle divider line under header
        bgObj.lineStyle(1, 0xd4af37, 0.25);
        bgObj.lineBetween(16, 68, panelW - 16, 68);

        // Tactile CAST footer bar on primedSpellPanel
        if (!isAI && this.primedSpellCastCta) {
            const isReaction = (this.phase === 'reaction' || this.phase === 'reaction_request_active');
            const canCast = isReaction
                ? (this.selectedBoardMana.length > 0 && this.selectedBoardMana.length <= 3)
                : (this.phase === 'action' && !this.spellCastThisTurn && this.selectedBoardMana.length > 0);

            if (canCast) {
                bgObj.fillStyle(isHovered ? 0xd4af37 : 0x382515, isHovered ? 0.35 : 0.95);
                bgObj.fillRoundedRect(14, panelH - 38, panelW - 28, 28, 6);
                bgObj.lineStyle(1.5, isHovered ? 0xffdd77 : 0xd4af37, 0.95);
                bgObj.strokeRoundedRect(14, panelH - 38, panelW - 28, 28, 6);
                this.primedSpellCastCta.setText(isReaction ? '✦ CLICK TO CAST REACTION ✦' : '✦ CLICK TO CAST SPELL ✦');
                this.primedSpellCastCta.setColor(isHovered ? '#ffffff' : '#ffdd77');
                this.primedSpellCastCta.setVisible(true);
            } else {
                this.primedSpellCastCta.setVisible(false);
            }
        }

        panelObj.setVisible(true);
    }

    updateComboPreview() {
        if (!this.primedSpellPanel) return;

        // Display incoming spell if we're reacting
        if ((this.phase === 'reaction' || this.phase === 'reaction_request_active') && this.reactionTargetSpell) {
            this.incomingSpellPanel.setVisible(true);
            this.updatePanelVisuals(true, this.reactionTargetSpell);
        } else {
            if (this.incomingSpellPanel) this.incomingSpellPanel.setVisible(false);
        }

        if (this.selectedBoardMana.length === 0) {
            this.currentPrimedSpell = null;
            this.primedSpellPanel.setVisible(false);
            return;
        }

        const elements = this.selectedBoardMana.map(idx => this.player.board[idx]);
        const spell = getSpellFromCombo(elements);
        const panelW = this.spellPanelW || 396;
        const panelH = this.spellPanelH || 198;
        
        this.primedSpellBg.clear();
        this.primedSpellPanel.setVisible(true);

        if (spell) {
            this.updatePanelVisuals(false, spell);
        } else {
            this.currentPrimedSpell = null;
            this.primedSpellIcon.setVisible(false);
            if (this.primedSpellPips) this.primedSpellPips.forEach(p => p.setVisible(false));
            if (this.primedSpellCastCta) this.primedSpellCastCta.setVisible(false);
            this.primedSpellTitle.setText('INVALID COMBO');
            this.primedSpellTitle.setColor('#ff645c');
            this.primedSpellCombo.setPosition(18, 46);
            this.primedSpellCombo.setText('FORMULA UNKNOWN');
            this.primedSpellDesc.setText('Select up to 3 elemental mana cards on your board to prime a spell.');
            this.primedSpellAdvantage.setVisible(false);

            this.primedSpellBg.fillStyle(0x1e140e, 0.96);
            this.primedSpellBg.fillRoundedRect(0, 0, panelW, panelH, 10);
            this.primedSpellBg.lineStyle(4, 0x161010, 1);
            this.primedSpellBg.strokeRoundedRect(0, 0, panelW, panelH, 10);
            this.primedSpellBg.lineStyle(1.5, 0xdf1b2d, 0.85);
            this.primedSpellBg.strokeRoundedRect(5, 5, panelW - 10, panelH - 10, 7);
        }
    }

    // --- STRATEGIC PLAY ACTIONS ---
    playHandCardToBoard(index) {
        if (this.manaPlacedThisTurn) return;

        const el = this.player.hand[index];
        this.manaPlacedThisTurn = true;
        this.playSound('draw');
        this.duelHistory.logMessage(`Player plays [${el.toUpperCase()}] mana to board.`);
        this.enablePlayerControls(false);

        // Calculate Start Position (from hand)
        const localId = this.getLocalPlayerId();
        const pGroup = this.playerGroups[localId];
        const posIndex = this.getPlayerPositionIndex(localId);
        
        // Exact matching for curve math from hand display
        const count = this.player.hand.length; 
        const handSpaceX = posIndex === 0 ? 55 : 40;
        const totalW = Math.max(0, (count - 1) * handSpaceX);
        const middle = (count - 1) / 2;
        const offset = index - middle;
        const curveOffset = Math.abs(offset) * Math.abs(offset) * 6;
        
        let relX = 0, relY = 0;
        if (posIndex === 0) {
            relX = 0 - totalW / 2 + index * handSpaceX;
            relY = -20 + curveOffset;
        } else if (posIndex === 2) {
            relX = 150 - totalW / 2 + index * handSpaceX;
            relY = 20 - curveOffset;
        } else if (posIndex === 1) {
            relY = 150 - totalW / 2 + index * handSpaceX;
            relX = -curveOffset;
        } else if (posIndex === 3) {
            relY = 150 - totalW / 2 + index * handSpaceX;
            relX = 80 + curveOffset;
        }
        
        const startX = pGroup.zone.x + relX;
        const startY = pGroup.zone.y + relY;

        // Apply state changes to calculate target layout
        this.player.hand.splice(index, 1);
        this.player.board.push(el);

        const w = this.scale.width;
        const h = this.scale.height;
        const uniqueElements = [...new Set(this.player.board)];
        const elIndex = uniqueElements.indexOf(el);
        const centerX = w / 2 - 20;
        const centerY = h / 2 - 40;
        const pos = this.getPlayerPositionIndex(localId);
        
        const spaceX = 75;

        let targetX = 0, targetY = 0;
        if (pos === 0) {
            targetX = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
            targetY = centerY + 160;
        } else if (pos === 1) {
            targetX = centerX + 180;
            targetY = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
        } else if (pos === 2) {
            targetX = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
            targetY = centerY - 160;
        } else if (pos === 3) {
            targetX = centerX - 180;
            targetY = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
        }

        // Create the phantom card sprite
        const phantom = this.add.image(startX, startY, `card_${el}`)
            .setScale(0.8)
            .setDepth(100);

        // Hide the original card in hand immediately (if it hasn't been destroyed by render yet)
        if (pGroup.handGroup) {
            const handCards = pGroup.handGroup.getChildren();
            if (handCards[index]) handCards[index].setVisible(false);
        }

        // Tween phantom to the board
        this.tweens.add({
            targets: phantom,
            x: targetX,
            y: targetY,
            scaleX: 0.65,
            scaleY: 0.65,
            angle: (Math.random() - 0.5) * 15, // slight dramatic rotation
            duration: 350,
            ease: 'Power2',
            onComplete: () => {
                phantom.destroy();
                this.updatePlayerHandDisplay(this.getLocalPlayerId());
                this.updatePlayerBoardDisplay(this.getLocalPlayerId());
                this.updatePlayerLifeDisplay(this.getLocalPlayerId());
                
                this.playElementalBurst(targetX, targetY, el);

                // Status hooks for mana play
                if (this.player.status.manaPlayDamage > 0) {
                    const oppTarget = this.playerIds.find(id => id !== localId && (this.players[id].hand.length + this.players[id].board.length) > 0);
                    if (oppTarget) {
                        this.forceDiscardRandom(oppTarget, 3);
                        this.duelHistory.logMessage(`Player's mana play deals 3 damage to ${oppTarget.toUpperCase()}!`);
                    }
                }
                // C7 Surge fix: check if opponent's oppManaPlayDamage is active (opponent played Surge)
                const localId2 = this.getLocalPlayerId();
                const oppId2 = this.playerIds.find(p => p !== localId2) || this.playerIds[1];
                if (this.players[oppId2] && this.players[oppId2].status.oppManaPlayDamage > 0) {
                    this.players[oppId2].status.oppManaPlayDamage = 0;
                    this.forceDiscardRandom(localId2, 3);
                    this.duelHistory.logMessage(`Surge punishes Player's mana play for 3 damage!`);
                }

                // Check bonusManaPlays: allow a second mana play
                this.time.delayedCall(450, () => {
                    if (this.player.status.bonusManaPlays > 0) {
                        this.player.status.bonusManaPlays = 0;
                        this.manaPlacedThisTurn = false;
                        this.duelHistory.logMessage(`Player can play a second mana!`);
                        this.phase = 'action';
                        this.enablePlayerControls(true);
                    } else if (this.manaPlacedThisTurn && this.spellCastThisTurn) {
                        this.endTurn();
                    } else {
                        this.phase = 'action';
                        this.enablePlayerControls(true);
                    }
                });
            }
        });
    }

    handleHowToPlayOption() {
        const tutorialModal = document.getElementById('tutorial-overlay-ingame');
        if (tutorialModal) {
            tutorialModal.classList.add('active');
            this.input.enabled = false;
            
            // Set up close actions
            const closeBtn = document.getElementById('close-tutorial-ingame');
            if (closeBtn) {
                closeBtn.onclick = () => {
                    tutorialModal.classList.remove('active');
                    this.input.enabled = true;
                };
            }
            
            tutorialModal.onclick = (e) => {
                if (e.target === tutorialModal) {
                    tutorialModal.classList.remove('active');
                    this.input.enabled = true;
                }
            };
        }
    }

    handleSpellBookOption() {
        const spellbookModal = document.getElementById('spellbook-overlay');
        if (spellbookModal) {
            spellbookModal.classList.add('active');
            this.input.enabled = false;
            
            // Set up close actions
            const closeBtn = document.getElementById('close-spellbook');
            if (closeBtn) {
                closeBtn.onclick = () => {
                    spellbookModal.classList.remove('active');
                    this.input.enabled = true;
                };
            }
            
            spellbookModal.onclick = (e) => {
                if (e.target === spellbookModal) {
                    spellbookModal.classList.remove('active');
                    this.input.enabled = true;
                }
            };
        }
    }

    forceDiscardRandom(who, count, source = 'hand') {
        const char = this.players[who];
        const targetArray = source === 'board' ? char.board : char.hand;
        const actualCount = Math.min(count, targetArray.length);
        
        if (source === 'board') {
            this.duelHistory.logMessage(`${who.toUpperCase()} is forced to drain ${actualCount} board mana!`);
        } else {
            this.duelHistory.logMessage(`${who.toUpperCase()} is forced to discard ${actualCount} hand card(s)!`);
        }

        for (let i = 0; i < actualCount; i++) {
            const randIdx = Math.floor(Math.random() * targetArray.length);
            const discarded = targetArray.splice(randIdx, 1)[0];
            this.animateCardMovement(discarded, source, 'discard', who);
            this.sharedDiscard.push(discarded);
        }
        
        if (who === this.getLocalPlayerId()) {
            if (source === 'hand') this.updatePlayerHandDisplay(this.getLocalPlayerId());
            else this.updatePlayerBoardDisplay(this.getLocalPlayerId());
            this.updatePlayerLifeDisplay(this.getLocalPlayerId());
        } else {
            if (source === 'hand') this.updatePlayerHandDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
            else this.updatePlayerBoardDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
            this.updatePlayerLifeDisplay((this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1]));
        }
        this.updateDeckDiscardDisplay();
        
        if (who === this.getLocalPlayerId() && source === 'board') {
            this.selectedBoardMana = [];
            this.updateComboPreview();
        }
    }

    handlePassDrawOption() {
        if (this.phase === 'reaction' || this.phase === 'reaction_request_active') {
            // Serve as "Pass Reaction" option!
            this.duelHistory.logMessage("Player passes Reaction Window.");
            if (this.phase === 'reaction_request_active') {
                this.phase = 'reaction_response';
                this.reactionResponseSpell = null;
                this.onlineManager.syncToFirebase('reaction_response');
                this.enablePlayerControls(false);
                this.duelHistory.logMessage('Reaction sent. Waiting for resolution...');
            } else {
                this.combat.resolveDefendingReaction(null);
            }
            return;
        }

        if (this.manaPlacedThisTurn || this.spellCastThisTurn) {
            this.duelHistory.logMessage("Player ends turn.");
            this.enablePlayerControls(false);
            this.time.delayedCall(450, () => {
                this.endTurn();
            });
            return;
        }

        this.duelHistory.logMessage("Player chooses Pass to Draw.");
        const extraCard = this.drawCard();
        if (extraCard) {
            // Check autoPlayDraw: drawn mana goes to board instead of hand
            if (this.player.status.autoPlayDraw > 0 && this.player.board.length < 3) {
                this.player.board.push(extraCard);
                this.animateCardMovement(extraCard, 'deck', 'board', 'player');
                this.duelHistory.logMessage(`Player's drawn mana is auto-played to board!`);
            } else {
                this.player.hand.push(extraCard);
                this.animateCardMovement(extraCard, 'deck', 'hand', 'player');
            }

            // Check loseManaOnDraw: lose a hand card when drawing
            if (this.player.status.loseManaOnDraw > 0 && this.player.hand.length > 0) {
                const lostIdx = Math.floor(Math.random() * this.player.hand.length);
                const lost = this.player.hand.splice(lostIdx, 1)[0];
                this.sharedDiscard.push(lost);
                this.duelHistory.logMessage(`Player lost a hand mana from drawing!`);
            }

            this.updatePlayerHandDisplay(this.getLocalPlayerId());
            this.updatePlayerBoardDisplay(this.getLocalPlayerId());
            this.updatePlayerLifeDisplay(this.getLocalPlayerId());
        }

        this.enablePlayerControls(false);
        this.time.delayedCall(450, () => {
            this.endTurn();
        });
    }

    handleCastSpellOption() {
        if (this.selectedBoardMana.length === 0) return;
        const elements = this.selectedBoardMana.map(idx => this.player.board[idx]);
        const spell = getSpellFromCombo(elements);

        if (!spell) {
            this.duelHistory.logMessage("Cannot cast: invalid combo selected.");
            return;
        }

        if (this.phase === 'reaction' || this.phase === 'reaction_request_active') {
            // Defender casting reaction
            const localId = this.getLocalPlayerId();
            this.selectedBoardMana.sort((a,b) => b-a);
            this.selectedBoardMana.forEach(idx => {
                const consumed = this.player.board.splice(idx, 1)[0];
                this.animateCardMovement(consumed, 'board', 'discard', localId);
                this.sharedDiscard.push(consumed);
            });
            this.selectedBoardMana = [];
            this.updatePlayerBoardDisplay(localId);
            this.updateDeckDiscardDisplay();
            this.updatePlayerLifeDisplay(localId);
            this.updateComboPreview();

            if (this.phase === 'reaction_request_active') {
                this.phase = 'reaction_response';
                this.reactionResponseSpell = spell;
                this.onlineManager.syncToFirebase('reaction_response');
                this.enablePlayerControls(false);
                this.duelHistory.logMessage('Reaction sent. Waiting for resolution...');
            } else {
                this.combat.resolveDefendingReaction(spell);
            }
            return;
        }

        // Normal turn attack spell casting
        if (this.spellCastThisTurn) return;
        this.spellCastThisTurn = true;
        this.enablePlayerControls(false);

        // Consume cards
        // Sort indices descending to avoid splice shifting bugs
        this.selectedBoardMana.sort((a, b) => b - a);
        this.selectedBoardMana.forEach(idx => {
            const consumed = this.player.board.splice(idx, 1)[0];
            this.animateCardMovement(consumed, 'board', 'discard', 'player');
            this.sharedDiscard.push(consumed);
        });

        this.updatePlayerBoardDisplay(this.getLocalPlayerId());
        this.updatePlayerLifeDisplay(this.getLocalPlayerId());
        this.updateDeckDiscardDisplay();

        this.selectedBoardMana = [];
        this.updateComboPreview();

        this.duelHistory.logMessage(`Player casts: ${spell.name}!`);

        // Target Selection
        const localPlayer = this.getLocalPlayerId();
        const opponents = this.playerIds.filter(p => p !== localPlayer);
        
        // Calculate synergy to determine if targeting is needed
        const cycle = this.cycleElements[this.cycleIndex];
        let isEmp = this.synergy.calculateSynergy(spell, cycle);
        let finalDmg = spell.damage;
        let finalDrain = spell.drain;
        
        if (isEmp) {
            const overrides = this.synergy.getEmpoweredOverrides(spell.name);
            if (overrides.damage) finalDmg = overrides.damage;
            if (overrides.drain) finalDrain = overrides.drain;
        }
        
        const requiresTarget = finalDmg > 0 || finalDrain > 0;

        if (!requiresTarget) {
            // Self-cast path: shield/draw only spells target the caster, no opponent involved
            this.duelHistory.logMessage(`${localPlayer.toUpperCase()} casts: ${spell.name}!`);
            const w = this.scale.width;
            const h = this.scale.height;
            this.spellEffects.playSelfCastEffect(spell, w / 2, h - 170, () => {
                this.combat.resolveSelfCast(localPlayer, spell);
            });
        } else {
            // Offensive spell: needs an opponent target
            const finishCast = (targetId) => {
                this.duelHistory.logMessage(`${localPlayer.toUpperCase()} casts: ${spell.name} targeting ${targetId.toUpperCase()}!`);
                
                // Simple visual from local to target
                const w = this.scale.width;
                const h = this.scale.height;
                const targetPos = this.getPlayerPositionIndex(targetId);
                let tx = w/2, ty = h/2;
                if (targetPos === 1) { tx = 50; ty = h/2; }
                else if (targetPos === 2) { tx = w/2; ty = 50; }
                else if (targetPos === 3) { tx = w-50; ty = h/2; }

                // Override for Breeze to target opponent's board card
                if (spell.name === 'Breeze') {
                    const oppGroup = this.playerGroups[targetId];
                    if (oppGroup && oppGroup.boardGroup && oppGroup.boardGroup.getChildren().length > 0) {
                        const children = oppGroup.boardGroup.getChildren();
                        const randomCard = children[Math.floor(Math.random() * children.length)];
                        tx = randomCard.x;
                        ty = randomCard.y;
                    }
                }
                
                this.triggerSpellCastAnimation(spell, w / 2, h - 50, () => {
                    this.combat.initiateAttack(localPlayer, targetId, spell);
                });
            };

            if (opponents.length === 1) {
                finishCast(opponents[0]);
            } else {
                // Need to select an opponent
                this.duelHistory.logMessage(`Select target for ${spell.name}...`);
                this.enableTapTargeting(opponents, finishCast);
            }
        }
    }


    enableTapTargeting(opponents, onSelect) {
        const w = this.scale.width;
        const h = this.scale.height;
        
        this.targetSelectionGroup = this.add.group();
        
        // Dim the background slightly to focus attention
        const bg = this.add.rectangle(w/2, h/2, w, h, 0x000000, 0.5).setInteractive();
        this.targetSelectionGroup.add(bg);
        
        const title = this.add.text(w/2, h/2, 'TAP AN OPPONENT TO TARGET', {
            fontFamily: '"Outfit", sans-serif',
            fontSize: '28px',
            fontWeight: '800',
            color: '#ffffff',
            backgroundColor: 'rgba(0,0,0,0.7)',
            padding: { x: 20, y: 10 }
        }).setOrigin(0.5);
        this.targetSelectionGroup.add(title);
        
        opponents.forEach(oppId => {
            const pos = this.getPlayerPositionIndex(oppId);
            let zx = 0, zy = 0, zw = 0, zh = 0;
            if (pos === 1) { zx = 100; zy = h/2; zw = 200; zh = 400; }
            else if (pos === 2) { zx = w/2; zy = 100; zw = 400; zh = 200; }
            else if (pos === 3) { zx = w - 100; zy = h/2; zw = 200; zh = 400; }
            
            const tapZone = this.add.rectangle(zx, zy, zw, zh, 0x55aaff, 0.0);
            tapZone.setInteractive({ useHandCursor: true });
            
            // Glowing border effect
            const border = this.add.graphics();
            border.lineStyle(4, 0x55aaff, 0.8);
            border.strokeRoundedRect(zx - zw/2, zy - zh/2, zw, zh, 15);
            
            this.tweens.add({
                targets: border,
                alpha: 0.2,
                duration: 800,
                yoyo: true,
                repeat: -1
            });
            
            tapZone.on('pointerover', () => {
                tapZone.fillAlpha = 0.2;
            });
            tapZone.on('pointerout', () => {
                tapZone.fillAlpha = 0.0;
            });
            
            tapZone.on('pointerdown', () => {
                this.targetSelectionGroup.destroy(true);
                onSelect(oppId);
            });
            
            this.targetSelectionGroup.add(tapZone);
            this.targetSelectionGroup.add(border);
        });
    }

    // --- COMBAT RESOLUTION & REACTION WINDOW ---
    resolveSelfCast(caster, spell) {
        const attChar = this.players[caster];
        const cycle = this.cycleElements[this.cycleIndex];

        // Status: Spell Fail Chance
        if (attChar.status.spellFailChance > 0) {
            if (Math.random() < 0.5) {
                this.duelHistory.logMessage(`${caster.toUpperCase()}'s spell fizzled out!`);
                this.time.delayedCall(800, () => {
                    if (this.pendingExtraAction) {
                        this.pendingExtraAction = false;
                        this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
                        this.duelHistory.logMessage(`${this.turn.toUpperCase()} gets another action!`);
                        if (this.turn === this.getLocalPlayerId()) { this.phase = 'action'; this.enablePlayerControls(true); }
                        else if (this.mode === 'ai_contest') { this.contestAiAgent.runAITurn(this.turn); }
                        else { this.aiAgent.runAITurn(); }
                    } else {
                        this.checkTurnContinuation();
                    }
                });
                return;
            }
        }

        // Synergy logic
        let isEmp = this.synergy.calculateSynergy(spell, cycle);

        let finalShield = spell.shield;
        let finalDraw = spell.draw;

        if (isEmp) {
            const overrides = this.synergy.getEmpoweredOverrides(spell.name);
            if (overrides.shield) finalShield = overrides.shield;
            if (overrides.draw) finalDraw = overrides.draw;
        }

        // Force Cycle always triggers (not gated by isEmp)
        if (spell.synergyType === 'force_cycle') {
            const fcMap = { 'Tempest': 'air', 'Pillar': 'earth', 'Blaze': 'fire', 'Deluge': 'water' };
            const fcEl = fcMap[spell.name];
            if (fcEl) {
                this.cycleIndex = this.cycleElements.indexOf(fcEl);
                this.duelHistory.logMessage(`The Cycle is forced to ${fcEl.toUpperCase()}!`);
                this.cycleCenterText.setText(fcEl.toUpperCase());
                this.triggerCycleParticles(fcEl);
            }
        }

        // Apply shield to caster
        if (finalShield > 0) {
            if (attChar.status.shieldFailChance > 0 && Math.random() < 0.5) {
                this.duelHistory.logMessage(`${caster.toUpperCase()}'s Shield application failed due to Quake!`);
            } else {
                if (attChar.status.shieldDamageDebuff > 0) {
                    this.forceDiscardRandom(caster, 1);
                    this.duelHistory.logMessage(`${caster.toUpperCase()} takes 1 damage from unstable shield!`);
                }
                attChar.shield += finalShield;
                this.updateShieldDisplay(caster);
                this.duelHistory.logMessage(`${caster.toUpperCase()} gains ${finalShield} Shield.`);
            }
        }

        // Draw logic
        if (finalDraw > 0) {
            for (let i = 0; i < finalDraw; i++) {
                const drawn = this.drawCard();
                if (drawn) {
                    if (attChar.status.autoPlayDraw > 0 && attChar.board.length < 3) {
                        attChar.board.push(drawn);
                        this.duelHistory.logMessage(`Auto-played drawn mana!`);
                    } else {
                        attChar.hand.push(drawn);
                    }
                    if (attChar.status.loseManaOnDraw > 0 && attChar.board.length > 0) {
                        this.sharedDiscard.push(attChar.board.pop());
                        this.duelHistory.logMessage(`${caster.toUpperCase()} lost a board mana from drawing!`);
                    }
                }
            }
            this.playerIds.forEach(pid => { this.updatePlayerHandDisplay(pid); this.updatePlayerBoardDisplay(pid); this.updatePlayerLifeDisplay(pid); });
        }

        // Deferred status effects (self-cast spells that have them)
        if (isEmp) {
            // Self-cast empowered spells only apply self/global statuses, never defender-targeted ones.
            if (spell.name === 'Enrich') { this.playerIds.forEach(p => this.players[p].status.everyoneDraw3 = 1); }
            if (spell.name === 'Fortress') attChar.status.extraDrawIfShield = 1;
            if (spell.name === 'Quagmire') attChar.status.redrawMana = 1;
        }

        // Done — resolve post action
        this.time.delayedCall(800, () => {
            if (this.pendingExtraAction) {
                this.pendingExtraAction = false;
                this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
                this.duelHistory.logMessage(`${this.turn.toUpperCase()} gets another action!`);
                if (this.turn === this.getLocalPlayerId()) {
                    this.phase = 'action';
                    this.enablePlayerControls(true);
                } else if (this.mode === 'ai_contest') {
                    this.contestAiAgent.runAITurn(this.turn);
                } else {
                    this.aiAgent.runAITurn();
                }
            } else {
                this.checkTurnContinuation();
            }
        });
    }

    initiateAttack(attacker, defender, spell) {
        let defChar = this.players[defender];
        let attChar = this.players[attacker];
        const cycle = this.cycleElements[this.cycleIndex];

        // Status: Random Targeting
        if (attChar.status.randomTargeting > 0) {
            if (Math.random() < 0.5) {
                defender = attacker;
                defChar = attChar;
                this.duelHistory.logMessage(`Chaos! ${attacker.toUpperCase()}'s spell targets themselves!`);
            }
        }
        
        // Status: Spell Fail Chance
        if (attChar.status.spellFailChance > 0) {
            if (Math.random() < 0.5) {
                this.duelHistory.logMessage(`${attacker.toUpperCase()}'s spell fizzled out!`);
                this.time.delayedCall(800, () => this.endTurn());
                return;
            }
        }

        // Synergy logic
        let isEmp = this.synergy.calculateSynergy(spell, cycle);

        let finalDmg = spell.damage;
        let finalShield = spell.shield;
        let finalDraw = spell.draw;
        let finalDrain = spell.drain;
        
        // Miss Chance Status
        if (attChar.status.missChance > 0 && finalDmg > 0) {
            if (Math.random() < 0.5) {
                finalDmg = 0;
                this.duelHistory.logMessage(`${attacker.toUpperCase()}'s attack missed!`);
            }
        }

        // Damage Immunity Status
        if (defChar.status.damageImmunity > 0) {
            finalDmg = 0;
            this.duelHistory.logMessage(`${defender.toUpperCase()} is immune to damage this round!`);
        }

        if (isEmp) {
            // Apply Empowered value overrides (immediate stat changes only)
            if (spell.name === 'Breeze') finalDrain = 2;
            if (spell.name === 'Stream') finalDraw = 2;
            if (spell.name === 'Spark') finalDmg = 3;
            if (spell.name === 'Shell') finalShield = 5;
            if (spell.name === 'Gust') finalDrain = 3;
            if (spell.name === 'Rain') finalDraw = 3;
            if (spell.name === 'Blast') finalDmg = 5;
            if (spell.name === 'Carapace') finalShield = 8;
            
            // Immediate synergy effects (not deferred status)
            if (spell.name === 'Wildfire') this.pendingExtraAction = true;
            if (spell.name === 'Billow') { this.duelHistory.logMessage('Top 3 cards cycled!'); for(let i=0;i<3;i++) { let d = this.sharedDeck.shift(); if(d) this.sharedDeck.push(d); } }
            if (spell.name === 'Vaporize') { this.duelHistory.logMessage('Top 3 cards destroyed!'); for(let i=0;i<3;i++) { let d = this.sharedDeck.shift(); if(d) this.sharedDiscard.push(d); } this.updateDeckDiscardDisplay(); }
            if (spell.name === 'Scour') { defChar.shield = 0; this.updateShieldDisplay(defender); this.duelHistory.logMessage(`${defender.toUpperCase()}'s shield scoured!`); }
        }

        // Force Cycle always triggers (not gated by isEmp)
        if (spell.synergyType === 'force_cycle') {
            const fcMap = { 'Tempest': 'air', 'Pillar': 'earth', 'Blaze': 'fire', 'Deluge': 'water' };
            const fcEl = fcMap[spell.name];
            if (fcEl) {
                this.cycleIndex = this.cycleElements.indexOf(fcEl);
                this.duelHistory.logMessage(`The Cycle is forced to ${fcEl.toUpperCase()}!`);
                this.cycleCenterText.setText(fcEl.toUpperCase());
                this.triggerCycleParticles(fcEl);
            }
        }

        // Apply self buffs immediately (like shields)
        if (finalShield > 0) {
            // C6 fix: apply shieldFailChance check (Quake effect) matching CombatSystem.initiateAttack
            if (attChar.status.shieldFailChance > 0 && Math.random() < 0.5) {
                this.duelHistory.logMessage(`${attacker.toUpperCase()}'s Shield application failed due to Quake!`);
            } else {
                if (attChar.status.shieldDamageDebuff > 0) {
                    this.forceDiscardRandom(attacker, 1);
                    this.duelHistory.logMessage(`${attacker.toUpperCase()} takes 1 damage from unstable shield!`);
                }
                attChar.shield += finalShield;
                this.updateShieldDisplay(attacker);
                this.duelHistory.logMessage(`${attacker.toUpperCase()} gains ${finalShield} Shield.`);
            }
        }

        // Draw logic
        if (finalDraw > 0) {
            for (let i = 0; i < finalDraw; i++) {
                const drawn = this.drawCard();
                if (drawn) {
                    if (attChar.status.autoPlayDraw > 0 && attChar.board.length < 3) {
                        attChar.board.push(drawn);
                        this.duelHistory.logMessage(`Auto-played drawn mana!`);
                    } else {
                        attChar.hand.push(drawn);
                    }
                    if (attChar.status.loseManaOnDraw > 0 && attChar.board.length > 0) {
                        this.sharedDiscard.push(attChar.board.pop());
                        this.duelHistory.logMessage(`${attacker.toUpperCase()} lost a board mana from drawing!`);
                    }
                }
            }
            this.playerIds.forEach(pid => { this.updatePlayerHandDisplay(pid); this.updatePlayerBoardDisplay(pid); this.updatePlayerLifeDisplay(pid); });
        }
        
        // Drain logic is now deferred to after the reaction phase
        
        // DEFERRED STATUS EFFECTS: Applied AFTER shield/draw/drain so they
        // don't fire during the same spell that set them (Bug 4 fix)
        // Statuses checked during action/draw phase use value 2 to survive
        // the startTurn decrement (they decrement to 1, still > 0 when checked)
        if (isEmp) {
            if (spell.name === 'Ignition') attChar.status.bonusManaPlays = 2;
            if (spell.name === 'Haze') { this.playerIds.forEach(p => this.players[p].status.loseManaOnDraw = 2); }
            if (spell.name === 'Quake') attChar.status.shieldDamageDebuff = 2;
            if (spell.name === 'Dust') { this.playerIds.forEach(p => this.players[p].status.missChance = 2); }
            if (spell.name === 'Typhoon') attChar.status.autoPlayDraw = 2;
            if (spell.name === 'Enrich') { this.playerIds.forEach(p => this.players[p].status.everyoneDraw3 = 1); }
            if (spell.name === 'Firestorm') attChar.status.manaPlayDamage = 2;
            if (spell.name === 'Fortress') attChar.status.extraDrawIfShield = 1;
            if (spell.name === 'Quagmire') attChar.status.redrawMana = 1;
            if (spell.name === 'Surge') defChar.status.oppManaPlayDamage = 2;
            if (spell.name === 'Crucible') attChar.status.retaliationDamage = 1;
            if (spell.name === 'Hurricane') defChar.status.noDrawDebuff = 2;
            if (spell.name === 'Flood') defChar.status.oppDraw4 = 1;
            if (spell.name === 'Tower') defChar.status.spellFailChance = 2;
            if (spell.name === 'Mudslide') { this.playerIds.forEach(p => this.players[p].status.discardReplaceHand = 1); }
            if (spell.name === 'Tide') { this.playerIds.forEach(p => this.players[p].status.rotateHands = 1); }
            if (spell.name === 'Aegis') { this.playerIds.forEach(p => this.players[p].status.damageImmunity = 2); }
            if (spell.name === 'Cataclysm') { this.playerIds.forEach(p => this.players[p].status.randomTargeting = 2); }
        }
        
        // Trigger reaction window if defender has active mana
        if (defChar.board.length > 0) {
            this.combat.startReactionPhase(attacker, defender, { ...spell, damage: finalDmg, bypassShield: false, drain: finalDrain });
        } else {
            // Direct hit
            if (finalDrain > 0) {
                this.forceDiscardRandom(defender, finalDrain, 'board');
            }
            
            if (finalDmg > 0) {
                if (defChar.status.retaliationDamage > 0) {
                    this.forceDiscardRandom(attacker, 1);
                    this.duelHistory.logMessage(`${defender.toUpperCase()} retaliates for 1 damage!`);
                }
                this.combat.applyDamage(defender, finalDmg, false);
            } else {
                // Done with spelling, auto-end turn after a slight delay
                this.time.delayedCall(800, () => {
                    if (this.pendingExtraAction) {
                        this.pendingExtraAction = false;
                        this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
                        this.duelHistory.logMessage(`${this.turn.toUpperCase()} gets another action!`);
                        if (this.turn === this.getLocalPlayerId()) {
                            this.phase = 'action';
                            this.enablePlayerControls(true);
                        } else if (this.mode === 'ai_contest') {
                            this.contestAiAgent.runAITurn(this.turn);
                        } else {
                            this.aiAgent.runAITurn();
                        }
                    } else {
                        this.checkTurnContinuation();
                    }
                });
            }
        }
    }

    startReactionPhase(attacker, defender, incomingSpell) {
        this.phase = 'reaction';
        this.reactionTargetSpell = incomingSpell;
        this.reactionSource = attacker;
        this.reactionCaster = defender;

        this.duelHistory.logMessage(`Reaction window triggers for ${defender.toUpperCase()}!`);

        if (defender === this.getLocalPlayerId()) {
            this.selectedBoardMana = [];
            this.updateComboPreview();
            this.enablePlayerControls(true);
        } else {
            if (this.mode === 'online') {
                this.duelHistory.logMessage('Waiting for opponent to react...');
                this.phase = 'reaction_request';
                this.onlineManager.syncToFirebase('reaction_request');
            } else {
                // AI Reaction automation
                this.time.delayedCall(1000, () => {
                    let reactionSpell;
                    if (this.mode === 'ai_contest') {
                        reactionSpell = this.contestAiAgent.calculateAIReaction(defender, incomingSpell.damage);
                    } else {
                        reactionSpell = this.aiAgent.calculateAIReaction(incomingSpell.damage);
                    }
                    this.combat.resolveDefendingReaction(reactionSpell);
                });
            }
        }
    }

    resolveDefendingReaction(reactionSpell) {

        const defender = this.reactionCaster;
        const attacker = this.reactionSource;
        const defChar = this.players[defender];
        const attChar = this.players[attacker];

        if (reactionSpell) {
            this.duelHistory.logMessage(`${defender.toUpperCase()} casts reaction: ${reactionSpell.name}!`);

            // Apply synergy using the new three-way system
            const cycle = this.cycleElements[this.cycleIndex];
            let isEmp = false;
            if (reactionSpell.synergyType === 'constructive' && cycle === reactionSpell.element) isEmp = true;
            else if (reactionSpell.synergyType === 'destructive' && cycle !== reactionSpell.element && reactionSpell.combo.includes(cycle)) isEmp = true;
            else if (reactionSpell.synergyType === 'prestructive' && reactionSpell.combo && !reactionSpell.combo.includes(cycle)) isEmp = true;

            let rDmg = reactionSpell.damage;
            let rShield = reactionSpell.shield;

            if (isEmp) {
                // Apply empowered value overrides for reaction spells
                if (reactionSpell.name === 'Shell') rShield = 5;
                if (reactionSpell.name === 'Spark') rDmg = 3;
                if (reactionSpell.name === 'Carapace') rShield = 8;
                if (reactionSpell.name === 'Blast') rDmg = 5;
                this.duelHistory.logMessage(`${reactionSpell.name} is empowered by synergy!`);
            }

            // Apply reaction shield
            if (rShield > 0) {
                // C6 fix: apply shieldFailChance check on reaction shields (matching CombatSystem.resolveDefendingReaction)
                if (defChar.status.shieldFailChance > 0 && Math.random() < 0.5) {
                    this.duelHistory.logMessage(`${defender.toUpperCase()}'s Reaction Shield failed due to Quake!`);
                } else {
                    defChar.shield += rShield;
                    this.updateShieldDisplay(defender);
                    this.duelHistory.logMessage(`${defender.toUpperCase()} gains ${rShield} Reaction Shield.`);
                }
            }

            // Counter damage check
            if (rDmg > 0) {
                this.duelHistory.logMessage(`Reaction deals ${rDmg} counter damage back!`);
                this.combat.applyDamage(attacker, rDmg);
            }
        } else {
            this.duelHistory.logMessage(`${defender.toUpperCase()} takes the direct hit.`);
        }

        // Retaliaton damage: fires when defender has retaliationDamage status
        if (defChar.status.retaliationDamage > 0) {
            this.forceDiscardRandom(attacker, 1);
            this.duelHistory.logMessage(`${defender.toUpperCase()} retaliates for 1 damage!`);
        }

        // Apply incoming damage minus final shield
        const finalDmg = this.reactionTargetSpell.damage;
        this.combat.applyDamage(defender, finalDmg, this.reactionTargetSpell.bypassShield || false);

        // Apply deferred drain
        if (this.reactionTargetSpell.drain > 0) {
            this.forceDiscardRandom(defender, this.reactionTargetSpell.drain, 'board');
        }
    }

    applyDamage(who, amount, bypassShield = false) {
        return this.combat.applyDamage(who, amount, bypassShield);
    }

    // --- PLAYER MANUAL DISCARD HANDLING ---
    promptDiscardSelection() {
        const localId = this.getLocalPlayerId();
        const total = this.player.hand.length + this.player.board.length;
        if (total === 0 || total <= this.cardsToDiscardCount) {
            this.duelHistory.logMessage(`${localId.toUpperCase()} is out of cards!`);
            while (this.player.hand.length > 0) this.sharedDiscard.push(this.player.hand.pop());
            while (this.player.board.length > 0) this.sharedDiscard.push(this.player.board.pop());
            this.selectedBoardMana = [];
            this.cardsToDiscardCount = 0;
            if (this.discardPromptText) this.discardPromptText.setVisible(false);
            this.updatePlayerHandDisplay(localId);
            this.updatePlayerBoardDisplay(localId);
            this.updatePlayerLifeDisplay(localId);
            this.updateDeckDiscardDisplay();
            this.updateComboPreview();
            this.checkDefeatCondition(localId);

            if (this.phase === 'discard_request_active') {
                this.phase = 'discard_response';
                this.enablePlayerControls(false);
                this.onlineManager.syncToFirebase('discard_response');
            } else {
                this.time.delayedCall(1200, () => {
                    this.checkTurnContinuation();
                });
            }
            return;
        }

        this.discardPromptText.setText(`DAMAGE! CHOOSE & DISCARD ${this.cardsToDiscardCount} CARD(S) FROM HAND OR BOARD MANA`);
        this.discardPromptText.setVisible(true);
    }

    discardCardFromZone(zone, index, who) {
        const localId = this.getLocalPlayerId();
        if (who === localId && (this.phase === 'discard' || this.phase === 'discard_request_active') && this.cardsToDiscardCount > 0) {
            const char = this.player;
            let discarded;
            if (zone === 'hand') {
                discarded = char.hand.splice(index, 1)[0];
                this.updatePlayerHandDisplay(this.getLocalPlayerId());
            } else {
                discarded = char.board.splice(index, 1)[0];
                this.updatePlayerBoardDisplay(this.getLocalPlayerId());
            }

            this.animateCardMovement(discarded, zone, 'discard', 'player');
            this.sharedDiscard.push(discarded);
            this.updateDeckDiscardDisplay();
            this.updatePlayerLifeDisplay(this.getLocalPlayerId());

            this.cardsToDiscardCount--;
            this.playSound('fire');

            if (this.cardsToDiscardCount <= 0) {
                this.discardPromptText.setVisible(false);
                this.duelHistory.logMessage("Player finished discarding cards.");
                
                if (this.phase === 'discard_request_active') {
                    this.phase = 'discard_response';
                    this.onlineManager.syncToFirebase('discard_response');
                    this.enablePlayerControls(false);
                    this.duelHistory.logMessage('Waiting for turn resolution...');
                } else {
                    this.phase = 'action';
                    // End turn and rotate (or grant extra action)
                    this.time.delayedCall(600, () => {
                        if (this.pendingExtraAction) {
                            this.pendingExtraAction = false;
                            this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
                            this.duelHistory.logMessage('Player gets another action!');
                            this.enablePlayerControls(true);
                        } else {
                            this.checkTurnContinuation();
                        }
                    });
                }
            } else {
                this.discardPromptText.setText(`DAMAGE! CHOOSE & DISCARD ${this.cardsToDiscardCount} CARD(S)FROM HAND OR BOARD MANA`);
            }
        }
    }

    // --- AI STRATEGIC AGENT ---
    getValidBoardCombos(board) {
        const results = [];
        const n = board.length;
        if (n === 0) return results;
        
        // 1-card combos
        for (let i = 0; i < n; i++) results.push([i]);
        
        // 2-card combos
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                results.push([i, j]);
            }
        }
        
        // 3-card combos
        if (n >= 3) {
            results.push([0, 1, 2]);
        }
        
        return results;
    }


    checkTurnContinuation() {
        if (this.phase === 'gameover') return;

        // If 1 or fewer players remain alive (outside test sandbox), resolve Game Over immediately
        if (this.mode !== 'test') {
            const alivePlayers = this.playerIds.filter(pid =>
                this.players[pid].hand.length > 0 || this.players[pid].board.length > 0
            );
            if (alivePlayers.length <= 1) {
                this.endTurn();
                return;
            }
        }

        if (this.turn === this.getLocalPlayerId() && (!this.manaPlacedThisTurn || !this.spellCastThisTurn)) {
            this.phase = 'action';
            this.enablePlayerControls(true);
        } else if (this.turn.startsWith('ai') && (!this.manaPlacedThisTurn || !this.spellCastThisTurn)) {
            if (this.mode === 'ai_contest') {
                this.contestAiAgent.runAITurn(this.turn);
            } else {
                this.aiAgent.runAITurn();
            }
        } else {
            this.endTurn();
        }
    }


    // ============================================================
    // ONLINE MULTIPLAYER ENGINE
    // ============================================================

    /**
     * Set up an online game. Host initializes state and syncs to Firebase.
     * Guest waits for the initial state from Firebase.
     */
    setupOnlineGame() {
        this.duelHistory.logMessage(`Online mode: you are the ${this.myRole.toUpperCase()}.`);
        this.duelHistory.logMessage(`Lobby: ${this.lobbyCode}`);

        if (this.myRole === 'host') {
            // Host initializes the game state
            this.initSharedDeck();
            this.dealStartingHands();

            // Write initial state to Firebase so guest can load it
            this.onlineManager.syncToFirebase('init');

            // Host goes first
            this.startTurn(this.myRole);
        }

        // Both host and guest listen for state changes
        this.onlineManager.startFirebaseListener();
    }

    /**
     * Serialize the current game state into a plain object for Firebase.
     */
    serializeState() {
        const myKey = this.myRole;
        const oppKey = this.myRole === 'host' ? 'guest' : 'host';

        return {
            deck: this.sharedDeck.slice(),
            discard: this.sharedDiscard.slice(),
            cycleIndex: this.cycleIndex,
            firstCycleIndex: this.firstCycleIndex,
            turn: this.turn === this.getLocalPlayerId() ? myKey : oppKey,
            phase: this.phase,
            actionUsed: this.actionUsedThisTurn || false,
            manaPlacedThisTurn: this.manaPlacedThisTurn || false,
            spellCastThisTurn: this.spellCastThisTurn || false,
            [`${myKey}Hand`]: this.player.hand.slice(),
            [`${myKey}Board`]: this.player.board.slice(),
            [`${myKey}Shield`]: this.player.shield,
            [`${myKey}Life`]: this.player.life,
            [`${myKey}SteamDebuff`]: this.player.steamDebuff || false,
            [`${oppKey}Hand`]: this.ai.hand.slice(),
            [`${oppKey}Board`]: this.ai.board.slice(),
            [`${oppKey}Shield`]: this.ai.shield,
            [`${oppKey}Life`]: this.ai.life,
            [`${oppKey}SteamDebuff`]: this.ai.steamDebuff || false,
            reactionTargetSpell: this.reactionTargetSpell || null,
            reactionResponseSpell: this.reactionResponseSpell || null,
            reactionSource: this.reactionSource || null,
            reactionCaster: this.reactionCaster || null,
            discardTargetCount: this.discardTargetCount || 0,
            seq: Date.now()
        };
    }

    /**
     * Write current state to Firebase.
     */
    async syncToFirebase(actionType) {
        if (this.mode !== 'online' || !this.lobbyCode) return;

        try {
            const state = this.onlineManager.serializeState();
            const ref = firebase.database().ref(`lobbies/${this.lobbyCode}`);
            await ref.update({
                gameState: state,
                lastActionBy: this.myRole,
                status: this.phase === 'gameover' ? 'finished' : 'playing'
            });
        } catch (err) {
            console.error('[Whelmen Online] Sync error:', err);
            this.duelHistory.logMessage('⚠ Network sync error. Retrying...');
        }
    }

    /**
     * Start listening for Firebase state changes from the opponent.
     */
    startFirebaseListener() {
        const ref = firebase.database().ref(`lobbies/${this.lobbyCode}`);

        const handler = (snapshot) => {
            const data = snapshot.val();
            if (!data || !data.gameState) return;

            const state = data.gameState;
            const lastBy = data.lastActionBy;

            // Ignore our own writes
            if (lastBy === this.myRole) return;

            // Handle disconnection
            if (data.status === 'abandoned' || data.status === 'disconnected') {
                this.duelHistory.logMessage('⚠ Opponent disconnected!');
                this.gameOverScreen.showDisconnectOverlay();
                return;
            }

            // Load the remote state
            this.onlineManager.loadFromFirebase(state);
        };

        ref.on('value', handler);
        this.firebaseUnsub = () => ref.off('value', handler);
    }

    /**
     * Load game state from Firebase (called when opponent acts).
     * Maps host/guest data to local player/ai based on our role.
     */
    loadFromFirebase(state) {
        const myKey = this.myRole;
        const oppKey = this.myRole === 'host' ? 'guest' : 'host';

        // Update deck and discard
        this.sharedDeck = state.deck ? state.deck.slice() : [];
        this.sharedDiscard = state.discard ? state.discard.slice() : [];

        // Update cycle
        this.cycleIndex = state.cycleIndex || 0;
        this.firstCycleIndex = state.firstCycleIndex || 1;

        // Map MY data to this.player
        this.player.hand = (state[`${myKey}Hand`] || []).slice();
        this.player.board = (state[`${myKey}Board`] || []).slice();
        this.player.shield = state[`${myKey}Shield`] || 0;
        this.player.life = this.player.hand.length + this.player.board.length;
        this.player.steamDebuff = state[`${myKey}SteamDebuff`] || false;

        // Map OPPONENT data to this.ai
        this.ai.hand = (state[`${oppKey}Hand`] || []).slice();
        this.ai.board = (state[`${oppKey}Board`] || []).slice();
        this.ai.shield = state[`${oppKey}Shield`] || 0;
        this.ai.life = this.ai.hand.length + this.ai.board.length;
        this.ai.steamDebuff = state[`${oppKey}SteamDebuff`] || false;

        // Update action state
        this.actionUsedThisTurn = state.actionUsed || false;
        this.manaPlacedThisTurn = state.manaPlacedThisTurn || false;
        this.spellCastThisTurn = state.spellCastThisTurn || false;
        this.phase = state.phase || 'action';

        // Determine whose turn it is locally
        const isMyTurn = state.turn === myKey;
        this.turn = isMyTurn ? 'player' : 'ai';

        // Refresh all UI
        this.onlineManager.refreshAllUI();

        // Handle game over
        if (state.phase === 'gameover') {
            this.phase = 'gameover';
            return;
        }

        // Handle Request/Response phases FIRST
        if (state.phase === 'reaction_request' && !isMyTurn) {
            // We are the guest and need to react
            this.reactionTargetSpell = state.reactionTargetSpell;
            this.reactionSource = state.reactionSource;
            this.reactionCaster = state.reactionCaster;
            
            this.phase = 'reaction_request_active';
            this.duelHistory.logMessage(`Reaction window triggers for you!`);
            this.selectedBoardMana = [];
            this.updateComboPreview();
            this.enablePlayerControls(true);
            return;
        }

        if (state.phase === 'reaction_response' && isMyTurn) {
            // We are the host and the guest responded
            this.phase = 'action'; // Reset phase internally
            const responseSpell = state.reactionResponseSpell || null;
            this.combat.resolveDefendingReaction(responseSpell);
            return;
        }

        if (state.phase === 'discard_request' && !isMyTurn) {
            this.cardsToDiscardCount = state.discardTargetCount;
            this.phase = 'discard_request_active';
            this.promptDiscardSelection();
            return;
        }

        if (state.phase === 'discard_response' && isMyTurn) {
            this.phase = 'action';
            // Complete the attack process
            this.time.delayedCall(600, () => {
                if (this.pendingExtraAction) {
                    this.pendingExtraAction = false;
                    this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
                    this.duelHistory.logMessage('You get another action!');
                    this.enablePlayerControls(true);
                } else {
                    this.checkTurnContinuation();
                }
            });
            return;
        }

        // Normal Turn Logic
        if (isMyTurn) {
        // Turn announcement removed per request
            this.manaPlacedThisTurn = false; this.spellCastThisTurn = false;
            this.selectedBoardMana = [];
            this.updateComboPreview();
            this.enablePlayerControls(true);
            this.duelHistory.logMessage('It is your turn. Choose an action.');
        } else {
            this.enablePlayerControls(false);
            this.duelHistory.logMessage('Waiting for opponent...');
        }
    }

    /**
     * Refresh all UI elements to match current state.
     */
    refreshAllUI() {
        this.playerIds.forEach(pid => {
            this.updatePlayerHandDisplay(pid);
            this.updatePlayerBoardDisplay(pid);
            this.updatePlayerLifeDisplay(pid);
            this.updateShieldDisplay(pid);
        });
        
        this.updateDeckDiscardDisplay();
        // Update cycle indicator rotation directly
        if (this.cycleContainer) {
            this.cycleContainer.rotation = -(this.cycleIndex - 1) * (Math.PI / 2);
            this.updateCycleDisplayColor(this.cycleElements[this.cycleIndex]);
        }
        this.updateComboPreview();
    }

    /**
     * Show a disconnect overlay when opponent leaves.
     */
    showDisconnectOverlay() {
        const w = this.scale.width;
        const h = this.scale.height;

        this.phase = 'gameover';
        this.enablePlayerControls(false);

        const bg = this.add.graphics();
        bg.fillStyle(0x1a1410, 0.9);
        bg.fillRoundedRect(w / 2 - 250, h / 2 - 100, 500, 200, 15);
        bg.lineStyle(2, 0xffab40, 0.7);
        bg.strokeRoundedRect(w / 2 - 250, h / 2 - 100, 500, 200, 15);

        this.add.text(w / 2, h / 2 - 40, 'OPPONENT DISCONNECTED', {
            fontFamily: '"Outfit", sans-serif',
            fontSize: '28px',
            fontWeight: '800',
            color: '#ffab40'
        }).setOrigin(0.5);

        const btnText = this.add.text(w / 2, h / 2 + 40, 'RETURN TO MENU', {
            fontFamily: '"Outfit", sans-serif',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: 'rgba(13,11,28,0.95)',
            padding: { x: 24, y: 12 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });

        btnText.on('pointerover', () => btnText.setColor('#bf8cff'));
        btnText.on('pointerout', () => btnText.setColor('#ffffff'));
        btnText.on('pointerdown', () => {
            this.onlineManager.cleanupOnline();
            this.scene.start('Start');
        });
    }

    /**
     * Clean up Firebase listeners and lobby on exit.
     */
    cleanupOnline() {
        if (this.firebaseUnsub) {
            this.firebaseUnsub();
            this.firebaseUnsub = null;
        }
        if (this.lobbyCode) {
            firebase.database().ref(`lobbies/${this.lobbyCode}/status`).set('finished').catch(() => {});
        }
    }

    update() {
        if (this.cycleContainer) {
            const rot = this.cycleContainer.rotation;
            if (this.cycleCenterText) {
                this.cycleCenterText.rotation = -rot;
            }
            if (this.cycleLabels) {
                this.cycleLabels.forEach(label => {
                    label.rotation = -rot;
                });
            }
        }
    }

    findSpellInMessage(msg) {


        return findSpellInMessage(msg);


    }

    showLogTooltip(spell, isAI) {
        this.updatePanelVisuals(isAI, spell);
    }

    hideLogTooltip() {
        if (this.incomingSpellPanel) this.incomingSpellPanel.setVisible(false);
        if (this.primedSpellPanel) this.primedSpellPanel.setVisible(false);
        this.updateComboPreview();
    }

    getLogTotalHeight() {
        if (!this.allLogTextLines || this.allLogTextLines.length === 0) return 0;
        const lastLine = this.allLogTextLines[this.allLogTextLines.length - 1];
        return lastLine.y + lastLine.height + 15;
    }

    scrollHistoryByScrollbarY(relativeY, handleHeight) {
        const viewportHeight = 180;
        const totalHeight = this.duelHistory.getLogTotalHeight();
        
        // Calculate clicked center and map it
        // The handle travel range is from 10 to 10 + 360 - handleHeight
        const minHandleY = 10;
        const maxHandleTravel = 180 - handleHeight;
        
        // Clamp handle target position
        let targetHandleY = relativeY - handleHeight / 2;
        if (targetHandleY < minHandleY) targetHandleY = minHandleY;
        if (targetHandleY > minHandleY + maxHandleTravel) targetHandleY = minHandleY + maxHandleTravel;
        
        // Map handle target position to container scroll Y
        const scrollRatio = (targetHandleY - minHandleY) / maxHandleTravel;
        const maxScroll = viewportHeight - totalHeight; // negative number
        
        this.logScrollContainer.y = scrollRatio * maxScroll;
        this.duelHistory.updateScrollbar();
    }

    scrollDuelHistoryTo(targetY) {
        if (!this.logScrollContainer || !this.allLogTextLines || this.allLogTextLines.length === 0) return;
        
        const viewportHeight = 180;
        const totalHeight = this.duelHistory.getLogTotalHeight();
        
        if (totalHeight <= viewportHeight) {
            this.logScrollContainer.y = 0;
            this.duelHistory.updateScrollbar();
            return;
        }
        
        const minY = viewportHeight - totalHeight;
        const maxY = 0;
        
        if (targetY < minY) targetY = minY;
        if (targetY > maxY) targetY = maxY;
        
        this.logScrollContainer.y = targetY;
        this.duelHistory.updateScrollbar();
    }

    scrollDuelHistory(deltaY) {
        if (!this.logScrollContainer || !this.allLogTextLines || this.allLogTextLines.length === 0) return;
        
        // Scroll by 1 line height (26px) per tick
        const scrollAmount = -Math.sign(deltaY) * 26;
        this.duelHistory.scrollDuelHistoryTo(this.logScrollContainer.y + scrollAmount);
    }

    updateScrollbar() {
        if (!this.logScrollbarGraphics) return;
        
        this.logScrollbarGraphics.clear();
        
        const viewportHeight = 180;
        const totalHeight = this.duelHistory.getLogTotalHeight();
        
        if (totalHeight <= viewportHeight) return;
        
        const handleHeight = Math.max(30, (viewportHeight / totalHeight) * viewportHeight);
        const maxScroll = viewportHeight - totalHeight;
        const scrollRatio = maxScroll === 0 ? 0 : (this.logScrollContainer.y / maxScroll);
        
        const maxHandleTravel = 180 - handleHeight;
        const handleY = 10 + scrollRatio * maxHandleTravel;
        
        // Draw track with a subtle, premium glassmorphic border/fill (height 360)
        this.logScrollbarGraphics.fillStyle(0xffffff, 0.04);
        this.logScrollbarGraphics.fillRoundedRect(328, 10, 6, 360, 3);
        
        // Draw glowing aesthetic scroll handle
        this.logScrollbarGraphics.fillStyle(0x7c3aed, 0.7); // vibrant purple
        this.logScrollbarGraphics.lineStyle(1, 0xa78bfa, 0.95); // glowing border
        this.logScrollbarGraphics.fillRoundedRect(328, handleY, 6, handleHeight, 3);
        this.logScrollbarGraphics.strokeRoundedRect(328, handleY, 6, handleHeight, 3);
    }

    animateCardMovement(element, fromStr, toStr, who = 'player', onComplete = null) {
        if (!element) {
            if (onComplete) onComplete();
            return;
        }
        
        if (toStr === 'hand') {
            if (who === this.getLocalPlayerId()) {
                this.playerIncomingHandCards = (this.playerIncomingHandCards || 0) + 1;
            } else {
                this.aiIncomingHandCards = (this.aiIncomingHandCards || 0) + 1;
            }
        } else if (toStr === 'board') {
            if (who === this.getLocalPlayerId()) {
                this.playerIncomingBoardCards = (this.playerIncomingBoardCards || 0) + 1;
            } else {
                this.aiIncomingBoardCards = (this.aiIncomingBoardCards || 0) + 1;
            }
        }
        
        const w = this.scale.width;
        const h = this.scale.height;
        
        const getZoneCoords = (zone, player) => {
            if (zone === 'deck') return { x: w / 2 - 180, y: h / 2 + 35 };
            if (zone === 'discard') return { x: w / 2 + 140, y: h / 2 + 35 };
            
            // Map who parameter ('player' / 'ai') to a pid
            let pid = player;
            if (player === 'player' || player === this.getLocalPlayerId()) {
                pid = this.getLocalPlayerId();
            } else if (player === 'ai') {
                pid = this.playerIds.find(p => p !== (this.getLocalPlayerId())) || this.playerIds[1];
            }
            // If they passed a direct pid (like guest1) it stays as is
            
            const char = this.players[pid];
            const pGroup = this.playerGroups[pid];
            if (!char || !pGroup || !pGroup.zone) return { x: w / 2, y: h / 2 };
            
            const pos = this.getPlayerPositionIndex(pid);
            const zx = pGroup.zone.x;
            const zy = pGroup.zone.y;
            
            if (zone === 'hand') {
                const count = Math.max(0, char.hand.length - 1);
                let x = 0, y = 0;
                const spaceX = pos === 0 ? 90 : 60;
                const totalW = count * spaceX;
                if (pos === 0) {
                    x = zx - totalW / 2 + count * spaceX;
                    y = zy + 90;
                } else if (pos === 2) {
                    x = zx + 150 - totalW / 2 + count * spaceX;
                    y = zy + 20;
                } else if (pos === 1) {
                    y = zy + 150 - totalW / 2 + count * spaceX;
                    x = zx + 0;
                } else if (pos === 3) {
                    y = zy + 150 - totalW / 2 + count * spaceX;
                    x = zx + 80;
                }
                return { x, y };
            }
            if (zone === 'board') {
                const centerX = w / 2 - 20;
                const centerY = h / 2 - 40;
                const uniqueElements = [...new Set(char.board)];
                let elIndex = uniqueElements.indexOf(element);
                if (elIndex === -1) elIndex = 0;
                const spaceX = 75;

                let x = 0, y = 0;
                if (pos === 0) {
                    x = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                    y = centerY + 70;
                } else if (pos === 1) {
                    x = centerX - 110;
                    y = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                } else if (pos === 2) {
                    x = centerX - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                    y = centerY - 110;
                } else if (pos === 3) {
                    x = centerX + 80;
                    y = centerY - ((uniqueElements.length - 1) * spaceX) / 2 + elIndex * spaceX;
                }
                return { x, y };
            }
            return { x: w / 2, y: h / 2 };
        };

        const start = getZoneCoords(fromStr, who);
        const end = getZoneCoords(toStr, who);
        
        const isLocal = who === this.getLocalPlayerId();
        let tex = `card_${element}`;
        if (!isLocal && toStr === 'hand' && fromStr === 'deck') {
            tex = 'card_back';
        }

        const card = this.add.image(start.x, start.y, tex)
            .setScale(0.8)
            .setDepth(3000);

        this.tweens.add({
            targets: card,
            x: end.x,
            y: end.y,
            duration: 400,
            ease: 'Cubic.easeOut',
            onComplete: () => {
                if (toStr === 'hand') {
                    if (who === this.getLocalPlayerId()) {
                        this.playerIncomingHandCards = Math.max(0, this.playerIncomingHandCards - 1);
                    } else {
                        this.aiIncomingHandCards = Math.max(0, this.aiIncomingHandCards - 1);
                    }
                    this.updatePlayerHandDisplay(who);
                } else if (toStr === 'board') {
                    if (who === this.getLocalPlayerId()) {
                        this.playerIncomingBoardCards = Math.max(0, this.playerIncomingBoardCards - 1);
                    } else {
                        this.aiIncomingBoardCards = Math.max(0, this.aiIncomingBoardCards - 1);
                    }
                    this.updatePlayerBoardDisplay(who);
                }

                if (onComplete) onComplete();
                card.destroy();
            }
        });
    }

    /**
     * C14 — Scene lifecycle cleanup.
     * Called by Phaser automatically when this scene stops (scene.start, scene.stop, etc.).
     * Prevents Firebase listeners, pending tweens, and particle emitters from leaking
     * into the next scene or a fresh game session.
     */
    shutdown() {
        // Stop Firebase listener so it doesn't fire into a dead scene
        if (this.onlineManager) {
            this.onlineManager.cleanupOnline();
        }

        // Stop all running tweens (prevents callbacks firing into destroyed objects)
        this.tweens.killAll();

        // Stop and destroy all particle emitters created for spell effects
        if (this.spellEffects && this.spellEffects.emitters) {
            Object.values(this.spellEffects.emitters).forEach(emitter => {
                if (emitter && emitter.stop) emitter.stop();
                if (emitter && emitter.destroy) emitter.destroy();
            });
        }

        // Clean up any active target-selection group
        if (this.targetSelectionGroup) {
            this.targetSelectionGroup.destroy(true);
            this.targetSelectionGroup = null;
        }

        // Restore menu overlay visibility for the Start scene
        const menuOverlay = document.getElementById('main-menu-overlay');
        if (menuOverlay) menuOverlay.classList.remove('hidden');

        // Restore game-body class
        document.body.classList.remove('in-game');
    }
}
