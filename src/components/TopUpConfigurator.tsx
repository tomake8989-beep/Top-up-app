import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Check, Copy } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  Currency,
  GameCatalogItem,
  PackageOverrideRecord,
  PaymentMethod,
  SavedUidRecord,
  ServerCode,
  ServerConfigRecord,
  StoreSettingsRecord,
  TopUpOrderRecord,
} from '../types/store';
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_MAP,
  SERVER_MAP,
  computePackagePrice,
} from '../data/catalog';
import { createOrder, createSavedUid } from '../lib/storeService';
import {
  LIMITS,
  formatMoney,
  validatePlayerUid,
  validateTrxId,
} from '../lib/validation';
import { GameArtwork } from './GameArtwork';

interface TopUpConfiguratorProps {
  game: GameCatalogItem;
  initialServer: ServerCode;
  currency: Currency;
  savedUids: SavedUidRecord[];
  user: User | null;
  prefillUid?: string;
  prefillZoneId?: string;
  storeSettings?: StoreSettingsRecord | null;
  packageOverrides?: Record<string, PackageOverrideRecord>;
  serverConfigs?: Partial<Record<ServerCode, ServerConfigRecord>>;
  onCurrencyChange: (next: Currency) => void;
  onBack: () => void;
  onSignIn: () => Promise<User | null>;
  onOrderCreated: (order: TopUpOrderRecord) => void;
  onSavedUidAdded: (record: SavedUidRecord) => void;
  onGoToTrack: (orderCode: string) => void;
}

export function TopUpConfigurator({
  game,
  initialServer,
  currency,
  savedUids,
  user,
  prefillUid = '',
  prefillZoneId = '',
  storeSettings,
  packageOverrides,
  serverConfigs,
  onCurrencyChange,
  onBack,
  onSignIn,
  onOrderCreated,
  onSavedUidAdded,
  onGoToTrack,
}: TopUpConfiguratorProps) {
  const defaultServer = game.servers.includes(initialServer) ? initialServer : game.servers[0];

  const [serverCode, setServerCode] = useState<ServerCode>(defaultServer);
  const [selectedPkgId, setSelectedPkgId] = useState<string>(game.packages[0]?.id ?? '');
  const [playerUid, setPlayerUid] = useState<string>(prefillUid);
  const [zoneId, setZoneId] = useState<string>(prefillZoneId);
  const [playerNameNote, setPlayerNameNote] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    currency === Currency.BDT ? PaymentMethod.BKASH : PaymentMethod.BINANCE,
  );
  const [senderNumber, setSenderNumber] = useState<string>('');
  const [trxId, setTrxId] = useState<string>('');
  const [saveUidChecked, setSaveUidChecked] = useState<boolean>(false);
  const [saveUidLabel, setSaveUidLabel] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<TopUpOrderRecord | null>(null);

  useEffect(() => {
    setServerCode(game.servers.includes(initialServer) ? initialServer : game.servers[0]);
    setSelectedPkgId(game.packages.find((p) => p.popular)?.id ?? game.packages[0]?.id ?? '');
    setConfirmedOrder(null);
    setFormError(null);
  }, [game.id, game.packages, game.servers, initialServer]);

  useEffect(() => {
    if (prefillUid) setPlayerUid(prefillUid);
    if (prefillZoneId) setZoneId(prefillZoneId);
  }, [prefillUid, prefillZoneId]);

  const matchingSavedUids = useMemo(
    () => savedUids.filter((item) => item.gameId === game.id),
    [savedUids, game.id],
  );

  const selectedPackage = useMemo(
    () => game.packages.find((p) => p.id === selectedPkgId) ?? game.packages[0],
    [game.packages, selectedPkgId],
  );

  const currencyPackages = useMemo(
    () => game.packages.filter((p) => p.group === 'currency'),
    [game.packages],
  );
  const membershipPackages = useMemo(
    () => game.packages.filter((p) => p.group === 'membership'),
    [game.packages],
  );

  const currentPayment = PAYMENT_METHOD_MAP[paymentMethod];
  const activePaymentAccount =
    storeSettings?.paymentAccounts?.[paymentMethod] || currentPayment.accountNumber;
  const activeServerCfg = serverConfigs?.[serverCode];
  const serverEnabled = activeServerCfg ? activeServerCfg.enabled : true;
  const maintenanceMode = Boolean(storeSettings?.maintenanceMode);
  const effectiveMultiplier = activeServerCfg?.rateMultiplier;

  const getEffectivePackage = (pkgId: string) => {
    const base = game.packages.find((p) => p.id === pkgId) ?? game.packages[0];
    const ov = packageOverrides?.[base.id];
    return {
      ...base,
      priceBdt: ov ? ov.priceBdt : base.priceBdt,
      priceUsd: ov ? ov.priceUsd : base.priceUsd,
      inStock: ov ? ov.inStock : true,
    };
  };

  const effectiveSelected = getEffectivePackage(selectedPackage.id);

  const totalAmount = computePackagePrice(
    effectiveSelected.priceBdt,
    effectiveSelected.priceUsd,
    serverCode,
    currency,
    effectiveMultiplier,
  );
  const totalBdt = computePackagePrice(
    effectiveSelected.priceBdt,
    effectiveSelected.priceUsd,
    serverCode,
    Currency.BDT,
    effectiveMultiplier,
  );

  const availablePayments = useMemo(() => {
    return PAYMENT_METHODS.filter((m) => m.supportsCurrencies.includes(currency));
  }, [currency]);

  useEffect(() => {
    if (!availablePayments.some((m) => m.id === paymentMethod)) {
      setPaymentMethod(availablePayments[0]?.id ?? PaymentMethod.CARD);
    }
  }, [availablePayments, paymentMethod]);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleSelectSavedUid = (record: SavedUidRecord) => {
    setPlayerUid(record.playerUid);
    setZoneId(record.zoneId);
    if (game.servers.includes(record.serverCode)) {
      setServerCode(record.serverCode);
    }
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (maintenanceMode) {
      setFormError('Orders are temporarily paused for maintenance. Please try again shortly.');
      return;
    }
    if (!serverEnabled) {
      setFormError(`${SERVER_MAP[serverCode]?.name ?? serverCode} is temporarily paused.`);
      return;
    }
    if (!effectiveSelected.inStock) {
      setFormError(`${effectiveSelected.name} is currently out of stock. Select another package.`);
      return;
    }

    const uidErr = validatePlayerUid(playerUid);
    if (uidErr) {
      setFormError(uidErr);
      return;
    }
    if (game.requiresZoneId && zoneId.trim().length < 2) {
      setFormError(`Please enter your ${game.zoneLabel || 'Zone ID'}.`);
      return;
    }
    const trxErr = validateTrxId(trxId);
    if (trxErr) {
      setFormError(trxErr);
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await onSignIn();
      if (!activeUser) {
        setFormError('Sign in with Google to submit and track your top-up order.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const serverInfo = SERVER_MAP[serverCode];
      const created = await createOrder(activeUser.uid, {
        gameId: game.id,
        gameName: game.name,
        serverCode,
        serverName: serverInfo?.name ?? serverCode,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        currency,
        amount: totalAmount,
        amountBdt: totalBdt,
        playerUid,
        zoneId,
        playerNameNote,
        paymentMethod,
        senderNumber,
        trxId,
      });

      if (saveUidChecked) {
        const exists = matchingSavedUids.some(
          (item) => item.playerUid === playerUid.trim() && item.serverCode === serverCode,
        );
        if (!exists) {
          try {
            const saved = await createSavedUid(activeUser.uid, {
              gameId: game.id,
              gameName: game.name,
              serverCode,
              playerUid,
              zoneId,
              label: saveUidLabel.trim() || `${game.name} ${serverCode}`,
            });
            onSavedUidAdded(saved);
          } catch (saveErr) {
            console.error('Saved UID warning:', saveErr);
          }
        }
      }

      setConfirmedOrder(created);
      onOrderCreated(created);
      setTrxId('');
      setSenderNumber('');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('permission') || raw.includes('PERMISSION_DENIED')) {
        setFormError('Order permission check failed. Verify your Google account is verified and retry.');
      } else {
        setFormError('Unable to submit order right now. Please check your details and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <section className="max-w-[720px] mx-auto px-5 sm:px-6 py-12">
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-8">
          <p className="text-xs font-medium text-[#FB923C] mb-2">Order Received</p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-white mb-3">
            {confirmedOrder.orderCode} Confirmed
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed mb-8">
            Your payment reference has been logged for verification. Typical delivery for{' '}
            {confirmedOrder.serverName} takes {SERVER_MAP[confirmedOrder.serverCode]?.deliveryEta ?? '3–6 min'}.
          </p>

          <dl className="divide-y divide-[#202532] border-t border-b border-[#202532] text-sm mb-8">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Order Code</dt>
              <dd className="flex items-center gap-2 font-mono text-white tabular-nums">
                <span>{confirmedOrder.orderCode}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(confirmedOrder.orderCode, 'order')}
                  className="text-[#94A3B8] hover:text-white p-1"
                  aria-label="Copy order code"
                >
                  {copiedKey === 'order' ? <Check className="w-4 h-4 text-[#FB923C]" /> : <Copy className="w-4 h-4" />}
                </button>
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Game &amp; Server</dt>
              <dd className="text-white">
                {confirmedOrder.gameName} · {confirmedOrder.serverName}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Package</dt>
              <dd className="text-white">{confirmedOrder.packageName}</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Player UID</dt>
              <dd className="font-mono text-white tabular-nums">
                {confirmedOrder.playerUid}
                {confirmedOrder.zoneId ? ` (${confirmedOrder.zoneId})` : ''}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Payment</dt>
              <dd className="text-white">
                {PAYMENT_METHOD_MAP[confirmedOrder.paymentMethod]?.name} · {confirmedOrder.trxId}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-[#94A3B8]">Total Amount</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">
                {formatMoney(confirmedOrder.amount, confirmedOrder.currency)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onGoToTrack(confirmedOrder.orderCode)}
              className="px-5 py-2.5 text-sm font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors min-h-[42px]"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="px-5 py-2.5 text-sm font-medium bg-[#181C26] hover:bg-[#222836] text-white border border-[#2C3346] rounded-lg transition-colors min-h-[42px]"
            >
              Top Up Again
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 text-sm font-medium text-[#94A3B8] hover:text-white transition-colors min-h-[42px]"
            >
              Back to Catalog
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-6 py-8 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-white mb-6 transition-colors min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to catalog</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left sticky game summary column */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#13161E] border border-[#202532]">
            <GameArtwork gameId={game.id} name={game.name} imagePath={game.imagePath} />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <span>{game.publisher}</span>
              <span aria-hidden="true">·</span>
              <span>{game.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{SERVER_MAP[serverCode]?.deliveryEta ?? game.deliveryEta}</span>
            </div>
            <h1 className="text-3xl font-bold text-white tracking-tight">{game.name}</h1>
            <p className="text-sm text-[#94A3B8] leading-relaxed">{game.summary}</p>
          </div>

          <div className="pt-4 border-t border-[#202532] flex items-center justify-between text-sm">
            <span className="text-[#94A3B8]">Selected package</span>
            <span className="text-white font-medium">{selectedPackage.name}</span>
          </div>
          <div className="pt-3 border-t border-[#202532] flex items-center justify-between text-sm">
            <span className="text-[#94A3B8]">Estimated total</span>
            <span className="font-mono text-lg font-semibold text-white tabular-nums">
              {formatMoney(totalAmount, currency)}
            </span>
          </div>
        </aside>

        {/* Right contiguous purchase configurator */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#13161E] border border-[#242938] rounded-xl p-6 sm:p-8 space-y-8"
        >
          {/* Step 1: Server & Currency */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-white">1. Select Server Region</h2>
              <div className="inline-flex items-center bg-[#0D1017] p-1 rounded-lg border border-[#202532]">
                {([Currency.BDT, Currency.USD] as Currency[]).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => onCurrencyChange(curr)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      currency === curr
                        ? 'bg-[#202636] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {curr === Currency.BDT ? 'BDT ৳' : 'USD $'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {game.servers.map((code) => {
                const srv = SERVER_MAP[code];
                const cfg = serverConfigs?.[code];
                const isEnabled = cfg ? cfg.enabled : true;
                const isSelected = serverCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    disabled={!isEnabled}
                    onClick={() => setServerCode(code)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                      !isEnabled
                        ? 'bg-[#0E1118] border-[#202532] text-[#64748B] cursor-not-allowed line-through'
                        : isSelected
                          ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                          : 'bg-[#0E1118] border-[#242938] text-[#94A3B8] hover:text-white hover:border-[#343C52]'
                    }`}
                  >
                    {srv?.name ?? code}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs text-[#94A3B8]">
              {serverEnabled
                ? SERVER_MAP[serverCode]?.note
                : `${SERVER_MAP[serverCode]?.name ?? serverCode} is temporarily paused by admin.`}
            </p>
          </div>

          {/* Step 2: Player UID */}
          <div className="pt-6 border-t border-[#202532]">
            <h2 className="text-base font-semibold text-white mb-4">2. Account Details</h2>

            {matchingSavedUids.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-[#94A3B8] mb-2">Saved accounts</p>
                <div className="flex flex-wrap gap-2">
                  {matchingSavedUids.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleSelectSavedUid(rec)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 text-xs bg-[#0E1118] hover:bg-[#191E2A] border border-[#242938] rounded-lg text-[#E2E8F0] transition-colors min-h-[36px]"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[#FB923C]" />
                      <span className="font-medium">{rec.label}</span>
                      <span className="font-mono text-[#94A3B8] tabular-nums">{rec.playerUid}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={`grid grid-cols-1 ${game.requiresZoneId ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
              <label className="block">
                <span className="block text-xs text-[#94A3B8] mb-1.5">{game.uidLabel}</span>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.playerUid.max}
                  value={playerUid}
                  onChange={(e) => setPlayerUid(e.target.value)}
                  placeholder={game.uidPlaceholder}
                  className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white placeholder:text-[#64748B] focus:outline-none tabular-nums"
                />
              </label>

              {game.requiresZoneId && (
                <label className="block">
                  <span className="block text-xs text-[#94A3B8] mb-1.5">{game.zoneLabel || 'Zone ID'}</span>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.zoneId.max}
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    placeholder={game.zonePlaceholder || 'e.g. 2048'}
                    className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white placeholder:text-[#64748B] focus:outline-none tabular-nums"
                  />
                </label>
              )}

              <label className="block">
                <span className="block text-xs text-[#94A3B8] mb-1.5">In-game Name (optional)</span>
                <input
                  type="text"
                  maxLength={LIMITS.playerNameNote.max}
                  value={playerNameNote}
                  onChange={(e) => setPlayerNameNote(e.target.value)}
                  placeholder="Helps confirm recipient"
                  className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                />
              </label>
            </div>

            {user && (
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveUidChecked}
                    onChange={(e) => setSaveUidChecked(e.target.checked)}
                    className="accent-[#EA580C] w-4 h-4 rounded"
                  />
                  <span>Save this UID for future top-ups</span>
                </label>
                {saveUidChecked && (
                  <input
                    type="text"
                    maxLength={LIMITS.label.max}
                    value={saveUidLabel}
                    onChange={(e) => setSaveUidLabel(e.target.value)}
                    placeholder="Label (e.g. Main Account)"
                    className="h-9 px-3 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-xs text-white placeholder:text-[#64748B] focus:outline-none"
                  />
                )}
              </div>
            )}
          </div>

          {/* Step 3: Select Package */}
          <div className="pt-6 border-t border-[#202532]">
            <h2 className="text-base font-semibold text-white mb-4">
              3. Choose {game.currencyUnit} or Pass
            </h2>

            {currencyPackages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                {currencyPackages.map((pkg) => {
                  const eff = getEffectivePackage(pkg.id);
                  const isSelected = pkg.id === selectedPackage.id;
                  const price = computePackagePrice(
                    eff.priceBdt,
                    eff.priceUsd,
                    serverCode,
                    currency,
                    effectiveMultiplier,
                  );
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      disabled={!eff.inStock}
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`text-left p-3.5 rounded-lg border transition-colors min-h-[76px] flex flex-col justify-between ${
                        !eff.inStock
                          ? 'bg-[#0C0F16] border-[#1F2430] text-[#64748B] cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                            : 'bg-[#0E1118] border-[#242938] text-[#E2E8F0] hover:border-[#3A435C]'
                      }`}
                    >
                      <span className="text-sm font-semibold leading-snug">{pkg.name}</span>
                      <div className="flex items-baseline justify-between gap-2 mt-2">
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {eff.inStock ? formatMoney(price, currency) : 'Out of stock'}
                        </span>
                        {eff.inStock && pkg.popular && (
                          <span className="text-[11px] text-[#FB923C]">Popular</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {membershipPackages.length > 0 && (
              <>
                <p className="text-xs text-[#94A3B8] mb-2.5">Memberships &amp; Passes</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {membershipPackages.map((pkg) => {
                    const eff = getEffectivePackage(pkg.id);
                    const isSelected = pkg.id === selectedPackage.id;
                    const price = computePackagePrice(
                      eff.priceBdt,
                      eff.priceUsd,
                      serverCode,
                      currency,
                      effectiveMultiplier,
                    );
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={!eff.inStock}
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                          !eff.inStock
                            ? 'bg-[#0C0F16] border-[#1F2430] text-[#64748B] cursor-not-allowed'
                            : isSelected
                              ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                              : 'bg-[#0E1118] border-[#242938] text-[#E2E8F0] hover:border-[#3A435C]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold">{pkg.name}</div>
                          {pkg.bonus && (
                            <div className="text-xs text-[#94A3B8] mt-0.5">{pkg.bonus}</div>
                          )}
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums shrink-0">
                          {eff.inStock ? formatMoney(price, currency) : 'Out of stock'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Step 4: Payment Verification */}
          <div className="pt-6 border-t border-[#202532]">
            <h2 className="text-base font-semibold text-white mb-4">4. Payment Method</h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-5">
              {availablePayments.map((method) => {
                const isSelected = method.id === paymentMethod;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setPaymentMethod(method.id)}
                    className={`px-3.5 py-2.5 rounded-lg border text-left transition-colors min-h-[56px] ${
                      isSelected
                        ? 'bg-[#EA580C]/15 border-[#EA580C] text-white'
                        : 'bg-[#0E1118] border-[#242938] text-[#E2E8F0] hover:border-[#3A435C]'
                    }`}
                  >
                    <div className="text-sm font-medium">{method.name}</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">{method.type}</div>
                  </button>
                );
              })}
            </div>

            <div className="bg-[#0D1017] border border-[#202532] rounded-lg p-4 mb-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
                <span className="text-xs text-[#94A3B8]">{currentPayment.accountLabel}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(activePaymentAccount, 'pay')}
                  className="inline-flex items-center gap-1.5 font-mono text-sm font-medium text-white hover:text-[#FB923C] tabular-nums"
                >
                  <span>{activePaymentAccount}</span>
                  {copiedKey === 'pay' ? <Check className="w-3.5 h-3.5 text-[#FB923C]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {currentPayment.instructions} Send exactly{' '}
                <span className="font-mono text-white font-medium tabular-nums">
                  {formatMoney(totalAmount, currency)}
                </span>
                .
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-[#94A3B8] mb-1.5">Sender Number / Reference</span>
                <input
                  type="text"
                  maxLength={LIMITS.senderNumber.max}
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder={currentPayment.senderPlaceholder}
                  className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white placeholder:text-[#64748B] focus:outline-none tabular-nums"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#94A3B8] mb-1.5">Transaction ID (TrxID)</span>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.trxId.max}
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder={currentPayment.trxPlaceholder}
                  className="w-full h-11 px-3.5 bg-[#0D1017] border border-[#262C3D] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white placeholder:text-[#64748B] focus:outline-none tabular-nums"
                />
              </label>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-sm text-[#FCA5A5] bg-[#450A0A]/40 border border-[#7F1D1D] rounded-lg px-4 py-3">
              {formError}
            </p>
          )}

          {maintenanceMode && (
            <p role="alert" className="text-sm text-[#FCD34D] bg-[#451A03]/40 border border-[#92400E] rounded-lg px-4 py-3">
              New orders are temporarily paused for maintenance. Existing orders can still be tracked in Track Order.
            </p>
          )}

          {/* Primary Submit Row */}
          <div className="pt-6 border-t border-[#202532] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#94A3B8]">Total payable</div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                {formatMoney(totalAmount, currency)}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || maintenanceMode || !serverEnabled || !effectiveSelected.inStock}
              className="px-6 py-3 text-sm font-semibold bg-[#EA580C] hover:bg-[#F97316] disabled:opacity-50 text-white rounded-lg transition-colors min-h-[46px] whitespace-nowrap"
            >
              {maintenanceMode
                ? 'Orders Paused'
                : submitting
                  ? 'Submitting Order...'
                  : user
                    ? 'Confirm & Submit Order'
                    : 'Sign In & Submit Order'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
