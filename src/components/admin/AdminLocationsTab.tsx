import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ObservationLocation } from '../../types/safety';
import {
  formatCoord,
  validateLocationDraft,
  type NewLocationDraft,
} from '../../utils/safetyLogic';

interface AdminLocationsTabProps {
  locations: ObservationLocation[];
  onCreateLocation: (draft: NewLocationDraft) => Promise<{ ok: boolean; error?: string }>;
  onUpdateLocation: (
    locationId: string,
    draft: NewLocationDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteLocation: (loc: ObservationLocation) => void;
}

const EMPTY_DRAFT: NewLocationDraft = {
  code: '',
  location: '',
  subLocation: '',
  unit: 'Unit 6',
  stage: 'Stage II',
  leadSupervisor: '',
  referenceLat: '25.3988',
  referenceLng: '86.0219',
};

export function AdminLocationsTab({
  locations,
  onCreateLocation,
  onUpdateLocation,
  onDeleteLocation,
}: AdminLocationsTabProps) {
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewLocationDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const uniqueUnits = useMemo(
    () => Array.from(new Set(locations.map((l) => l.unit))).sort(),
    [locations]
  );
  const uniqueStages = useMemo(
    () => Array.from(new Set(locations.map((l) => l.stage))).sort(),
    [locations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((loc) => {
      if (unitFilter !== 'ALL' && loc.unit !== unitFilter) return false;
      if (stageFilter !== 'ALL' && loc.stage !== stageFilter) return false;
      if (q) {
        const hay = `${loc.code} ${loc.location} ${loc.subLocation} ${loc.unit} ${loc.stage} ${loc.leadSupervisor}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locations, search, unitFilter, stageFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (loc: ObservationLocation) => {
    setEditingId(loc.id);
    setDraft({
      code: loc.code,
      location: loc.location,
      subLocation: loc.subLocation,
      unit: loc.unit,
      stage: loc.stage,
      leadSupervisor: loc.leadSupervisor,
      referenceLat: String(loc.referenceLat),
      referenceLng: String(loc.referenceLng),
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateLocationDraft(draft);
    if (!check.ok) {
      setError(check.error ?? 'Check all location fields.');
      return;
    }

    setSaving(true);
    const res = editingId
      ? await onUpdateLocation(editingId, draft)
      : await onCreateLocation(draft);
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Unable to save observation location.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
            Plant Observation Locations
          </h2>
          <p className="text-xs sm:text-sm text-[#526071] mt-0.5">
            Configure NTPC Barauni observation hierarchy by Location, Sub location, Unit, and Stage.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4 text-[#FFC107]" aria-hidden="true" />
          <span>Add Observation Location</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-[#DDE5F0] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#526071] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search locations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search location, sub location, code..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by Unit"
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm font-medium focus:border-[#0B4DA2] focus:outline-none"
        >
          <option value="ALL">All Units ({uniqueUnits.length})</option>
          {uniqueUnits.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm font-medium focus:border-[#0B4DA2] focus:outline-none"
        >
          <option value="ALL">All Stages ({uniqueStages.length})</option>
          {uniqueStages.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Locations List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#DDE5F0] p-8 text-center space-y-3">
          <MapPin className="w-9 h-9 text-[#0B4DA2] mx-auto" aria-hidden="true" />
          <p className="font-display text-base font-bold text-[#182230]">
            {locations.length === 0
              ? 'No Observation Locations Configured Yet'
              : 'No Locations Match Your Filter'}
          </p>
          <p className="text-xs sm:text-sm text-[#526071] max-w-md mx-auto">
            Add plant observation entries with Location, Sub location, Unit, and Stage so
            members can select their allotted zone during signup and field reporting.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add First Location</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((loc) => (
            <article
              key={loc.id}
              className="rounded-2xl bg-white border border-[#DDE5F0] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-bold text-[#0B4DA2] bg-[#EBF3FF] px-2.5 py-0.5 rounded-md">
                      {loc.code}
                    </span>
                    <h3 className="font-display text-base font-extrabold text-[#182230] mt-1.5">
                      {loc.location}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-[#526071]">
                      Sub Location: <span className="text-[#182230]">{loc.subLocation}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(loc)}
                      aria-label={`Edit location ${loc.location} ${loc.subLocation}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#0B4DA2] hover:bg-[#EBF3FF] transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLocation(loc)}
                      aria-label={`Delete location ${loc.location} ${loc.subLocation}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#E52E2E] hover:bg-[#FDEEEE] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F4F7FB] border border-[#E6EDF7] p-3 text-xs">
                  <div>
                    <dt className="text-[#526071] flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-[#0B4DA2]" aria-hidden="true" />
                      Unit
                    </dt>
                    <dd className="font-bold text-[#182230] mt-0.5">{loc.unit}</dd>
                  </div>
                  <div>
                    <dt className="text-[#526071]">Stage</dt>
                    <dd className="font-bold text-[#182230] mt-0.5">{loc.stage}</dd>
                  </div>
                  <div>
                    <dt className="text-[#526071]">Lead Supervisor</dt>
                    <dd className="font-semibold text-[#182230] mt-0.5 truncate">
                      {loc.leadSupervisor}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#526071]">Reference GPS</dt>
                    <dd className="font-mono text-[11px] text-[#182230] mt-0.5 tabular-nums">
                      {formatCoord(loc.referenceLat, 'lat')},{' '}
                      {formatCoord(loc.referenceLng, 'lng')}
                    </dd>
                  </div>
                </dl>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="location-modal-title" className="font-display text-base font-bold">
                {editingId ? 'Edit Observation Location' : 'Add Observation Location'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close location form"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="loc-location" className="block text-xs font-bold text-[#182230]">
                    Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-location"
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
                    placeholder="e.g. Boiler Area"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-sub" className="block text-xs font-bold text-[#182230]">
                    Sub Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-sub"
                    type="text"
                    value={draft.subLocation}
                    onChange={(e) => setDraft((d) => ({ ...d, subLocation: e.target.value }))}
                    placeholder="e.g. Coal Mill Bay 2"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-unit" className="block text-xs font-bold text-[#182230]">
                    Unit <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-unit"
                    type="text"
                    value={draft.unit}
                    onChange={(e) => setDraft((d) => ({ ...d, unit: e.target.value }))}
                    placeholder="e.g. Unit 6, Unit 7, Common"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-stage" className="block text-xs font-bold text-[#182230]">
                    Stage <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-stage"
                    type="text"
                    value={draft.stage}
                    onChange={(e) => setDraft((d) => ({ ...d, stage: e.target.value }))}
                    placeholder="e.g. Stage I, Stage II"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-code" className="block text-xs font-bold text-[#182230]">
                    Location Code <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-code"
                    type="text"
                    value={draft.code}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. BLR-U6-S2"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] font-mono text-sm uppercase focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-sup" className="block text-xs font-bold text-[#182230]">
                    Lead HSE Supervisor <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="loc-sup"
                    type="text"
                    value={draft.leadSupervisor}
                    onChange={(e) => setDraft((d) => ({ ...d, leadSupervisor: e.target.value }))}
                    placeholder="e.g. Rakesh Kumar"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-lat" className="block text-xs font-bold text-[#182230]">
                    Reference Latitude
                  </label>
                  <input
                    id="loc-lat"
                    type="number"
                    step="any"
                    value={draft.referenceLat}
                    onChange={(e) => setDraft((d) => ({ ...d, referenceLat: e.target.value }))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="loc-lng" className="block text-xs font-bold text-[#182230]">
                    Reference Longitude
                  </label>
                  <input
                    id="loc-lng"
                    type="number"
                    step="any"
                    value={draft.referenceLng}
                    onChange={(e) => setDraft((d) => ({ ...d, referenceLng: e.target.value }))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDEEEE] border border-[#F8D0D0] px-3.5 py-2.5 text-xs font-semibold text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#182230]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Location'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
