import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  Currency,
  GameId,
  OrderStatus,
  PackageOverrideRecord,
  PaymentMethod,
  SavedUidRecord,
  ServerCode,
  ServerConfigRecord,
  StoreSettingsRecord,
  TopUpOrderRecord,
  UserProfileRecord,
} from '../types/store';
import { db, handleFirestoreError, OperationType } from './firebase';
import { LIMITS, generateOrderCode, sanitizeDisplayName } from './validation';

export async function ensureUserProfile(
  uid: string,
  displayName?: string | null,
  defaultServer: ServerCode = ServerCode.BD,
): Promise<UserProfileRecord> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileRecord;
    }
    const payload = {
      userId: uid,
      displayName: sanitizeDisplayName(displayName),
      defaultServer,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      userId: uid,
      displayName: payload.displayName,
      defaultServer,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserDefaultServer(
  uid: string,
  displayName: string,
  defaultServer: ServerCode,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeDisplayName(displayName),
      defaultServer,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listSavedUids(ownerId: string): Promise<SavedUidRecord[]> {
  const path = 'savedUids';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedUidRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveUidInput {
  gameId: GameId;
  gameName: string;
  serverCode: ServerCode;
  playerUid: string;
  zoneId: string;
  label: string;
}

export async function createSavedUid(ownerId: string, input: SaveUidInput): Promise<SavedUidRecord> {
  const path = 'savedUids';
  const payload = {
    ownerId,
    gameId: input.gameId,
    gameName: input.gameName.trim().slice(0, 60),
    serverCode: input.serverCode,
    playerUid: input.playerUid.trim().slice(0, LIMITS.playerUid.max),
    zoneId: input.zoneId.trim().slice(0, LIMITS.zoneId.max),
    label: (input.label.trim() || `${input.gameName} (${input.serverCode})`).slice(0, LIMITS.label.max),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ownerId,
      gameId: payload.gameId,
      gameName: payload.gameName,
      serverCode: payload.serverCode,
      playerUid: payload.playerUid,
      zoneId: payload.zoneId,
      label: payload.label,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedUid(uidRecordId: string): Promise<void> {
  const path = `savedUids/${uidRecordId}`;
  try {
    await deleteDoc(doc(db, 'savedUids', uidRecordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreateOrderInput {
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
}

export async function createOrder(ownerId: string, input: CreateOrderInput): Promise<TopUpOrderRecord> {
  const path = 'orders';
  const orderCode = generateOrderCode();
  const payload = {
    orderCode,
    ownerId,
    gameId: input.gameId,
    gameName: input.gameName.trim().slice(0, 60),
    serverCode: input.serverCode,
    serverName: input.serverName.trim().slice(0, 40),
    packageId: input.packageId.trim().slice(0, 64),
    packageName: input.packageName.trim().slice(0, 80),
    currency: input.currency,
    amount: Number(input.amount),
    amountBdt: Number(input.amountBdt),
    playerUid: input.playerUid.trim().slice(0, LIMITS.playerUid.max),
    zoneId: input.zoneId.trim().slice(0, LIMITS.zoneId.max),
    playerNameNote: input.playerNameNote.trim().slice(0, LIMITS.playerNameNote.max),
    paymentMethod: input.paymentMethod,
    senderNumber: input.senderNumber.trim().slice(0, LIMITS.senderNumber.max),
    trxId: input.trxId.trim().slice(0, LIMITS.trxId.max),
    status: OrderStatus.PENDING,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      orderCode,
      ownerId,
      gameId: payload.gameId,
      gameName: payload.gameName,
      serverCode: payload.serverCode,
      serverName: payload.serverName,
      packageId: payload.packageId,
      packageName: payload.packageName,
      currency: payload.currency,
      amount: payload.amount,
      amountBdt: payload.amountBdt,
      playerUid: payload.playerUid,
      zoneId: payload.zoneId,
      playerNameNote: payload.playerNameNote,
      paymentMethod: payload.paymentMethod,
      senderNumber: payload.senderNumber,
      trxId: payload.trxId,
      status: OrderStatus.PENDING,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserOrders(
  ownerId: string,
  includeAllForAdmin: boolean,
  onOrders: (orders: TopUpOrderRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'orders';
  const q = includeAllForAdmin
    ? query(collection(db, path), limit(80))
    : query(collection(db, path), where('ownerId', '==', ownerId), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TopUpOrderRecord, 'id'>),
      }));
      items.sort((a, b) => (b.createdAt?.seconds ?? Date.now() / 1000) - (a.createdAt?.seconds ?? Date.now() / 1000));
      onOrders(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function updateOrderStatus(orderId: string, nextStatus: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadStoreSettings(): Promise<StoreSettingsRecord | null> {
  const path = 'settings/storefront';
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    if (!snap.exists()) return null;
    return snap.data() as StoreSettingsRecord;
  } catch (error) {
    console.warn('Could not load storefront settings:', error);
    return null;
  }
}

export async function saveStoreSettings(
  adminUid: string,
  settings: Omit<StoreSettingsRecord, 'updatedAt' | 'updatedBy'>,
): Promise<StoreSettingsRecord> {
  const path = 'settings/storefront';
  const payload = {
    announcement: settings.announcement.trim().slice(0, 160),
    maintenanceMode: Boolean(settings.maintenanceMode),
    supportContact: settings.supportContact.trim().slice(0, 64),
    paymentAccounts: {
      bkash: settings.paymentAccounts[PaymentMethod.BKASH].trim().slice(0, 48),
      nagad: settings.paymentAccounts[PaymentMethod.NAGAD].trim().slice(0, 48),
      rocket: settings.paymentAccounts[PaymentMethod.ROCKET].trim().slice(0, 48),
      upay: settings.paymentAccounts[PaymentMethod.UPAY].trim().slice(0, 48),
      card: settings.paymentAccounts[PaymentMethod.CARD].trim().slice(0, 48),
      binance: settings.paymentAccounts[PaymentMethod.BINANCE].trim().slice(0, 48),
    },
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  };
  try {
    await setDoc(doc(db, 'settings', 'storefront'), payload);
    return {
      announcement: payload.announcement,
      maintenanceMode: payload.maintenanceMode,
      supportContact: payload.supportContact,
      paymentAccounts: payload.paymentAccounts,
      updatedBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listPackageOverrides(): Promise<Record<string, PackageOverrideRecord>> {
  const path = 'packageOverrides';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const map: Record<string, PackageOverrideRecord> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as PackageOverrideRecord;
      map[d.id] = { ...data, packageId: d.id };
    });
    return map;
  } catch (error) {
    console.warn('Could not load package overrides:', error);
    return {};
  }
}

export async function savePackageOverride(
  adminUid: string,
  override: Omit<PackageOverrideRecord, 'updatedAt' | 'updatedBy'>,
): Promise<PackageOverrideRecord> {
  const path = `packageOverrides/${override.packageId}`;
  const payload = {
    packageId: override.packageId,
    gameId: override.gameId,
    priceBdt: Number(override.priceBdt),
    priceUsd: Number(override.priceUsd),
    inStock: Boolean(override.inStock),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  };
  try {
    await setDoc(doc(db, 'packageOverrides', override.packageId), payload);
    return {
      packageId: payload.packageId,
      gameId: payload.gameId,
      priceBdt: payload.priceBdt,
      priceUsd: payload.priceUsd,
      inStock: payload.inStock,
      updatedBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePackageOverride(packageId: string): Promise<void> {
  const path = `packageOverrides/${packageId}`;
  try {
    await deleteDoc(doc(db, 'packageOverrides', packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listServerConfigs(): Promise<Partial<Record<ServerCode, ServerConfigRecord>>> {
  const path = 'serverConfigs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(20)));
    const map: Partial<Record<ServerCode, ServerConfigRecord>> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as ServerConfigRecord;
      map[d.id as ServerCode] = { ...data, code: d.id as ServerCode };
    });
    return map;
  } catch (error) {
    console.warn('Could not load server configs:', error);
    return {};
  }
}

export async function saveServerConfig(
  adminUid: string,
  config: Omit<ServerConfigRecord, 'updatedAt' | 'updatedBy'>,
): Promise<ServerConfigRecord> {
  const path = `serverConfigs/${config.code}`;
  const payload = {
    code: config.code,
    enabled: Boolean(config.enabled),
    deliveryEta: config.deliveryEta.trim().slice(0, 24),
    rateMultiplier: Number(config.rateMultiplier),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  };
  try {
    await setDoc(doc(db, 'serverConfigs', config.code), payload);
    return {
      code: payload.code,
      enabled: payload.enabled,
      deliveryEta: payload.deliveryEta,
      rateMultiplier: payload.rateMultiplier,
      updatedBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
