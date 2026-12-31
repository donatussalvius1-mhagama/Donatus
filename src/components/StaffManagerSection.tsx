import { KeyRound, Plus, Trash2, UserCheck, UserX } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { UserAccount, UserPermissions, UserRole } from '../types/pos';
import {
  createUserAccount,
  deleteUserAccount,
  getAllAccounts,
  getDefaultPermissions,
  resetUserPassword,
  roleLabelSw,
  toggleUserActive,
  updateUserPermissions,
} from '../utils/auth';

interface StaffManagerSectionProps {
  currentUser: UserAccount;
  onUserListChanged: (updatedCurrentUser?: UserAccount) => void;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const PERMISSION_LABELS: { key: keyof UserPermissions; label: string }[] = [
  { key: 'canSell', label: 'Fanya Mauzo' },
  { key: 'canViewCredits', label: 'Wateja Waliokopa' },
  { key: 'canViewProducts', label: 'Ingiza / Hariri Bidhaa' },
  { key: 'canViewExpenses', label: 'Matumizi' },
  { key: 'canViewReports', label: 'Ripoti Zote' },
  { key: 'canVoidSales', label: 'Batilisha Mauzo' },
];

export function StaffManagerSection({
  currentUser,
  onUserListChanged,
  onNotify,
}: StaffManagerSectionProps) {
  const [accounts, setAccounts] = useState<UserAccount[]>(() => getAllAccounts());

  // Add new staff form
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hint, setHint] = useState('');
  const [permissions, setPermissions] = useState<UserPermissions>(() =>
    getDefaultPermissions('staff'),
  );
  const [creating, setCreating] = useState(false);

  // Inline password reset
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [resetHint, setResetHint] = useState('');

  // Inline permission editor
  const [permTargetId, setPermTargetId] = useState<string | null>(null);
  const [permDraft, setPermDraft] = useState<UserPermissions>(getDefaultPermissions('staff'));

  // Inline delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const refreshAccounts = () => {
    const next = getAllAccounts();
    setAccounts(next);
    const updatedSelf = next.find((u) => u.id === currentUser.id);
    onUserListChanged(updatedSelf);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Weka jina la mfanyakazi.', 'error');
      return;
    }
    if (password.length < 4) {
      onNotify('Nenosiri linapaswa kuwa na angalau herufi au tarakimu 4.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      onNotify('Manenosiri hayafanani.', 'error');
      return;
    }
    setCreating(true);
    try {
      await createUserAccount({
        name: name.trim(),
        username: username.trim() || undefined,
        password,
        role,
        hint,
        permissions: role === 'admin' ? getDefaultPermissions('admin') : permissions,
      });
      const createdName = name.trim();
      setName('');
      setUsername('');
      setRole('staff');
      setPassword('');
      setConfirmPassword('');
      setHint('');
      setPermissions(getDefaultPermissions('staff'));
      refreshAccounts();
      onNotify(`Akaunti ya "${createdName}" imeundwa na nenosiri lake limehifadhiwa.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Imeshindikana kuunda akaunti ya mfanyakazi.',
        'error',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTargetId) return;
    if (resetPwd.length < 4) {
      onNotify('Nenosiri jipya linapaswa kuwa na angalau herufi 4.', 'error');
      return;
    }
    const ok = await resetUserPassword(resetTargetId, resetPwd, resetHint);
    if (ok) {
      refreshAccounts();
      onNotify('Nenosiri limebadilishwa kwa mafanikio.', 'success');
      setResetTargetId(null);
      setResetPwd('');
      setResetHint('');
    } else {
      onNotify('Imeshindikana kubadilisha nenosiri.', 'error');
    }
  };

  const handleSavePermissions = (userId: string) => {
    const ok = updateUserPermissions(userId, permDraft);
    if (ok) {
      refreshAccounts();
      onNotify('Ruhusa za mfanyakazi zimesasishwa.', 'success');
      setPermTargetId(null);
    }
  };

  const handleToggleActive = (user: UserAccount) => {
    const ok = toggleUserActive(user.id, !user.active);
    if (!ok) {
      onNotify('Huwezi kusitisha msimamizi pekee aliyebaki hai.', 'error');
      return;
    }
    refreshAccounts();
    onNotify(
      user.active
        ? `Akaunti ya "${user.name}" imesitishwa.`
        : `Akaunti ya "${user.name}" imewashwa tena.`,
      'info',
    );
  };

  const handleDelete = (user: UserAccount) => {
    if (user.id === currentUser.id) {
      onNotify('Huwezi kufuta akaunti unayotumia sasa.', 'error');
      return;
    }
    const ok = deleteUserAccount(user.id);
    if (!ok) {
      onNotify('Huwezi kufuta msimamizi pekee aliyebaki.', 'error');
      return;
    }
    setConfirmDeleteId(null);
    refreshAccounts();
    onNotify(`Akaunti ya "${user.name}" imefutwa.`, 'info');
  };

  return (
    <div className="space-y-6">
      {/* Add New Staff Form */}
      <form
        onSubmit={handleCreate}
        className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#194A78]" />
          <h3 className="font-display text-sm font-bold text-[#112233]">
            Ongeza Mfanyakazi / Akaunti Mpya
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">
              Jina Kamili *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mfano: Juma Bakari"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">
              Jina la Mtumiaji (Kwa Kuingilia)
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Mfano: juma (hiari)"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">Cheo / Wadhifa</label>
            <select
              value={role}
              onChange={(e) => {
                const next = e.target.value as UserRole;
                setRole(next);
                setPermissions(getDefaultPermissions(next));
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
            >
              <option value="staff">Mfanyakazi (Mhudumu wa Mauzo)</option>
              <option value="admin">Msimamizi (Uwezo Wote)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">
              Nenosiri la Kuingia *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Angalau herufi/tarakimu 4"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">
              Thibitisha Nenosiri *
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Rudia nenosiri"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none focus:border-[#2364A0]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4C6272] mb-1">
              Kidokezo cha Nenosiri (Hiari)
            </label>
            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Mfano: Tarakimu 4 za mwisho za simu yake"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD8CE] rounded-lg outline-none"
            />
          </div>
        </div>

        {role === 'staff' && (
          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-[#4C6272]">Ruhusa za Mfanyakazi Huyu:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {PERMISSION_LABELS.map((item) => (
                <label
                  key={item.key}
                  className="inline-flex items-center gap-2 text-xs text-[#112233] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={permissions[item.key]}
                    onChange={(e) =>
                      setPermissions((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="accent-[#2364A0]"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2364A0] hover:bg-[#194A78] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {creating ? 'Inahifadhi...' : 'Ongeza Akaunti'}
          </button>
        </div>
      </form>

      {/* Accounts List */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-[#112233]">
          Akaunti Zilizopo ({accounts.length})
        </h3>

        <div className="divide-y divide-[#E3ECE5] border border-[#D4E0D7] rounded-xl overflow-hidden bg-white">
          {accounts.map((acc) => {
            const isSelf = acc.id === currentUser.id;
            const isResetting = resetTargetId === acc.id;
            const isEditingPerms = permTargetId === acc.id;
            const enabledLabels =
              acc.role === 'admin'
                ? 'Uwezo wote wa mfumo'
                : PERMISSION_LABELS.filter((p) => acc.permissions[p.key])
                    .map((p) => p.label)
                    .join(' · ') || 'Hakuna ruhusa';

            return (
              <div key={acc.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-[#112233]">{acc.name}</span>
                      {acc.username && (
                        <span className="text-xs text-[#4C6272]">(@{acc.username})</span>
                      )}
                      <span className="text-xs text-[#4C6272]">·</span>
                      <span className="text-xs font-semibold text-[#194A78]">
                        {roleLabelSw(acc.role)}
                      </span>
                      {isSelf && (
                        <>
                          <span className="text-xs text-[#4C6272]">·</span>
                          <span className="text-xs font-medium text-[#166534]">Wewe sasa</span>
                        </>
                      )}
                      {!acc.active && (
                        <>
                          <span className="text-xs text-[#4C6272]">·</span>
                          <span className="text-xs font-semibold text-[#B91C1C]">Imesitishwa</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#4C6272] mt-0.5">{enabledLabels}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetId(isResetting ? null : acc.id);
                        setResetPwd('');
                        setResetHint(acc.hint || '');
                        setPermTargetId(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#194A78] hover:bg-[#E8F1F9] rounded-md cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Nenosiri
                    </button>

                    {acc.role === 'staff' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPermTargetId(isEditingPerms ? null : acc.id);
                          setPermDraft({ ...acc.permissions });
                          setResetTargetId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-[#4C6272] hover:bg-[#EBF2EC] hover:text-[#112233] rounded-md cursor-pointer"
                      >
                        Ruhusa
                      </button>
                    )}

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleToggleActive(acc)}
                        title={acc.active ? 'Sitisha akaunti' : 'Washa akaunti'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          acc.active
                            ? 'text-[#B45309] hover:bg-[#FEF3C7]'
                            : 'text-[#166534] hover:bg-[#E6F4EA]'
                        }`}
                      >
                        {acc.active ? (
                          <>
                            <UserX className="w-3.5 h-3.5" /> Sitisha
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" /> Washa
                          </>
                        )}
                      </button>
                    )}

                    {!isSelf &&
                      (confirmDeleteId === acc.id ? (
                        <div className="inline-flex items-center gap-1.5 pl-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(acc)}
                            className="px-2 py-1 text-xs font-semibold text-white bg-[#B91C1C] rounded cursor-pointer"
                          >
                            Futa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-[#4C6272] cursor-pointer"
                          >
                            Ghairi
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(acc.id)}
                          title="Futa akaunti"
                          className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>

                {/* Inline password reset panel */}
                {isResetting && (
                  <form
                    onSubmit={handleResetPassword}
                    className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-lg p-3.5 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end"
                  >
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-[#4C6272] mb-1">
                        Nenosiri Jipya kwa {acc.name}
                      </label>
                      <input
                        type="password"
                        required
                        value={resetPwd}
                        onChange={(e) => setResetPwd(e.target.value)}
                        placeholder="Angalau herufi 4"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none focus:border-[#2364A0]"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-[#4C6272] mb-1">
                        Kidokezo (Hiari)
                      </label>
                      <input
                        type="text"
                        value={resetHint}
                        onChange={(e) => setResetHint(e.target.value)}
                        placeholder="Kidokezo cha kukumbuka"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#CBD8CE] rounded-md outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#194A78] rounded-md cursor-pointer whitespace-nowrap"
                      >
                        Hifadhi
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetTargetId(null)}
                        className="px-2 py-1.5 text-xs text-[#4C6272] cursor-pointer"
                      >
                        Ghairi
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline permissions editor */}
                {isEditingPerms && (
                  <div className="bg-[#F5F9F6] border border-[#D4E0D7] rounded-lg p-3.5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {PERMISSION_LABELS.map((item) => (
                        <label
                          key={item.key}
                          className="inline-flex items-center gap-2 text-xs text-[#112233] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={permDraft[item.key]}
                            onChange={(e) =>
                              setPermDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                            }
                            className="accent-[#2364A0]"
                          />
                          {item.label}
                        </label>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPermTargetId(null)}
                        className="px-3 py-1.5 text-xs text-[#4C6272] cursor-pointer"
                      >
                        Ghairi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSavePermissions(acc.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#166534] rounded-md cursor-pointer"
                      >
                        Hifadhi Ruhusa
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
