import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, ShieldAlert } from 'lucide-react';
import { fetchAsanas } from '../lib/api';
import type { AsanaItem } from '../types/yoga';

export function AsanaLibrary() {
  const [asanas, setAsanas] = useState<AsanaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [doshaFilter, setDoshaFilter] = useState<'all' | 'vata' | 'pitta' | 'kapha'>('all');

  useEffect(() => {
    let active = true;
    fetchAsanas()
      .then((data) => {
        if (active) setAsanas(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load library');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return asanas.filter((a) => {
      if (doshaFilter === 'vata' && a.vata_effect !== -1) return false;
      if (doshaFilter === 'pitta' && a.pitta_effect !== -1) return false;
      if (doshaFilter === 'kapha' && a.kapha_effect !== -1) return false;
      if (!q) return true;
      return (
        a.sanskrit_name.toLowerCase().includes(q) ||
        a.english_name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [asanas, query, doshaFilter]);

  return (
    <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8DF] pb-5 dark:border-[#243B2D]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
            <BookOpen className="h-4 w-4" />
            <span>Curated Apothecary Reference</span>
          </div>
          <h2 className="mt-1 text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
            Asana &amp; Pranayama Knowledge Base ({asanas.length})
          </h2>
          <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
            Explore every posture, its Dosha pacifying effects, and clinical safety contraindications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-[#738579]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Sanskrit or English..."
              className="rounded-full border border-[#E2E8DF] bg-[#F7F9F5] py-2 pr-4 pl-9 text-xs text-[#1A261F] outline-none focus:border-[#2D5A3C] dark:border-[#283E30] dark:bg-[#0F1A14] dark:text-[#ECF2ED]"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ['all', 'All Practices'],
            ['vata', 'Pacifies Vata'],
            ['pitta', 'Pacifies Pitta'],
            ['kapha', 'Pacifies Kapha'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setDoshaFilter(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              doshaFilter === key
                ? 'bg-[#2D5A3C] text-white'
                : 'border border-[#E2E8DF] text-[#4F5F55] hover:border-[#2D5A3C] dark:border-[#283E30] dark:text-[#A4B7AA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <p className="mt-6 text-sm text-[#55665B] dark:text-[#A4B7AA]">Loading curated library...</p>
      )}
      {error && (
        <p className="mt-6 text-sm text-[#9E3323] dark:text-[#F09485]">{error}</p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((a) => (
          <div
            key={a.id}
            className="flex flex-col justify-between rounded-2xl border border-[#E2E8DF] bg-[#FBFDF9] p-4 dark:border-[#243B2D] dark:bg-[#101D16]"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-[#E8F0EA] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
                  {a.category.replace('_', ' ')}
                </span>
                <span className="text-[11px] capitalize text-[#687A6F] dark:text-[#8CA093]">
                  {a.difficulty} · {a.intensity}
                </span>
              </div>
              <h3 className="mt-2.5 text-xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                {a.sanskrit_name}
              </h3>
              <p className="text-xs font-medium text-[#55665B] dark:text-[#A4B7AA]">
                {a.english_name}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                {a.vata_effect === -1 && (
                  <span className="rounded-full bg-[#6B8E9B]/15 px-2 py-0.5 text-[#436470] dark:text-[#9AC3D2]">
                    Pacifies Vata
                  </span>
                )}
                {a.pitta_effect === -1 && (
                  <span className="rounded-full bg-[#C88A36]/15 px-2 py-0.5 text-[#9A651F] dark:text-[#E5B165]">
                    Pacifies Pitta
                  </span>
                )}
                {a.kapha_effect === -1 && (
                  <span className="rounded-full bg-[#556B2F]/15 px-2 py-0.5 text-[#465925] dark:text-[#B5CC8A]">
                    Pacifies Kapha
                  </span>
                )}
              </div>
            </div>

            {a.contraindications.length > 0 && (
              <div className="mt-4 flex items-start gap-1.5 border-t border-[#E2E8DF] pt-2.5 text-[11px] text-[#8E5B1A] dark:border-[#243B2D] dark:text-[#DFAC62]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Avoid with: {a.contraindications.join(', ').replaceAll('_', ' ')}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
