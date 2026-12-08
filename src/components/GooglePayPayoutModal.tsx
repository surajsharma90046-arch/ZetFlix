import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Landmark,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import type { CreatorEarningsItem, PaymentConfig } from '../types';

interface GooglePayPayoutModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  actionLabel: string;
  creatorsEarnings: CreatorEarningsItem[];
  paymentConfig?: PaymentConfig | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (googlePayAuthRef: string, creatorIds: string[]) => Promise<void> | void;
}

export function GooglePayPayoutModal({
  open,
  title,
  subtitle,
  actionLabel,
  creatorsEarnings,
  paymentConfig,
  submitting,
  onClose,
  onConfirm,
}: GooglePayPayoutModalProps) {
  const payableCreators = useMemo(
    () => creatorsEarnings.filter((c) => c.netPayableInr > 0),
    [creatorsEarnings]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [authRef, setAuthRef] = useState('');
  const [confirmedAuth, setConfirmedAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedIds(payableCreators.map((c) => c.creatorId));
    setAuthRef('');
    setConfirmedAuth(false);
    setErrorMsg('');
  }, [open, payableCreators]);

  const selectedCreators = useMemo(
    () => payableCreators.filter((c) => selectedIds.includes(c.creatorId)),
    [payableCreators, selectedIds]
  );

  const totalSelectedInr = useMemo(
    () => Number(selectedCreators.reduce((sum, c) => sum + c.netPayableInr, 0).toFixed(2)),
    [selectedCreators]
  );

  const totalSelectedViews = useMemo(
    () => selectedCreators.reduce((sum, c) => sum + c.eligibleViews, 0),
    [selectedCreators]
  );

  const poolUpiId = (paymentConfig?.upiId || 'zetflix@okaxis').trim();
  const poolName = (paymentConfig?.recipientName || 'ZetFlix Creator Payroll').trim();

  const googlePayUpiUri = useMemo(() => {
    const cleanAm = Math.max(1, totalSelectedInr || 1).toFixed(2);
    const cleanPn = encodeURIComponent(poolName);
    const cleanTn = encodeURIComponent(
      `ZetFlix ${actionLabel} (${selectedCreators.length} creators)`
    );
    return `upi://pay?pa=${poolUpiId}&pn=${cleanPn}&am=${cleanAm}&cu=INR&tn=${cleanTn}`;
  }, [poolUpiId, poolName, totalSelectedInr, actionLabel, selectedCreators.length]);

  useEffect(() => {
    if (!open || totalSelectedInr <= 0) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(googlePayUpiUri, {
      width: 420,
      margin: 3,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, googlePayUpiUri, totalSelectedInr]);

  if (!open) return null;

  const toggleCreator = (creatorId: string) => {
    setSelectedIds((prev) =>
      prev.includes(creatorId) ? prev.filter((id) => id !== creatorId) : [...prev, creatorId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (selectedCreators.length === 0 || totalSelectedInr <= 0) {
      setErrorMsg('Select at least one creator with unpaid location-calculated earnings.');
      return;
    }
    const cleanRef = authRef.trim();
    if (cleanRef.length < 6) {
      setErrorMsg('Enter the Google Pay UPI Ref / Authorization ID (at least 6 characters).');
      return;
    }
    if (!confirmedAuth) {
      setErrorMsg('Please confirm the Google Pay authorization checkbox before distributing funds.');
      return;
    }
    try {
      await onConfirm(
        cleanRef,
        selectedCreators.map((c) => c.creatorId)
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete payout authorization.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#12121a] text-white shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 bg-[#161622]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-white truncate">{title}</h3>
              <p className="text-xs text-neutral-400">
                {subtitle ||
                  'Authorize the total location-calculated creator payout via Google Pay before bank distribution.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-neutral-200 cursor-pointer shrink-0"
            aria-label="Close Google Pay payout modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Calculated Payout Summary Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#0b0b10] border border-emerald-500/30 p-3">
              <span className="text-[11px] font-semibold text-neutral-400">Total Authorized</span>
              <p className="text-xl font-extrabold text-emerald-400 tabular-nums mt-0.5">
                ₹{totalSelectedInr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="rounded-xl bg-[#0b0b10] border border-white/10 p-3">
              <span className="text-[11px] font-semibold text-neutral-400">Creators Selected</span>
              <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                {selectedCreators.length} / {payableCreators.length}
              </p>
            </div>
            <div className="rounded-xl bg-[#0b0b10] border border-white/10 p-3">
              <span className="text-[11px] font-semibold text-neutral-400">Clean Views</span>
              <p className="text-xl font-extrabold text-sky-400 tabular-nums mt-0.5">
                {totalSelectedViews.toLocaleString()}
              </p>
            </div>
          </div>

          {payableCreators.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#0b0b10] p-6 text-center space-y-1.5">
              <p className="text-sm font-bold text-white">All creator earnings are up to date</p>
              <p className="text-xs text-neutral-400">
                Creators will appear here automatically once their copyright-clean videos receive views.
              </p>
            </div>
          ) : (
            <>
              {/* Recipient Creator Bank Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-200 flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-sky-400" />
                    <span>Creators & Destination Bank Accounts</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedIds(payableCreators.map((c) => c.creatorId))}
                      className="text-sky-400 hover:underline font-semibold cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-neutral-400 hover:underline font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                  {payableCreators.map((c) => {
                    const checked = selectedIds.includes(c.creatorId);
                    const topLocs = c.locationBreakdown
                      .slice(0, 2)
                      .map((l) => `${l.location} (${l.views})`)
                      .join(', ');
                    return (
                      <label
                        key={c.creatorId}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition ${
                          checked
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-white/10 bg-[#0b0b10] opacity-70'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCreator(c.creatorId)}
                            className="mt-1 h-4 w-4 accent-emerald-500 shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {c.creatorName} (@{c.creatorHandle})
                            </div>
                            <div className="text-[11px] text-neutral-400 truncate">
                              {c.eligibleViews.toLocaleString()} views · {topLocs || c.primaryLocation}
                            </div>
                            <div className="text-[11px] text-neutral-300 flex items-center gap-1 mt-0.5 truncate">
                              <Building2 className="w-3 h-3 text-sky-400 shrink-0" />
                              {c.hasBankAccount ? (
                                <span className="font-mono">
                                  {c.bankName} · {c.bankAccountMasked} · {c.ifscCode}
                                </span>
                              ) : (
                                <span className="text-amber-300">
                                  Bank details pending (held safely until creator links account)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-emerald-400 tabular-nums shrink-0">
                          ₹{c.netPayableInr.toFixed(2)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Google Pay Manual Authorization Section */}
              <div className="rounded-2xl border border-white/10 bg-[#0b0b10] p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5 flex flex-col items-center text-center space-y-2">
                  {qrDataUrl ? (
                    <div className="rounded-xl bg-white p-2.5 shadow-lg">
                      <img
                        src={qrDataUrl}
                        alt="Google Pay Payout Authorization QR"
                        className="w-36 h-36 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-36 h-36 rounded-xl bg-white/5 border border-dashed border-white/15 flex items-center justify-center text-[11px] text-neutral-500">
                      Select creators above
                    </div>
                  )}
                  <p className="text-[11px] text-neutral-400 font-mono break-all">
                    UPI Pool: {poolUpiId}
                  </p>
                  {totalSelectedInr > 0 && (
                    <a
                      href={googlePayUpiUri}
                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg bg-white text-black px-3 py-1.5 text-[11px] font-bold hover:bg-neutral-200 transition"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Open Google Pay App</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="sm:col-span-7 space-y-3">
                  <div className="space-y-1">
                    <h4 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Step 1 · Authorize ₹{totalSelectedInr.toFixed(2)} in Google Pay</span>
                    </h4>
                    <p className="text-[11px] text-neutral-400 leading-relaxed">
                      Scan the Google Pay QR or open the Google Pay app to authorize the total calculated payout amount, then enter your 12-digit UPI Ref / Authorization ID below.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                      Google Pay UPI Ref / Authorization ID *
                    </label>
                    <input
                      type="text"
                      value={authRef}
                      onChange={(e) => setAuthRef(e.target.value)}
                      placeholder="e.g. 412988004512 or GPAY-AUTH-101"
                      maxLength={80}
                      className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#15151f] px-3 text-xs font-mono text-white placeholder:text-neutral-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-2 text-[11px] text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmedAuth}
                      onChange={(e) => setConfirmedAuth(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-emerald-500 shrink-0 cursor-pointer"
                    />
                    <span>
                      I confirm ₹{totalSelectedInr.toFixed(2)} is authorized via Google Pay to distribute funds to the selected creators&apos; bank accounts.
                    </span>
                  </label>
                </div>
              </div>
            </>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 border-t border-white/10">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-neutral-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || selectedCreators.length === 0 || totalSelectedInr <= 0}
              className="min-h-[42px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-xs font-extrabold text-white inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Distributing Funds...'
                  : `${actionLabel} (₹${totalSelectedInr.toFixed(2)})`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
