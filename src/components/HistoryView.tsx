import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  GameId,
  OrderStatus,
  SavedUidRecord,
  ServerCode,
  TopUpOrderRecord,
} from '../types/store';
import { PAYMENT_METHOD_MAP, SERVER_MAP } from '../data/catalog';
import { formatMoney, formatTimestamp } from '../lib/validation';

interface HistoryViewProps {
  user: User | null;
  isAdmin: boolean;
  orders: TopUpOrderRecord[];
  ordersLoading: boolean;
  savedUids: SavedUidRecord[];
  onSignIn: () => void;
  onSignOut: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onAdminUpdateStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  onDeleteSavedUid: (recordId: string) => Promise<void>;
  onQuickTopUp: (gameId: GameId, serverCode: ServerCode, uid: string, zoneId: string) => void;
  onOpenAdmin?: () => void;
}

const STATUS_DISPLAY: Record<OrderStatus, { label: string; color: string }> = {
  [OrderStatus.PENDING]: { label: 'Pending', color: 'text-[#FCD34D]' },
  [OrderStatus.PROCESSING]: { label: 'Processing', color: 'text-[#93C5FD]' },
  [OrderStatus.COMPLETED]: { label: 'Completed', color: 'text-[#86EFAC]' },
  [OrderStatus.CANCELLED]: { label: 'Cancelled', color: 'text-[#FCA5A5]' },
};

export function HistoryView({
  user,
  isAdmin,
  orders,
  ordersLoading,
  savedUids,
  onSignIn,
  onSignOut,
  onCancelOrder,
  onAdminUpdateStatus,
  onDeleteSavedUid,
  onQuickTopUp,
  onOpenAdmin,
}: HistoryViewProps) {
  const [tab, setTab] = useState<'orders' | 'uids' | 'admin'>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!user) {
    return (
      <section className="max-w-[760px] mx-auto px-5 sm:px-6 py-16">
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-10 text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Order History &amp; Saved UIDs</h1>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto mb-7 leading-relaxed">
            Sign in with Google to view your past top-up receipts, track delivery status, and save player UIDs for faster checkout.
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

  const userOrders = orders.filter((o) => o.ownerId === user.uid);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus, isOwnerCancel: boolean) => {
    setBusyId(orderId);
    setActionError(null);
    try {
      if (isOwnerCancel) {
        await onCancelOrder(orderId);
      } else {
        await onAdminUpdateStatus(orderId, nextStatus);
      }
    } catch {
      setActionError('Unable to update order status right now. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveUid = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      await onDeleteSavedUid(id);
    } catch {
      setActionError('Unable to remove saved UID right now.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#202532] mb-8">
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">
            {user.displayName || 'Account'}
            {user.email ? ` · ${user.email}` : ''}
          </p>
          <h1 className="text-3xl font-bold text-white tracking-tight">Account &amp; History</h1>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-sm font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors min-h-[40px]"
            >
              Open Admin Panel
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 text-sm font-medium bg-[#181C26] hover:bg-[#222836] text-white border border-[#2C3346] rounded-lg transition-colors min-h-[40px]"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Interactive segmented tab switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#13161E] border border-[#202532] rounded-lg w-fit mb-8">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            tab === 'orders' ? 'bg-[#222838] text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          My Orders ({userOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('uids')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            tab === 'uids' ? 'bg-[#222838] text-white' : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          Saved UIDs ({savedUids.length})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'admin' ? 'bg-[#EA580C] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Fulfillment Queue ({orders.length})
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-[#FCA5A5] bg-[#450A0A]/40 border border-[#7F1D1D] rounded-lg px-4 py-3 mb-6">
          {actionError}
        </p>
      )}

      {tab === 'orders' && (
        <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
          {ordersLoading ? (
            <div className="p-8 text-sm text-[#94A3B8]">Loading your orders...</div>
          ) : userOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#94A3B8]">
              No top-up orders yet. Select any game from the catalog to place your first order.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">Order</th>
                    <th className="py-3.5 px-5 font-medium">Game &amp; Server</th>
                    <th className="py-3.5 px-5 font-medium">Package</th>
                    <th className="py-3.5 px-5 font-medium">Player UID</th>
                    <th className="py-3.5 px-5 font-medium">Amount</th>
                    <th className="py-3.5 px-5 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202532]">
                  {userOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#171B25] transition-colors">
                      <td className="py-4 px-5 font-mono text-white tabular-nums whitespace-nowrap">
                        <div>{order.orderCode}</div>
                        <div className="font-sans text-xs text-[#94A3B8] mt-0.5">
                          {formatTimestamp(order.createdAt)}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-white whitespace-nowrap">
                        <div>{order.gameName}</div>
                        <div className="text-xs text-[#94A3B8] mt-0.5">{order.serverName}</div>
                      </td>
                      <td className="py-4 px-5 text-[#E2E8F0] whitespace-nowrap">{order.packageName}</td>
                      <td className="py-4 px-5 font-mono text-[#E2E8F0] tabular-nums whitespace-nowrap">
                        {order.playerUid}
                        {order.zoneId ? ` (${order.zoneId})` : ''}
                      </td>
                      <td className="py-4 px-5 font-mono text-white tabular-nums whitespace-nowrap">
                        <div>{formatMoney(order.amount, order.currency)}</div>
                        <div className="font-sans text-xs text-[#94A3B8] mt-0.5">
                          {PAYMENT_METHOD_MAP[order.paymentMethod]?.name}
                        </div>
                      </td>
                      <td className={`py-4 px-5 font-medium whitespace-nowrap ${STATUS_DISPLAY[order.status].color}`}>
                        {STATUS_DISPLAY[order.status].label}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {order.status === OrderStatus.PENDING ? (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleStatusChange(order.id, OrderStatus.CANCELLED, true)}
                            className="text-xs text-[#FCA5A5] hover:text-white transition-colors disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-[#64748B]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'uids' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {savedUids.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3 bg-[#13161E] border border-[#242938] rounded-xl p-10 text-center text-sm text-[#94A3B8]">
              You have no saved Player UIDs yet. Check &ldquo;Save this UID for future top-ups&rdquo; during checkout.
            </div>
          ) : (
            savedUids.map((item) => (
              <div
                key={item.id}
                className="bg-[#13161E] border border-[#242938] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="text-xs text-[#94A3B8]">
                      {item.gameName} · {SERVER_MAP[item.serverCode]?.shortName ?? item.serverCode}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleRemoveUid(item.id)}
                      aria-label={`Remove ${item.label}`}
                      className="text-[#64748B] hover:text-[#FCA5A5] p-1 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-base font-semibold text-white mb-1">{item.label}</h3>
                  <div className="font-mono text-sm text-[#E2E8F0] tabular-nums">
                    {item.playerUid}
                    {item.zoneId ? ` (${item.zoneId})` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onQuickTopUp(item.gameId, item.serverCode, item.playerUid, item.zoneId)}
                  className="w-full py-2.5 text-xs font-medium bg-[#1A1F2C] hover:bg-[#EA580C] text-white rounded-lg transition-colors min-h-[40px]"
                >
                  Top Up Account
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'admin' && isAdmin && (
        <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
          {orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#94A3B8]">
              No customer orders in the queue.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">Order</th>
                    <th className="py-3.5 px-5 font-medium">Game / Server</th>
                    <th className="py-3.5 px-5 font-medium">UID</th>
                    <th className="py-3.5 px-5 font-medium">Payment / TrxID</th>
                    <th className="py-3.5 px-5 font-medium">Amount</th>
                    <th className="py-3.5 px-5 font-medium">Update Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202532]">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#171B25] transition-colors">
                      <td className="py-4 px-5 font-mono text-white tabular-nums whitespace-nowrap">
                        {order.orderCode}
                      </td>
                      <td className="py-4 px-5 text-white whitespace-nowrap">
                        <div>{order.gameName}</div>
                        <div className="text-xs text-[#94A3B8]">{order.packageName} · {order.serverCode}</div>
                      </td>
                      <td className="py-4 px-5 font-mono text-[#E2E8F0] tabular-nums whitespace-nowrap">
                        {order.playerUid}
                      </td>
                      <td className="py-4 px-5 text-[#E2E8F0] whitespace-nowrap">
                        <div className="text-xs text-[#94A3B8]">{PAYMENT_METHOD_MAP[order.paymentMethod]?.name}</div>
                        <div className="font-mono text-xs tabular-nums">{order.trxId}</div>
                      </td>
                      <td className="py-4 px-5 font-mono text-white tabular-nums whitespace-nowrap">
                        {formatMoney(order.amount, order.currency)}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${order.orderCode}`}
                          disabled={busyId === order.id}
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value as OrderStatus, false)
                          }
                          className="h-9 px-3 bg-[#0D1017] border border-[#2C3346] focus:border-[#EA580C] rounded-lg text-xs text-white focus:outline-none"
                        >
                          <option value={OrderStatus.PENDING}>Pending</option>
                          <option value={OrderStatus.PROCESSING}>Processing</option>
                          <option value={OrderStatus.COMPLETED}>Completed</option>
                          <option value={OrderStatus.CANCELLED}>Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
