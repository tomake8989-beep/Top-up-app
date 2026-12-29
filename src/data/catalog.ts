import {
  Currency,
  GameCategory,
  GameCatalogItem,
  GameId,
  PaymentMethod,
  PaymentMethodInfo,
  ServerCode,
  ServerInfo,
} from '../types/store';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_ff_campaign_1798516231070.jpg';

export const SERVER_LIST: ServerInfo[] = [
  {
    code: ServerCode.BD,
    name: 'Bangladesh (BD)',
    shortName: 'BD',
    regionGroup: 'South Asia',
    deliveryEta: '2–4 min',
    rateMultiplier: 1.0,
    note: 'Direct local routing for BD UID accounts with bKash, Nagad & Rocket.',
  },
  {
    code: ServerCode.SG,
    name: 'Singapore (SG)',
    shortName: 'SG',
    regionGroup: 'Southeast Asia',
    deliveryEta: '3–5 min',
    rateMultiplier: 1.04,
    note: 'Low-latency SEA server fulfillment supporting Free Fire, MLBB, and Valorant.',
  },
  {
    code: ServerCode.IND,
    name: 'India (IND)',
    shortName: 'IND',
    regionGroup: 'South Asia',
    deliveryEta: '4–8 min',
    rateMultiplier: 1.06,
    note: 'Supported regional UID delivery with instant BDT and USD settlement.',
  },
  {
    code: ServerCode.MY,
    name: 'Malaysia (MY)',
    shortName: 'MY',
    regionGroup: 'Southeast Asia',
    deliveryEta: '3–6 min',
    rateMultiplier: 1.05,
    note: 'Official regional packs for Malaysia-bound game profiles.',
  },
  {
    code: ServerCode.ID,
    name: 'Indonesia (ID)',
    shortName: 'ID',
    regionGroup: 'Southeast Asia',
    deliveryEta: '4–7 min',
    rateMultiplier: 1.03,
    note: 'Direct Indonesia server credits for Free Fire and Mobile Legends.',
  },
  {
    code: ServerCode.BR,
    name: 'Brazil (BR)',
    shortName: 'BR',
    regionGroup: 'Americas',
    deliveryEta: '5–10 min',
    rateMultiplier: 1.08,
    note: 'Cross-region top-up support for Latin America accounts.',
  },
  {
    code: ServerCode.MENA,
    name: 'Middle East (MENA)',
    shortName: 'MENA',
    regionGroup: 'Middle East',
    deliveryEta: '4–9 min',
    rateMultiplier: 1.07,
    note: 'Regional MENA routing for Free Fire and PUBG Mobile UIDs.',
  },
  {
    code: ServerCode.GLOBAL,
    name: 'Global Server',
    shortName: 'Global',
    regionGroup: 'Worldwide',
    deliveryEta: '2–6 min',
    rateMultiplier: 1.05,
    note: 'Universal worldwide server coverage for international accounts.',
  },
];

export const SERVER_MAP: Record<ServerCode, ServerInfo> = SERVER_LIST.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<ServerCode, ServerInfo>,
);

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: GameId.FREE_FIRE,
    name: 'Free Fire',
    publisher: 'Garena',
    category: GameCategory.BATTLE_ROYALE,
    categoryLabel: 'Battle Royale',
    currencyUnit: 'Diamonds',
    uidLabel: 'Player UID',
    uidPlaceholder: 'e.g. 2458193042',
    requiresZoneId: false,
    imagePath: '/src/assets/images/game_free_fire_1798516230855.jpg',
    servers: [
      ServerCode.BD,
      ServerCode.SG,
      ServerCode.IND,
      ServerCode.MY,
      ServerCode.ID,
      ServerCode.BR,
      ServerCode.MENA,
      ServerCode.GLOBAL,
    ],
    deliveryEta: '2–4 min',
    summary:
      'UID direct diamond top-ups, Weekly & Monthly Memberships, and Level Up Pass across Bangladesh and 7 global regions.',
    packages: [
      { id: 'ff-25', name: '25 Diamonds', unitLabel: '25 DM', group: 'currency', priceBdt: 25, priceUsd: 0.25 },
      { id: 'ff-50', name: '50 Diamonds', unitLabel: '50 DM', group: 'currency', priceBdt: 45, priceUsd: 0.45 },
      { id: 'ff-115', name: '115 Diamonds', unitLabel: '115 DM', group: 'currency', priceBdt: 85, priceUsd: 0.78, popular: true },
      { id: 'ff-240', name: '240 Diamonds', unitLabel: '240 DM', group: 'currency', priceBdt: 170, priceUsd: 1.55 },
      { id: 'ff-610', name: '610 Diamonds', unitLabel: '610 DM', group: 'currency', priceBdt: 415, priceUsd: 3.75, popular: true },
      { id: 'ff-1240', name: '1240 Diamonds', unitLabel: '1240 DM', group: 'currency', priceBdt: 830, priceUsd: 7.45 },
      { id: 'ff-2530', name: '2530 Diamonds', unitLabel: '2530 DM', group: 'currency', priceBdt: 1650, priceUsd: 14.8 },
      { id: 'ff-5060', name: '5060 Diamonds', unitLabel: '5060 DM', group: 'currency', priceBdt: 3290, priceUsd: 29.4 },
      { id: 'ff-weekly-lite', name: 'Weekly Lite', unitLabel: 'Pass', group: 'membership', priceBdt: 48, priceUsd: 0.45 },
      { id: 'ff-weekly', name: 'Weekly Membership', unitLabel: 'Pass', group: 'membership', priceBdt: 165, priceUsd: 1.5, bonus: '450 DM total', popular: true },
      { id: 'ff-monthly', name: 'Monthly Membership', unitLabel: 'Pass', group: 'membership', priceBdt: 790, priceUsd: 7.1, bonus: '2600 DM total' },
      { id: 'ff-levelup', name: 'Level Up Pass', unitLabel: 'Pass', group: 'membership', priceBdt: 185, priceUsd: 1.65, bonus: 'Up to 800 DM' },
    ],
  },
  {
    id: GameId.PUBG_MOBILE,
    name: 'PUBG Mobile',
    publisher: 'Tencent Games',
    category: GameCategory.BATTLE_ROYALE,
    categoryLabel: 'Battle Royale',
    currencyUnit: 'UC',
    uidLabel: 'Character ID',
    uidPlaceholder: 'e.g. 5182940371',
    requiresZoneId: false,
    imagePath: '/src/assets/images/game_pubg_mobile_1798516229695.jpg',
    servers: [ServerCode.GLOBAL, ServerCode.BD, ServerCode.SG, ServerCode.MENA],
    deliveryEta: '3–6 min',
    summary: 'Global and regional UC top-ups delivered directly by Character ID with instant Royale Pass support.',
    packages: [
      { id: 'pubg-60', name: '60 UC', unitLabel: '60 UC', group: 'currency', priceBdt: 118, priceUsd: 0.99 },
      { id: 'pubg-325', name: '325 UC', unitLabel: '300+25 UC', group: 'currency', priceBdt: 560, priceUsd: 4.85, popular: true },
      { id: 'pubg-660', name: '660 UC', unitLabel: '600+60 UC', group: 'currency', priceBdt: 1120, priceUsd: 9.65, popular: true },
      { id: 'pubg-1800', name: '1800 UC', unitLabel: '1500+300 UC', group: 'currency', priceBdt: 2790, priceUsd: 24.2 },
      { id: 'pubg-3850', name: '3850 UC', unitLabel: '3000+850 UC', group: 'currency', priceBdt: 5580, priceUsd: 48.5 },
      { id: 'pubg-8100', name: '8100 UC', unitLabel: '6000+2100 UC', group: 'currency', priceBdt: 11100, priceUsd: 96.0 },
    ],
  },
  {
    id: GameId.MLBB,
    name: 'Mobile Legends',
    publisher: 'Moonton',
    category: GameCategory.MOBA_SHOOTER,
    categoryLabel: 'MOBA & Shooter',
    currencyUnit: 'Diamonds',
    uidLabel: 'User ID',
    uidPlaceholder: 'e.g. 884210592',
    requiresZoneId: true,
    zoneLabel: 'Zone ID',
    zonePlaceholder: 'e.g. 2048',
    imagePath: '/src/assets/images/game_mlbb_1798516229899.jpg',
    servers: [ServerCode.SG, ServerCode.MY, ServerCode.ID, ServerCode.BD, ServerCode.GLOBAL],
    deliveryEta: '2–5 min',
    summary: 'Fast User ID + Zone ID diamond packs, Weekly Diamond Pass, and Twilight Pass across SEA and BD.',
    packages: [
      { id: 'mlbb-86', name: '86 Diamonds', unitLabel: '78+8 DM', group: 'currency', priceBdt: 165, priceUsd: 1.4 },
      { id: 'mlbb-172', name: '172 Diamonds', unitLabel: '156+16 DM', group: 'currency', priceBdt: 320, priceUsd: 2.75, popular: true },
      { id: 'mlbb-257', name: '257 Diamonds', unitLabel: '234+23 DM', group: 'currency', priceBdt: 475, priceUsd: 4.1 },
      { id: 'mlbb-706', name: '706 Diamonds', unitLabel: '625+81 DM', group: 'currency', priceBdt: 1280, priceUsd: 11.1, popular: true },
      { id: 'mlbb-2195', name: '2195 Diamonds', unitLabel: '1860+335 DM', group: 'currency', priceBdt: 3850, priceUsd: 33.4 },
      { id: 'mlbb-wdp', name: 'Weekly Diamond Pass', unitLabel: 'Pass', group: 'membership', priceBdt: 215, priceUsd: 1.85, bonus: '220 DM total', popular: true },
      { id: 'mlbb-twilight', name: 'Twilight Pass', unitLabel: 'Pass', group: 'membership', priceBdt: 1120, priceUsd: 9.7 },
    ],
  },
  {
    id: GameId.COD_MOBILE,
    name: 'Call of Duty Mobile',
    publisher: 'Activision',
    category: GameCategory.MOBA_SHOOTER,
    categoryLabel: 'MOBA & Shooter',
    currencyUnit: 'CP',
    uidLabel: 'Player UID',
    uidPlaceholder: 'e.g. 69201483750291',
    requiresZoneId: false,
    imagePath: '/src/assets/images/game_cod_mobile_1798516229739.jpg',
    servers: [ServerCode.GLOBAL, ServerCode.SG, ServerCode.BD, ServerCode.IND],
    deliveryEta: '4–7 min',
    summary: 'Verified COD Points for Battle Pass tiers, mythic draws, and operator bundles on global and Garena servers.',
    packages: [
      { id: 'cod-80', name: '80 CP', unitLabel: '80 CP', group: 'currency', priceBdt: 115, priceUsd: 0.99 },
      { id: 'cod-420', name: '420 CP', unitLabel: '400+20 CP', group: 'currency', priceBdt: 565, priceUsd: 4.9, popular: true },
      { id: 'cod-880', name: '880 CP', unitLabel: '800+80 CP', group: 'currency', priceBdt: 1130, priceUsd: 9.8, popular: true },
      { id: 'cod-2400', name: '2400 CP', unitLabel: '2000+400 CP', group: 'currency', priceBdt: 2840, priceUsd: 24.5 },
      { id: 'cod-5000', name: '5000 CP', unitLabel: '4000+1000 CP', group: 'currency', priceBdt: 5650, priceUsd: 49.0 },
    ],
  },
  {
    id: GameId.VALORANT,
    name: 'Valorant',
    publisher: 'Riot Games',
    category: GameCategory.MOBA_SHOOTER,
    categoryLabel: 'MOBA & Shooter',
    currencyUnit: 'VP',
    uidLabel: 'Riot ID',
    uidPlaceholder: 'e.g. ShadowBD',
    requiresZoneId: true,
    zoneLabel: 'Tagline',
    zonePlaceholder: 'e.g. #8821',
    imagePath: '/src/assets/images/game_valorant_1798516231126.jpg',
    servers: [ServerCode.SG, ServerCode.MY, ServerCode.IND, ServerCode.BD, ServerCode.GLOBAL],
    deliveryEta: '2–5 min',
    summary: 'Valorant Points for AP/SG/MY and global Riot accounts delivered straight to your Riot ID and tagline.',
    packages: [
      { id: 'val-475', name: '475 VP', unitLabel: '475 VP', group: 'currency', priceBdt: 540, priceUsd: 4.7 },
      { id: 'val-1000', name: '1000 VP', unitLabel: '1000 VP', group: 'currency', priceBdt: 1090, priceUsd: 9.5, popular: true },
      { id: 'val-2050', name: '2050 VP', unitLabel: '2050 VP', group: 'currency', priceBdt: 2150, priceUsd: 18.8, popular: true },
      { id: 'val-3650', name: '3650 VP', unitLabel: '3650 VP', group: 'currency', priceBdt: 3790, priceUsd: 33.0 },
      { id: 'val-5350', name: '5350 VP', unitLabel: '5350 VP', group: 'currency', priceBdt: 5490, priceUsd: 47.8 },
    ],
  },
  {
    id: GameId.GENSHIN_IMPACT,
    name: 'Genshin Impact',
    publisher: 'HoYoverse',
    category: GameCategory.RPG_PASSES,
    categoryLabel: 'RPG & Passes',
    currencyUnit: 'Crystals',
    uidLabel: 'Account UID',
    uidPlaceholder: 'e.g. 824910382',
    requiresZoneId: false,
    servers: [ServerCode.GLOBAL, ServerCode.SG, ServerCode.BD],
    deliveryEta: '3–6 min',
    summary: 'Genesis Crystals and Blessing of the Welkin Moon for Asia, Europe, and America servers.',
    packages: [
      { id: 'gi-welkin', name: 'Blessing of the Welkin Moon', unitLabel: '30 Days', group: 'membership', priceBdt: 560, priceUsd: 4.9, bonus: '3000 Primogems', popular: true },
      { id: 'gi-60', name: '60 Genesis Crystals', unitLabel: '60 GC', group: 'currency', priceBdt: 118, priceUsd: 0.99 },
      { id: 'gi-330', name: '300 + 30 Genesis Crystals', unitLabel: '330 GC', group: 'currency', priceBdt: 565, priceUsd: 4.9 },
      { id: 'gi-1090', name: '980 + 110 Genesis Crystals', unitLabel: '1090 GC', group: 'currency', priceBdt: 1690, priceUsd: 14.7, popular: true },
      { id: 'gi-2240', name: '1980 + 260 Genesis Crystals', unitLabel: '2240 GC', group: 'currency', priceBdt: 3380, priceUsd: 29.4 },
      { id: 'gi-3880', name: '3280 + 600 Genesis Crystals', unitLabel: '3880 GC', group: 'currency', priceBdt: 5590, priceUsd: 48.9 },
    ],
  },
];

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  {
    id: PaymentMethod.BKASH,
    name: 'bKash',
    type: 'BD Mobile Wallet',
    accountLabel: 'bKash Personal / Merchant',
    accountNumber: '01700-482910',
    instructions: 'Use Send Money or Payment in your bKash app, then enter your sender number and TrxID below.',
    senderPlaceholder: '017XXXXXXXX',
    trxPlaceholder: 'e.g. BL93X8K21Q',
    supportsCurrencies: [Currency.BDT],
  },
  {
    id: PaymentMethod.NAGAD,
    name: 'Nagad',
    type: 'BD Mobile Wallet',
    accountLabel: 'Nagad Personal',
    accountNumber: '01914332431',
    instructions: 'Transfer exact BDT total via Nagad Send Money and paste the 8–10 character Transaction ID.',
    senderPlaceholder: '018XXXXXXXX',
    trxPlaceholder: 'e.g. 72KM9A41',
    supportsCurrencies: [Currency.BDT],
  },
  {
    id: PaymentMethod.ROCKET,
    name: 'Rocket',
    type: 'BD Mobile Wallet',
    accountLabel: 'Rocket Personal',
    accountNumber: '01900-561823-4',
    instructions: 'Send exact amount through DBBL Rocket and enter your sender number with the reference TrxID.',
    senderPlaceholder: '019XXXXXXXX',
    trxPlaceholder: 'e.g. 4820194821',
    supportsCurrencies: [Currency.BDT],
  },
  {
    id: PaymentMethod.UPAY,
    name: 'Upay',
    type: 'BD Mobile Wallet',
    accountLabel: 'Upay Personal',
    accountNumber: '01600-314908',
    instructions: 'Send the BDT total via Upay and submit the confirmation Transaction ID to verify.',
    senderPlaceholder: '016XXXXXXXX',
    trxPlaceholder: 'e.g. UPY8294012',
    supportsCurrencies: [Currency.BDT],
  },
  {
    id: PaymentMethod.CARD,
    name: 'Visa / Mastercard',
    type: 'International',
    accountLabel: 'Gateway Invoice Ref',
    accountNumber: 'KP-CARD-INTL',
    instructions: 'Supported for BDT and USD orders. Submit your invoice reference ID to complete verification.',
    senderPlaceholder: 'Card last 4 (e.g. 4242)',
    trxPlaceholder: 'e.g. INV9042817',
    supportsCurrencies: [Currency.BDT, Currency.USD],
  },
  {
    id: PaymentMethod.BINANCE,
    name: 'Binance Pay',
    type: 'International',
    accountLabel: 'Binance Pay ID',
    accountNumber: '748291053',
    instructions: 'Transfer equivalent USDT via Binance Pay for global server orders and paste the Order ID.',
    senderPlaceholder: 'Binance UID (optional)',
    trxPlaceholder: 'e.g. BP491820471',
    supportsCurrencies: [Currency.USD, Currency.BDT],
  },
];

export const PAYMENT_METHOD_MAP: Record<PaymentMethod, PaymentMethodInfo> = PAYMENT_METHODS.reduce(
  (acc, method) => {
    acc[method.id] = method;
    return acc;
  },
  {} as Record<PaymentMethod, PaymentMethodInfo>,
);

export const CATEGORY_TABS: { id: GameCategory; label: string }[] = [
  { id: GameCategory.ALL, label: 'All Games' },
  { id: GameCategory.BATTLE_ROYALE, label: 'Battle Royale' },
  { id: GameCategory.MOBA_SHOOTER, label: 'MOBA & Shooter' },
  { id: GameCategory.RPG_PASSES, label: 'RPG & Passes' },
];

export const DEFAULT_PAYMENT_ACCOUNTS: Record<PaymentMethod, string> = PAYMENT_METHODS.reduce(
  (acc, m) => {
    acc[m.id] = m.accountNumber;
    return acc;
  },
  {} as Record<PaymentMethod, string>,
);

export function computePackagePrice(
  baseBdt: number,
  baseUsd: number,
  serverCode: ServerCode,
  currency: Currency,
  serverMultiplierOverride?: number,
): number {
  const mult = serverMultiplierOverride ?? SERVER_MAP[serverCode]?.rateMultiplier ?? 1;
  if (currency === Currency.USD) {
    return Math.round(baseUsd * mult * 100) / 100;
  }
  return Math.round(baseBdt * mult);
}

export function getStartingPrice(
  game: GameCatalogItem,
  serverCode: ServerCode,
  currency: Currency,
  packageOverrides?: Record<string, { priceBdt: number; priceUsd: number; inStock: boolean }>,
  serverMultiplierOverride?: number,
): number {
  const candidates = game.packages
    .map((p) => {
      const ov = packageOverrides?.[p.id];
      return {
        priceBdt: ov ? ov.priceBdt : p.priceBdt,
        priceUsd: ov ? ov.priceUsd : p.priceUsd,
        inStock: ov ? ov.inStock : true,
      };
    })
    .filter((p) => p.inStock);

  const pool = candidates.length > 0 ? candidates : game.packages;
  const minPkg = pool.reduce((min, p) => (p.priceBdt < min.priceBdt ? p : min), pool[0]);
  return computePackagePrice(
    minPkg.priceBdt,
    minPkg.priceUsd,
    serverCode,
    currency,
    serverMultiplierOverride,
  );
}
