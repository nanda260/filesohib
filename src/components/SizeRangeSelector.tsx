import { SIZE_PRESETS } from '../types/tools';

export interface TargetSizeState {
  presetId: string; // preset id or 'custom'
  minKB: number;
  maxKB: number;
  unit: 'KB' | 'MB';
}

interface SizeRangeSelectorProps {
  value: TargetSizeState;
  onChange: (next: TargetSizeState) => void;
}

export function SizeRangeSelector({ value, onChange }: SizeRangeSelectorProps) {
  const selectPreset = (presetId: string) => {
    const found = SIZE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    onChange({
      presetId: found.id,
      minKB: found.minKB,
      maxKB: found.maxKB,
      unit: 'KB',
    });
  };

  const displayMin = value.unit === 'MB' ? Number((value.minKB / 1024).toFixed(2)) : value.minKB;
  const displayMax = value.unit === 'MB' ? Number((value.maxKB / 1024).toFixed(2)) : value.maxKB;

  const handleCustomChange = (field: 'min' | 'max', raw: string) => {
    const num = Math.max(0, Number(raw) || 0);
    const asKB = value.unit === 'MB' ? Math.round(num * 1024) : Math.round(num);
    onChange({
      ...value,
      presetId: 'custom',
      minKB: field === 'min' ? asKB : value.minKB,
      maxKB: field === 'max' ? Math.max(10, asKB) : value.maxKB,
    });
  };

  const handleUnitToggle = (unit: 'KB' | 'MB') => {
    onChange({ ...value, unit, presetId: 'custom' });
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Preset Cepat Populer
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {SIZE_PRESETS.map((preset) => {
            const active = value.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectPreset(preset.id)}
                className={`flex min-h-[60px] flex-col items-start justify-center rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                  active
                    ? 'border-[#2B82F6] bg-[#2B82F6] text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-900 shadow-2xs hover:border-[#2B82F6] hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-blue-400'
                }`}
              >
                <span className="text-sm font-bold">{preset.label}</span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {preset.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Range */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Rentang Ukuran Custom
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sistem otomatis mencari kualitas terbaik agar hasil masuk rentang ini.
            </p>
          </div>
          <div className="inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800">
            {(['KB', 'MB'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => handleUnitToggle(unit)}
                className={`min-h-[40px] rounded-full px-3.5 text-xs font-semibold transition-colors sm:min-h-[34px] ${
                  value.unit === unit
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {unit}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Batas Minimum ({value.unit})
            </span>
            <input
              type="number"
              min={0}
              step={value.unit === 'MB' ? 0.1 : 10}
              value={displayMin}
              onChange={(e) => handleCustomChange('min', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#2B82F6] focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Batas Maksimum ({value.unit})
            </span>
            <input
              type="number"
              min={value.unit === 'MB' ? 0.05 : 20}
              step={value.unit === 'MB' ? 0.1 : 10}
              value={displayMax}
              onChange={(e) => handleCustomChange('max', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#2B82F6] focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
