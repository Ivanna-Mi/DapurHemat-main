import { useState } from 'react';
import type { UserProfile } from '../types';
import { formatRupiah } from '../utils/formatters';

interface ProfilScreenProps {
  profile: UserProfile;
  authEmail?: string;
  onUpdateProfile: (next: UserProfile) => void;
  onRequestUpgrade: (feature?: string) => void;
  onClearHistory: () => void;
  onLogout: () => void;
}

const PREFERENCE_OPTIONS = [
  'Rumahan hemat',
  'Cepat < 20 menit',
  'Tinggi sayur',
  'Bekal kerja',
];

export function ProfilScreen({
  profile,
  authEmail,
  onUpdateProfile,
  onRequestUpgrade,
  onClearHistory,
  onLogout,
}: ProfilScreenProps) {
  const [newAllergy, setNewAllergy] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(profile.monthlyBudget));
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showEditNameModal, setShowEditNameModal] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [subtitleInput, setSubtitleInput] = useState(profile.subtitle);

  function togglePreference(pref: string) {
    const exists = profile.preferences.includes(pref);
    const nextPrefs = exists
      ? profile.preferences.filter((p) => p !== pref)
      : [...profile.preferences, pref];
    onUpdateProfile({ ...profile, preferences: nextPrefs });
  }

  function removeAllergy(allergy: string) {
    onUpdateProfile({
      ...profile,
      allergies: profile.allergies.filter((a) => a !== allergy),
    });
  }

  function addAllergy(e: React.FormEvent) {
    e.preventDefault();
    const clean = newAllergy.trim();
    if (!clean || profile.allergies.includes(clean)) return;
    onUpdateProfile({
      ...profile,
      allergies: [...profile.allergies, clean],
    });
    setNewAllergy('');
  }

  function changePortions(delta: number) {
    const next = Math.min(10, Math.max(1, profile.defaultPortions + delta));
    onUpdateProfile({ ...profile, defaultPortions: next });
  }

  function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    const clean = newMemberName.trim();
    if (!clean) return;
    if (profile.planTier !== 'plus' && profile.sharedKitchen.members.length >= 2) {
      onRequestUpgrade('Dapur Bersama hingga 5 Anggota');
      return;
    }
    onUpdateProfile({
      ...profile,
      sharedKitchen: {
        ...profile.sharedKitchen,
        members: [
          ...profile.sharedKitchen.members,
          { id: `m-${Date.now()}`, name: clean, role: 'Anggota' },
        ],
      },
    });
    setNewMemberName('');
  }

  function handleJoinKitchen(e: React.FormEvent) {
    e.preventDefault();
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) return;
    onUpdateProfile({
      ...profile,
      sharedKitchen: {
        ...profile.sharedKitchen,
        enabled: true,
        inviteCode: clean,
        kitchenName: `Dapur ${clean}`,
      },
    });
    setJoinCodeInput('');
  }

  function copyInviteCode() {
    navigator.clipboard?.writeText(profile.sharedKitchen.inviteCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  }

  return (
    <div className="flex flex-col gap-6 pb-2">
      {/* Profile Identity */}
      <section className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary text-on-primary font-headline font-bold text-xl shrink-0">
            {profile.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="font-headline font-semibold text-xl text-on-surface truncate">
              {profile.name}
            </h1>
            <p className="font-body text-xs text-on-surface-variant truncate">
              {authEmail ? `${authEmail} · ` : `${profile.subtitle} · `}
              {profile.planTier === 'plus' ? 'DapurHemat+' : 'Paket Gratis'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setNameInput(profile.name);
            setSubtitleInput(profile.subtitle);
            setShowEditNameModal(true);
          }}
          aria-label="Ubah profil"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-primary-container hover:text-primary cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            edit
          </span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Preferensi Masak + Dapur Bersama */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Group 1: Dapur Bersama (Shared Family Pantry) */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Dapur bersama
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-label text-[13px] font-semibold text-on-surface">
                    {profile.sharedKitchen.kitchenName}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Sinkronkan stok bahan &amp; daftar belanja keluarga atau kos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyInviteCode}
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {copiedCode ? 'check' : 'content_copy'}
                  </span>
                  <span>{copiedCode ? 'Disalin' : profile.sharedKitchen.inviteCode}</span>
                </button>
              </div>

              <div className="border-t border-outline-variant/40 pt-3 flex flex-col gap-2">
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  Anggota aktif (ketuk untuk ganti pengguna saat input stok)
                </span>
                <div className="flex flex-wrap gap-2">
                  {profile.sharedKitchen.members.map((member) => {
                    const isActive =
                      profile.sharedKitchen.activeMemberName === member.name;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            ...profile,
                            sharedKitchen: {
                              ...profile.sharedKitchen,
                              activeMemberName: member.name,
                            },
                          })
                        }
                        className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-primary-container'
                        }`}
                      >
                        <span>{member.name}</span>
                        <span className="opacity-75">· {member.role}</span>
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleAddMember} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Undang nama anggota baru..."
                    className="flex-1 min-h-10 px-3 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-10 px-4 rounded-full bg-surface-container border border-outline-variant text-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
                  >
                    Undang
                  </button>
                </form>

                <form onSubmit={handleJoinKitchen} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Atau gabung pakai kode dapur..."
                    className="flex-1 min-h-10 px-3 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-10 px-4 rounded-full bg-surface-container border border-outline-variant text-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
                  >
                    Gabung
                  </button>
                </form>
              </div>
            </div>
          </section>

          {/* Group 2: Preferensi Masak */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Preferensi masak
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="font-label text-[13px] font-medium text-on-surface">
                  Pilihan makanan
                </span>
                <div className="flex flex-wrap gap-2">
                  {PREFERENCE_OPTIONS.map((pref) => {
                    const active = profile.preferences.includes(pref);
                    return (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => togglePreference(pref)}
                        aria-pressed={active}
                        className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-primary-container/50'
                        }`}
                      >
                        {pref}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-outline-variant/40 pt-3 flex flex-col gap-2.5">
                <span className="font-label text-[13px] font-medium text-on-surface">
                  Alergi atau bahan dihindari
                </span>
                <div className="flex flex-wrap gap-2">
                  {profile.allergies.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1 min-h-9 pl-3 pr-2 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-[13px] font-medium"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => removeAllergy(item)}
                        aria-label={`Hapus ${item}`}
                        className="inline-flex items-center justify-center w-6 h-6 rounded-full hover:bg-primary/15 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </span>
                  ))}
                </div>

                <form onSubmit={addAllergy} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newAllergy}
                    onChange={(e) => setNewAllergy(e.target.value)}
                    placeholder="Tambah bahan dihindari..."
                    className="flex-1 min-h-10 px-3 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-10 px-4 rounded-full bg-surface-container border border-outline-variant text-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
                  >
                    Tambah
                  </button>
                </form>
              </div>

              <div className="border-t border-outline-variant/40 pt-3 flex items-center justify-between">
                <div>
                  <span className="font-label text-[13px] font-medium text-on-surface">
                    Jumlah porsi default
                  </span>
                  <p className="font-body text-xs text-on-surface-variant">
                    Untuk takaran resep
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => changePortions(-1)}
                    aria-label="Kurangi porsi"
                    className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label font-semibold hover:bg-primary-container cursor-pointer"
                  >
                    -
                  </button>
                  <span className="font-title font-semibold text-[15px] text-primary tabular-nums w-6 text-center">
                    {profile.defaultPortions}
                  </span>
                  <button
                    type="button"
                    onClick={() => changePortions(1)}
                    aria-label="Tambah porsi"
                    className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label font-semibold hover:bg-primary-container cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Paket DapurHemat+, Anggaran & Privasi */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Paket & Kuota Scan */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Paket &amp; kuota scan
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-label text-[13px] font-semibold text-on-surface">
                    {profile.planTier === 'plus' ? 'DapurHemat+ Aktif' : 'Paket Gratis'}
                  </p>
                  <p className="text-xs text-on-surface-variant tabular-nums mt-0.5">
                    {profile.planTier === 'plus'
                      ? 'Scan tanpa batas · Ekspor Excel · Menu 7 hari AI · Dapur Bersama'
                      : `${profile.scansUsedThisMonth} dari ${profile.freeScanLimit} scan struk terpakai bulan ini`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRequestUpgrade()}
                  className="min-h-10 px-4 rounded-full bg-oranye-tomat text-on-oranye-tomat font-label text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0"
                >
                  {profile.planTier === 'plus' ? 'Kelola' : 'Upgrade'}
                </button>
              </div>
            </div>
          </section>

          {/* Group 3: Anggaran & Notifikasi */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Anggaran &amp; notifikasi
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-label text-[13px] font-medium text-on-surface">
                    Anggaran belanja bulanan
                  </span>
                  <p className="font-numeric font-semibold text-base text-primary tabular-nums mt-1">
                    {formatRupiah(profile.monthlyBudget)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBudgetInput(String(profile.monthlyBudget));
                    setShowBudgetModal(true);
                  }}
                  className="min-h-10 px-4 rounded-full bg-surface-container-low border border-outline-variant text-primary font-label text-[13px] font-medium hover:bg-primary-container cursor-pointer"
                >
                  Ubah
                </button>
              </div>

              <label className="border-t border-outline-variant/40 pt-3 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="font-label text-[13px] font-medium text-on-surface">
                    Pengingat bahan hampir habis
                  </span>
                  <p className="font-body text-xs text-on-surface-variant">
                    Beri tahu sebelum bahan layu
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={profile.expiryReminder}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, expiryReminder: e.target.checked })
                  }
                  className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary cursor-pointer"
                />
              </label>
            </div>
          </section>

          {/* Group 4: Privasi & Data */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Privasi &amp; data
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="w-full flex items-center justify-between min-h-10 text-left hover:text-primary transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                    shield
                  </span>
                  <span className="font-body text-sm text-on-surface">
                    Kelola riwayat &amp; foto struk
                  </span>
                </div>
                <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                  chevron_right
                </span>
              </button>

              <div className="border-t border-outline-variant/40 pt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-2 min-h-10 text-error font-label text-[15px] font-semibold hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    logout
                  </span>
                  <span>Keluar dari akun</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>


      {/* Budget Modal */}
      {showBudgetModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="budget-modal-title" className="font-headline font-semibold text-lg text-primary">
                Ubah anggaran bulanan
              </h2>
              <button
                type="button"
                onClick={() => setShowBudgetModal(false)}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nextBudget = Math.max(50000, Math.round(Number(budgetInput) || 700000));
                onUpdateProfile({ ...profile, monthlyBudget: nextBudget });
                setShowBudgetModal(false);
              }}
              className="flex flex-col gap-4"
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface-variant">
                  Target anggaran per bulan (Rp)
                </span>
                <input
                  type="number"
                  min="50000"
                  step="50000"
                  required
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  className="min-h-11 px-4 rounded-xl bg-surface-container-low border border-outline-variant text-base font-numeric font-semibold text-primary tabular-nums focus:border-primary focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="w-full min-h-11 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Simpan anggaran
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Name Modal */}
      {showEditNameModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="profile-modal-title" className="font-headline font-semibold text-lg text-primary">
                Ubah profil
              </h2>
              <button
                type="button"
                onClick={() => setShowEditNameModal(false)}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateProfile({
                  ...profile,
                  name: nameInput.trim() || profile.name,
                  subtitle: subtitleInput.trim() || profile.subtitle,
                });
                setShowEditNameModal(false);
              }}
              className="flex flex-col gap-3.5"
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Nama</span>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Keterangan dapur</span>
                <input
                  type="text"
                  value={subtitleInput}
                  onChange={(e) => setSubtitleInput(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>
              <button
                type="submit"
                className="w-full min-h-11 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Simpan profil
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Privacy & Data Modal */}
      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="privacy-modal-title" className="font-headline font-semibold text-lg text-primary">
                Kelola riwayat &amp; data
              </h2>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              Foto struk tidak disimpan secara permanen di server—hanya daftar belanja dan stok bahan yang tersimpan di perangkatmu.
            </p>

            <button
              type="button"
              onClick={() => {
                onClearHistory();
                setShowPrivacyModal(false);
              }}
              className="w-full min-h-11 px-4 rounded-full bg-error-container text-on-error-container text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Reset data ke contoh awal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
