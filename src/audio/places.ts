/** The player's volume controls, apart from the master. */
export type Channel = 'music' | 'effects' | 'ambience';

/**
 * Where a sound is. The wall of the carriage stands between the first two, so each is
 * muffled when heard from the other. `berth` is the night carriage, which only those who sit
 * in it can hear. `page` is not in the world: buttons and menus.
 */
export type Place = 'shed' | 'carriage' | 'berth' | 'page';
