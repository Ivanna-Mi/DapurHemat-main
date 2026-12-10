import { useRef, useState } from 'react';
import { IMAGES } from '../data/initialData';
import { ImageWithFallback } from '../components/ImageWithFallback';
import {
  loginAsGuest,
  loginUser,
  registerUser,
  type AuthResponse,
} from '../services/api';

interface OnboardingScreenProps {
  userName: string;
  onAuthenticated: (auth: AuthResponse) => void;
}

interface IntroSlide {
  id: string;
  eyebrow: string;
  title: string;
  desc: string;
  icon: string;
  image?: string;
  points: string[];
}

const INTRO_SLIDES: IntroSlide[] = [
  {
    id: 'scan',
    eyebrow: '01. Scan Struk Otomatis',
    title: 'Foto struk belanja, langsung tercatat rapi',
    desc: 'Cukup foto struk pasar, minimarket, atau supermarket—daftar barang, harga, dan bahan makanan otomatis tersimpan ke pengeluaran dan isi dapur.',
    icon: 'document_scanner',
    image: IMAGES.onboardingKitchen,
    points: [
      'Baca struk otomatis dengan AI atau catat manual cepat',
      'Total belanja mingguan & bulanan terhitung otomatis',
    ],
  },
  {
    id: 'pantry',
    eyebrow: '02. Pantau Isi Dapur',
    title: 'Tidak ada lagi sayur layu atau bahan terbuang',
    desc: 'Kelompokkan isi kulkas menjadi Buah & Sayur, Daging & Telur, serta Bumbu & Pokok lengkap dengan pengingat sebelum kedaluwarsa.',
    icon: 'kitchen',
    image: IMAGES.tumisBayam,
    points: [
      'Filter cepat bahan berdasarkan jenis & status kesegaran',
      'Notifikasi bahan yang harus segera dimasak hari ini',
    ],
  },
  {
    id: 'recipes',
    eyebrow: '03. Resep Hemat & Menu 7 Hari',
    title: 'Masak enak dari bahan yang sudah ada di rumah',
    desc: 'Temukan resep sesuai isi kulkas dan batas budget harianmu, susun jadwal masak 7 hari, lalu pantau pengeluaran atau ekspor ke Excel.',
    icon: 'restaurant_menu',
    image: IMAGES.supSayur,
    points: [
      'Filter resep sesuai budget (≤ Rp15rb / ≤ Rp25rb) & bahan dapur',
      'Laporan pengeluaran bisa diunduh ke CSV & Excel 3 sheet',
    ],
  },
  {
    id: 'tiers',
    eyebrow: '04. Gratis Harian & DapurHemat+',
    title: 'Gratis digunakan setiap hari, upgrade kapan saja',
    desc: 'Mulai gratis untuk catat belanja, pantau stok dapur, dan akses resep rumahan. Aktifkan DapurHemat+ bila butuh fitur otomatisasi penuh.',
    icon: 'workspace_premium',
    image: IMAGES.telurDadar,
    points: [
      'Gratis: 15 scan/bln, catat manual, stok dapur, 12 resep & ekspor CSV',
      'DapurHemat+ (Rp19rb/bln): Scan tanpa batas, Excel (.xlsx), Menu AI & Dapur Bersama',
    ],
  },
];

export function OnboardingScreen({
  userName,
  onAuthenticated,
}: OnboardingScreenProps) {
  const [mobileStep, setMobileStep] = useState<'intro' | 'auth'>('intro');
  const [activeSlide, setActiveSlide] = useState(0);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const dragStartX = useRef<number | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function goToSlide(index: number) {
    const clamped = Math.max(0, Math.min(INTRO_SLIDES.length - 1, index));
    setActiveSlide(clamped);
    const container = sliderRef.current;
    if (container) {
      container.scrollTo({
        left: clamped * container.clientWidth,
        behavior: 'smooth',
      });
    }
  }

  function handleSliderScroll() {
    const container = sliderRef.current;
    if (!container || container.clientWidth === 0) return;
    const nextIdx = Math.round(container.scrollLeft / container.clientWidth);
    if (nextIdx !== activeSlide && nextIdx >= 0 && nextIdx < INTRO_SLIDES.length) {
      setActiveSlide(nextIdx);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragStartX.current = e.clientX;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0 && activeSlide < INTRO_SLIDES.length - 1) {
        goToSlide(activeSlide + 1);
      } else if (delta > 0 && activeSlide > 0) {
        goToSlide(activeSlide - 1);
      }
    }
  }

  async function handleSubmitAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result =
        authTab === 'register'
          ? await registerUser({ name, email, password })
          : await loginUser({ email, password });
      onAuthenticated(result);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuestEntry() {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await loginAsGuest(userName);
      onAuthenticated(result);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuka mode coba.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="w-full max-w-6xl mx-auto flex-1 flex flex-col justify-between px-5 lg:px-10 py-5 lg:py-8 gap-6">
        {/* Top Brand Bar */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary-container text-primary shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                skillet
              </span>
            </span>
            <span className="font-title font-bold text-lg text-primary whitespace-nowrap">
              DapurHemat
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mobileStep === 'auth' ? (
              <button
                type="button"
                onClick={() => setMobileStep('intro')}
                className="lg:hidden inline-flex items-center gap-1 min-h-10 px-3.5 rounded-full bg-surface-container border border-outline-variant text-xs font-label font-medium text-primary cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  swipe
                </span>
                <span>Slide info</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileStep('auth')}
                className="lg:hidden inline-flex items-center gap-1 min-h-10 px-4 rounded-full bg-primary text-on-primary text-xs font-label font-semibold cursor-pointer whitespace-nowrap"
              >
                <span>Masuk</span>
              </button>
            )}
          </div>
        </header>

        {/* Main 2-Column Layout: Left = Swipeable Slide Explanation, Right = Login / Register */}
        <main className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start py-2">
          {/* LEFT: Swipeable Penjelasan Aplikasi Carousel */}
          <section
            aria-label="Slide penjelasan aplikasi DapurHemat"
            className={`lg:col-span-7 flex flex-col gap-4 ${
              mobileStep === 'auth' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="font-label text-xs font-medium text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                  swipe
                </span>
                <span>Geser ke samping untuk melihat fitur</span>
              </p>
              <span className="font-label text-xs font-semibold text-primary tabular-nums">
                {activeSlide + 1} / {INTRO_SLIDES.length}
              </span>
            </div>

            {/* Swipeable Horizontal Snap Track */}
            <div
              ref={sliderRef}
              onScroll={handleSliderScroll}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth rounded-3xl border border-outline-variant/60 bg-surface-container shadow-sm select-none touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="region"
              aria-roledescription="carousel"
              aria-label="Penjelasan fitur DapurHemat"
            >
              {INTRO_SLIDES.map((slide) => (
                <article
                  key={slide.id}
                  className="w-full shrink-0 snap-center flex flex-col"
                >
                  <div className="relative">
                    <ImageWithFallback
                      src={slide.image}
                      alt={slide.title}
                      className="w-full h-56 sm:h-72 object-cover pointer-events-none"
                      fallbackIcon={slide.icon}
                      fallbackLabel={slide.title}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
                    <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-xs font-label font-semibold text-white">
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {slide.icon}
                      </span>
                      <span>{slide.eyebrow}</span>
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 flex flex-col gap-3">
                    <h1 className="font-headline font-bold text-xl sm:text-2xl leading-snug tracking-tight text-primary text-balance">
                      {slide.title}
                    </h1>
                    <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                      {slide.desc}
                    </p>
                    <ul className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant/40">
                      {slide.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-on-surface leading-relaxed"
                        >
                          <span
                            className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>

            {/* Slide Controls: Dots + Prev / Next */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2" role="tablist" aria-label="Pilih slide penjelasan">
                {INTRO_SLIDES.map((slide, idx) => {
                  const isCurrent = idx === activeSlide;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Slide ${idx + 1}: ${slide.eyebrow}`}
                      onClick={() => goToSlide(idx)}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        isCurrent
                          ? 'w-7 bg-primary'
                          : 'w-2.5 bg-outline-variant hover:bg-primary/50'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeSlide === 0}
                  onClick={() => goToSlide(activeSlide - 1)}
                  aria-label="Slide sebelumnya"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-primary hover:bg-primary-container disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
                <button
                  type="button"
                  disabled={activeSlide === INTRO_SLIDES.length - 1}
                  onClick={() => goToSlide(activeSlide + 1)}
                  aria-label="Slide berikutnya"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary hover:opacity-95 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>

            {/* Mobile CTA to proceed to Login/Register */}
            <div className="lg:hidden flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMobileStep('auth')}
                className="w-full inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold shadow-sm hover:opacity-95 cursor-pointer"
              >
                <span>Masuk atau Daftar Akun</span>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleGuestEntry}
                className="w-full min-h-11 px-4 rounded-full text-primary font-label text-xs font-semibold hover:bg-primary-container/50 cursor-pointer"
              >
                Coba langsung tanpa mendaftar (Mode Tamu)
              </button>
            </div>
          </section>

          {/* RIGHT: Login & Register Card */}
          <section
            aria-label="Masuk atau daftar akun"
            className={`lg:col-span-5 bg-surface-container rounded-3xl p-6 sm:p-7 border border-outline-variant/60 shadow-md flex flex-col gap-5 lg:sticky lg:top-8 ${
              mobileStep === 'intro' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex flex-col gap-1">
              <h2 className="font-headline font-bold text-xl text-primary">
                {authTab === 'login' ? 'Masuk ke DapurHemat' : 'Buat Akun Baru'}
              </h2>
              <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                {authTab === 'login'
                  ? 'Masuk untuk mengakses catatan belanja, stok dapur, dan resep pribadimu.'
                  : 'Daftar gratis dalam 10 detik agar data dapurmu tersimpan aman.'}
              </p>
            </div>

            {/* Segmented Tab Switch: Masuk / Daftar */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-high border border-outline-variant/60"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setErrorMsg(null);
                }}
                className={`min-h-10 rounded-full font-label text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  authTab === 'login'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'register'}
                onClick={() => {
                  setAuthTab('register');
                  setErrorMsg(null);
                }}
                className={`min-h-10 rounded-full font-label text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  authTab === 'register'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                Daftar Akun
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl bg-error-container border border-error/30 px-3.5 py-2.5 text-xs text-on-error-container flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmitAuth} className="flex flex-col gap-3.5">
              {authTab === 'register' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-medium text-on-surface">
                    Nama lengkap
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Rani Kusuma"
                    className="w-full min-h-11 px-4 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-xs font-medium text-on-surface">
                  Alamat email
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-11 px-4 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-xs font-medium text-on-surface">
                  Kata sandi
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={
                      authTab === 'register' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full min-h-11 pl-4 pr-11 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-1 inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Memproses...'
                    : authTab === 'login'
                      ? 'Masuk ke Aplikasi'
                      : 'Daftar & Mulai Hemat'}
                </span>
                {!submitting && (
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                    arrow_forward
                  </span>
                )}
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-outline-variant/60" />
              <span className="px-3 bg-surface-container text-[11px] text-on-surface-variant whitespace-nowrap">
                atau coba dulu
              </span>
              <div className="w-full border-t border-outline-variant/60" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGuestEntry}
              className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant text-primary font-label text-xs font-semibold hover:bg-primary-container transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                explore
              </span>
              <span>Masuk dengan Mode Tamu (Data Contoh)</span>
            </button>

            <p className="text-[11px] text-on-surface-variant text-center leading-relaxed">
              Kata sandi dienkripsi aman di server. Belum punya akun?{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthTab(authTab === 'login' ? 'register' : 'login');
                  setErrorMsg(null);
                }}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                {authTab === 'login' ? 'Daftar sekarang' : 'Masuk di sini'}
              </button>
            </p>
          </section>
        </main>

        <footer className="text-center lg:text-left text-xs text-on-surface-variant">
          DapurHemat · Pantau belanja, kelola dapur, masak lebih hemat.
        </footer>
      </div>
    </div>
  );
}
