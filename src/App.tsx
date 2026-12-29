import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowRight, Search } from 'lucide-react';
import {
  Currency,
  GameCategory,
  GameId,
  OrderStatus,
  PackageOverrideRecord,
  SavedUidRecord,
  ServerCode,
  ServerConfigRecord,
  StoreSettingsRecord,
  TopUpOrderRecord,
} from './types/store';
import {
  CATEGORY_TABS,
  GAME_CATALOG,
  HERO_IMAGE_PATH,
  PAYMENT_METHODS,
  SERVER_LIST,
  SERVER_MAP,
  getStartingPrice,
} from './data/catalog';
import { auth, googleProvider, isAdminUser } from './lib/firebase';
import {
  deleteSavedUid,
  ensureUserProfile,
  listPackageOverrides,
  listSavedUids,
  listServerConfigs,
  loadStoreSettings,
  subscribeUserOrders,
  updateOrderStatus,
  updateUserDefaultServer,
} from './lib/storeService';
import { formatMoney, sanitizeDisplayName } from './lib/validation';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppView } from './components/Header';
import { GameArtwork } from './components/GameArtwork';
import { TopUpConfigurator } from './components/TopUpConfigurator';
import { TrackOrderView } from './components/TrackOrderView';
import { HistoryView } from './components/HistoryView';
import { ServersView } from './components/ServersView';
import { AdminPanelView } from './components/AdminPanelView';

function StoreApp() {
  const [activeView, setActiveView] = useState<AppView>('catalog');
  const [selectedServer, setSelectedServer] = useState<ServerCode>(ServerCode.BD);
  const [currency, setCurrency] = useState<Currency>(Currency.BDT);
  const [categoryFilter, setCategoryFilter] = useState<GameCategory>(GameCategory.ALL);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGameId, setSelectedGameId] = useState<GameId>(GameId.FREE_FIRE);
  const [prefillUid, setPrefillUid] = useState<string>('');
  const [prefillZoneId, setPrefillZoneId] = useState<string>('');
  const [trackInitialQuery, setTrackInitialQuery] = useState<string>('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [orders, setOrders] = useState<TopUpOrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [savedUids, setSavedUids] = useState<SavedUidRecord[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettingsRecord | null>(null);
  const [packageOverrides, setPackageOverrides] = useState<Record<string, PackageOverrideRecord>>({});
  const [serverConfigs, setServerConfigs] = useState<Partial<Record<ServerCode, ServerConfigRecord>>>({});
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const isAdmin = useMemo(
    () => isAdminUser(user?.email, user?.emailVerified),
    [user?.email, user?.emailVerified],
  );

  useEffect(() => {
    let active = true;
    Promise.all([loadStoreSettings(), listPackageOverrides(), listServerConfigs()])
      .then(([settings, pkgOv, srvCfg]) => {
        if (!active) return;
        if (settings) setStoreSettings(settings);
        setPackageOverrides(pkgOv);
        setServerConfigs(srvCfg);
      })
      .catch(() => {
        // Fallback gracefully to bundled catalog defaults
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setOrders([]);
        setSavedUids([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    ensureUserProfile(user.uid, user.displayName, ServerCode.BD)
      .then((profile) => {
        if (!active) return;
        if (profile.defaultServer && SERVER_MAP[profile.defaultServer]) {
          setSelectedServer(profile.defaultServer);
        }
      })
      .catch(() => {
        // Logged by handleFirestoreError
      });

    listSavedUids(user.uid)
      .then((records) => {
        if (active) setSavedUids(records);
      })
      .catch(() => {
        // Logged by handleFirestoreError
      });

    setOrdersLoading(true);
    const unsubOrders = subscribeUserOrders(
      user.uid,
      isAdmin,
      (items) => {
        if (!active) return;
        setOrders(items);
        setOrdersLoading(false);
      },
      () => {
        if (!active) return;
        setOrdersLoading(false);
      },
    );

    return () => {
      active = false;
      unsubOrders();
    };
  }, [authReady, user, isAdmin]);

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    setAuthNotice(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user') {
        setAuthNotice('Sign-in was interrupted. Please allow popups and try again.');
      }
      return null;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveView('catalog');
  }, []);

  const handleServerChange = useCallback(
    (code: ServerCode) => {
      setSelectedServer(code);
      if (code === ServerCode.BD) {
        setCurrency(Currency.BDT);
      }
      if (user) {
        updateUserDefaultServer(user.uid, sanitizeDisplayName(user.displayName), code).catch(() => {
          // Silently handled
        });
      }
    },
    [user],
  );

  const openGameTopUp = useCallback((gameId: GameId, serverOverride?: ServerCode, uid = '', zone = '') => {
    setSelectedGameId(gameId);
    if (serverOverride) setSelectedServer(serverOverride);
    setPrefillUid(uid);
    setPrefillZoneId(zone);
    setActiveView('topup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAME_CATALOG.filter((game) => {
      if (categoryFilter !== GameCategory.ALL && game.category !== categoryFilter) {
        return false;
      }
      if (!game.servers.includes(selectedServer)) {
        return false;
      }
      if (q && !game.name.toLowerCase().includes(q) && !game.publisher.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, selectedServer, searchQuery]);

  const activeGame = useMemo(
    () => GAME_CATALOG.find((g) => g.id === selectedGameId) ?? GAME_CATALOG[0],
    [selectedGameId],
  );

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    setAuthNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D12] text-[#F1F5F9]">
      <Header
        activeView={activeView}
        user={user}
        isAdmin={isAdmin}
        authLoading={!authReady}
        onNavigate={handleNavigate}
        onSignIn={handleSignIn}
        onOpenAccount={() => handleNavigate('history')}
      />

      {storeSettings?.announcement && !bannerDismissed && (
        <div className="bg-[#1B1410] border-b border-[#5A260D]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 min-h-[38px] py-1.5 flex items-center justify-between gap-4 text-xs text-[#FDBA74]">
            <span className="truncate">{storeSettings.announcement}</span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="text-white/80 hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {authNotice && (
        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-6 pt-4">
          <div
            role="alert"
            className="flex items-center justify-between gap-4 bg-[#1E1B16] border border-[#7C2D12] text-[#FDBA74] text-sm rounded-lg px-4 py-2.5"
          >
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-xs text-white hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'catalog' && (
          <>
            {/* Section 1: Storefront Hero */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-6 pt-8 sm:pt-12 pb-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center py-2">
                  <p className="text-xs font-medium text-[#FB923C] mb-3">
                    Bangladesh &amp; Global Servers · UID Direct
                  </p>
                  <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight leading-[1.08] mb-5">
                    Instant Free Fire &amp; game top-ups built for BD and global servers.
                  </h1>
                  <p className="text-[15px] sm:text-base text-[#94A3B8] leading-relaxed max-w-lg mb-8">
                    Top up Diamonds, UC, VP, and monthly passes by Player UID with verified bKash, Nagad, Rocket, Upay, cards, and Binance Pay.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openGameTopUp(GameId.FREE_FIRE, selectedServer)}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors min-h-[46px] whitespace-nowrap"
                    >
                      <span>Top Up Free Fire</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <a
                      href="#featured-catalog"
                      className="px-5 py-3 text-sm font-medium text-[#CBD5E1] hover:text-white border border-[#262C3D] hover:border-[#3A435C] rounded-lg transition-colors min-h-[46px] inline-flex items-center whitespace-nowrap"
                    >
                      Browse All Games
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative w-full h-full min-h-[260px] aspect-[16/9] lg:aspect-auto rounded-xl overflow-hidden bg-[#13161E] border border-[#202532]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_IMAGE_PATH}
                        alt="Tactical battle royale diamond top-up campaign"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[radial-gradient(circle_at_70%_40%,rgba(234,88,12,0.28),#13161E_70%)] flex items-end p-6">
                        <span className="font-display text-2xl font-bold text-white">KhelPay</span>
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0B0D12]/80 via-[#0B0D12]/15 to-transparent"
                    />
                    <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#CBD5E1]">Featured Top-Up</p>
                        <p className="font-display text-lg font-semibold text-white">
                          Free Fire Diamonds &amp; Memberships
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openGameTopUp(GameId.FREE_FIRE, ServerCode.BD)}
                        className="text-xs font-medium text-white underline underline-offset-4 hover:text-[#FB923C] transition-colors whitespace-nowrap"
                      >
                        From ৳25
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-width 4-column summary strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-8 pt-6 border-t border-[#202532]">
                <div>
                  <div className="text-xs text-[#94A3B8] mb-1">Average delivery</div>
                  <div className="font-mono text-base font-semibold text-white tabular-nums">2–5 min</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8] mb-1">Server coverage</div>
                  <div className="text-base font-semibold text-white">BD · SG · IND · Global</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8] mb-1">BD payment rails</div>
                  <div className="text-base font-semibold text-white">bKash · Nagad · Rocket</div>
                </div>
                <div>
                  <div className="text-xs text-[#94A3B8] mb-1">Global checkout</div>
                  <div className="text-base font-semibold text-white">Cards · Binance Pay</div>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Game Catalog */}
            <section
              id="featured-catalog"
              className="max-w-[1200px] mx-auto px-5 sm:px-6 py-12 border-t border-[#1C202B]"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-1.5">
                    Game Catalog
                  </h2>
                  <p className="text-sm text-[#94A3B8]">
                    Showing titles available for{' '}
                    <span className="text-white font-medium">{SERVER_MAP[selectedServer]?.name}</span>.
                  </p>
                </div>

                {/* Toolbar: Region, Currency, Search */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      aria-label="Search games"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search games..."
                      className="h-10 w-44 sm:w-52 pl-9 pr-3 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Select server region"
                    value={selectedServer}
                    onChange={(e) => handleServerChange(e.target.value as ServerCode)}
                    className="h-10 px-3 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm text-white focus:outline-none"
                  >
                    {SERVER_LIST.map((srv) => (
                      <option key={srv.code} value={srv.code}>
                        {srv.name}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center bg-[#13161E] border border-[#242938] p-1 rounded-lg">
                    {([Currency.BDT, Currency.USD] as Currency[]).map((curr) => (
                      <button
                        key={curr}
                        type="button"
                        onClick={() => setCurrency(curr)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          currency === curr
                            ? 'bg-[#222838] text-white'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {curr === Currency.BDT ? 'BDT' : 'USD'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Category filter tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#13161E] border border-[#202532] rounded-lg w-fit mb-8">
                {CATEGORY_TABS.map((tab) => {
                  const isActive = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        isActive ? 'bg-[#222838] text-white' : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {filteredGames.length === 0 ? (
                <div className="bg-[#13161E] border border-[#242938] rounded-xl p-10 text-center">
                  <p className="text-sm text-[#94A3B8] mb-4">
                    No games matched your filter for {SERVER_MAP[selectedServer]?.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter(GameCategory.ALL);
                      setSearchQuery('');
                      handleServerChange(ServerCode.BD);
                    }}
                    className="px-4 py-2 text-xs font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredGames.map((game) => {
                    const starting = getStartingPrice(
                      game,
                      selectedServer,
                      currency,
                      packageOverrides,
                      serverConfigs[selectedServer]?.rateMultiplier,
                    );
                    return (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => openGameTopUp(game.id, selectedServer)}
                        className="group text-left bg-[#13161E] border border-[#222736] hover:border-[#3A435C] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#181C26]">
                          <GameArtwork
                            gameId={game.id}
                            name={game.name}
                            imagePath={game.imagePath}
                            className="transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-1.5">
                              <span>{game.publisher}</span>
                              <span aria-hidden="true">·</span>
                              <span>{game.servers.length} servers</span>
                            </div>
                            <h3 className="text-lg font-semibold text-white group-hover:text-[#FB923C] transition-colors">
                              {game.name}
                            </h3>
                          </div>
                          <div className="pt-3 border-t border-[#202532] flex items-center justify-between text-sm">
                            <span className="text-xs text-[#94A3B8]">
                              {serverConfigs[selectedServer]?.deliveryEta ?? game.deliveryEta}
                            </span>
                            <span className="font-mono font-semibold text-white tabular-nums">
                              From {formatMoney(starting, currency)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: How It Works & Payment Rails */}
            <section className="max-w-[1200px] mx-auto px-5 sm:px-6 py-14 border-t border-[#1C202B]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-5">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mb-3">
                    Three steps from UID to delivery.
                  </h2>
                  <p className="text-sm text-[#94A3B8] leading-relaxed mb-6">
                    No game password required. Every order is verified using your transaction reference and delivered straight to your Player UID.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate('servers')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#FB923C] hover:text-white transition-colors"
                  >
                    <span>Compare all 8 server regions</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="lg:col-span-7 divide-y divide-[#202532]">
                  <div className="pb-5 flex gap-5">
                    <span className="font-mono text-sm text-[#FB923C] shrink-0 pt-0.5">01</span>
                    <div>
                      <h3 className="text-base font-semibold text-white mb-1">
                        Choose game, server, and UID
                      </h3>
                      <p className="text-sm text-[#94A3B8] leading-relaxed">
                        Select BD, SG, IND, MY, ID, BR, MENA, or Global, then enter your Player UID. Sign in once to save frequently used accounts.
                      </p>
                    </div>
                  </div>
                  <div className="py-5 flex gap-5">
                    <span className="font-mono text-sm text-[#FB923C] shrink-0 pt-0.5">02</span>
                    <div>
                      <h3 className="text-base font-semibold text-white mb-1">
                        Pay with local BD wallets or global cards
                      </h3>
                      <p className="text-sm text-[#94A3B8] leading-relaxed">
                        Complete payment via bKash, Nagad, Rocket, Upay, Visa/Mastercard, or Binance Pay and submit your transaction ID.
                      </p>
                    </div>
                  </div>
                  <div className="pt-5 flex gap-5">
                    <span className="font-mono text-sm text-[#FB923C] shrink-0 pt-0.5">03</span>
                    <div>
                      <h3 className="text-base font-semibold text-white mb-1">
                        Track live fulfillment status
                      </h3>
                      <p className="text-sm text-[#94A3B8] leading-relaxed">
                        Every order receives a unique KP tracking code and updates in real time inside your Track Order and History portal.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-12 pt-8 border-t border-[#202532]">
                <p className="text-xs text-[#94A3B8] mb-4">Accepted payment methods</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {PAYMENT_METHODS.map((method) => (
                    <div
                      key={method.id}
                      className="bg-[#13161E] border border-[#202532] rounded-lg px-4 py-3"
                    >
                      <div className="text-sm font-semibold text-white">{method.name}</div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">{method.type}</div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {activeView === 'topup' && (
          <TopUpConfigurator
            game={activeGame}
            initialServer={selectedServer}
            currency={currency}
            savedUids={savedUids}
            user={user}
            prefillUid={prefillUid}
            prefillZoneId={prefillZoneId}
            storeSettings={storeSettings}
            packageOverrides={packageOverrides}
            serverConfigs={serverConfigs}
            onCurrencyChange={setCurrency}
            onBack={() => handleNavigate('catalog')}
            onSignIn={handleSignIn}
            onOrderCreated={(newOrder) => {
              setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
            }}
            onSavedUidAdded={(record) => {
              setSavedUids((prev) => [record, ...prev]);
            }}
            onGoToTrack={(code) => {
              setTrackInitialQuery(code);
              handleNavigate('track');
            }}
          />
        )}

        {activeView === 'servers' && (
          <ServersView
            selectedServer={selectedServer}
            serverConfigs={serverConfigs}
            onSelectServerAndBrowse={(code) => {
              handleServerChange(code);
              handleNavigate('catalog');
            }}
          />
        )}

        {activeView === 'track' && (
          <TrackOrderView
            user={user}
            orders={orders}
            initialQuery={trackInitialQuery}
            onSignIn={handleSignIn}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            user={user}
            isAdmin={isAdmin}
            orders={orders}
            ordersLoading={ordersLoading}
            savedUids={savedUids}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onCancelOrder={async (orderId) => {
              await updateOrderStatus(orderId, OrderStatus.CANCELLED);
            }}
            onAdminUpdateStatus={async (orderId, nextStatus) => {
              await updateOrderStatus(orderId, nextStatus);
            }}
            onDeleteSavedUid={async (recordId) => {
              await deleteSavedUid(recordId);
              setSavedUids((prev) => prev.filter((item) => item.id !== recordId));
            }}
            onQuickTopUp={(gameId, srvCode, uid, zone) =>
              openGameTopUp(gameId, srvCode, uid, zone)
            }
            onOpenAdmin={() => handleNavigate('admin')}
          />
        )}

        {activeView === 'admin' && (
          <AdminPanelView
            user={user}
            isAdmin={isAdmin}
            orders={orders}
            ordersLoading={ordersLoading}
            storeSettings={storeSettings}
            packageOverrides={packageOverrides}
            serverConfigs={serverConfigs}
            onSignIn={handleSignIn}
            onSettingsUpdated={(next) => {
              setStoreSettings(next);
              setBannerDismissed(false);
            }}
            onPackageOverrideUpdated={(next) => {
              setPackageOverrides((prev) => ({ ...prev, [next.packageId]: next }));
            }}
            onPackageOverrideRemoved={(pkgId) => {
              setPackageOverrides((prev) => {
                const copy = { ...prev };
                delete copy[pkgId];
                return copy;
              });
            }}
            onServerConfigUpdated={(next) => {
              setServerConfigs((prev) => ({ ...prev, [next.code]: next }));
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#1C202B] mt-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold text-white">KhelPay</span>
            <span aria-hidden="true">·</span>
            <span>Game Top-Up Storefront for BD &amp; Global Servers</span>
            {storeSettings?.supportContact && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#CBD5E1]">{storeSettings.supportContact}</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => handleNavigate('catalog')} className="hover:text-white transition-colors">
              Catalog
            </button>
            <button type="button" onClick={() => handleNavigate('servers')} className="hover:text-white transition-colors">
              Servers
            </button>
            <button type="button" onClick={() => handleNavigate('track')} className="hover:text-white transition-colors">
              Track Order
            </button>
            <button type="button" onClick={() => handleNavigate('history')} className="hover:text-white transition-colors">
              History
            </button>
            {isAdmin && (
              <button type="button" onClick={() => handleNavigate('admin')} className="text-[#FB923C] hover:text-white transition-colors">
                Admin
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreApp />
    </ErrorBoundary>
  );
}
