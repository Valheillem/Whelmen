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
    },
    'Firestorm': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_firestorm', repeat: 0, size: 360, screenShake: { intensity: 2, duration: 130 } },
        sound: { type: 'fire' }
    },
    'Fortress': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_fortress', repeat: 0, size: 380 },
        sound: { type: 'shield' }
    },
    'Wildfire': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_wildfire', repeat: 0, size: 380, screenShake: { intensity: 3, duration: 160 }, flash: 0xff5500 },
        sound: { type: 'fire' }
    },
    'Quagmire': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_quagmire', repeat: 0, size: 360 },
        sound: { type: 'water' }
    },
    'Billow': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_billow', repeat: 0, size: 350 },
        sound: { type: 'water' }
    },
    'Vaporize': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_vaporize', repeat: 0, size: 380, screenShake: { intensity: 3, duration: 160 }, flash: 0xff6622 },
        sound: { type: 'fire' }
    },
    'Surge': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_surge', repeat: 0, size: 380, screenShake: { intensity: 3, duration: 180 }, flash: 0xff4400 },
        sound: { type: 'fire' }
    },
    'Crucible': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_crucible', repeat: 0, size: 360, screenShake: { intensity: 2, duration: 150 } },
        sound: { type: 'earth' }
    },
    'Hurricane': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_hurricane', repeat: 0, size: 380, screenShake: { intensity: 2, duration: 150 } },
        sound: { type: 'air' }
    },
    'Flood': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_flood', repeat: 0, size: 380, screenShake: { intensity: 2, duration: 150 } },
        sound: { type: 'water' }
    },
    'Tower': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_tower', repeat: 0, size: 360 },
        sound: { type: 'earth' }
    },
    'Scour': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_scour', repeat: 0, size: 360, screenShake: { intensity: 2, duration: 140 } },
        sound: { type: 'air' }
    },
    'Tempest': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_tempest', repeat: 0, size: 420, screenShake: { intensity: 3, duration: 200 }, flash: 0xbf8cff },
        sound: { type: 'air' }
    },
    'Pillar': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_pillar', repeat: 0, size: 420, screenShake: { intensity: 3, duration: 200 }, flash: 0xa67032 },
        sound: { type: 'earth' }
    },
    'Blaze': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_blaze', repeat: 0, size: 440, screenShake: { intensity: 4, duration: 250 }, flash: 0xff2200 },
        sound: { type: 'fire' }
    },
    'Deluge': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_deluge', repeat: 0, size: 420, screenShake: { intensity: 2, duration: 180 }, flash: 0x1084e9 },
        sound: { type: 'water' }
    },
    'Mudslide': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_mudslide', targetOverride: 'center', repeat: 0, size: 440, screenShake: { intensity: 3, duration: 200 } },
        sound: { type: 'earth' }
    },
    'Tide': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_tide', targetOverride: 'center', repeat: 0, size: 440 },
        sound: { type: 'water' }
    },
    'Aegis': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: { animKey: 'anim_vfx_aegis', targetOverride: 'center', repeat: 0, size: 440, flash: 0xd4af37 },
        sound: { type: 'shield' }
    },
    // Temporary unified composite until bespoke vfx_cataclysm.png is generated after weekly image quota reset
    'Cataclysm': {
        castAnim: { type: 'pulse', scale: 1.2, duration: 200 },
        impact: [
            { animKey: 'anim_vfx_quake', targetOverride: 'center', repeat: 0, size: 460, screenShake: { intensity: 4, duration: 280 }, flash: 0xdf1b2d },
            { animKey: 'anim_vfx_firestorm', targetOverride: 'center', repeat: 0, size: 420 }
        ],
        sound: { type: 'fire' }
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
