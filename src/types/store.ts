export enum ServerCode {
  BD = 'BD',
  SG = 'SG',
  IND = 'IND',
  MY = 'MY',
  ID = 'ID',
  BR = 'BR',
  MENA = 'MENA',
  GLOBAL = 'GLOBAL',
}

export enum GameId {
  FREE_FIRE = 'free-fire',
  PUBG_MOBILE = 'pubg-mobile',
  MLBB = 'mlbb',
  COD_MOBILE = 'cod-mobile',
  VALORANT = 'valorant',
  GENSHIN_IMPACT = 'genshin-impact',
}

export enum GameCategory {
  ALL = 'all',
  BATTLE_ROYALE = 'battle-royale',
  MOBA_SHOOTER = 'moba-shooter',
  RPG_PASSES = 'rpg-passes',
}

export enum PaymentMethod {
  BKASH = 'bkash',
  NAGAD = 'nagad',
  ROCKET = 'rocket',
  UPAY = 'upay',
  CARD = 'card',
  BINANCE = 'binance',
}

export enum OrderStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum Currency {
  BDT = 'BDT',
  USD = 'USD',
}

export interface ServerInfo {
  code: ServerCode;
  name: string;
  shortName: string;
  regionGroup: string;
  deliveryEta: string;
  rateMultiplier: number;
  note: string;
}

export interface TopUpPackage {
  id: string;
  name: string;
  unitLabel: string;
  group: 'currency' | 'membership';
  priceBdt: number;
  priceUsd: number;
  bonus?: string;
  popular?: boolean;
}

export interface GameCatalogItem {
  id: GameId;
  name: string;
  publisher: string;
  category: Exclude<GameCategory, GameCategory.ALL>;
  categoryLabel: string;
  currencyUnit: string;
  uidLabel: string;
  uidPlaceholder: string;
  requiresZoneId: boolean;
  zoneLabel?: string;
  zonePlaceholder?: string;
  imagePath?: string;
  servers: ServerCode[];
  deliveryEta: string;
  summary: string;
  packages: TopUpPackage[];
}

export interface PaymentMethodInfo {
  id: PaymentMethod;
  name: string;
  type: 'BD Mobile Wallet' | 'International';
  accountLabel: string;
  accountNumber: string;
  instructions: string;
  senderPlaceholder: string;
  trxPlaceholder: string;
  supportsCurrencies: Currency[];
}

export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  toDate?: () => Date;
}

export interface UserProfileRecord {
  userId: string;
  displayName: string;
  defaultServer: ServerCode;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface SavedUidRecord {
  id: string;
  ownerId: string;
  gameId: GameId;
  gameName: string;
  serverCode: ServerCode;
  playerUid: string;
  zoneId: string;
  label: string;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export interface TopUpOrderRecord {
  id: string;
  orderCode: string;
  ownerId: string;
  gameId: GameId;
  gameName: string;
  serverCode: ServerCode;
  serverName: string;
  packageId: string;
  packageName: string;
  currency: Currency;
  amount: number;
  amountBdt: number;
  playerUid: string;
  zoneId: string;
  playerNameNote: string;
  paymentMethod: PaymentMethod;
  senderNumber: string;
  trxId: string;
  status: OrderStatus;
  createdAt?: TimestampLike | null;
  updatedAt?: TimestampLike | null;
}

export type PaymentAccountMap = Record<PaymentMethod, string>;

export interface StoreSettingsRecord {
  announcement: string;
  maintenanceMode: boolean;
  supportContact: string;
  paymentAccounts: PaymentAccountMap;
  updatedAt?: TimestampLike | null;
  updatedBy?: string;
}

export interface PackageOverrideRecord {
  packageId: string;
  gameId: GameId;
  priceBdt: number;
  priceUsd: number;
  inStock: boolean;
  updatedAt?: TimestampLike | null;
  updatedBy?: string;
}

export interface ServerConfigRecord {
  code: ServerCode;
  enabled: boolean;
  deliveryEta: string;
  rateMultiplier: number;
  updatedAt?: TimestampLike | null;
  updatedBy?: string;
}
