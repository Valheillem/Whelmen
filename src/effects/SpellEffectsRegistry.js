// VFX Registry — All spells cleared, ready for new asset mapping
export const SPELL_EFFECTS = {
    'Spark': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_spark', repeat: 0, size: 280, screenShake: { intensity: 2, duration: 120 }, flash: 0xff3300 },
        sound: { type: 'magic_spell_fire_01', volume: 0.25 }
    },
    'Shell': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_shell', repeat: 0, size: 280 },
        sound: { type: 'shield' }
    },
    'Stream': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_stream', repeat: 0, size: 280 },
        sound: { type: 'water' }
    },
    'Breeze': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_breeze', repeat: 0, size: 260 },
        sound: { type: 'air' }
    },
    'Blast': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_blast', repeat: 0, size: 340, screenShake: { intensity: 3, duration: 150 }, flash: 0xff4400 },
        sound: { type: 'fire' }
    },
    'Carapace': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_carapace', repeat: 0, size: 340 },
        sound: { type: 'shield' }
    },
    'Gust': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_gust', repeat: 0, size: 320 },
        sound: { type: 'air' }
    },
    'Splash': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_splash', repeat: 0, size: 340 },
        sound: { type: 'water' }
    },
    'Ignition': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_flame', targetOverride: 'center', size: 400, offsetY: -140 },
        sound: { type: 'fire' }
    },
    'Haze': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: [
            { animKey: 'anim_magic2', targetOverride: 'center', size: 300, alpha: 0.6, offsetX: -120, offsetY: -80, timeScale: 0.6 },
            { animKey: 'anim_magic2', targetOverride: 'center', size: 350, alpha: 0.7, offsetX: 80, offsetY: 40, timeScale: 0.7 },
            { animKey: 'anim_magic2', targetOverride: 'center', size: 250, alpha: 0.5, offsetX: -40, offsetY: 120, timeScale: 0.5 },
            { animKey: 'anim_magic2', targetOverride: 'center', size: 400, alpha: 0.8, offsetX: 120, offsetY: -120, timeScale: 0.8 },
            { animKey: 'anim_magic2', targetOverride: 'center', size: 500, alpha: 0.6, offsetX: 0, offsetY: 0, timeScale: 0.5 }
        ],
        sound: { type: 'air' }
    },
    'Quake': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_ground_hit', targetOverride: 'center', size: 800, timeScale: 0.5, screenShake: { intensity: 4, duration: 250 } },
        sound: { type: 'earth' }
    },
    'Dust': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_slash_7', targetOverride: 'center', size: 500, offsetY: -100 },
        sound: { type: 'earth' }
    },
    'Typhoon': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_typhoon', targetOverride: 'center', repeat: 0, size: 420 },
        sound: { type: 'air' }
    },
    'Enrich': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: [
            { animKey: 'anim_leaf_shield', targetOverride: 'center', size: 440, repeat: 0 },
            { animKey: 'anim_water_shield', targetOverride: 'center', size: 440, repeat: 0, timeScale: 0.5 }
        ],
        sound: { type: 'water' }
    }
};

export const DEFAULT_SPELL_EFFECT = {
    castAnim: null,
    projectile: null,
    impact: null,
    sound: { type: 'hit' }
};

export function getSpellEffect(spellName) {
    return SPELL_EFFECTS[spellName] || DEFAULT_SPELL_EFFECT;
}
