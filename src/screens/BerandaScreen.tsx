import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PantryItem, Recipe, ScreenId, Transaction, UserProfile } from '../types';
import { computeRecipeMatch, formatRupiah, getUrgencyBadgeText } from '../utils/formatters';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface BerandaScreenProps {
  profile: UserProfile;
  pantry: PantryItem[];
  recipes: Recipe[];
  transactions: Transaction[];
  onNavigate: (screen: ScreenId) => void;
  onSelectRecipe: (recipeId: string) => void;
}

interface WeeklyChartDatum {
  week: string;
  label: string;
  total: number;
  txCount: number;
}

type ChartMode = 'bar' | 'area';

function WeeklyTooltip({
  active,
  payload,
  weeklyTarget,
}: {
  active?: boolean;
  payload?: Array<{ payload: WeeklyChartDatum }>;
  weeklyTarget: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const overTarget = item.total > weeklyTarget;

  return (
    <div className="rounded-2xl bg-surface-container px-3.5 py-2.5 border border-outline-variant shadow-md">
      <p className="font-label text-xs font-semibold text-on-surface">
        {item.label}
      </p>
      <p className="font-numeric font-bold text-sm text-primary tabular-nums mt-0.5">
        {formatRupiah(item.total)}
      </p>
      <p className="font-body text-[11px] text-on-surface-variant tabular-nums mt-0.5">
        {item.txCount} transaksi · {overTarget ? 'Di atas target mingguan' : 'Dalam batas target'}
      </p>
    </div>
  );
}

export function BerandaScreen({
  profile,
  pantry,
  recipes,
  transactions,
  onNavigate,
  onSelectRecipe,
}: BerandaScreenProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('bar');

  const firstName = profile.name.split(' ')[0] || 'Rani';
  const monthlySpent = transactions.reduce((sum, tx) => sum + tx.total, 0);
  const budget = Math.max(profile.monthlyBudget, 1);
  const percentage = Math.min(100, Math.round((monthlySpent / budget) * 100));
  const remaining = budget - monthlySpent;

  const weeklyTarget = Math.round(budget / 4);
  const weeklyData: WeeklyChartDatum[] = [1, 2, 3, 4].map((w) => {
    const weekTxs = transactions.filter((tx) => tx.weekBucket === w);
    const total = weekTxs.reduce((sum, tx) => sum + tx.total, 0);
    return {
      week: `Mg ${w}`,
      label: `Minggu ${w}`,
      total,
      txCount: weekTxs.length,
    };
  });

  const highestWeekTotal = Math.max(...weeklyData.map((d) => d.total), 0);
  const averageWeeklySpent = Math.round(
    weeklyData.reduce((sum, d) => sum + d.total, 0) / 4
  );
  const week3Total = weeklyData[2]?.total ?? 0;
  const week4Total = weeklyData[3]?.total ?? 0;
  const weekDelta = week4Total - week3Total;

  const soonItems = pantry
    .filter((item) => item.status === 'soon')
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99))
    .slice(0, 3);

  const featuredRecipe =
    recipes.find((r) => computeRecipeMatch(r, pantry).usesSoonItem) ?? recipes[0];
  const featuredMatch = featuredRecipe
    ? computeRecipeMatch(featuredRecipe, pantry)
    : null;

  return (
    <div className="flex flex-col gap-6 pb-2">
      {/* Greeting & Prominent Quick Recipe Discovery */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline font-bold text-2xl lg:text-3xl text-primary tracking-tight">
            Halo, {firstName}
          </h1>
          <p className="font-body text-sm lg:text-base text-on-surface-variant">
            Dapurmu hari ini siap dimasak dengan hemat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('resep')}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded-full bg-oranye-tomat text-on-oranye-tomat font-label text-[15px] font-semibold shadow-sm transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
            restaurant_menu
          </span>
          <span>Cari resep &amp; menu</span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column on desktop (below featured recipe on mobile? Keep recipe immediately visible!) */}
        <div className="lg:col-span-7 order-2 lg:order-1 flex flex-col gap-6">
          {/* Section: Dapurmu hari ini (Budget summary) */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-semibold text-lg text-on-surface">
                Dapurmu hari ini
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('riwayat')}
                className="inline-flex items-center gap-1 min-h-11 px-2 text-primary font-label text-[13px] font-medium hover:underline cursor-pointer"
              >
                <span>Detail</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>

            <article className="bg-surface-container rounded-[20px] p-5 border border-outline-variant/60 shadow-sm flex flex-col gap-3.5">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-body text-xs text-on-surface-variant">
                    Pengeluaran bulan ini
                  </p>
                  <p className="font-numeric font-bold text-2xl text-primary tabular-nums mt-1">
                    {formatRupiah(monthlySpent)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium tabular-nums shrink-0">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {remaining >= 0 ? 'trending_down' : 'warning'}
                  </span>
                  <span>{percentage}% terpakai</span>
                </span>
              </header>

              <div className="flex flex-col gap-1.5">
                <div
                  className="w-full h-3 rounded-full bg-surface-container-high overflow-hidden"
                  role="progressbar"
                  aria-valuenow={percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Anggaran terpakai ${formatRupiah(monthlySpent)} dari ${formatRupiah(budget)}`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      remaining >= 0 ? 'bg-hijau-sage' : 'bg-oranye-tomat'
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-body text-on-surface-variant tabular-nums">
                    {formatRupiah(monthlySpent)} dari anggaran {formatRupiah(budget)}
                  </span>
                  <span
                    className={`font-label font-medium tabular-nums ${
                      remaining >= 0 ? 'text-primary' : 'text-error'
                    }`}
                  >
                    {remaining >= 0
                      ? `Sisa ${formatRupiah(remaining)}`
                      : `Lebih ${formatRupiah(Math.abs(remaining))}`}
                  </span>
                </div>
              </div>
            </article>
          </section>

          {/* Section: Tren Pengeluaran Mingguan (Recharts) */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline font-semibold text-lg text-on-surface">
                  Tren pengeluaran mingguan
                </h2>
                <p className="font-body text-xs text-on-surface-variant tabular-nums">
                  Rata-rata {formatRupiah(averageWeeklySpent)}/minggu · Target {formatRupiah(weeklyTarget)}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-high border border-outline-variant/60 shrink-0">
                <button
                  type="button"
                  onClick={() => setChartMode('bar')}
                  aria-pressed={chartMode === 'bar'}
                  className={`px-3 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    chartMode === 'bar'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  Batang
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  aria-pressed={chartMode === 'area'}
                  className={`px-3 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    chartMode === 'area'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  Garis tren
                </button>
              </div>
            </div>

            <article className="bg-surface-container rounded-[20px] p-5 border border-outline-variant/60 shadow-sm flex flex-col gap-3">
              <div className="w-full h-48" aria-label="Grafik tren pengeluaran belanja mingguan">
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === 'bar' ? (
                    <BarChart
                      data={weeklyData}
                      margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DFD3" />
                      <XAxis
                        dataKey="week"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#5F645B', fontSize: 12 }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={52}
                        tick={{ fill: '#5F645B', fontSize: 11 }}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `${Math.round(val / 1000)}rb` : `${val}`
                        }
                      />
                      <Tooltip
                        cursor={{ fill: '#EDE8DC', opacity: 0.5 }}
                        content={<WeeklyTooltip weeklyTarget={weeklyTarget} />}
                      />
                      <ReferenceLine
                        y={weeklyTarget}
                        stroke="#D65A31"
                        strokeDasharray="4 4"
                        label={{
                          value: 'Target',
                          position: 'insideTopRight',
                          fill: '#D65A31',
                          fontSize: 11,
                        }}
                      />
                      <Bar dataKey="total" radius={[10, 10, 4, 4]} maxBarSize={44}>
                        {weeklyData.map((entry) => {
                          const isPeakOrOver =
                            entry.total > weeklyTarget ||
                            (entry.total > 0 && entry.total === highestWeekTotal);
                          return (
                            <Cell
                              key={entry.week}
                              fill={isPeakOrOver ? '#D65A31' : '#4F7942'}
                            />
                          );
                        })}
                      </Bar>
                    </BarChart>
                  ) : (
                    <AreaChart
                      data={weeklyData}
                      margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="weeklySpendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4F7942" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#4F7942" stopOpacity={0.04} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DFD3" />
                      <XAxis
                        dataKey="week"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: '#5F645B', fontSize: 12 }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={52}
                        tick={{ fill: '#5F645B', fontSize: 11 }}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `${Math.round(val / 1000)}rb` : `${val}`
                        }
                      />
                      <Tooltip content={<WeeklyTooltip weeklyTarget={weeklyTarget} />} />
                      <ReferenceLine
                        y={weeklyTarget}
                        stroke="#D65A31"
                        strokeDasharray="4 4"
                        label={{
                          value: 'Target',
                          position: 'insideTopRight',
                          fill: '#D65A31',
                          fontSize: 11,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        stroke="#4F7942"
                        strokeWidth={2.5}
                        fill="url(#weeklySpendFill)"
                        activeDot={{ r: 5, fill: '#D65A31', stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/40 text-xs">
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <span
                    className={`material-symbols-outlined text-[16px] ${
                      weekDelta <= 0 ? 'text-primary' : 'text-oranye-tomat'
                    }`}
                    aria-hidden="true"
                  >
                    {weekDelta <= 0 ? 'trending_down' : 'trending_up'}
                  </span>
                  <span className="tabular-nums">
                    {weekDelta <= 0
                      ? `Minggu 4 turun ${formatRupiah(Math.abs(weekDelta))} dibanding Minggu 3`
                      : `Minggu 4 naik ${formatRupiah(weekDelta)} dibanding Minggu 3`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('riwayat')}
                  className="font-label font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
                >
                  Lihat riwayat struk
                </button>
              </footer>
            </article>
          </section>

          {/* Section: Segera digunakan */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-semibold text-lg text-on-surface">
                Segera digunakan
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('dapur')}
                className="inline-flex items-center gap-1 min-h-11 px-2 text-primary font-label text-[13px] font-medium hover:underline cursor-pointer"
              >
                <span>Lihat dapur</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            </div>

            {soonItems.length === 0 ? (
              <div className="bg-surface-container rounded-[20px] p-5 border border-outline-variant/60 text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-[28px] text-hijau-sage" aria-hidden="true">
                  check_circle
                </span>
                <p className="text-sm font-medium text-on-surface">
                  Semua bahan di dapur masih segar!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {soonItems.map((item) => {
                  const isToday = item.daysLeft === 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate('dapur')}
                      className="w-full text-left bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex items-center justify-between gap-3 transition-colors hover:bg-surface-container-low cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl shrink-0 ${
                            isToday
                              ? 'bg-warning/40 text-on-warning'
                              : 'bg-secondary-container text-on-secondary-container'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            {item.icon}
                          </span>
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-title font-semibold text-[15px] text-on-surface truncate">
                            {item.name}
                          </h3>
                          <p className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                            {item.quantity} {item.unit} · {item.estimateText}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium shrink-0 ${
                          isToday
                            ? 'bg-warning text-on-warning'
                            : 'bg-primary-container text-on-primary-container'
                        }`}
                      >
                        {isToday && (
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            schedule
                          </span>
                        )}
                        <span>{getUrgencyBadgeText(item)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right column on desktop / First on mobile: Masak apa hari ini? */}
        <section className="lg:col-span-5 order-1 lg:order-2 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Masak apa hari ini?
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('resep')}
              className="inline-flex items-center gap-1 min-h-11 px-2 text-primary font-label text-[13px] font-medium hover:underline cursor-pointer"
            >
              <span>Semua resep</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          {featuredRecipe && featuredMatch && (
            <article className="bg-surface-container rounded-[20px] overflow-hidden border border-outline-variant/60 shadow-sm flex flex-col">
              <ImageWithFallback
                src={featuredRecipe.imageUrl}
                alt={`${featuredRecipe.title} hangat siap santap`}
                className="w-full h-48 lg:h-52 object-cover"
                fallbackIcon="skillet"
                fallbackLabel={featuredRecipe.title}
              />
              <div className="p-4 flex flex-col gap-3">
                <header className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-title font-semibold text-base text-on-surface">
                      {featuredRecipe.title}
                    </h3>
                    <p className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
                      {featuredRecipe.durationMinutes} menit · {featuredRecipe.difficulty}
                      {featuredRecipe.estimatedCost
                        ? ` · Est. ${formatRupiah(featuredRecipe.estimatedCost)}`
                        : ''}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium tabular-nums shrink-0">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check_circle
                    </span>
                    <span>
                      {featuredMatch.availableCount}/{featuredMatch.totalCount} bahan
                    </span>
                  </span>
                </header>
                <footer className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/40">
                  <span className="font-body text-xs text-on-surface-variant">
                    {featuredRecipe.tipNote}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectRecipe(featuredRecipe.id)}
                    className="inline-flex items-center justify-center min-h-11 px-4 rounded-full bg-oranye-tomat text-on-oranye-tomat font-label text-[13px] font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Lihat resep
                  </button>
                </footer>
              </div>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
