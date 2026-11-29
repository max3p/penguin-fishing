export const SCENE_KEYS = {
  boot: 'boot',
  fishing: 'fishing',
} as const

/** Emitted on `game.events` once BootScene has loaded textures and created animations. */
export const BOOT_COMPLETE_EVENT = 'penguin-fishing:boot-complete'
