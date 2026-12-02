import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Phone, ShieldCheck, ArrowLeft, AlertCircle, Shield } from "lucide-react";
import {
  initiateSolLogin,
  verifySolLogin,
  setSolSession,
  isSolSessionValid,
} from "../../services/solService";

type Step = "phone" | "otp";

const SolLogin = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (isSolSessionValid()) {
      navigate("/sol/dashboard", { replace: true });
    }
  }, [navigate]);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await initiateSolLogin(phone);
      if (res.sessionId) setSessionId(res.sessionId);
      setStep("otp");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
    if (index === 5 && value) {
      const code = next.join("");
      if (code.length === 6) handleOtpVerify(code);
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpVerify = async (code?: string) => {
    const otpCode = code || otp.join("");
    if (otpCode.length < 6) return;
    setLoading(true);
    setError("");
    try {
      const res = await verifySolLogin(phone, otpCode, sessionId || undefined);
      setSolSession(res.accessToken, res.sol);
      navigate("/sol/dashboard", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid OTP");
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 to-teal-800 px-8 py-8 text-white">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-xl bg-teal-600/30 border border-teal-400/30 flex items-center justify-center">
                <Shield size={22} className="text-teal-300" />
              </div>
              <div>
                <p className="text-teal-300 text-xs font-bold uppercase tracking-wider">DK Point</p>
                <p className="text-white text-xs font-semibold uppercase tracking-widest">
                  State Operations Lead
                </p>
              </div>
            </div>
            <h1 className="text-2xl font-bold">SOL Portal Login</h1>
            <p className="text-slate-300 text-sm mt-1">
              {step === "phone"
                ? "Sign in with your Admin-registered phone number"
                : `Enter 6-digit OTP sent to +91 ${phone}`}
            </p>
          </div>

          <div className="px-8 py-8">
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm rounded-2xl p-4 mb-5 flex items-start gap-2.5">
                <AlertCircle size={17} className="text-rose-600 mt-0.5 flex-shrink-0" />
                <span className="font-medium leading-relaxed">{error}</span>
              </div>
            )}

            {step === "phone" && (
              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Registered Phone Number
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-600 text-sm">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      placeholder="9876543210"
                      required
                      maxLength={10}
                      className="flex-1 px-4 py-2.5 border border-gray-300 rounded-r-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading || phone.length < 10}
                  className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <Phone size={18} />}
                  {loading ? "Sending OTP..." : "Send OTP"}
                </button>
              </form>
            )}

            {step === "otp" && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                    Enter 6-digit OTP
                  </label>
                  <div className="flex gap-2 justify-center">
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        ref={(el) => {
                          otpRefs.current[i] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        className="w-11 h-12 text-center text-xl font-bold border-2 border-gray-300 rounded-lg focus:outline-none focus:border-teal-500 transition-colors"
                      />
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => handleOtpVerify()}
                  disabled={loading || otp.join("").length < 6}
                  className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("phone");
                    setOtp(["", "", "", "", "", ""]);
                    setError("");
                  }}
                  className="w-full text-sm text-gray-500 hover:text-teal-600 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowLeft size={14} /> Change phone number
                </button>
              </div>
            )}

            <p className="text-center text-xs text-gray-400 mt-6">
              Access is provisioned by DoKirana Super Admin (one SOL per state).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SolLogin;
