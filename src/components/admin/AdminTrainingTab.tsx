import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALLOWED_TRAINING_MIME_TYPES,
  TRAINING_MODULE_CATEGORIES,
  type ObservationLocation,
  type TrainingModule,
  type TrainingModuleCategory,
  type TrainingModuleDraft,
} from '../../types/safety';
import {
  MAX_TRAINING_FILE_DATA_URL_CHARS,
  validateTrainingModuleDraft,
} from '../../utils/safetyLogic';

interface AdminTrainingTabProps {
  trainingModules: TrainingModule[];
  locations: ObservationLocation[];
  onCreateModule: (draft: TrainingModuleDraft) => Promise<{ ok: boolean; error?: string }>;
  onUpdateModule: (
    moduleId: string,
    draft: TrainingModuleDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteModule: (mod: TrainingModule) => void;
}

const EMPTY_DRAFT: TrainingModuleDraft = {
  title: '',
  category: 'Safety Induction',
  summary: '',
  content: '',
  targetLocation: 'All Plant Locations',
  targetUnit: 'All Units',
  targetStage: 'All Stages',
  durationMinutes: '20',
  resourceUrl: '',
  fileName: undefined,
  fileMimeType: undefined,
  fileDataUrl: undefined,
};

export function AdminTrainingTab({
  trainingModules,
  locations,
  onCreateModule,
  onUpdateModule,
  onDeleteModule,
}: AdminTrainingTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TrainingModuleDraft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewModule, setPreviewModule] = useState<TrainingModule | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const locationSuggestions = Array.from(
    new Set(['All Plant Locations', ...locations.map((l) => l.location)])
  );
  const unitSuggestions = Array.from(
    new Set(['All Units', 'Unit 6', 'Unit 7', 'Common', ...locations.map((l) => l.unit)])
  );
  const stageSuggestions = Array.from(
    new Set(['All Stages', 'Stage I', 'Stage II', ...locations.map((l) => l.stage)])
  );

  const openCreateModal = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (mod: TrainingModule) => {
    setEditingId(mod.id);
    setDraft({
      title: mod.title,
      category: mod.category,
      summary: mod.summary,
      content: mod.content,
      targetLocation: mod.targetLocation,
      targetUnit: mod.targetUnit,
      targetStage: mod.targetStage,
      durationMinutes: String(mod.durationMinutes),
      resourceUrl: mod.resourceUrl ?? '',
      fileName: mod.fileName,
      fileMimeType: mod.fileMimeType,
      fileDataUrl: mod.fileDataUrl,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleFileSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (
      !ALLOWED_TRAINING_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_TRAINING_MIME_TYPES)[number]
      )
    ) {
      setError('Supported formats: PDF, PNG, JPEG, WebP, TXT, or CSV.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (reader.result.length > MAX_TRAINING_FILE_DATA_URL_CHARS) {
        setError(
          `File "${file.name}" exceeds the direct storage limit (~320 KB). Please compress it or paste a Google Drive / YouTube link in External Training Link.`
        );
        return;
      }
      setDraft((d) => ({
        ...d,
        fileName: file.name,
        fileMimeType: file.type,
        fileDataUrl: reader.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateTrainingModuleDraft(draft);
    if (!check.ok) {
      setError(check.error ?? 'Check all training module fields.');
      return;
    }

    setSaving(true);
    const res = editingId
      ? await onUpdateModule(editingId, draft)
      : await onCreateModule(draft);
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Unable to publish safety training module.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
            Safety Training Modules
          </h2>
          <p className="text-xs sm:text-sm text-[#526071] mt-0.5">
            Upload safety induction manuals, PDFs, visual posters, or video training links for
            all field members in Safety Library.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors shrink-0"
        >
          <Upload className="w-4 h-4 text-[#FFC107]" aria-hidden="true" />
          <span>Upload Training Module</span>
        </button>
      </div>

      {trainingModules.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#DDE5F0] p-8 text-center space-y-3">
          <GraduationCap className="w-10 h-10 text-[#0B4DA2] mx-auto" aria-hidden="true" />
          <p className="font-display text-base font-bold text-[#182230]">
            No Safety Training Modules Uploaded Yet
          </p>
          <p className="text-xs sm:text-sm text-[#526071] max-w-md mx-auto">
            Publish your first safety training module with structured notes, PDF/image handout,
            or external training link. Members can access it immediately in Safety Library.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Upload First Module</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {trainingModules.map((mod) => (
            <article
              key={mod.id}
              className="rounded-2xl bg-white border border-[#DDE5F0] p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-[#0B4DA2] bg-[#EBF3FF] px-2.5 py-0.5 rounded-md">
                        {mod.category}
                      </span>
                      <span className="text-[11px] font-mono text-[#526071] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {mod.durationMinutes} min
                      </span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#182230] mt-1.5">
                      {mod.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(mod)}
                      aria-label={`Edit training module ${mod.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#0B4DA2] hover:bg-[#EBF3FF]"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteModule(mod)}
                      aria-label={`Delete training module ${mod.title}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#E52E2E] hover:bg-[#FDEEEE]"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#334155] line-clamp-2">{mod.summary}</p>

                <p className="text-xs text-[#526071] bg-[#F4F7FB] border border-[#E6EDF7] rounded-xl px-3 py-2">
                  Target: <span className="font-semibold text-[#182230]">{mod.targetLocation}</span>{' '}
                  · {mod.targetUnit} · {mod.targetStage}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {mod.fileName && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#11693B] bg-[#EAF9EE] border border-[#C5EED1] px-2.5 py-1 rounded-lg">
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="truncate max-w-[180px]">{mod.fileName}</span>
                    </span>
                  )}
                  {mod.resourceUrl && (
                    <a
                      href={mod.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0B66C3] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>External Link</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EEF2F8] flex items-center justify-between text-xs text-[#526071]">
                <span>Uploaded by {mod.uploadedByName}</span>
                <button
                  type="button"
                  onClick={() => setPreviewModule(mod)}
                  className="font-bold text-[#0B4DA2] hover:underline"
                >
                  Preview Module
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Upload / Edit Training Module Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="training-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="training-modal-title" className="font-display text-base font-bold">
                {editingId ? 'Edit Safety Training Module' : 'Upload Safety Training Module'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close training module form"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4" noValidate>
              <div className="space-y-1">
                <label htmlFor="trn-title" className="block text-xs font-bold text-[#182230]">
                  Module Title <span className="text-[#E52E2E]">*</span>
                </label>
                <input
                  id="trn-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder="e.g. Work at Height & Harness Inspection Refresher"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="trn-category" className="block text-xs font-bold text-[#182230]">
                    Training Topic / Category <span className="text-[#E52E2E]">*</span>
                  </label>
                  <select
                    id="trn-category"
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        category: e.target.value as TrainingModuleCategory,
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:border-[#0B4DA2] focus:outline-none"
                  >
                    {TRAINING_MODULE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="trn-duration" className="block text-xs font-bold text-[#182230]">
                    Duration (Minutes) <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="trn-duration"
                    type="number"
                    min={1}
                    max={480}
                    value={draft.durationMinutes}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, durationMinutes: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] font-mono text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="trn-loc" className="block text-xs font-bold text-[#182230]">
                    Target Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="trn-loc"
                    type="text"
                    list="trn-loc-list"
                    value={draft.targetLocation}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, targetLocation: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                  <datalist id="trn-loc-list">
                    {locationSuggestions.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1">
                  <label htmlFor="trn-unit" className="block text-xs font-bold text-[#182230]">
                    Target Unit <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="trn-unit"
                    type="text"
                    list="trn-unit-list"
                    value={draft.targetUnit}
                    onChange={(e) => setDraft((d) => ({ ...d, targetUnit: e.target.value }))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                  <datalist id="trn-unit-list">
                    {unitSuggestions.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1">
                  <label htmlFor="trn-stage" className="block text-xs font-bold text-[#182230]">
                    Target Stage <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="trn-stage"
                    type="text"
                    list="trn-stage-list"
                    value={draft.targetStage}
                    onChange={(e) => setDraft((d) => ({ ...d, targetStage: e.target.value }))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                  <datalist id="trn-stage-list">
                    {stageSuggestions.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="trn-summary" className="block text-xs font-bold text-[#182230]">
                  Short Summary <span className="text-[#E52E2E]">*</span>
                </label>
                <input
                  id="trn-summary"
                  type="text"
                  value={draft.summary}
                  onChange={(e) => setDraft((d) => ({ ...d, summary: e.target.value }))}
                  placeholder="Brief overview shown in Safety Library list"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="trn-content" className="block text-xs font-bold text-[#182230]">
                  Training Content / Key Safety Points <span className="text-[#E52E2E]">*</span>
                </label>
                <textarea
                  id="trn-content"
                  rows={4}
                  value={draft.content}
                  onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                  placeholder="Write step-by-step safety guidelines, key checklist points, or briefing instructions..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none resize-y"
                />
              </div>

              {/* File Upload */}
              <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0B3C7D]">
                      Attach Training File (Optional)
                    </p>
                    <p className="text-[11px] text-[#526071]">
                      PDF, PNG, JPEG, WebP, or TXT up to ~320 KB stored directly in Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#0B4DA2] text-[#0B4DA2] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#EBF3FF]"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{draft.fileName ? 'Replace File' : 'Choose File'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp,.txt,.csv"
                    onChange={handleFileSelected}
                    className="hidden"
                    aria-label="Upload training file"
                  />
                </div>

                {draft.fileName && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#CBD5E1] px-3 py-2 text-xs">
                    <span className="font-semibold text-[#182230] truncate inline-flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#0B4DA2] shrink-0" aria-hidden="true" />
                      {draft.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          fileName: undefined,
                          fileMimeType: undefined,
                          fileDataUrl: undefined,
                        }))
                      }
                      className="text-[#E52E2E] font-bold hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="space-y-1 pt-1">
                  <label
                    htmlFor="trn-url"
                    className="block text-xs font-bold text-[#0B3C7D] inline-flex items-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    External Video / Large PDF Link (Optional)
                  </label>
                  <input
                    id="trn-url"
                    type="url"
                    value={draft.resourceUrl}
                    onChange={(e) => setDraft((d) => ({ ...d, resourceUrl: e.target.value }))}
                    placeholder="https://drive.google.com/... or https://youtube.com/..."
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs sm:text-sm focus:border-[#0B4DA2] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDEEEE] border border-[#F8D0D0] px-3.5 py-2.5 text-xs font-semibold text-[#B42318] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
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
                  {saving ? 'Publishing...' : editingId ? 'Save Changes' : 'Publish Module'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewModule && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="training-preview-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#FFC107]">{previewModule.category}</p>
                <h3
                  id="training-preview-title"
                  className="font-display text-base font-bold truncate"
                >
                  {previewModule.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModule(null)}
                aria-label="Close training preview"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <p className="text-sm font-medium text-[#334155]">{previewModule.summary}</p>
              <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-4 whitespace-pre-wrap text-sm text-[#182230] leading-relaxed">
                {previewModule.content}
              </div>

              {previewModule.fileDataUrl && previewModule.fileMimeType?.startsWith('image/') && (
                <img
                  src={previewModule.fileDataUrl}
                  alt={previewModule.fileName ?? previewModule.title}
                  className="w-full rounded-2xl border border-[#DDE5F0] object-contain max-h-72 bg-[#F8FAFC]"
                />
              )}

              <div className="flex flex-wrap gap-2.5">
                {previewModule.fileDataUrl && previewModule.fileName && (
                  <a
                    href={previewModule.fileDataUrl}
                    download={previewModule.fileName}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>Download {previewModule.fileName}</span>
                  </a>
                )}
                {previewModule.resourceUrl && (
                  <a
                    href={previewModule.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#0B4DA2] text-[#0B4DA2] hover:bg-[#EBF3FF] text-xs font-bold inline-flex items-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Open Training Resource</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
