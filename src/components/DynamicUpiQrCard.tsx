import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { BellRing, Download, QrCode, Repeat, Sparkles } from 'lucide-react';

interface DynamicUpiQrCardProps {
  recipientName: string;
  upiId: string;
  amountInr: number;
  planTitle: string;
  billingMode: 'one_time' | 'autopay';
  qrCodeFallbackUrl?: string;
}

export function buildUniversalUpiPayUri(params: {
  upiId: string;
  recipientName: string;
  amountInr: number;
  planTitle: string;
  billingMode: 'one_time' | 'autopay';
}): string {
  // Keep '@' unencoded in pa= because several Indian UPI scanners reject '%40'
  const rawPa = params.upiId.trim();
  const cleanPn = encodeURIComponent(params.recipientName.trim());
  const cleanAm = Math.max(1, Number(params.amountInr) || 1).toFixed(2);
  const note =
    params.billingMode === 'autopay'
      ? `ZetFlix ${params.planTitle} AutoPay Rs${Math.round(params.amountInr)}`
      : `ZetFlix ${params.planTitle} Rs${Math.round(params.amountInr)}`;
  const cleanTn = encodeURIComponent(note);
  return `upi://pay?pa=${rawPa}&pn=${cleanPn}&am=${cleanAm}&cu=INR&tn=${cleanTn}`;
}

export function DynamicUpiQrCard({
  recipientName,
  upiId,
  amountInr,
  planTitle,
  billingMode,
  qrCodeFallbackUrl = '/assets/aistudio/GooglePay_QR_50b843e7.png',
}: DynamicUpiQrCardProps) {
  const [qrMode, setQrMode] = useState<'dynamic' | 'original'>('dynamic');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const { upiUri, modeLabel } = useMemo(() => {
    const uri = buildUniversalUpiPayUri({
      upiId,
      recipientName,
      amountInr,
      planTitle,
      billingMode,
    });
    return {
      upiUri: uri,
      modeLabel:
        billingMode === 'autopay'
          ? `Auto-Pay Monthly QR · ₹${amountInr}/mo`
          : `Exact Plan Amount QR · ₹${amountInr}`,
    };
  }, [upiId, recipientName, amountInr, planTitle, billingMode]);

  useEffect(() => {
    if (qrMode === 'original') return;
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 560,
      margin: 4,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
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
  }, [upiUri, qrMode]);

  const handleDownloadQr = () => {
    const src = qrMode === 'original' ? qrCodeFallbackUrl : qrDataUrl;
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = `ZetFlix_${recipientName.replace(/\s+/g, '_')}_Rs${amountInr}_${billingMode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3">
      {/* Scanner Mode Selector Pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => setQrMode('dynamic')}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            qrMode === 'dynamic'
              ? billingMode === 'autopay'
                ? 'bg-emerald-500 text-black shadow'
                : 'bg-sky-500 text-black shadow'
              : 'bg-[#222228] text-neutral-300 hover:bg-[#2c2c34]'
          }`}
        >
          {billingMode === 'autopay' ? (
            <Repeat className="w-3.5 h-3.5" />
          ) : (
            <QrCode className="w-3.5 h-3.5" />
          )}
          <span>
            {billingMode === 'autopay'
              ? `Auto-Pay Scan QR (₹${amountInr}/mo)`
              : `Exact Pay QR (₹${amountInr})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setQrMode('original')}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            qrMode === 'original'
              ? 'bg-white text-black shadow'
              : 'bg-[#222228] text-neutral-300 hover:bg-[#2c2c34]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Original GPay QR</span>
        </button>
      </div>

      {/* Identical Google Pay Style QR Card */}
      {qrMode === 'original' ? (
        <div className="max-w-[270px] mx-auto rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-[#f1f4f9]">
          <img
            src={qrCodeFallbackUrl}
            alt={`Google Pay QR Code - ${recipientName}`}
            className="w-full h-auto block"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/assets/aistudio/GooglePay_QR.png';
            }}
          />
          <div className="bg-[#e8edf5] px-3 py-2 text-center border-t border-black/5">
            <div className="text-[11px] font-bold text-[#1f2937]">
              Enter Plan Amount: <span className="text-[#0f5132] font-extrabold">₹{amountInr}</span>
              {billingMode === 'autopay' ? ' (Auto-Pay)' : ''}
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-[270px] mx-auto rounded-2xl bg-[#f1f4f9] p-4 shadow-2xl border border-white/15 text-[#1f2937] select-none">
          {/* Top Header: Avatar + Suraj Sharma (matches GooglePay_QR_50b843e7.png) */}
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-black/10 bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
              {recipientName.slice(0, 1).toUpperCase()}
            </div>
            <span className="text-[17px] font-medium text-[#202124] tracking-tight truncate">
              {recipientName}
            </span>
          </div>

          {/* Inner White QR Card */}
          <div className="bg-white rounded-2xl p-3.5 shadow-sm border border-black/5">
            {/* Exact Plan Amount & AutoPay Pill */}
            <div className="flex items-center justify-center gap-1.5 mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-extrabold">
                ₹{amountInr}
              </span>
              {billingMode === 'autopay' && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                  <Repeat className="w-2.5 h-2.5" />
                  AUTO-PAY
                </span>
              )}
            </div>

            {/* Crisp Scannable QR with Compact Center GPay Emblem */}
            <div className="relative w-full aspect-square flex items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={modeLabel}
                  className="w-full h-full object-contain rounded-lg"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-neutral-100 rounded-lg text-xs text-neutral-500">
                  Generating QR...
                </div>
              )}

              {/* Compact Center Google Pay Emblem Overlay */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-8 h-8 rounded-full bg-white shadow border border-neutral-200 flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M17.5 11.2c0-.8-.2-1.6-.6-2.2l-3.8-3.8c-.6-.4-1.4-.6-2.2-.6-.9 0-1.7.4-2.3 1L5.2 9c-.6.6-1 1.4-1 2.3s.4 1.7 1 2.3l3.4 3.4c.6.6 1.4 1 2.3 1s1.7-.4 2.3-1l3.7-3.7c.4-.6.6-1.4.6-2.1z"
                    />
                    <path
                      fill="#34A853"
                      d="M14.3 5.2l-5.7 5.7c-.6.6-.6 1.6 0 2.2l2.3 2.3c.6.6 1.6.6 2.2 0l5.7-5.7c.6-.6.6-1.6 0-2.2l-2.3-2.3c-.6-.6-1.6-.6-2.2 0z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M9.7 5.2L4 10.9c-.6.6-.6 1.6 0 2.2l2.3 2.3c.6.6 1.6.6 2.2 0l5.7-5.7c.6-.6.6-1.6 0-2.2L11.9 5.2c-.6-.6-1.6-.6-2.2 0z"
                    />
                    <path
                      fill="#EA4335"
                      d="M17.5 11.2l-3.2-3.2-5.7 5.7c.6.6 1.6.6 2.2 0l6.1-6.1c.4.8.6 1.8.6 3.6z"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* UPI ID inside white card */}
            <div className="text-center text-[11px] text-[#3c4043] font-medium mt-2 break-all">
              UPI ID: {upiId}
            </div>
          </div>

          {/* Bottom Caption */}
          <div className="text-center mt-2.5 space-y-1">
            <div className="text-[11px] font-medium text-[#3c4043]">
              {billingMode === 'autopay'
                ? `Scan with Google Pay / PhonePe / Paytm to pay ₹${amountInr} & enable Auto-Pay`
                : `Scan to pay exact ₹${amountInr} with any UPI app`}
            </div>
          </div>
        </div>
      )}

      {/* Helpful info + Download QR button */}
      <div className="flex flex-col items-center gap-1.5 text-center">
        {billingMode === 'autopay' && (
          <p className="text-[11px] text-emerald-300/90 max-w-xs leading-snug flex items-center justify-center gap-1">
            <BellRing className="w-3 h-3 shrink-0" />
            <span>
              Universal UPI QR for <strong>₹{amountInr}/mo Auto-Pay</strong> — scans smoothly in GPay, PhonePe & Paytm.
            </span>
          </p>
        )}
        <button
          type="button"
          onClick={handleDownloadQr}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-neutral-200 cursor-pointer transition-colors"
        >
          <Download className="w-3 h-3 text-sky-400" />
          <span>Save / Download This ₹{amountInr} QR</span>
        </button>
      </div>
    </div>
  );
}
