import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { UserAccount } from '../types/pos';
import {
  createUserAccount,
  findAccountByIdentifier,
  hasAnyAccount,
  hasRecoveryConfigured,
  resetUserPassword,
  verifyLoginByUsername,
  verifyRecoveryAnswer,
} from '../utils/auth';
import { BRAND_LOGO_URL } from './BrandEmblem';

type AuthMode = 'login' | 'register' | 'reset';

const RECOVERY_QUESTIONS = [
  'Namba yako ya simu ni ipi?',
  'Jina la shule uliyosoma msingi?',
  'Mji au kijiji ulichozaliwa?',
  'Neno la siri la ukumbusho?',
];

interface LockScreenProps {
  shopName: string;
  ownerName: string;
  onAuthenticated: (user: UserAccount) => void;
}

export function LockScreen({ shopName, ownerName, onAuthenticated }: LockScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [noAccountsYet, setNoAccountsYet] = useState<boolean>(() => !hasAnyAccount(ownerName));
  const [logoError, setLogoError] = useState(false);

  // Shared login / reset identifier
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [recoveryQuestion, setRecoveryQuestion] = useState(RECOVERY_QUESTIONS[0]);
  const [recoveryAnswer, setRecoveryAnswer] = useState('');
  const [regHint, setRegHint] = useState('');

  // Reset fields
  const [resetAccount, setResetAccount] = useState<UserAccount | null>(null);
  const [resetNeedsAnswer, setResetNeedsAnswer] = useState(false);
  const [resetAnswer, setResetAnswer] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetHint, setShowResetHint] = useState(false);

  // Feedback
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode: AuthMode, keepUsername = false) => {
    setError('');
    setSuccess('');
    setPassword('');
    setShowPassword(false);
    setResetAccount(null);
    setResetNeedsAnswer(false);
    setResetAnswer('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowResetHint(false);
    if (!keepUsername) {
      setRegPassword('');
      setRegConfirm('');
      setRecoveryAnswer('');
      setRegHint('');
    }
    setNoAccountsYet(!hasAnyAccount(ownerName));
    setMode(nextMode);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username.trim()) {
      setError('Tafadhali andika jina la mtumiaji.');
      return;
    }
    if (!password) {
      setError('Tafadhali andika neno la siri.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyLoginByUsername(username, password, ownerName);
      if (!result.user) {
        if (result.error === 'not_found') {
          setError(
            !hasAnyAccount(ownerName)
              ? 'Bado hakuna akaunti iliyosajiliwa. Bonyeza "Jisajili" au "Fungua akaunti" hapo chini.'
              : 'Akaunti yenye jina hili haijapatikana. Angalia tahajia au bonyeza "Jisajili".',
          );
        } else if (result.error === 'suspended') {
          setError('Akaunti hii imesitishwa kwa muda. Wasiliana na Msimamizi.');
        } else {
          setError('Neno la siri si sahihi. Jaribu tena au bonyeza "Umesahau neno la siri?".');
        }
        setSubmitting(false);
        return;
      }
      onAuthenticated(result.user);
    } catch {
      setError('Tatizo limetokea wakati wa kuhakiki akaunti. Jaribu tena.');
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!fullName.trim()) {
      setError('Tafadhali andika jina lako kamili.');
      return;
    }
    if (!regUsername.trim()) {
      setError('Tafadhali andika jina la mtumiaji la kuingilia.');
      return;
    }
    if (regPassword.length < 4) {
      setError('Neno la siri linapaswa kuwa na angalau herufi au tarakimu 4.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Maneno ya siri hayafanani. Tafadhali hakikisha umeyaandika sawa.');
      return;
    }

    const isFirstAccount = !hasAnyAccount(ownerName);
    setSubmitting(true);
    try {
      const user = await createUserAccount({
        name: fullName.trim(),
        username: regUsername.trim(),
        password: regPassword,
        role: isFirstAccount ? 'admin' : 'staff',
        hint: regHint.trim() || undefined,
        recoveryQuestion: recoveryAnswer.trim() ? recoveryQuestion : undefined,
        recoveryAnswer: recoveryAnswer.trim() || undefined,
      });
      setNoAccountsYet(false);
      onAuthenticated(user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Imeshindikana kufungua akaunti. Tafadhali jaribu tena.',
      );
      setSubmitting(false);
    }
  };

  const handleFindAccount = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username.trim()) {
      setError('Tafadhali andika jina la mtumiaji la akaunti yako.');
      return;
    }

    const found = findAccountByIdentifier(username, ownerName);
    if (!found) {
      setError('Akaunti yenye jina hili haijapatikana. Hakikisha umeandika jina sahihi.');
      return;
    }
    if (!found.active) {
      setError('Akaunti hii imesitishwa kwa muda. Wasiliana na Msimamizi.');
      return;
    }

    setResetAccount(found);
    setResetNeedsAnswer(hasRecoveryConfigured(found.id));
    setResetAnswer('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowResetHint(false);
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetAccount) return;
    setError('');
    setSuccess('');

    if (resetNeedsAnswer) {
      const okAnswer = await verifyRecoveryAnswer(resetAccount.id, resetAnswer);
      if (!okAnswer) {
        setError('Jibu la swali la usalama si sahihi. Tafadhali jaribu tena.');
        return;
      }
    }

    if (newPassword.length < 4) {
      setError('Neno la siri jipya linapaswa kuwa na angalau herufi au tarakimu 4.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Maneno ya siri mapya hayafanani.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await resetUserPassword(resetAccount.id, newPassword);
      if (!ok) {
        setError('Imeshindikana kurekebisha neno la siri. Jaribu tena.');
        setSubmitting(false);
        return;
      }
      const savedUsername = resetAccount.username || resetAccount.name;
      setUsername(savedUsername);
      setPassword('');
      setResetAccount(null);
      setResetNeedsAnswer(false);
      setResetAnswer('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
      setSuccess(`Neno la siri jipya kwa "${resetAccount.name}" limehifadhiwa. Sasa unaweza kuingia.`);
    } catch {
      setError('Tatizo limetokea wakati wa kuhifadhi neno la siri jipya.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#EAF2F9] via-[#F2F7F3] to-[#E1ECF5] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[460px] bg-white border border-[#CBD8CE] rounded-2xl shadow-xl overflow-hidden">
        {/* Brand logo header */}
        <div className="px-6 pt-5 pb-3 text-center">
          {!logoError ? (
            <img
              src={BRAND_LOGO_URL}
              alt={`${shopName} — Bei Bora, Maisha Bora`}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-28 w-auto mx-auto object-contain"
            />
          ) : (
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2364A0] text-white flex items-center justify-center font-display text-2xl font-extrabold">
              DS
            </div>
          )}
        </div>

        {/* Framed header box matching reference layout */}
        <div className="mx-5 sm:mx-6 rounded-xl bg-[#F5F9FC] border border-[#D3E1EE] px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-lg font-extrabold text-[#112233] leading-snug">
                {mode === 'login' && 'Ingia kwenye akaunti'}
                {mode === 'register' && 'Fungua akaunti mpya'}
                {mode === 'reset' && 'Rekebisha neno la siri'}
              </h1>
              <p className="text-xs text-[#4C6272] mt-0.5 leading-relaxed">
                {mode === 'login' && 'Tumia jina la mtumiaji na neno la siri lako'}
                {mode === 'register' &&
                  (noAccountsYet
                    ? `Akaunti ya kwanza itakuwa Msimamizi wa ${shopName}.`
                    : `Jisajili ili kuanza kutumia ${shopName}.`)}
                {mode === 'reset' &&
                  (resetAccount
                    ? `Weka neno la siri jipya kwa akaunti ya ${resetAccount.name}.`
                    : 'Andika jina la mtumiaji ili kuweka neno la siri jipya.')}
              </p>
            </div>

            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => switchMode('register', true)}
                className="text-xs font-bold text-[#2364A0] hover:text-[#194A78] hover:underline whitespace-nowrap shrink-0 pt-0.5 cursor-pointer"
              >
                Jisajili
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login', true)}
                className="text-xs font-bold text-[#2364A0] hover:text-[#194A78] hover:underline whitespace-nowrap shrink-0 pt-0.5 cursor-pointer"
              >
                Ingia
              </button>
            )}
          </div>
        </div>

        {/* Form body */}
        <div className="px-5 sm:px-6 pt-5 pb-6">
          {error && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-xs font-medium"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-4 px-3.5 py-2.5 rounded-lg bg-[#E3F5E8] border border-[#B6E0C3] text-[#14532D] text-xs font-medium flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* LOGIN MODE */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              {noAccountsYet && !error && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#E3F5E8] border border-[#B6E0C3] text-[#14532D] text-xs leading-relaxed">
                  Karibu! Kama huna akaunti bado, bonyeza{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register', true)}
                    className="font-bold underline cursor-pointer"
                  >
                    Fungua akaunti
                  </button>{' '}
                  kuanza.
                </div>
              )}

              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-bold text-[#112233] mb-1.5"
                >
                  Jina la mtumiaji
                </label>
                <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0] focus-within:ring-2 focus-within:ring-[#2364A0]/15 transition-all">
                  <span className="w-11 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    id="login-username"
                    type="text"
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Andika jina la mtumiaji"
                    className="w-full px-3.5 py-2.5 text-sm text-[#112233] placeholder:text-[#7A8E9C] outline-none bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-[#112233] mb-1.5"
                >
                  Neno la siri
                </label>
                <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0] focus-within:ring-2 focus-within:ring-[#2364A0]/15 transition-all">
                  <span className="w-11 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Andika neno la siri"
                    className="w-full px-3.5 py-2.5 text-sm text-[#112233] placeholder:text-[#7A8E9C] outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="px-3 text-[#4C6272] hover:text-[#112233] cursor-pointer"
                    aria-label={showPassword ? 'Ficha neno la siri' : 'Onyesha neno la siri'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => switchMode('reset', true)}
                    className="text-xs font-semibold text-[#2364A0] hover:text-[#194A78] hover:underline cursor-pointer"
                  >
                    Umesahau neno la siri?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2364A0] hover:bg-[#194A78] disabled:opacity-60 text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                {submitting ? 'Inahakiki...' : 'Ingia'}
              </button>

              <p className="text-sm text-center text-[#112233] pt-2 border-t border-[#E6EEE8]">
                Huna akaunti?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register', true)}
                  className="font-bold text-[#2364A0] hover:text-[#194A78] hover:underline cursor-pointer"
                >
                  Fungua akaunti
                </button>
              </p>
            </form>
          )}

          {/* REGISTER MODE */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reg-fullname"
                  className="block text-xs font-bold text-[#112233] mb-1"
                >
                  Jina kamili *
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  autoFocus
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Mfano: Donatus Salvius"
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-username"
                  className="block text-xs font-bold text-[#112233] mb-1"
                >
                  Jina la mtumiaji (kwa kuingilia) *
                </label>
                <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0]">
                  <span className="w-10 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    id="reg-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="Mfano: salvius au juma"
                    className="w-full px-3 py-2 text-sm text-[#112233] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-bold text-[#112233] mb-1"
                  >
                    Neno la siri *
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Angalau herufi 4"
                      className="w-full px-3 pr-9 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="p-1 text-[#4C6272] hover:text-[#112233] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                      aria-label={showPassword ? 'Ficha neno la siri' : 'Onyesha neno la siri'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-bold text-[#112233] mb-1"
                  >
                    Thibitisha *
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Rudia neno la siri"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6EEE8] space-y-2.5">
                <p className="text-[11px] font-semibold text-[#4C6272]">
                  Usalama wa kurejesha neno la siri (Hiari)
                </p>
                <select
                  value={recoveryQuestion}
                  onChange={(e) => setRecoveryQuestion(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
                  aria-label="Swali la usalama"
                >
                  {RECOVERY_QUESTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={recoveryAnswer}
                  onChange={(e) => setRecoveryAnswer(e.target.value)}
                  placeholder="Jibu la swali la usalama (kwa kurekebisha neno la siri)"
                  className="w-full px-3 py-2 text-xs border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
                <input
                  type="text"
                  value={regHint}
                  onChange={(e) => setRegHint(e.target.value)}
                  placeholder="Kidokezo cha kukumbuka (hiari)"
                  className="w-full px-3 py-2 text-xs border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2364A0] hover:bg-[#194A78] disabled:opacity-60 text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                {submitting ? 'Inafungua akaunti...' : 'Fungua akaunti'}
              </button>

              <p className="text-xs text-center text-[#4C6272] pt-2 border-t border-[#E6EEE8]">
                Tayari una akaunti?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login', true)}
                  className="font-bold text-[#2364A0] hover:underline cursor-pointer"
                >
                  Ingia hapa
                </button>
              </p>
            </form>
          )}

          {/* PASSWORD RESET MODE */}
          {mode === 'reset' && (
            <div className="space-y-4">
              {!resetAccount ? (
                <form onSubmit={handleFindAccount} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reset-username"
                      className="block text-xs font-bold text-[#112233] mb-1.5"
                    >
                      Jina la mtumiaji la akaunti yako
                    </label>
                    <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0]">
                      <span className="w-11 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                        <User className="w-4 h-4" />
                      </span>
                      <input
                        id="reset-username"
                        type="text"
                        autoFocus
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Andika jina la mtumiaji"
                        className="w-full px-3.5 py-2.5 text-sm text-[#112233] outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg bg-[#2364A0] hover:bg-[#194A78] text-white font-display font-bold text-sm transition-colors cursor-pointer"
                  >
                    Tafuta akaunti
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  <div className="px-3.5 py-2.5 rounded-lg bg-[#E3F5E8] border border-[#B6E0C3] text-[#14532D] text-xs flex items-center gap-2">
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>
                      Akaunti imepatikana:{' '}
                      <strong className="font-bold">{resetAccount.name}</strong>
                      {resetAccount.username ? ` (${resetAccount.username})` : ''}
                    </span>
                  </div>

                  {resetAccount.hint && (
                    <div>
                      {!showResetHint ? (
                        <button
                          type="button"
                          onClick={() => setShowResetHint(true)}
                          className="text-xs font-semibold text-[#2364A0] hover:underline cursor-pointer"
                        >
                          Angalia kidokezo cha neno la siri
                        </button>
                      ) : (
                        <p className="text-xs text-[#4C6272] bg-[#F5F9F6] border border-[#D4E0D7] rounded-lg px-3 py-2">
                          Kidokezo:{' '}
                          <span className="font-semibold text-[#112233]">{resetAccount.hint}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {resetNeedsAnswer && (
                    <div>
                      <label
                        htmlFor="reset-answer"
                        className="block text-xs font-bold text-[#112233] mb-1"
                      >
                        {resetAccount.recoveryQuestion || 'Swali la usalama'} *
                      </label>
                      <input
                        id="reset-answer"
                        type="text"
                        required
                        value={resetAnswer}
                        onChange={(e) => setResetAnswer(e.target.value)}
                        placeholder="Andika jibu lako la usalama"
                        className="w-full px-3.5 py-2 text-sm border border-[#CBD8CE] rounded-lg focus:border-[#2364A0] outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-xs font-bold text-[#112233] mb-1"
                    >
                      Neno la siri jipya *
                    </label>
                    <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0]">
                      <span className="w-10 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                        <Lock className="w-4 h-4" />
                      </span>
                      <input
                        id="reset-new-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoFocus={!resetNeedsAnswer}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Angalau herufi au tarakimu 4"
                        className="w-full px-3 py-2 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="px-3 text-[#4C6272] hover:text-[#112233] cursor-pointer"
                        aria-label={showPassword ? 'Ficha neno la siri' : 'Onyesha neno la siri'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-xs font-bold text-[#112233] mb-1"
                    >
                      Thibitisha neno la siri jipya *
                    </label>
                    <div className="flex items-stretch border border-[#CBD8CE] rounded-lg overflow-hidden bg-white focus-within:border-[#2364A0]">
                      <span className="w-10 bg-[#F5F9F6] border-r border-[#DCE6DE] flex items-center justify-center text-[#194A78] shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <input
                        id="reset-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Rudia neno la siri jipya"
                        className="w-full px-3 py-2 text-sm outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 text-white font-display font-bold text-sm transition-colors cursor-pointer"
                  >
                    {submitting ? 'Inahifadhi...' : 'Hifadhi neno la siri jipya'}
                  </button>
                </form>
              )}

              <div className="pt-2 border-t border-[#E6EEE8] text-center">
                <button
                  type="button"
                  onClick={() => switchMode('login', true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#194A78] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Rudi kwenye kuingia</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
