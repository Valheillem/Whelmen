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
        impact: { animKey: 'anim_vfx_ignition', targetOverride: 'center', repeat: 0, size: 420 },
        sound: { type: 'fire' }
    },
    'Haze': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_haze', targetOverride: 'center', repeat: 0, size: 420 },
        sound: { type: 'water' }
    },
    'Quake': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_quake', targetOverride: 'center', repeat: 0, size: 440, screenShake: { intensity: 4, duration: 220 } },
        sound: { type: 'earth' }
    },
    'Dust': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_dust', targetOverride: 'center', repeat: 0, size: 420 },
        sound: { type: 'earth' }
    },
    'Typhoon': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_typhoon', targetOverride: 'center', repeat: 0, size: 420 },
        sound: { type: 'air' }
    },
    'Enrich': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_enrich', targetOverride: 'center', repeat: 0, size: 420 },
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
