import { useState } from 'react';
import { ShieldCheck, CreditCard, Smartphone, Landmark, Wallet, X, AlertTriangle } from 'lucide-react';
import { api } from '../services/api.ts';

interface RazorpayCheckoutModalProps {
  open: boolean;
  orderId: number;
  orderNumber: string;
  amountInr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  onSuccess: () => void;
  onFailure: (reason: string) => void;
  onClose: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

export function RazorpayCheckoutModal({
  open,
  orderId,
  orderNumber,
  amountInr,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
  onFailure,
  onClose,
}: RazorpayCheckoutModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'netbanking' | 'wallet'>('upi');
  const [upiId, setUpiId] = useState('success@razorpay');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [testGatewayData, setTestGatewayData] = useState<{
    razorpayOrderId: string;
    keyId: string;
  } | null>(null);

  if (!open) return null;

  const initiateGateway = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await api.post<{
        razorpayOrderId: string;
        amountPaise: number;
        currency: string;
        keyId: string;
        mode: 'live' | 'test_mode';
      }>('/payments/create-order', { orderId });

      const { razorpayOrderId, amountPaise, currency, keyId, mode } = res.data;

      if (mode === 'live') {
        // Load official Razorpay checkout script dynamically
        if (!window.Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
            document.body.appendChild(script);
          });
        }

        const rzp = new window.Razorpay!({
          key: keyId,
          amount: amountPaise,
          currency,
          name: 'WelcomCafe Oceanic Restaurant',
          description: `Order #${orderNumber}`,
          order_id: razorpayOrderId,
          prefill: {
            name: customerName,
            email: customerEmail,
            contact: customerPhone,
          },
          theme: { color: '#0B1D33' },
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            await api.post('/payments/verify', {
              orderId,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
              method: selectedMethod,
            });
            onSuccess();
          },
          modal: {
            ondismiss: async () => {
              await api.post('/payments/fail', {
                orderId,
                razorpayOrderId,
                reason: 'Checkout dismissed by customer',
              });
              onFailure('Payment cancelled before completion.');
            },
          },
        });
        rzp.on('payment.failed', async (resp) => {
          const msg = resp?.error?.description || 'Gateway payment declined.';
          await api.post('/payments/fail', { orderId, razorpayOrderId, reason: msg });
          onFailure(msg);
        });
        rzp.open();
        setBusy(false);
        return;
      }

      // Razorpay Development Test Mode
      setTestGatewayData({ razorpayOrderId, keyId });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not initialize payment.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const completeTestModePayment = async () => {
    if (!testGatewayData) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await api.post('/payments/verify', {
        orderId,
        razorpayOrderId: testGatewayData.razorpayOrderId,
        method: selectedMethod,
        isTestModeSimulation: true,
      });
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Verification failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const simulateTestFailure = async () => {
    if (!testGatewayData) {
      onFailure('Payment cancelled.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/payments/fail', {
        orderId,
        razorpayOrderId: testGatewayData.razorpayOrderId,
        reason: 'Simulated payment failure in Razorpay Test Mode',
      });
      onFailure('Payment failed or cancelled in Test Mode. You can retry anytime.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
        <div className="bg-[#0B1D33] px-6 py-5 text-white flex items-center justify-between">
          <div>
            <p className="text-xs text-[#C59B38] font-medium">
              WelcomCafe Oceanic · Secure Checkout
            </p>
            <h3 className="font-display text-2xl font-semibold mt-0.5">
              Pay ₹{amountInr}
            </h3>
            <p className="text-xs text-slate-300 font-mono mt-0.5">
              Order #{orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'upi', label: 'UPI / QR', icon: Smartphone },
              { id: 'card', label: 'Debit / Credit Card', icon: CreditCard },
              { id: 'netbanking', label: 'Net Banking', icon: Landmark },
              { id: 'wallet', label: 'Wallets', icon: Wallet },
            ].map((m) => {
              const Icon = m.icon;
              const active = selectedMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setSelectedMethod(m.id as 'upi' | 'card' | 'netbanking' | 'wallet')
                  }
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0B1D33] bg-[#0B1D33]/5 text-[#0B1D33]'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#124E78]" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {!testGatewayData ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Proceed to authorize payment via Razorpay. When live API keys are absent, Razorpay Test Mode opens with server-side HMAC signature verification.
              </p>
              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={initiateGateway}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#124E78] hover:bg-[#0B1D33] disabled:bg-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                {busy ? 'Creating Payment Order...' : `Continue with ${selectedMethod.toUpperCase()}`}
              </button>
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#0B1D33]">
                    Razorpay Test Mode Authorization
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {testGatewayData.razorpayOrderId}
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
              </div>

              {selectedMethod === 'upi' && (
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Test UPI ID
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-rose-600">{errorMsg}</p>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={completeTestModePayment}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  {busy ? 'Verifying Signature...' : `Authorize Test Payment (₹${amountInr})`}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={simulateTestFailure}
                  className="w-full py-2 px-4 text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Simulate Failed / Cancelled Payment</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
