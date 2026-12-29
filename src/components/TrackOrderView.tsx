import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { User } from 'firebase/auth';
import { OrderStatus, TopUpOrderRecord } from '../types/store';
import { PAYMENT_METHOD_MAP } from '../data/catalog';
import { formatMoney, formatTimestamp } from '../lib/validation';

interface TrackOrderViewProps {
  user: User | null;
  orders: TopUpOrderRecord[];
  initialQuery?: string;
  onSignIn: () => void;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'Pending Verification',
  [OrderStatus.PROCESSING]: 'Processing Delivery',
  [OrderStatus.COMPLETED]: 'Completed',
  [OrderStatus.CANCELLED]: 'Cancelled',
};

const STATUS_TEXT_CLASS: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'text-[#FCD34D]',
  [OrderStatus.PROCESSING]: 'text-[#93C5FD]',
  [OrderStatus.COMPLETED]: 'text-[#86EFAC]',
  [OrderStatus.CANCELLED]: 'text-[#FCA5A5]',
};

const STEPS: { key: OrderStatus; title: string; detail: string }[] = [
  { key: OrderStatus.PENDING, title: 'Order Logged', detail: 'Payment reference received' },
  { key: OrderStatus.PROCESSING, title: 'Verifying & Sending', detail: 'Dispatching credits to server' },
  { key: OrderStatus.COMPLETED, title: 'Delivered', detail: 'Credits applied to player UID' },
];

export function TrackOrderView({
  user,
  orders,
  initialQuery = '',
  onSignIn,
}: TrackOrderViewProps) {
  const [queryText, setQueryText] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);

  const matchedOrder = useMemo(() => {
    const clean = submittedQuery.trim().toLowerCase();
    if (!clean) return orders[0] ?? null;
    return (
      orders.find(
        (o) =>
          o.orderCode.toLowerCase() === clean ||
          o.playerUid.toLowerCase() === clean ||
          o.trxId.toLowerCase() === clean,
      ) ?? null
    );
  }, [orders, submittedQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(queryText);
  };

  const activeStepIndex = matchedOrder
    ? matchedOrder.status === OrderStatus.COMPLETED
      ? 2
      : matchedOrder.status === OrderStatus.PROCESSING
        ? 1
        : matchedOrder.status === OrderStatus.PENDING
          ? 0
          : -1
    : -1;

  return (
    <section className="max-w-[920px] mx-auto px-5 sm:px-6 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Track Order</h1>
        <p className="text-sm text-[#94A3B8]">
          Enter your KhelPay order code, Player UID, or payment TrxID to check real-time fulfillment status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="e.g. KP-7A9C2F or Player UID"
            className="w-full h-12 pl-10 pr-4 bg-[#13161E] border border-[#242938] focus:border-[#EA580C] rounded-lg text-sm font-mono text-white placeholder:text-[#64748B] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="px-6 h-12 text-sm font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Check Status
        </button>
      </form>

      {!user ? (
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-8 text-center">
          <h2 className="text-lg font-semibold text-white mb-2">Sign in to view your orders</h2>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto mb-6">
            For account security, order details and payment references are only visible to the signed-in owner.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium bg-[#EA580C] hover:bg-[#F97316] text-white rounded-lg transition-colors min-h-[42px]"
          >
            Sign In with Google
          </button>
        </div>
      ) : !matchedOrder ? (
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-8 text-center">
          <h2 className="text-lg font-semibold text-white mb-2">No matching order found</h2>
          <p className="text-sm text-[#94A3B8]">
            {submittedQuery
              ? `No order in your account matched "${submittedQuery}". Check the code and try again.`
              : 'Place your first top-up from the catalog to track delivery progress here.'}
          </p>
        </div>
      ) : (
        <div className="bg-[#13161E] border border-[#242938] rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#202532]">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#94A3B8] mb-1">
                <span>{matchedOrder.gameName}</span>
                <span aria-hidden="true">·</span>
                <span>{matchedOrder.serverName}</span>
                <span aria-hidden="true">·</span>
                <span>{formatTimestamp(matchedOrder.createdAt)}</span>
              </div>
              <h2 className="font-mono text-2xl font-semibold text-white tabular-nums">
                {matchedOrder.orderCode}
              </h2>
            </div>
            <div className={`text-sm font-semibold ${STATUS_TEXT_CLASS[matchedOrder.status]}`}>
              {STATUS_LABEL[matchedOrder.status]}
            </div>
          </div>

          {matchedOrder.status !== OrderStatus.CANCELLED && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-7 border-b border-[#202532]">
              {STEPS.map((step, index) => {
                const reached = index <= activeStepIndex;
                return (
                  <div key={step.key} className="space-y-1.5">
                    <div
                      className={`h-1 w-full rounded-full ${
                        reached ? 'bg-[#EA580C]' : 'bg-[#242938]'
                      }`}
                    />
                    <div className={`text-sm font-semibold pt-2 ${reached ? 'text-white' : 'text-[#64748B]'}`}>
                      0{index + 1}. {step.title}
                    </div>
                    <p className="text-xs text-[#94A3B8]">{step.detail}</p>
                  </div>
                );
              })}
            </div>
          )}

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 text-sm">
            <div>
              <dt className="text-xs text-[#94A3B8] mb-1">Package</dt>
              <dd className="text-white font-medium">{matchedOrder.packageName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#94A3B8] mb-1">Player UID</dt>
              <dd className="font-mono text-white tabular-nums">
                {matchedOrder.playerUid}
                {matchedOrder.zoneId ? ` (${matchedOrder.zoneId})` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#94A3B8] mb-1">Payment</dt>
              <dd className="text-white">
                {PAYMENT_METHOD_MAP[matchedOrder.paymentMethod]?.name} · {matchedOrder.trxId}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#94A3B8] mb-1">Total</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">
                {formatMoney(matchedOrder.amount, matchedOrder.currency)}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
