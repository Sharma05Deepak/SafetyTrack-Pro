import { useMemo, useState } from 'react';
import { Camera, Clock, MapPin, Search, X } from 'lucide-react';
import type {
  AttendanceRecord,
  ObservationLocation,
  UserAccount,
} from '../types/safety';
import {
  evaluateSiteProximity,
  filterAttendanceRecords,
  formatCoord,
  formatDateReadable,
  formatLocationHierarchy,
  formatShiftDuration,
  formatTimeShort,
} from '../utils/safetyLogic';
import { SafeImage } from './SafeImage';

interface AttendanceHistoryScreenProps {
  currentUser: UserAccount;
  allUsers: UserAccount[];
  locations: ObservationLocation[];
  records: AttendanceRecord[];
  onGoToAttendance: () => void;
}

interface PhotoPreviewModalState {
  title: string;
  subtitle: string;
  photoUrl: string;
  coords: string;
  proximity?: string;
}

export function AttendanceHistoryScreen({
  currentUser,
  allUsers,
  locations,
  records,
  onGoToAttendance,
}: AttendanceHistoryScreenProps) {
  const isAdmin = currentUser.role === 'admin';
  const [employeeScope, setEmployeeScope] = useState<string>(
    isAdmin ? 'ALL' : currentUser.employeeId
  );
  const [locationScope, setLocationScope] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'on_duty' | 'shift_completed'>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [photoModal, setPhotoModal] = useState<PhotoPreviewModalState | null>(null);

  const locationMap = useMemo(
    () => new Map(locations.map((loc) => [loc.id, loc])),
    [locations]
  );

  const filteredRecords = useMemo(() => {
    const base = filterAttendanceRecords(records, {
      employeeId: isAdmin ? employeeScope : currentUser.employeeId,
      locationId: locationScope,
      status: statusFilter,
      query: searchQuery,
    });
    return [...base].sort((a, b) => {
      const dateCmp = b.dateKey.localeCompare(a.dateKey);
      if (dateCmp !== 0) return dateCmp;
      return (b.checkIn?.timestampIso ?? '').localeCompare(a.checkIn?.timestampIso ?? '');
    });
  }, [
    records,
    isAdmin,
    employeeScope,
    currentUser.employeeId,
    locationScope,
    statusFilter,
    searchQuery,
  ]);

  const showingMultipleEmployees = isAdmin && employeeScope === 'ALL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F2421]">
            Shift Attendance Log
          </h2>
          <p className="text-xs text-[#525D57] mt-0.5">
            Recorded IN/OUT timestamps, allotted Location / Unit / Stage, foreground GPS
            coordinates, and verification photos stored in Cloud Firestore.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#525D57]">
          {filteredRecords.length} shift record{filteredRecords.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Filter Bar */}
      <section
        aria-label="Filter attendance history"
        className="rounded-2xl bg-[#F4F5F4] border border-[#E2E6E3] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#525D57] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search attendance history"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search date, location, unit, stage..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-white border border-[#E2E6E3] text-sm text-[#1F2421] placeholder:text-[#6B7570] focus:outline-none focus:border-[#0B4DA2]"
          />
        </div>

        <select
          aria-label="Filter attendance by observation location"
          value={locationScope}
          onChange={(e) => setLocationScope(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E2E6E3] text-sm text-[#1F2421] focus:outline-none focus:border-[#0B4DA2]"
        >
          <option value="ALL">All Locations ({locations.length})</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.location} · {loc.unit} ({loc.stage})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter attendance by shift status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ALL' | 'on_duty' | 'shift_completed')
          }
          className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E2E6E3] text-sm text-[#1F2421] focus:outline-none focus:border-[#0B4DA2]"
        >
          <option value="ALL">All Shift Statuses</option>
          <option value="on_duty">Currently On Duty</option>
          <option value="shift_completed">Shift Completed</option>
        </select>

        {isAdmin ? (
          <select
            aria-label="Filter attendance by member"
            value={employeeScope}
            onChange={(e) => setEmployeeScope(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#E2E6E3] text-sm text-[#1F2421] focus:outline-none focus:border-[#0B4DA2]"
          >
            <option value="ALL">All Members ({allUsers.length})</option>
            <option value={currentUser.employeeId}>
              My Attendance ({currentUser.fullName})
            </option>
            {allUsers
              .filter((u) => u.employeeId !== currentUser.employeeId)
              .map((u) => (
                <option key={u.id} value={u.employeeId}>
                  {u.fullName} ({u.employeeId})
                </option>
              ))}
          </select>
        ) : (
          <div className="min-h-[42px] px-3 rounded-xl bg-white/70 border border-[#E2E6E3] flex items-center text-xs text-[#525D57]">
            Viewing records for {currentUser.fullName}
          </div>
        )}
      </section>

      {filteredRecords.length === 0 ? (
        <div className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-8 text-center space-y-3">
          <Clock className="w-8 h-8 text-[#0B4DA2] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#1F2421]">
            No attendance records match the current filters
          </p>
          <p className="text-xs text-[#525D57]">
            Adjust your filter selections above or submit a new Attendance IN check-in.
          </p>
          <button
            type="button"
            onClick={onGoToAttendance}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-xl bg-[#0B4DA2] text-white text-sm font-medium hover:bg-[#083A7E]"
          >
            Open Attendance Screen
          </button>
        </div>
      ) : (
        <div data-testid="attendance-history-list" className="space-y-4">
          {filteredRecords.map((rec) => {
            const duration = formatShiftDuration(
              rec.checkIn?.timestampIso,
              rec.checkOut?.timestampIso
            );
            const locObj = locationMap.get(rec.locationId);
            const locLabel = formatLocationHierarchy(rec);
            const inProximity = rec.checkIn
              ? evaluateSiteProximity(rec.checkIn.gps, locObj)
              : null;
            const outProximity = rec.checkOut
              ? evaluateSiteProximity(rec.checkOut.gps, locObj)
              : null;

            return (
              <article
                key={rec.id}
                className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-5 sm:p-6 space-y-5"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E6E3]">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1F2421]">
                      {formatDateReadable(rec.dateKey)}
                      {showingMultipleEmployees || rec.employeeId !== currentUser.employeeId
                        ? ` · ${rec.employeeName} (${rec.employeeId})`
                        : ''}
                    </h3>
                    <p className="text-xs text-[#525D57] mt-0.5">
                      {locLabel} · Cloud Firestore Verified
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xs text-[#525D57]">Shift Duration</p>
                    <p className="font-mono text-sm font-semibold text-[#1F2421] tabular-nums">
                      {duration}
                    </p>
                  </div>
                </div>

                {/* IN & OUT Columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* IN Punch */}
                  <div className="flex gap-4 items-start">
                    {rec.checkIn ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoModal({
                              title: `Attendance IN · ${rec.employeeName}`,
                              subtitle: `${formatDateReadable(rec.dateKey)} at ${formatTimeShort(
                                rec.checkIn!.timestampIso
                              )} · ${locLabel}`,
                              photoUrl: rec.checkIn!.photoUrl,
                              coords: `${formatCoord(
                                rec.checkIn!.gps.latitude,
                                'lat'
                              )}, ${formatCoord(
                                rec.checkIn!.gps.longitude,
                                'lng'
                              )} (±${rec.checkIn!.gps.accuracyMeters.toFixed(1)} m)`,
                              proximity: inProximity?.summary,
                            })
                          }
                          aria-label={`Inspect Attendance IN photo for ${rec.employeeName} on ${rec.dateKey}`}
                          className="w-24 h-20 rounded-2xl overflow-hidden border border-[#E2E6E3] shrink-0 relative group focus-visible:outline-2 focus-visible:outline-[#0B4DA2]"
                        >
                          <SafeImage
                            src={rec.checkIn.photoUrl}
                            alt={`Attendance IN photo on ${rec.dateKey}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            fallbackLabel="IN Photo"
                          />
                        </button>
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs font-semibold text-[#0FA339]">
                            Attendance IN
                          </p>
                          <p className="font-mono text-base font-semibold text-[#1F2421] tabular-nums">
                            {formatTimeShort(rec.checkIn.timestampIso)}
                          </p>
                          <p className="text-xs text-[#525D57] font-mono tabular-nums flex items-center gap-1">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0 text-[#0B4DA2]"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {formatCoord(rec.checkIn.gps.latitude, 'lat')},{' '}
                              {formatCoord(rec.checkIn.gps.longitude, 'lng')}
                            </span>
                          </p>
                          <p className="text-xs text-[#525D57] tabular-nums">
                            Accuracy ±{rec.checkIn.gps.accuracyMeters.toFixed(1)} m
                            {inProximity ? ` · ${inProximity.distanceLabel} from site` : ''}
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[#525D57]">No IN record</p>
                    )}
                  </div>

                  {/* OUT Punch */}
                  <div className="flex gap-4 items-start pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-[#E2E6E3] md:pl-6">
                    {rec.checkOut ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoModal({
                              title: `Attendance OUT · ${rec.employeeName}`,
                              subtitle: `${formatDateReadable(rec.dateKey)} at ${formatTimeShort(
                                rec.checkOut!.timestampIso
                              )} · ${locLabel}`,
                              photoUrl: rec.checkOut!.photoUrl,
                              coords: `${formatCoord(
                                rec.checkOut!.gps.latitude,
                                'lat'
                              )}, ${formatCoord(
                                rec.checkOut!.gps.longitude,
                                'lng'
                              )} (±${rec.checkOut!.gps.accuracyMeters.toFixed(1)} m)`,
                              proximity: outProximity?.summary,
                            })
                          }
                          aria-label={`Inspect Attendance OUT photo for ${rec.employeeName} on ${rec.dateKey}`}
                          className="w-24 h-20 rounded-2xl overflow-hidden border border-[#E2E6E3] shrink-0 relative group focus-visible:outline-2 focus-visible:outline-[#0B4DA2]"
                        >
                          <SafeImage
                            src={rec.checkOut.photoUrl}
                            alt={`Attendance OUT photo on ${rec.dateKey}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            fallbackLabel="OUT Photo"
                          />
                        </button>
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs font-semibold text-[#1F2421]">
                            Attendance OUT
                          </p>
                          <p className="font-mono text-base font-semibold text-[#1F2421] tabular-nums">
                            {formatTimeShort(rec.checkOut.timestampIso)}
                          </p>
                          <p className="text-xs text-[#525D57] font-mono tabular-nums flex items-center gap-1">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0 text-[#525D57]"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {formatCoord(rec.checkOut.gps.latitude, 'lat')},{' '}
                              {formatCoord(rec.checkOut.gps.longitude, 'lng')}
                            </span>
                          </p>
                          <p className="text-xs text-[#525D57] tabular-nums">
                            Accuracy ±{rec.checkOut.gps.accuracyMeters.toFixed(1)} m
                            {outProximity ? ` · ${outProximity.distanceLabel} from site` : ''}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-3 text-xs text-[#525D57]">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E6E3] flex items-center justify-center shrink-0">
                          <Camera className="w-5 h-5 text-[#525D57]" aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-semibold text-[#1F2421]">Shift Active</p>
                          <p className="mt-0.5">
                            Attendance OUT has not been submitted yet.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Record Lightbox Modal */}
      {photoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-record-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-3xl border border-[#E2E6E3] overflow-hidden">
            <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#E2E6E3]">
              <div>
                <h3
                  id="photo-record-modal-title"
                  className="font-display text-base font-bold text-[#1F2421]"
                >
                  {photoModal.title}
                </h3>
                <p className="text-xs text-[#525D57]">{photoModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoModal(null)}
                aria-label="Close photo preview"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-[4/3] bg-[#1F2421]">
              <SafeImage
                src={photoModal.photoUrl}
                alt={photoModal.title}
                className="w-full h-full object-cover"
                fallbackLabel="Attendance Photo Record"
              />
            </div>
            <div className="p-4 sm:p-5 space-y-2 text-xs text-[#525D57]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono tabular-nums text-[#1F2421]">
                  {photoModal.coords}
                </span>
                <span>Private Record · Cloud Firestore</span>
              </div>
              {photoModal.proximity && (
                <p className="text-[#11693B] font-medium">{photoModal.proximity}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
