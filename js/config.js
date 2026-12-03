export const ARENA_HALF_X = 22.0;
export const ARENA_HALF_Z = 16.0;
export const SAVE_KEY = "guitar_romance_save_v1";

export const AMP_OBSTACLES = [
  { x: -10.0, z: -5.5, hx: 1.65, hz: 1.15 },
  { x: 10.0, z: -5.5, hx: 1.65, hz: 1.15 },
  { x: -10.0, z: 5.5, hx: 1.65, hz: 1.15 },
  { x: 10.0, z: 5.5, hx: 1.65, hz: 1.15 },
];

export const VENUES = [
  {
    id: "club",
    name: "Club Neón",
    subtitle: "124 BPM · 10 Fans + DJ Ego",
    bpm: 124,
    goalFans: 10,
    startTime: 65,
    clearFama: 80,
    bossName: "⚡ DJ EGO",
    bossHp: 6,
    skyColor: 0x090414,
    fogColor: 0x090414,
    floorBase: "#120926",
    floorGridA: "rgba(0, 240, 255, 0.36)",
    floorGridB: "rgba(255, 46, 147, 0.16)",
    lightL: 0xff2e93,
    lightR: 0x00f0ff,
    propType: "amps",
  },
  {
    id: "beach",
    name: "Playa Sunset",
    subtitle: "132 BPM · 14 Fans + Rex Glam",
    bpm: 132,
    goalFans: 14,
    startTime: 70,
    clearFama: 140,
    bossName: "🌴 REX GLAM",
    bossHp: 9,
    skyColor: 0x1a0826,
    fogColor: 0x1a0826,
    floorBase: "#1e0d2e",
    floorGridA: "rgba(255, 166, 43, 0.36)",
    floorGridB: "rgba(255, 46, 147, 0.2)",
    lightL: 0xff8c2b,
    lightR: 0xff2e93,
    propType: "palms",
  },
  {
    id: "stadium",
    name: "Estadio Leyenda",
    subtitle: "142 BPM · 18 Fans + Lord Distorsión",
    bpm: 142,
    goalFans: 18,
    startTime: 75,
    clearFama: 220,
    bossName: "🔥 LORD DISTORSIÓN",
    bossHp: 12,
    skyColor: 0x050210,
    fogColor: 0x0b0318,
    floorBase: "#100820",
    floorGridA: "rgba(255, 209, 59, 0.38)",
    floorGridB: "rgba(0, 240, 255, 0.22)",
    lightL: 0xffd13b,
    lightR: 0x9d4edd,
    propType: "pyro",
  },
];

export const GUITARS = [
  {
    id: "strat",
    name: "Strat Sunburst",
    desc: "La clásica de la portada · Equilibrada",
    cost: 0,
    shape: "strat",
    color: 0xd9381e,
    emissive: 0x5a1204,
    rangeMult: 1.0,
    cdMult: 1.0,
    scoreMult: 1.0,
    hypeMult: 1.0,
  },
  {
    id: "flyingv",
    name: "Flying-V Neón",
    desc: "+20% alcance de riff y recarga rápida",
    cost: 120,
    shape: "flyingv",
    color: 0xff2e93,
    emissive: 0x880044,
    rangeMult: 1.2,
    cdMult: 0.86,
    scoreMult: 1.08,
    hypeMult: 1.1,
  },
  {
    id: "lespaul",
    name: "Les Paul Dorada",
    desc: "+30% puntos y +20% Hype por fan",
    cost: 260,
    shape: "lespaul",
    color: 0xffd13b,
    emissive: 0x705000,
    rangeMult: 1.12,
    cdMult: 0.92,
    scoreMult: 1.3,
    hypeMult: 1.2,
  },
  {
    id: "star",
    name: "Hacha Estelar",
    desc: "+35% alcance, +40% puntos y ultra Hype",
    cost: 480,
    shape: "star",
    color: 0x00f0ff,
    emissive: 0x006688,
    rangeMult: 1.35,
    cdMult: 0.8,
    scoreMult: 1.4,
    hypeMult: 1.35,
  },
];

export const UPGRADES = [
  {
    id: "speed",
    name: "Botas de Escenario",
    desc: "+8% velocidad de carrera por nivel",
    maxLevel: 5,
    baseCost: 50,
    costStep: 55,
  },
  {
    id: "amp",
    name: "Amplificador Pro",
    desc: "+10% alcance de riff y ondas sónicas",
    maxLevel: 5,
    baseCost: 60,
    costStep: 65,
  },
  {
    id: "magnet",
    name: "Carisma Magnético",
    desc: "+25% duración de flechazo y power-ups",
    maxLevel: 5,
    baseCost: 55,
    costStep: 60,
  },
  {
    id: "stamina",
    name: "Resistencia Rock",
    desc: "+6s iniciales y Slide más rápido",
    maxLevel: 5,
    baseCost: 65,
    costStep: 70,
  },
];

export const GIRL_TYPES = {
  pop: {
    name: "Fan Pop",
    speed: 7.1,
    points: 100,
    timeBonus: 1.6,
    hype: 15,
    fama: 3,
    dress: 0xff3b9a,
    radius: 0.85,
  },
  indie: {
    name: "Chica Indie",
    speed: 8.1,
    points: 160,
    timeBonus: 1.9,
    hype: 18,
    fama: 5,
    dress: 0x9d4edd,
    radius: 0.85,
  },
  diva: {
    name: "Diva Neon",
    speed: 9.0,
    points: 250,
    timeBonus: 2.2,
    hype: 22,
    fama: 7,
    dress: 0x00e5ff,
    radius: 0.85,
  },
  shy: {
    name: "Tímida VIP",
    speed: 8.6,
    points: 320,
    timeBonus: 2.5,
    hype: 26,
    fama: 9,
    dress: 0x2ee59d,
    radius: 0.85,
  },
  vip: {
    name: "Reina VIP",
    speed: 10.0,
    points: 500,
    timeBonus: 4.0,
    hype: 35,
    fama: 15,
    dress: 0xffd13b,
    radius: 0.92,
  },
};

export const HAIR_PALETTES = [0x1a1026, 0x5c3317, 0xffc63d, 0xff4678, 0x9d4edd, 0xd6453a];
export const HAIR_STYLES = ["long", "ponytail", "wavy"];

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  defaultData() {
    return {
      bestScore: 0,
      fama: 0,
      unlockedVenues: ["club"],
      ownedGuitars: ["strat"],
      equippedGuitar: "strat",
      upgrades: {
        speed: 0,
        amp: 0,
        magnet: 0,
        stamina: 0,
      },
      quality: this.detectDefaultQuality(),
    };
  }

  detectDefaultQuality() {
    const coarse = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
    if (coarse && cores <= 4) return "medium";
    return coarse ? "medium" : "high";
  }

  load() {
    const def = this.defaultData();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
        unlockedVenues: Array.isArray(parsed.unlockedVenues) && parsed.unlockedVenues.length ? parsed.unlockedVenues : def.unlockedVenues,
        ownedGuitars: Array.isArray(parsed.ownedGuitars) && parsed.ownedGuitars.length ? parsed.ownedGuitars : def.ownedGuitars,
      };
    } catch (_) {
      return def;
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  getGuitarConfig() {
    return GUITARS.find((g) => g.id === this.data.equippedGuitar) || GUITARS[0];
  }

  getUpgradeCost(upgradeId) {
    const up = UPGRADES.find((u) => u.id === upgradeId);
    const lvl = this.data.upgrades[upgradeId] || 0;
    if (!up || lvl >= up.maxLevel) return Infinity;
    return up.baseCost + lvl * up.costStep;
  }

  buyOrEquipGuitar(guitarId) {
    const g = GUITARS.find((item) => item.id === guitarId);
    if (!g) return false;
    if (this.data.ownedGuitars.includes(guitarId)) {
      this.data.equippedGuitar = guitarId;
      this.save();
      return true;
    }
    if (this.data.fama >= g.cost) {
      this.data.fama -= g.cost;
      this.data.ownedGuitars.push(guitarId);
      this.data.equippedGuitar = guitarId;
      this.save();
      return true;
    }
    return false;
  }

  buyUpgrade(upgradeId) {
    const up = UPGRADES.find((u) => u.id === upgradeId);
    if (!up) return false;
    const lvl = this.data.upgrades[upgradeId] || 0;
    if (lvl >= up.maxLevel) return false;
    const cost = this.getUpgradeCost(upgradeId);
    if (this.data.fama < cost) return false;
    this.data.fama -= cost;
    this.data.upgrades[upgradeId] = lvl + 1;
    this.save();
    return true;
  }

  unlockVenue(venueId) {
    if (!this.data.unlockedVenues.includes(venueId)) {
      this.data.unlockedVenues.push(venueId);
      this.save();
    }
  }
}
