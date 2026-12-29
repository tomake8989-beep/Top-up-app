import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  Layers,
  LayoutDashboard,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  Currency,
  GameId,
  OrderStatus,
  PackageOverrideRecord,
  PaymentAccountMap,
  PaymentMethod,
  ServerCode,
  ServerConfigRecord,
  StoreSettingsRecord,
  TopUpOrderRecord,
} from '../types/store';
import {
  DEFAULT_PAYMENT_ACCOUNTS,
  GAME_CATALOG,
  PAYMENT_METHODS,
  PAYMENT_METHOD_MAP,
  SERVER_LIST,
} from '../data/catalog';
import {
  deletePackageOverride,
  savePackageOverride,
  saveServerConfig,
  saveStoreSettings,
  updateOrderStatus,
} from '../lib/storeService';
import { formatMoney, formatTimestamp } from '../lib/validation';

interface AdminPanelViewProps {
  user: User | null;
  isAdmin: boolean;
  orders: TopUpOrderRecord[];
  ordersLoading: boolean;
  storeSettings: StoreSettingsRecord | null;
  packageOverrides: Record<string, PackageOverrideRecord>;
  serverConfigs: Partial<Record<ServerCode, ServerConfigRecord>>;
  onSignIn: () => void;
  onSettingsUpdated: (next: StoreSettingsRecord) => void;
  onPackageOverrideUpdated: (next: PackageOverrideRecord) => void;
  onPackageOverrideRemoved: (packageId: string) => void;
  onServerConfigUpdated: (next: ServerConfigRecord) => void;
}

type AdminSection = 'orders' | 'catalog' | 'servers' | 'settings';

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  [OrderStatus.PENDING]: { label: 'Pending', className: 'text-[#FCD34D]' },
  [OrderStatus.PROCESSING]: { label: 'Processing', className: 'text-[#93C5FD]' },
  [OrderStatus.COMPLETED]: { label: 'Completed', className: 'text-[#86EFAC]' },
  [OrderStatus.CANCELLED]: { label: 'Cancelled', className: 'text-[#FCA5A5]' },
};

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'orders', label: 'Orders', icon: LayoutDashboard },
  { id: 'catalog', label: 'Pricing & Stock', icon: Layers },
  { id: 'servers', label: 'Servers & Rates', icon: Globe },
  { id: 'settings', label: 'Store Settings', icon: Settings },
];

export function AdminPanelView({
  user,
  isAdmin,
  orders,
  ordersLoading,
  storeSettings,
  packageOverrides,
  serverConfigs,
  onSignIn,
  onSettingsUpdated,
  onPackageOverrideUpdated,
  onPackageOverrideRemoved,
  onServerConfigUpdated,
}: AdminPanelViewProps) {
  const [section, setSection] = useState<AdminSection>('orders');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [serverFilter, setServerFilter] = useState<'all' | ServerCode>('all');
  const [selectedOrder, setSelectedOrder] = useState<TopUpOrderRecord | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Pricing & stock editor state
  const [selectedGameId, setSelectedGameId] = useState<GameId>(GameId.FREE_FIRE);
  const [pkgDrafts, setPkgDrafts] = useState<
    Record<string, { priceBdt: string; priceUsd: string; inStock: boolean }>
  >({});
  const [savingPkgId, setSavingPkgId] = useState<string | null>(null);

  // Server editor state
  const [serverDrafts, setServerDrafts] = useState<
    Record<ServerCode, { enabled: boolean; deliveryEta: string; rateMultiplier: string }>
  >(() => {
    const init = {} as Record<
      ServerCode,
      { enabled: boolean; deliveryEta: string; rateMultiplier: string }
    >;
    SERVER_LIST.forEach((s) => {
      const ov = serverConfigs[s.code];
      init[s.code] = {
        enabled: ov ? ov.enabled : true,
        deliveryEta: ov ? ov.deliveryEta : s.deliveryEta,
        rateMultiplier: String(ov ? ov.rateMultiplier : s.rateMultiplier),
      };
    });
    return init;
  });
  const [savingServer, setSavingServer] = useState<ServerCode | null>(null);

  // Store settings editor state
  const [announcement, setAnnouncement] = useState(storeSettings?.announcement ?? '');
  const [maintenanceMode, setMaintenanceMode] = useState(storeSettings?.maintenanceMode ?? false);
  const [supportContact, setSupportContact] = useState(storeSettings?.supportContact ?? '');
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccountMap>(() => ({
    ...DEFAULT_PAYMENT_ACCOUNTS,
    ...(storeSettings?.paymentAccounts ?? {}),
  }));
  const [savingSettings, setSavingSettings] = useState(false);

  // Sync incoming remote config updates into local drafts
  useEffect(() => {
    if (storeSettings) {
      setAnnouncement(storeSettings.announcement ?? '');
      setMaintenanceMode(Boolean(storeSettings.maintenanceMode));
      setSupportContact(storeSettings.supportContact ?? '');
      setPaymentAccounts({
        ...DEFAULT_PAYMENT_ACCOUNTS,
        ...(storeSettings.paymentAccounts ?? {}),
      });
    }
  }, [storeSettings]);

  useEffect(() => {
    setServerDrafts(() => {
      const next = {} as Record<
        ServerCode,
        { enabled: boolean; deliveryEta: string; rateMultiplier: string }
      >;
      SERVER_LIST.forEach((s) => {
        const ov = serverConfigs[s.code];
        next[s.code] = {
          enabled: ov ? ov.enabled : true,
          deliveryEta: ov ? ov.deliveryEta : s.deliveryEta,
          rateMultiplier: String(ov ? ov.rateMultiplier : s.rateMultiplier),
        };
      });
      return next;
    });
  }, [serverConfigs]);

  const activeGame = useMemo(
    () => GAME_CATALOG.find((g) => g.id === selectedGameId) ?? GAME_CATALOG[0],
    [selectedGameId],
  );

  useEffect(() => {
    const next: Record<string, { priceBdt: string; priceUsd: string; inStock: boolean }> = {};
    activeGame.packages.forEach((pkg) => {
      const ov = packageOverrides[pkg.id];
      next[pkg.id] = {
        priceBdt: String(ov ? ov.priceBdt : pkg.priceBdt),
        priceUsd: String(ov ? ov.priceUsd : pkg.priceUsd),
        inStock: ov ? ov.inStock : true,
      };
    });
    setPkgDrafts(next);
  }, [activeGame, packageOverrides]);

  const showNotice = (kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setCopiedKey(null);
    }
  };

  const metrics = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.status === OrderStatus.PENDING).length;
    const processing = orders.filter((o) => o.status === OrderStatus.PROCESSING).length;
    const completedRevenueBdt = orders
      .filter((o) => o.status === OrderStatus.COMPLETED)
      .reduce((sum, o) => sum + (Number(o.amountBdt) || 0), 0);
    const activeServers = SERVER_LIST.filter((s) =>
      serverConfigs[s.code] ? serverConfigs[s.code]!.enabled : true,
    ).length;
    return { total, pending, processing, completedRevenueBdt, activeServers };
  }, [orders, serverConfigs]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (serverFilter !== 'all' && o.serverCode !== serverFilter) return false;
      if (
        q &&
        !o.orderCode.toLowerCase().includes(q) &&
        !o.playerUid.toLowerCase().includes(q) &&
        !o.trxId.toLowerCase().includes(q) &&
        !o.gameName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, orderSearch, statusFilter, serverFilter]);

  const handleOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      setSelectedOrder((prev) =>
        prev && prev.id === orderId ? { ...prev, status: nextStatus } : prev,
      );
      showNotice('success', `Order updated to ${STATUS_META[nextStatus].label}.`);
    } catch {
      showNotice('error', 'Failed to update order status. Verify admin permissions.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Order Code',
      'Game',
      'Server',
      'Package',
      'Player UID',
      'Zone ID',
      'Payment Method',
      'Sender Number',
      'TrxID',
      'Currency',
      'Amount',
      'Amount BDT',
      'Status',
    ];
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const rows = filteredOrders.map((o) => [
      o.orderCode,
      o.gameName,
      o.serverCode,
      o.packageName,
      o.playerUid,
      o.zoneId,
      o.paymentMethod,
      o.senderNumber,
      o.trxId,
      o.currency,
      o.amount,
      o.amountBdt,
      o.status,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khelpay-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSavePackage = async (pkgId: string) => {
    if (!user) return;
    const draft = pkgDrafts[pkgId];
    if (!draft) return;
    const priceBdt = Number(draft.priceBdt);
    const priceUsd = Number(draft.priceUsd);
    if (!Number.isFinite(priceBdt) || priceBdt <= 0 || priceBdt > 500000) {
      showNotice('error', 'BDT price must be between 1 and 500,000.');
      return;
    }
    if (!Number.isFinite(priceUsd) || priceUsd <= 0 || priceUsd > 10000) {
      showNotice('error', 'USD price must be between 0.01 and 10,000.');
      return;
    }
    setSavingPkgId(pkgId);
    try {
      const saved = await savePackageOverride(user.uid, {
        packageId: pkgId,
        gameId: activeGame.id,
        priceBdt: Math.round(priceBdt),
        priceUsd: Math.round(priceUsd * 100) / 100,
        inStock: draft.inStock,
      });
      onPackageOverrideUpdated(saved);
      showNotice('success', `Saved pricing for ${pkgId}.`);
    } catch {
      showNotice('error', 'Could not save package override.');
    } finally {
      setSavingPkgId(null);
    }
  };

  const handleResetPackage = async (pkgId: string) => {
    if (!packageOverrides[pkgId]) return;
    setSavingPkgId(pkgId);
    try {
      await deletePackageOverride(pkgId);
      onPackageOverrideRemoved(pkgId);
      showNotice('success', `Restored default price for ${pkgId}.`);
    } catch {
      showNotice('error', 'Could not reset package override.');
    } finally {
      setSavingPkgId(null);
    }
  };

  const handleSaveServer = async (code: ServerCode) => {
    if (!user) return;
    const draft = serverDrafts[code];
    if (!draft) return;
    const mult = Number(draft.rateMultiplier);
    if (!draft.deliveryEta.trim()) {
      showNotice('error', 'Delivery ETA cannot be empty.');
      return;
    }
    if (!Number.isFinite(mult) || mult < 0.5 || mult > 3.0) {
      showNotice('error', 'Rate multiplier must be between 0.50 and 3.00.');
      return;
    }
    setSavingServer(code);
    try {
      const saved = await saveServerConfig(user.uid, {
        code,
        enabled: draft.enabled,
        deliveryEta: draft.deliveryEta.trim(),
        rateMultiplier: Math.round(mult * 100) / 100,
      });
      onServerConfigUpdated(saved);
      showNotice('success', `Updated ${code} server settings.`);
    } catch {
      showNotice('error', `Could not save ${code} server config.`);
    } finally {
      setSavingServer(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const emptyAccount = PAYMENT_METHODS.find((m) => !paymentAccounts[m.id]?.trim());
    if (emptyAccount) {
      showNotice('error', `${emptyAccount.name} account number cannot be empty.`);
      return;
    }

    setSavingSettings(true);
    try {
      const saved = await saveStoreSettings(user.uid, {
        announcement,
        maintenanceMode,
        supportContact,
        paymentAccounts,
      });
      onSettingsUpdated(saved);
      showNotice('success', 'Storefront settings published live.');
    } catch {
      showNotice('error', 'Could not save storefront settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-[720px] mx-auto px-5 sm:px-6 py-16">
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-10 text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Admin Control Panel</h1>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto mb-7 leading-relaxed">
            Sign in with your verified owner Google account to manage orders, package prices, servers, and payment numbers.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-2.5 text-sm font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors min-h-[42px]"
          >
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-[720px] mx-auto px-5 sm:px-6 py-16">
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-10 text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Access Restricted</h1>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto leading-relaxed">
            The account <span className="font-mono text-white">{user.email}</span> does not have storefront administrator permissions.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-5 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#202532] mb-8">
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">
            Admin Console · {user.email}
          </p>
          <h1 className="text-3xl font-bold text-white tracking-tight">Storefront Control</h1>
        </div>
        <div className="text-xs text-[#94A3B8]">
          Store status:{' '}
          <span className={maintenanceMode ? 'text-[#FCD34D] font-medium' : 'text-[#86EFAC] font-medium'}>
            {maintenanceMode ? 'Maintenance Mode' : 'Open for Orders'}
          </span>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`mb-6 px-4 py-3 text-sm rounded-lg border flex items-center justify-between gap-4 ${
            notice.kind === 'success'
              ? 'bg-[#052E16]/50 border-[#166534] text-[#86EFAC]'
              : 'bg-[#450A0A]/50 border-[#7F1D1D] text-[#FCA5A5]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="text-current opacity-80 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[42px] text-left ${
                    isActive
                      ? 'bg-[#1B2030] text-white border border-[#2C3449]'
                      : 'text-[#94A3B8] hover:text-white hover:bg-[#13161E] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#FB923C]' : 'text-[#64748B]'}`} />
                  <span>{item.label}</span>
                  {item.id === 'orders' && metrics.pending > 0 && (
                    <span className="ml-auto font-mono text-xs text-[#FCD34D] tabular-nums">
                      {metrics.pending}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Panel */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {section === 'orders' && (
            <>
              {/* 4-column flat KPI row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[#13161E] border border-[#242938] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1.5">Total Orders</div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                    {metrics.total}
                  </div>
                </div>
                <div className="bg-[#13161E] border border-[#242938] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1.5">Pending / Processing</div>
                  <div className="font-mono text-2xl font-semibold text-[#FCD34D] tabular-nums">
                    {metrics.pending + metrics.processing}
                  </div>
                </div>
                <div className="bg-[#13161E] border border-[#242938] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1.5">Completed Revenue</div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                    {formatMoney(metrics.completedRevenueBdt, Currency.BDT)}
                  </div>
                </div>
                <div className="bg-[#13161E] border border-[#242938] rounded-xl p-5">
                  <div className="text-xs text-[#94A3B8] mb-1.5">Active Servers</div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                    {metrics.activeServers} / {SERVER_LIST.length}
                  </div>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[180px] max-w-xs">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Order code, UID, TrxID..."
                      className="w-full h-10 pl-9 pr-3 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filter orders by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
                    className="h-10 px-3 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value={OrderStatus.PENDING}>Pending</option>
                    <option value={OrderStatus.PROCESSING}>Processing</option>
                    <option value={OrderStatus.COMPLETED}>Completed</option>
                    <option value={OrderStatus.CANCELLED}>Cancelled</option>
                  </select>
                  <select
                    aria-label="Filter orders by server"
                    value={serverFilter}
                    onChange={(e) => setServerFilter(e.target.value as 'all' | ServerCode)}
                    className="h-10 px-3 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white focus:outline-none"
                  >
                    <option value="all">All Servers</option>
                    {SERVER_LIST.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={filteredOrders.length === 0}
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 px-4 h-10 text-xs font-medium bg-[#181C26] hover:bg-[#222836] disabled:opacity-50 text-white border border-[#2C3346] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>

              {/* Orders Table */}
              <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
                {ordersLoading ? (
                  <div className="p-8 text-sm text-[#94A3B8]">Loading order queue...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#94A3B8]">
                    No orders match your current filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
                        <tr>
                          <th className="py-3 px-4 font-medium">Order</th>
                          <th className="py-3 px-4 font-medium">Game / Package</th>
                          <th className="py-3 px-4 font-medium">Player UID</th>
                          <th className="py-3 px-4 font-medium">TrxID</th>
                          <th className="py-3 px-4 font-medium text-right">Amount</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#202532]">
                        {filteredOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-[#171B25] transition-colors">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono text-white text-xs font-medium tabular-nums">
                                {order.orderCode}
                              </div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">
                                {formatTimestamp(order.createdAt)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="text-white font-medium text-xs">
                                {order.gameName} · {order.serverCode}
                              </div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">
                                {order.packageName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-[#E2E8F0] tabular-nums whitespace-nowrap">
                              {order.playerUid}
                              {order.zoneId ? ` (${order.zoneId})` : ''}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="text-[11px] text-[#94A3B8]">
                                {PAYMENT_METHOD_MAP[order.paymentMethod]?.name}
                              </div>
                              <div className="font-mono text-xs text-[#E2E8F0] tabular-nums">
                                {order.trxId}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-white text-right tabular-nums whitespace-nowrap">
                              {formatMoney(order.amount, order.currency)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <select
                                aria-label={`Update status for ${order.orderCode}`}
                                disabled={busyOrderId === order.id}
                                value={order.status}
                                onChange={(e) =>
                                  handleOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className={`h-8 px-2.5 bg-[#0D1017] border border-[#2C3346] focus:border-[#EA580C] rounded-md text-xs font-medium focus:outline-none ${STATUS_META[order.status].className}`}
                              >
                                <option value={OrderStatus.PENDING}>Pending</option>
                                <option value={OrderStatus.PROCESSING}>Processing</option>
                                <option value={OrderStatus.COMPLETED}>Completed</option>
                                <option value={OrderStatus.CANCELLED}>Cancelled</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="text-xs font-medium text-[#FB923C] hover:text-white transition-colors"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {section === 'catalog' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-white">Package Pricing &amp; Stock</h2>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Override BDT or USD prices and pause out-of-stock denominations live.
                  </p>
                </div>
                <select
                  aria-label="Choose game to edit"
                  value={selectedGameId}
                  onChange={(e) => setSelectedGameId(e.target.value as GameId)}
                  className="h-10 px-3.5 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white focus:outline-none"
                >
                  {GAME_CATALOG.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Package</th>
                        <th className="py-3 px-4 font-medium">BDT Price (৳)</th>
                        <th className="py-3 px-4 font-medium">USD Price ($)</th>
                        <th className="py-3 px-4 font-medium">Stock</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202532]">
                      {activeGame.packages.map((pkg) => {
                        const draft = pkgDrafts[pkg.id] ?? {
                          priceBdt: String(pkg.priceBdt),
                          priceUsd: String(pkg.priceUsd),
                          inStock: true,
                        };
                        const hasOverride = Boolean(packageOverrides[pkg.id]);
                        return (
                          <tr key={pkg.id} className="hover:bg-[#171B25] transition-colors">
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="text-white font-medium text-xs">{pkg.name}</div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5 font-mono">
                                {pkg.id}
                                {hasOverride ? ' · Custom' : ' · Default'}
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <input
                                type="number"
                                min="1"
                                step="1"
                                aria-label={`${pkg.name} BDT price`}
                                value={draft.priceBdt}
                                onChange={(e) =>
                                  setPkgDrafts((prev) => ({
                                    ...prev,
                                    [pkg.id]: { ...draft, priceBdt: e.target.value },
                                  }))
                                }
                                className="w-28 h-9 px-2.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-md text-xs font-mono text-white tabular-nums focus:outline-none"
                              />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                aria-label={`${pkg.name} USD price`}
                                value={draft.priceUsd}
                                onChange={(e) =>
                                  setPkgDrafts((prev) => ({
                                    ...prev,
                                    [pkg.id]: { ...draft, priceUsd: e.target.value },
                                  }))
                                }
                                className="w-24 h-9 px-2.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-md text-xs font-mono text-white tabular-nums focus:outline-none"
                              />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setPkgDrafts((prev) => ({
                                    ...prev,
                                    [pkg.id]: { ...draft, inStock: !draft.inStock },
                                  }))
                                }
                                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                  draft.inStock
                                    ? 'bg-[#052E16]/40 border-[#166534] text-[#86EFAC]'
                                    : 'bg-[#450A0A]/40 border-[#7F1D1D] text-[#FCA5A5]'
                                }`}
                              >
                                {draft.inStock ? 'In Stock' : 'Out of Stock'}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {hasOverride && (
                                  <button
                                    type="button"
                                    disabled={savingPkgId === pkg.id}
                                    onClick={() => handleResetPackage(pkg.id)}
                                    className="text-xs text-[#94A3B8] hover:text-white transition-colors"
                                  >
                                    Reset
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={savingPkgId === pkg.id}
                                  onClick={() => handleSavePackage(pkg.id)}
                                  className="px-3.5 py-1.5 text-xs font-medium bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-50 text-white rounded-md transition-colors"
                                >
                                  {savingPkgId === pkg.id ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'servers' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-white">Servers &amp; Rate Multipliers</h2>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Pause maintenance regions, edit delivery ETAs, or adjust pricing multipliers across all games.
                </p>
              </div>

              <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Server</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Delivery ETA</th>
                        <th className="py-3 px-4 font-medium">Rate Multiplier</th>
                        <th className="py-3 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202532]">
                      {SERVER_LIST.map((srv) => {
                        const draft = serverDrafts[srv.code];
                        return (
                          <tr key={srv.code} className="hover:bg-[#171B25] transition-colors">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="text-white font-medium text-xs">{srv.name}</div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">{srv.regionGroup}</div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setServerDrafts((prev) => ({
                                    ...prev,
                                    [srv.code]: { ...draft, enabled: !draft.enabled },
                                  }))
                                }
                                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                  draft.enabled
                                    ? 'bg-[#052E16]/40 border-[#166534] text-[#86EFAC]'
                                    : 'bg-[#450A0A]/40 border-[#7F1D1D] text-[#FCA5A5]'
                                }`}
                              >
                                {draft.enabled ? 'Active' : 'Paused'}
                              </button>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <input
                                type="text"
                                maxLength={24}
                                aria-label={`${srv.name} delivery ETA`}
                                value={draft.deliveryEta}
                                onChange={(e) =>
                                  setServerDrafts((prev) => ({
                                    ...prev,
                                    [srv.code]: { ...draft, deliveryEta: e.target.value },
                                  }))
                                }
                                className="w-28 h-9 px-2.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-md text-xs font-mono text-white focus:outline-none"
                              />
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <input
                                type="number"
                                step="0.01"
                                min="0.50"
                                max="3.00"
                                aria-label={`${srv.name} rate multiplier`}
                                value={draft.rateMultiplier}
                                onChange={(e) =>
                                  setServerDrafts((prev) => ({
                                    ...prev,
                                    [srv.code]: { ...draft, rateMultiplier: e.target.value },
                                  }))
                                }
                                className="w-24 h-9 px-2.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-md text-xs font-mono text-white tabular-nums focus:outline-none"
                              />
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={savingServer === srv.code}
                                onClick={() => handleSaveServer(srv.code)}
                                className="px-3.5 py-1.5 text-xs font-medium bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-50 text-white rounded-md transition-colors"
                              >
                                {savingServer === srv.code ? 'Saving...' : 'Save'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-[#13161E] border border-[#242938] rounded-xl p-6 sm:p-8 space-y-8"
            >
              <div>
                <h2 className="text-xl font-semibold text-white mb-1">Storefront Settings</h2>
                <p className="text-xs text-[#94A3B8]">
                  Changes apply immediately to checkout and storefront visitors.
                </p>
              </div>

              <div className="space-y-5 pt-2">
                <label className="flex items-start justify-between gap-4 pb-5 border-b border-[#202532] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-white">Maintenance Mode</div>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Temporarily disable new order submissions while preserving order tracking and history.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={maintenanceMode}
                    onChange={(e) => setMaintenanceMode(e.target.checked)}
                    className="accent-[#EA580C] w-5 h-5 mt-0.5 shrink-0"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-[#94A3B8] mb-1.5">
                    Announcement Banner (optional, max 160 chars)
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    placeholder="e.g. Weekend BD Free Fire promo live — average delivery 2 min."
                    className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs text-[#94A3B8] mb-1.5">
                    Support Contact (shown in footer)
                  </span>
                  <input
                    type="text"
                    maxLength={64}
                    value={supportContact}
                    onChange={(e) => setSupportContact(e.target.value)}
                    placeholder="e.g. WhatsApp +880 17XX-XXXXXX"
                    className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                  />
                </label>
              </div>

              <div className="pt-6 border-t border-[#202532]">
                <h3 className="text-base font-semibold text-white mb-4">
                  Live Payment Account Numbers
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {PAYMENT_METHODS.map((method) => (
                    <label key={method.id} className="block">
                      <span className="block text-xs text-[#94A3B8] mb-1.5">
                        {method.name} · {method.accountLabel}
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={48}
                        value={paymentAccounts[method.id] ?? ''}
                        onChange={(e) =>
                          setPaymentAccounts((prev) => ({
                            ...prev,
                            [method.id]: e.target.value,
                          }))
                        }
                        className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white tabular-nums focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-[#202532] flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 text-sm font-semibold bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-60 text-white rounded-lg transition-colors min-h-[44px]"
                >
                  {savingSettings ? 'Saving Settings...' : 'Save Settings'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Order Inspection Modal */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderCode} details`}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-lg bg-[#13161E] border border-[#2A3142] rounded-xl p-6 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#94A3B8]">Order Verification</p>
                <h3 className="font-mono text-xl font-semibold text-white tabular-nums mt-0.5">
                  {selectedOrder.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="text-[#94A3B8] hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="divide-y divide-[#202532] text-sm border-t border-b border-[#202532]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Game &amp; Server</dt>
                <dd className="text-white">
                  {selectedOrder.gameName} · {selectedOrder.serverName}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Package</dt>
                <dd className="text-white">{selectedOrder.packageName}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Player UID</dt>
                <dd className="flex items-center gap-2 font-mono text-white tabular-nums">
                  <span>
                    {selectedOrder.playerUid}
                    {selectedOrder.zoneId ? ` (${selectedOrder.zoneId})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedOrder.playerUid, 'uid')}
                    aria-label="Copy player UID"
                    className="text-[#94A3B8] hover:text-white"
                  >
                    {copiedKey === 'uid' ? <Check className="w-3.5 h-3.5 text-[#FB923C]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </dd>
              </div>
              {selectedOrder.playerNameNote && (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-[#94A3B8]">Name Note</dt>
                  <dd className="text-white">{selectedOrder.playerNameNote}</dd>
                </div>
              )}
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Payment Rail</dt>
                <dd className="text-white">
                  {PAYMENT_METHOD_MAP[selectedOrder.paymentMethod]?.name}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Sender Number</dt>
                <dd className="font-mono text-white tabular-nums">
                  {selectedOrder.senderNumber || 'Not provided'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">TrxID</dt>
                <dd className="flex items-center gap-2 font-mono text-white tabular-nums">
                  <span>{selectedOrder.trxId}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedOrder.trxId, 'trx')}
                    aria-label="Copy TrxID"
                    className="text-[#94A3B8] hover:text-white"
                  >
                    {copiedKey === 'trx' ? <Check className="w-3.5 h-3.5 text-[#FB923C]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#94A3B8]">Total Paid</dt>
                <dd className="font-mono font-semibold text-white tabular-nums">
                  {formatMoney(selectedOrder.amount, selectedOrder.currency)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {selectedOrder.status !== OrderStatus.PROCESSING && (
                <button
                  type="button"
                  disabled={busyOrderId === selectedOrder.id}
                  onClick={() => handleOrderStatus(selectedOrder.id, OrderStatus.PROCESSING)}
                  className="px-4 py-2 text-xs font-medium bg-[#181C26] hover:bg-[#222836] text-[#93C5FD] border border-[#2C3346] rounded-lg transition-colors"
                >
                  Mark Processing
                </button>
              )}
              {selectedOrder.status !== OrderStatus.COMPLETED && (
                <button
                  type="button"
                  disabled={busyOrderId === selectedOrder.id}
                  onClick={() => handleOrderStatus(selectedOrder.id, OrderStatus.COMPLETED)}
                  className="px-4 py-2 text-xs font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors"
                >
                  Mark Completed
                </button>
              )}
              {selectedOrder.status !== OrderStatus.CANCELLED && (
                <button
                  type="button"
                  disabled={busyOrderId === selectedOrder.id}
                  onClick={() => handleOrderStatus(selectedOrder.id, OrderStatus.CANCELLED)}
                  className="px-4 py-2 text-xs font-medium text-[#FCA5A5] hover:text-white transition-colors"
                >
                  Cancel Order
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
