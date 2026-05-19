'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, KeyRound, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/auth';
import { cn } from '@/lib/utils';

type Tab = 'email' | 'pin';

export default function AuthPage() {
  const router = useRouter();
  const { login, loginWithPin } = useAuth();
  const [tab, setTab] = useState<Tab>('email');
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [pin, setPin] = useState(['', '', '', '']);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Completa todos los campos');
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      toast.success('¡Bienvenido!');
      router.replace('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Credenciales inválidas');
    } finally {
      setLoading(false);
    }
  };

  const handlePinLogin = async () => {
    const pinCode = pin.join('');
    if (pinCode.length !== 4) {
      toast.error('Ingresa tu PIN de 4 dígitos');
      return;
    }
    setLoading(true);
    try {
      await loginWithPin(pinCode);
      toast.success('¡Bienvenido!');
      router.replace('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'PIN inválido');
      setPin(['', '', '', '']);
    } finally {
      setLoading(false);
    }
  };

  const handlePinChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    if (value && index < 3) {
      const next = document.getElementById(`pin-${index + 1}`);
      next?.focus();
    }
    if (value && index === 3) {
      const code = [...newPin].join('');
      if (code.length === 4) {
        setTimeout(() => handlePinLogin(), 150);
      }
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      const prev = document.getElementById(`pin-${index - 1}`);
      prev?.focus();
    }
  };

  const tabItems: { key: Tab; label: string; icon: typeof Mail }[] = [
    { key: 'email', label: 'Email', icon: Mail },
    { key: 'pin', label: 'PIN', icon: KeyRound },
  ];

  return (
    <div className="min-h-screen bg-white flex items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-tr from-paniko/5 via-transparent to-paniko/5 pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-paniko/3 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-paniko/5 rounded-full blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md mx-4"
      >
        <div className="glass rounded-3xl p-8 shadow-premium">
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 rounded-2xl bg-paniko flex items-center justify-center mb-4 shadow-glow">
              <span className="text-white font-black text-xl">P</span>
            </div>
            <h1 className="text-2xl font-extrabold text-paniko-text tracking-tight">PANIKO</h1>
            <p className="text-sm text-paniko-muted mt-1">Sistema POS para Restaurantes</p>
          </div>

          <div className="flex bg-paniko-surface2/50 rounded-xl p-1 mb-6">
            {tabItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => { setTab(key); setPin(['', '', '', '']); }}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                  tab === key
                    ? 'bg-paniko text-white shadow-glow'
                    : 'text-paniko-muted hover:text-paniko-text'
                )}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {tab === 'email' ? (
              <motion.form
                key="email"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleEmailLogin}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-paniko-muted mb-1.5">Correo electrónico</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@paniko.com"
                    className="input-premium"
                    autoComplete="email"
                    disabled={loading}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-paniko-muted mb-1.5">Contraseña</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input-premium pr-10"
                      autoComplete="current-password"
                      disabled={loading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-paniko-muted hover:text-paniko-text transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Mail className="w-5 h-5" />
                  )}
                  {loading ? 'Iniciando sesión...' : 'Iniciar sesión con correo'}
                </button>
              </motion.form>
            ) : (
              <motion.div
                key="pin"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <div className="text-center">
                  <KeyRound className="w-10 h-10 text-paniko mx-auto mb-2" />
                  <p className="text-sm text-paniko-muted">Ingresa tu PIN de 4 dígitos</p>
                </div>

                <div className="flex justify-center gap-3">
                  {pin.map((digit, i) => (
                    <input
                      key={i}
                      id={`pin-${i}`}
                      type="password"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handlePinChange(i, e.target.value)}
                      onKeyDown={(e) => handlePinKeyDown(i, e)}
                      className="w-14 h-14 text-center text-xl font-bold bg-paniko-surface2 border border-paniko-border rounded-xl text-paniko-text focus:outline-none focus:border-paniko focus:ring-1 focus:ring-paniko/50 transition-all duration-200"
                      disabled={loading}
                      autoFocus={i === 0}
                    />
                  ))}
                </div>

                {pin.some((d) => d) && (
                  <div className="flex justify-center gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((num) => {
                      const emptyIndex = pin.findIndex((d) => !d);
                      if (num === 0 && emptyIndex === -1) return null;
                      if (num !== 0 && emptyIndex === -1) return null;
                      return (
                        <button
                          key={num}
                          onClick={() => {
                            if (num === 0) {
                              const lastFilled = pin.map((d, i) => d ? i : -1).filter(i => i >= 0).pop();
                              if (lastFilled !== undefined) {
                                const newPin = [...pin];
                                newPin[lastFilled] = '';
                                setPin(newPin);
                              }
                            } else {
                              const idx = pin.findIndex((d) => !d);
                              if (idx !== -1) {
                                handlePinChange(idx, String(num));
                              }
                            }
                          }}
                          className="w-12 h-12 rounded-xl bg-paniko-surface2 border border-paniko-border text-paniko-text font-bold text-lg hover:bg-paniko-surface hover:border-paniko/50 active:scale-95 transition-all duration-200"
                        >
                          {num === 0 && !pin.some((d) => !d) ? (
                            <AlertCircle className="w-4 h-4 text-paniko-muted" />
                          ) : (
                            num
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  onClick={handlePinLogin}
                  disabled={loading || pin.join('').length !== 4}
                  className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <KeyRound className="w-5 h-5" />
                  )}
                  {loading ? 'Verificando...' : 'Iniciar sesión con PIN'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="text-center text-xs text-paniko-muted mt-6">
          &copy; {new Date().getFullYear()} PANIKO. Todos los derechos reservados.
        </p>
      </motion.div>
    </div>
  );
}
