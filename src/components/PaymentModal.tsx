import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Repeat,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AuthUser, MembershipRequest, PaymentConfig } from '../types';
import { api } from '../lib/api';
import { VerifiedBadge } from './VerifiedBadge';
import { buildUniversalUpiPayUri, DynamicUpiQrCard } from './DynamicUpiQrCard';

interface PaymentModalProps {
  open: boolean;
  currentUser: AuthUser | null;
  initialPlan?: 'student' | 'individual' | 'family';
  onClose: () => void;
  onOpenAuth: () => void;
  onPaymentSubmitted?: (request: MembershipRequest) => void;
  onToast: (msg: string) => void;
}

const PLAN_INFO = [
  {
    id: 'student' as const,
    title: 'Student Plan',
    price: 79,
    badge: 'Student Special',
    benefits: ['Blue Tick Badge on Profile & Comments', '0 Ads across Videos & Feed', 'Double HD 1080p 60 Prime Quality'],
  },
  {
    id: 'individual' as const,
    title: 'Individual Membership',
    price: 129,
    badge: 'Most Popular',
    popular: true,
    benefits: ['Verified Blue Tick Checkmark', 'Completely Ad-Free Experience', 'Double HD 1080p 60 Prime HD', 'Exclusive Member Badges & Features'],
  },
  {
    id: 'family' as const,
    title: 'Family Plan',
    price: 189,
    badge: 'Family Sharing',
    benefits: ['Verified Blue Tick for Main Account', 'Ad-Free for up to 5 family members', 'Family Center Parental Controls'],
  },
];

export function PaymentModal({
  open,
  currentUser,
  initialPlan = 'individual',
  onClose,
  onOpenAuth,
  onPaymentSubmitted,
  onToast,
}: PaymentModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<'student' | 'individual' | 'family'>(initialPlan);
  const [billingMode, setBillingMode] = useState<'autopay' | 'one_time'>('autopay');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [uploadedScreenshotUrl, setUploadedScreenshotUrl] = useState<string>('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    recipientName: 'Suraj Sharma',
    upiId: 'surajsharma90046-2@oksbi',
    phoneNumber: '+91 8149294146',
    qrCodeUrl: '/assets/aistudio/GooglePay_QR_50b843e7.png',
  });

  useEffect(() => {
    if (!open) return;
    api
      .getPaymentConfig()
      .then((res) => {
        if (res.config) {
          setPaymentConfig(res.config);
        }
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    setSelectedPlan(initialPlan);
  }, [initialPlan]);

  if (!open) return null;

  const planObj = PLAN_INFO.find((p) => p.id === selectedPlan) || PLAN_INFO[1];
  const durationMultiplier =
    billingMode === 'autopay' ? 1 : durationDays === 90 ? 3 : durationDays === 365 ? 10 : 1;
  const payableAmount = Math.round(planObj.price * durationMultiplier);

  const upiIntentUri = buildUniversalUpiPayUri({
    upiId: paymentConfig.upiId,
    recipientName: paymentConfig.recipientName,
    amountInr: payableAmount,
    planTitle: planObj.title,
    billingMode,
  });

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
    onToast(`Copied ${label}: ${text}`);
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotFile(file);
    const localUrl = URL.createObjectURL(file);
    setScreenshotPreview(localUrl);
    setUploadedScreenshotUrl('');

    setUploadingScreenshot(true);
    try {
      const res = await api.uploadFile(file);
      setUploadedScreenshotUrl(res.url);
      setScreenshotPreview(res.url);
      onToast('Payment screenshot uploaded!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not upload screenshot, please retry');
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      onToast('Please sign in with Google or email first to link your membership & Blue Tick');
      return;
    }

    if (!screenshotFile && !uploadedScreenshotUrl) {
      onToast('Please upload your payment screenshot first for verification.');
      return;
    }

    setSubmitting(true);
    try {
      let finalScreenshotUrl = uploadedScreenshotUrl;
      if (!finalScreenshotUrl && screenshotFile) {
        const uploaded = await api.uploadFile(screenshotFile);
        finalScreenshotUrl = uploaded.url;
        setUploadedScreenshotUrl(uploaded.url);
      }

      if (!finalScreenshotUrl) {
        onToast('Screenshot upload failed. Please attach your payment screenshot again.');
        return;
      }

      const res = await api.submitMembershipPayment({
        plan: selectedPlan,
        billingMode,
        durationDays: billingMode === 'autopay' ? 30 : durationDays,
        screenshotUrl: finalScreenshotUrl,
      });

      onPaymentSubmitted?.(res.request);
      onToast('Payment screenshot submitted! Admin will verify your screenshot and unlock your Blue Tick.');
      setScreenshotFile(null);
      setScreenshotPreview('');
      setUploadedScreenshotUrl('');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not submit payment screenshot');
    } finally {
      setSubmitting(false);
    }
  };

  const isUserActiveMember =
    Boolean(currentUser?.isVerified) || (currentUser?.settings?.membershipPlan && currentUser.settings.membershipPlan !== 'none');

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-2xl bg-[#141416] border border-white/15 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#19191c]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center">
              <BadgeCheck className="w-5 h-5 fill-sky-400/20 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white">Buy Membership & Blue Tick</h2>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                  Instant QR Pay
                </span>
              </div>
              <p className="text-xs text-neutral-400">Scan QR, pay with any UPI app & unlock verified status</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Tracker */}
        <div className="px-5 py-2.5 bg-[#0f0f10] border-b border-white/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                isUserActiveMember ? 'bg-sky-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="text-neutral-300 font-medium">Status:</span>
            <span className="font-bold text-white">
              {isUserActiveMember ? 'Active Member · Blue Tick Unlocked' : 'Pending Verification'}
            </span>
          </div>
        </div>

        {/* Modal Scroll Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Plan Selector Pills */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-neutral-300 uppercase tracking-wider block">
              1. Select Your Plan
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PLAN_INFO.map((p) => {
                const active = selectedPlan === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlan(p.id)}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500/15 border-sky-400 shadow-lg shadow-sky-500/10'
                        : 'bg-[#1b1b1e] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">{p.badge}</div>
                      <div className="text-xs font-bold text-white mt-0.5 line-clamp-1">{p.title}</div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-white/10 flex items-baseline gap-1">
                      <span className="text-sm font-extrabold text-white">₹{p.price}</span>
                      <span className="text-[10px] text-neutral-400">/mo</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Billing Mode (Auto-Pay Enabled vs One-Time) & Duration Choices */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBillingMode('autopay')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  billingMode === 'autopay'
                    ? 'bg-emerald-500/15 border-emerald-400 shadow-lg shadow-emerald-500/10'
                    : 'bg-[#1b1b1e] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Auto-Pay Monthly</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-extrabold uppercase">
                    Enabled
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Automatic ₹{planObj.price}/mo scanner for this plan
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBillingMode('one_time')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  billingMode === 'one_time'
                    ? 'bg-sky-500/15 border-sky-400 shadow-lg shadow-sky-500/10'
                    : 'bg-[#1b1b1e] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="text-xs font-bold text-white">One-Time UPI Pay</div>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Pay once for 1, 3, or 12 months
                </p>
              </button>
            </div>

            {billingMode === 'one_time' && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1b1b1e] border border-white/10 text-xs">
                <span className="text-neutral-400 font-medium">Duration:</span>
                <div className="flex items-center gap-1.5">
                  {[
                    { days: 30, label: '1 Month' },
                    { days: 90, label: '3 Months' },
                    { days: 365, label: '1 Year' },
                  ].map((d) => (
                    <button
                      key={d.days}
                      type="button"
                      onClick={() => setDurationDays(d.days)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        durationDays === d.days
                          ? 'bg-white text-black'
                          : 'bg-[#27272a] text-neutral-300 hover:bg-[#323238]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* QR Code Section & Payment Details */}
          <div className="p-4 rounded-2xl bg-gradient-to-b from-[#1c1c20] to-[#141416] border border-sky-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  2. Scan QR & {billingMode === 'autopay' ? `Enable Auto-Pay ₹${payableAmount}/mo` : `Pay ₹${payableAmount}`}
                </span>
              </span>
              <span className="text-[11px] text-neutral-400 font-medium">Direct to Suraj Sharma</span>
            </div>

            {/* Dynamic Exact-Amount & Auto-Pay Google Pay Style QR Card */}
            <DynamicUpiQrCard
              recipientName={paymentConfig.recipientName}
              upiId={paymentConfig.upiId}
              amountInr={payableAmount}
              planTitle={planObj.title}
              billingMode={billingMode}
              qrCodeFallbackUrl={paymentConfig.qrCodeUrl || '/assets/aistudio/GooglePay_QR_50b843e7.png'}
            />

            {/* Copyable Details */}
            <div className="space-y-2 pt-1 text-xs">
              {/* Recipient */}
              <div className="flex items-center justify-between bg-[#19191d] px-3.5 py-2.5 rounded-xl border border-white/10">
                <div>
                  <span className="text-neutral-400">Recipient Name:</span>{' '}
                  <strong className="text-white font-bold ml-1">{paymentConfig.recipientName}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(paymentConfig.recipientName, 'recipient', 'Recipient Name')}
                  className="px-2.5 py-1 rounded-lg bg-[#27272a] hover:bg-[#34343a] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'recipient' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'recipient' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* UPI ID */}
              <div className="flex items-center justify-between bg-[#19191d] px-3.5 py-2.5 rounded-xl border border-white/10">
                <div className="truncate mr-2">
                  <span className="text-neutral-400">UPI ID:</span>{' '}
                  <strong className="text-sky-300 font-mono font-bold ml-1">{paymentConfig.upiId}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(paymentConfig.upiId, 'upi', 'UPI ID')}
                  className="px-2.5 py-1 rounded-lg bg-[#27272a] hover:bg-[#34343a] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === 'upi' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'upi' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Phone */}
              <div className="flex items-center justify-between bg-[#19191d] px-3.5 py-2.5 rounded-xl border border-white/10">
                <div>
                  <span className="text-neutral-400">Phone / UPI No:</span>{' '}
                  <strong className="text-white font-mono font-bold ml-1">{paymentConfig.phoneNumber}</strong>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(paymentConfig.phoneNumber, 'phone', 'Phone Number')}
                    className="px-2.5 py-1 rounded-lg bg-[#27272a] hover:bg-[#34343a] text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedKey === 'phone' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'phone' ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={upiIntentUri}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-black flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>Pay in App</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Submission Form (Screenshot-Only Verification) */}
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
            <label className="text-xs font-bold text-neutral-300 uppercase tracking-wider block">
              3. Upload Payment Screenshot for Verification
            </label>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Payment Screenshot <span className="text-red-400">*</span>
                <span className="text-neutral-400 font-normal ml-1.5">
                  (Admin verifies your screenshot before activating Blue Tick)
                </span>
              </label>
              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#1b1b1e] border border-dashed border-sky-500/40 hover:border-sky-400 text-xs text-neutral-200 cursor-pointer transition-colors text-center">
                {uploadingScreenshot ? (
                  <Loader2 className="w-5 h-5 text-sky-400 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-sky-400" />
                )}
                <span className="font-semibold">
                  {uploadingScreenshot
                    ? 'Uploading payment screenshot...'
                    : screenshotFile
                      ? `Attached: ${screenshotFile.name}`
                      : 'Tap to upload your payment screenshot'}
                </span>
                <span className="text-[11px] text-neutral-400">
                  Make sure the ₹{payableAmount} amount &amp; Suraj Sharma / UPI details are visible
                </span>
                <input type="file" accept="image/*" onChange={handleScreenshotChange} className="hidden" />
              </label>

              {screenshotPreview && (
                <div className="mt-2.5 flex items-center gap-3 p-2.5 rounded-xl bg-[#1b1b1e] border border-white/10">
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-white/15 shrink-0">
                    <img src={screenshotPreview} alt="Payment Receipt" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotFile(null);
                        setScreenshotPreview('');
                        setUploadedScreenshotUrl('');
                      }}
                      className="absolute top-1 right-1 p-1 rounded-full bg-black/80 text-white cursor-pointer"
                      aria-label="Remove screenshot"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="min-w-0 text-xs space-y-1">
                    <div className="font-bold text-emerald-400 flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{uploadingScreenshot ? 'Uploading...' : 'Screenshot ready for verification'}</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      Click submit below. Admin will review your screenshot and unlock your Blue Tick.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingScreenshot}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-600/20 cursor-pointer disabled:opacity-60 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Screenshot...</span>
                </>
              ) : (
                <>
                  <BadgeCheck className="w-4 h-4 fill-white/20" />
                  <span>Submit Payment Screenshot for Blue Tick</span>
                </>
              )}
            </button>
          </form>

          {/* Benefits summary list */}
          <div className="p-3.5 rounded-xl bg-[#18181c] border border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>What You Get Immediately Upon Approval:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-neutral-300">
              <div className="flex items-center gap-1.5">
                <VerifiedBadge verified size="sm" />
                <span>Verified Blue Tick Profile & Channel</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>0 Ads across video stream & feed</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span>Double HD 1080p 60 Prime streaming</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>Verified badge on comments & live chat</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
