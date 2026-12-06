import { VIETNAM_PROVINCES } from '@khoaluantn/shared';
import { BusinessCode } from '../../components/BusinessCode.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, EmptyState, SelectInput, TextInput } from '../../components/ui';
import { Icon } from '../../components/Icon';
import {
  createManagedVenueSetup,
  getMyManagedVenues,
  authorizeVenueImage,
  uploadVenueImage,
  type ManagedVenue,
} from '../../lib/venueBookingApi';
import { ImageUploadPicker, type UploadImageState } from '../../components/CommunityComposer';
import { buildPricingRules, NO_PEAK, type PeakFields } from '../../lib/courtPricing';
import { LocationPicker, type PickedLocation } from '../../components/map/LocationPicker';
import { useLiveDataRefresh } from '../../realtime/dataInvalidation.js';

interface VenueForm { name: string; address: string; provinceCode: string; amenities: string }
interface CourtSetup extends PeakFields { weekdays: number[]; openTime: string; closeTime: string; hourlyPrice: string; effectiveFrom: string }
interface CourtDraft { id: string; name: string; images: UploadImageState[]; setup: CourtSetup }
const emptyForm: VenueForm = { name: '', address: '', provinceCode: '', amenities: '' };
const SUGGESTED_AMENITIES = ['Wi-Fi', 'Bãi giữ xe', 'Nước uống', 'Phòng thay đồ', 'Nhà vệ sinh'] as const;
const WEEKDAYS = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'] as const;
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const BOOKING_STEP_MINUTES = 30;
const MIN_BOOKING_DURATION_MINUTES = 60;
const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatVndInput(value: string): string {
  return value ? `${VND_FORMATTER.format(Number(value))} VNĐ` : '';
}

/** Khung giờ cao điểm (tùy chọn): để trống giá cao điểm nếu cả ngày một giá. */
function PeakInputs({ value, onChange, label }: { value: PeakFields; onChange: (patch: Partial<PeakFields>) => void; label: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1.5 text-sm font-medium">Cao điểm từ<TextInput aria-label={`Cao điểm từ ${label}`} type="time" step={1800} value={value.peakStart} onChange={(event) => onChange({ peakStart: event.target.value })} /></label>
      <label className="grid gap-1.5 text-sm font-medium">Cao điểm đến<TextInput aria-label={`Cao điểm đến ${label}`} type="time" step={1800} value={value.peakEnd} onChange={(event) => onChange({ peakEnd: event.target.value })} /></label>
      <label className="grid gap-1.5 text-sm font-medium">Giá cao điểm mỗi giờ<TextInput aria-label={`Giá cao điểm ${label}`} inputMode="numeric" placeholder="Để trống nếu cả ngày một giá" value={formatVndInput(value.peakPrice)} onChange={(event) => onChange({ peakPrice: event.target.value.replace(/\D/g, '') })} /></label>
    </div>
  );
}

function createCourtSetup(): CourtSetup {
  return { weekdays: [...ALL_WEEKDAYS], openTime: '08:00', closeTime: '22:00', hourlyPrice: '100000', effectiveFrom: new Date().toISOString().slice(0, 10), ...NO_PEAK };
}

const FIELD_LABELS: Record<keyof VenueForm, string> = {
  name: 'Tên cơ sở',
  address: 'Địa chỉ',
  provinceCode: 'Tỉnh/thành',
  amenities: 'Tiện ích',
};

export function ManageVenuesPage() {
  const [venues, setVenues] = useState<ManagedVenue[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof VenueForm | 'location', string>>>({});
  const [form, setForm] = useState<VenueForm>(emptyForm);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [courtDraft, setCourtDraft] = useState('');
  const [courts, setCourts] = useState<CourtDraft[]>([]);
  const [setupMode, setSetupMode] = useState<'shared' | 'individual'>('shared');
  const [weekdays, setWeekdays] = useState<number[]>(ALL_WEEKDAYS);
  const [openTime, setOpenTime] = useState('08:00');
  const [closeTime, setCloseTime] = useState('22:00');
  const [hourlyPrice, setHourlyPrice] = useState('100000');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [peak, setPeak] = useState<PeakFields>(NO_PEAK);
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [images, setImages] = useState<UploadImageState[]>([]);

  const load = useCallback(async () => {
    try { setVenues(await getMyManagedVenues()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải danh sách cơ sở.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useLiveDataRefresh(() => { if (!open) return load(); });

  const change = (key: keyof VenueForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };
  const pickLocation = (next: PickedLocation) => {
    setLocation(next);
    setFieldErrors((current) => ({ ...current, location: undefined }));
  };
  const resolveAddress = (address: string) => setForm((current) => (current.address.trim() ? current : { ...current, address }));
  const resetForm = () => {
    setForm(emptyForm); setSelectedAmenities([]); setCourtDraft(''); setCourts([]); setSetupMode('shared');
    setWeekdays(ALL_WEEKDAYS); setOpenTime('08:00'); setCloseTime('22:00');
    setHourlyPrice('100000'); setEffectiveFrom(new Date().toISOString().slice(0, 10)); setPeak(NO_PEAK);
    setLocation(null); setImages([]); setFieldErrors({});
  };

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((current) => current.includes(amenity)
      ? current.filter((item) => item !== amenity)
      : [...current, amenity]);
  };

  const addCourtName = () => {
    const name = courtDraft.trim();
    if (!name || courts.some((item) => item.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) return;
    setCourts((current) => [...current, { id: crypto.randomUUID(), name, images: [], setup: createCourtSetup() }]);
    setCourtDraft('');
  };

  const switchSetupMode = (mode: 'shared' | 'individual') => {
    if (mode === 'individual') {
      const shared = { weekdays: [...weekdays], openTime, closeTime, hourlyPrice, effectiveFrom, ...peak };
      setCourts((current) => current.map((court) => ({ ...court, setup: { ...shared, weekdays: [...shared.weekdays] } })));
    }
    setSetupMode(mode);
  };

  const updateCourtSetup = (id: string, patch: Partial<CourtSetup>) => {
    setCourts((current) => current.map((court) => court.id === id ? { ...court, setup: { ...court.setup, ...patch } } : court));
  };

  const toggleWeekday = (weekday: number) => {
    setWeekdays((current) => current.includes(weekday)
      ? current.filter((item) => item !== weekday)
      : [...current, weekday].sort());
  };

  const uploadingCount = useMemo(() => [...images, ...courts.flatMap((court) => court.images)].filter((image) => image.status === 'uploading').length, [images, courts]);
  const failedCount = useMemo(() => [...images, ...courts.flatMap((court) => court.images)].filter((image) => image.status === 'error').length, [images, courts]);

  const submit = async () => {
    if (busy) return;
    const nextErrors: typeof fieldErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Vui lòng nhập tên cơ sở.';
    if (!form.address.trim()) nextErrors.address = 'Vui lòng nhập địa chỉ.';
    if (!form.provinceCode) nextErrors.provinceCode = 'Chọn tỉnh/thành của cơ sở.';
    if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lng)) nextErrors.location = 'Chọn vị trí cơ sở trên bản đồ.';
    if (Object.keys(nextErrors).length) { setFieldErrors(nextErrors); return; }
    if (courts.length === 0) { setError('Thêm ít nhất một sân con trước khi lưu cơ sở.'); return; }
    const courtWithoutImages = courts.find((court) => court.images.filter((image) => image.status === 'uploaded').length < 1);
    if (courtWithoutImages) { setError(`${courtWithoutImages.name} cần ít nhất 1 ảnh trước khi lưu.`); return; }
    if (weekdays.length === 0) { setError('Chọn ít nhất một ngày hoạt động trong tuần.'); return; }
    const resolvedCourts = courts.map((court) => {
      const setup = setupMode === 'shared' ? { weekdays, openTime, closeTime, hourlyPrice, effectiveFrom, ...peak } : court.setup;
      const openMinute = toMinutes(setup.openTime); const closeMinute = toMinutes(setup.closeTime);
      const operatingDuration = closeMinute - openMinute;
      const rules = buildPricingRules(setup.weekdays, setup.openTime, setup.closeTime, setup.hourlyPrice, setup);
      return { court, setup, openMinute, closeMinute, operatingDuration, rules };
    });
    const today = new Date().toISOString().slice(0, 10);
    const invalidCourt = resolvedCourts.find(({ setup, openMinute, closeMinute, operatingDuration, rules }) => setup.weekdays.length === 0 || openMinute >= closeMinute || operatingDuration < MIN_BOOKING_DURATION_MINUTES || !rules || !/^\d{4}-\d{2}-\d{2}$/.test(setup.effectiveFrom) || setup.effectiveFrom < today);
    if (invalidCourt) { setError(`Kiểm tra lại lịch hoạt động và giá của ${invalidCourt.court.name}.`); return; }
    if (uploadingCount > 0) { setError(`Còn ${uploadingCount} ảnh đang tải lên, vui lòng đợi hoặc gỡ trước khi lưu.`); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await createManagedVenueSetup({
        name: form.name.trim(),
        address: form.address.trim(),
        provinceCode: form.provinceCode,
        lat: location!.lat,
        lng: location!.lng,
        amenities: [...new Set([
          ...selectedAmenities,
          ...form.amenities.split(',').map((item) => item.trim()).filter(Boolean),
        ])],
        images: images.filter((image) => image.status === 'uploaded').map((image) => ({ objectKey: image.objectKey })),
        courts: resolvedCourts.map(({ court: draft, setup, openMinute, closeMinute, operatingDuration, rules }) => ({
          name: draft.name,
          images: draft.images.filter((image) => image.status === 'uploaded').map((image) => ({ objectKey: image.objectKey! })),
          hours: setup.weekdays.map((weekday) => ({ weekday, openMinute, closeMinute })),
          pricing: { effectiveFrom: `${setup.effectiveFrom}T00:00:00.000Z`, rules: rules! },
          bookingRule: { stepMinutes: BOOKING_STEP_MINUTES, minDurationMinutes: MIN_BOOKING_DURATION_MINUTES, maxDurationMinutes: Math.floor(operatingDuration / BOOKING_STEP_MINUTES) * BOOKING_STEP_MINUTES },
        })),
      });
      setOpen(false); resetForm(); await load();
      setNotice(`Đã tạo cơ sở và cấu hình hoàn chỉnh ${courts.length} sân con.`);
    } catch (cause) {
      // Tạo trong một transaction: lỗi thì chưa có gì được lưu, giữ nguyên biểu mẫu để sửa rồi lưu lại.
      setError(cause instanceof Error ? cause.message : 'Không thể lưu cơ sở.');
    } finally { setBusy(false); }
  };

  const uploadStatus = (uploadingCount > 0 || failedCount > 0) && (
    <p className="text-xs text-ink-500">
      {uploadingCount > 0 && <>Đang tải {uploadingCount} ảnh… </>}
      {failedCount > 0 && <span className="text-danger">{failedCount} ảnh lỗi, hãy thử lại hoặc gỡ trước khi lưu.</span>}
    </p>
  );

  if (open) return (
    <section className="grid gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2">Thêm cơ sở</h1>
        <div className="flex flex-wrap items-center gap-2">
          {uploadStatus}
          <Button tone="secondary" size="sm" disabled={busy} onClick={() => { setOpen(false); resetForm(); }}>Hủy</Button>
          <Button disabled={busy || uploadingCount > 0} onClick={() => void submit()}>
            {busy ? 'Đang tạo…' : uploadingCount > 0 ? `Đợi ${uploadingCount} ảnh…` : 'Tạo cơ sở'}
          </Button>
        </div>
      </header>
      {error && <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">{error}</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="surface-card grid content-start gap-4 p-5">
          <h3 className="text-h3">1 · Thông tin</h3>
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">
          <span>Tên cơ sở <span className="text-danger">*</span></span>
          <TextInput aria-label={FIELD_LABELS.name} value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="VD: Sân cầu lông Bình Thạnh" />
          {fieldErrors.name && <span className="text-xs text-danger">{fieldErrors.name}</span>}
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span>Địa chỉ <span className="text-danger">*</span></span>
          <TextInput aria-label={FIELD_LABELS.address} value={form.address} onChange={(event) => change('address', event.target.value)} placeholder="Địa chỉ tự động điền khi chọn trên bản đồ" />
          {fieldErrors.address && <span className="text-xs text-danger">{fieldErrors.address}</span>}
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span>Tỉnh/thành <span className="text-danger">*</span></span>
          <SelectInput aria-label={FIELD_LABELS.provinceCode} value={form.provinceCode} onChange={(event) => change('provinceCode', event.target.value)}>
            <option value="">Chọn tỉnh/thành</option>
            {VIETNAM_PROVINCES.map((province) => <option key={province.code} value={province.code}>{province.name}</option>)}
          </SelectInput>
          {fieldErrors.provinceCode && <span className="text-xs text-danger">{fieldErrors.provinceCode}</span>}
        </label>
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">Tiện ích</legend>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_AMENITIES.map((amenity) => {
            const selected = selectedAmenities.includes(amenity);
            return (
              <button
                key={amenity}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleAmenity(amenity)}
                className={`min-h-9 rounded-full border px-3 text-sm font-semibold transition ${selected ? 'border-brand-navy bg-brand-navy text-surface' : 'border-line bg-surface text-brand-navy hover:border-brand-navy hover:bg-canvas'}`}
              >
                {amenity}
              </button>
            );
          })}
        </div>
        <label className="grid gap-1.5 text-sm font-medium">
          Tiện ích khác
          <TextInput aria-label={FIELD_LABELS.amenities} value={form.amenities} onChange={(event) => change('amenities', event.target.value)} placeholder="VD: Cho thuê vợt, Căng vợt (phân cách bằng dấu phẩy)" />
        </label>
      </fieldset>
      <div>
        <ImageUploadPicker label="Ảnh cơ sở" authorize={authorizeVenueImage} upload={uploadVenueImage} onUploadedChange={setImages} />
        {(uploadingCount > 0 || failedCount > 0) && (
          <p className="mt-2 text-xs text-ink-500">
            {uploadingCount > 0 && <>Đang tải {uploadingCount} ảnh… </>}
            {failedCount > 0 && <span className="text-danger">{failedCount} ảnh lỗi, hãy thử lại hoặc gỡ trước khi lưu.</span>}
          </p>
        )}
      </div>
        </section>
      <section className="surface-card grid content-start gap-3 p-5">
        <h3 className="text-h3">2 · Vị trí <span className="text-danger">*</span></h3>
        <LocationPicker value={location} onChange={pickLocation} onAddressResolved={resolveAddress} />
        {fieldErrors.location && <span className="text-xs text-danger">{fieldErrors.location}</span>}
      </section>
      </div>
      <section className="surface-card grid gap-3 p-5">
        <div>
          <h3 className="text-h3">3 · Sân con <span className="text-danger">*</span></h3>
          <p className="mt-1 text-xs text-ink-500">Mỗi sân có lịch, giá, quy tắc và 1–5 ảnh riêng.</p>
        </div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); addCourtName(); }}>
          <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
            Tên sân con
            <TextInput aria-label="Tên sân con mới" value={courtDraft} onChange={(event) => setCourtDraft(event.target.value)} placeholder="VD: Sân 1" />
          </label>
          <Button type="submit" tone="secondary" disabled={!courtDraft.trim()}>+ Thêm sân</Button>
        </form>
        {courts.length > 0 && <>
          <div className="inline-flex w-fit overflow-hidden rounded-full border border-line bg-surface" role="group" aria-label="Kiểu thiết lập sân con">
            <button type="button" onClick={() => switchSetupMode('shared')} className={`min-h-11 px-4 text-sm font-semibold ${setupMode === 'shared' ? 'bg-brand-navy text-surface' : 'text-ink-600'}`}>Thiết lập chung</button>
            <button type="button" onClick={() => switchSetupMode('individual')} className={`min-h-11 px-4 text-sm font-semibold ${setupMode === 'individual' ? 'bg-brand-navy text-surface' : 'text-ink-600'}`}>Thiết lập riêng</button>
          </div>

          {setupMode === 'shared' && (
            <div className="grid gap-3 rounded-xl bg-canvas p-4">
              <strong>Cấu hình áp dụng cho tất cả sân con</strong>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((label, day) => { const selected = weekdays.includes(day); return <button key={label} type="button" aria-pressed={selected} onClick={() => toggleWeekday(day)} className={`min-h-10 rounded-full border px-3 py-2 text-sm font-semibold ${selected ? 'border-brand-navy bg-brand-navy text-surface' : 'border-line bg-surface text-ink-500'}`}>{selected ? '✓ ' : ''}{label}</button>; })}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1.5 text-sm font-medium">Giờ mở<TextInput aria-label="Giờ mở chung" type="time" value={openTime} onChange={(event) => setOpenTime(event.target.value)} /></label>
                <label className="grid gap-1.5 text-sm font-medium">Giờ đóng<TextInput aria-label="Giờ đóng chung" type="time" value={closeTime} onChange={(event) => setCloseTime(event.target.value)} /></label>
                <label className="grid gap-1.5 text-sm font-medium">Giá mỗi giờ<TextInput aria-label="Giá mỗi giờ chung" inputMode="numeric" value={formatVndInput(hourlyPrice)} onChange={(event) => setHourlyPrice(event.target.value.replace(/\D/g, ''))} /></label>
                <label className="grid gap-1.5 text-sm font-medium">Hiệu lực từ<TextInput aria-label="Ngày hiệu lực chung" type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} /></label>
              </div>
              <PeakInputs value={peak} onChange={(patch) => setPeak((current) => ({ ...current, ...patch }))} label="chung" />
              <p className="text-xs text-ink-500">Mỗi khung giờ 30 phút. Đặt ít nhất 60 phút, trong giờ sân hoạt động.</p>
            </div>
          )}

          <div className="grid gap-3">
            {courts.map((court) => (
              <article key={court.id} className="grid gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-3"><strong>{court.name}</strong><button type="button" aria-label={`Bỏ ${court.name}`} onClick={() => setCourts((current) => current.filter((item) => item.id !== court.id))} className="text-sm font-semibold text-danger">Bỏ sân</button></div>
                <ImageUploadPicker label={`Ảnh ${court.name} (bắt buộc 1–5 ảnh)`} maxFiles={5} authorize={authorizeVenueImage} upload={uploadVenueImage} onUploadedChange={(next) => setCourts((current) => current.map((item) => item.id === court.id ? { ...item, images: next } : item))} />
                {setupMode === 'individual' && <>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((label, day) => { const selected = court.setup.weekdays.includes(day); return <button key={label} type="button" aria-pressed={selected} onClick={() => updateCourtSetup(court.id, { weekdays: selected ? court.setup.weekdays.filter((item) => item !== day) : [...court.setup.weekdays, day].sort() })} className={`min-h-10 rounded-full border px-3 py-2 text-sm font-semibold ${selected ? 'border-brand-navy bg-brand-navy text-surface' : 'border-line bg-surface text-ink-500'}`}>{selected ? '✓ ' : ''}{label}</button>; })}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="grid gap-1.5 text-sm font-medium">Giờ mở<TextInput aria-label={`Giờ mở ${court.name}`} type="time" value={court.setup.openTime} onChange={(event) => updateCourtSetup(court.id, { openTime: event.target.value })} /></label>
                    <label className="grid gap-1.5 text-sm font-medium">Giờ đóng<TextInput aria-label={`Giờ đóng ${court.name}`} type="time" value={court.setup.closeTime} onChange={(event) => updateCourtSetup(court.id, { closeTime: event.target.value })} /></label>
                    <label className="grid gap-1.5 text-sm font-medium">Giá mỗi giờ<TextInput aria-label={`Giá mỗi giờ ${court.name}`} inputMode="numeric" value={formatVndInput(court.setup.hourlyPrice)} onChange={(event) => updateCourtSetup(court.id, { hourlyPrice: event.target.value.replace(/\D/g, '') })} /></label>
                    <label className="grid gap-1.5 text-sm font-medium">Hiệu lực từ<TextInput aria-label={`Ngày hiệu lực ${court.name}`} type="date" value={court.setup.effectiveFrom} onChange={(event) => updateCourtSetup(court.id, { effectiveFrom: event.target.value })} /></label>
                  </div>
                  <PeakInputs value={court.setup} onChange={(patch) => updateCourtSetup(court.id, patch)} label={court.name} />
                </>}
              </article>
            ))}
          </div>
        </>}
      </section>
    </section>
  );

  return (
    <section className="grid gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h2">Cơ sở</h1>
          {venues.length > 0 && <p className="mt-1 text-sm text-ink-500">{venues.length} cơ sở · {venues.reduce((sum, venue) => sum + venue.courts.length, 0)} sân con</p>}
        </div>
        {venues.length > 0 && <Button onClick={() => setOpen(true)}><Icon name="plus" className="h-4 w-4" />Thêm cơ sở</Button>}
      </header>
      {error && <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">{notice}</p>}
      {venues.length === 0 ? (
        <EmptyState
          title="Chưa có cơ sở"
          description="Thêm cơ sở đầu tiên để bắt đầu nhận đặt sân."
          action={<Button onClick={() => setOpen(true)}>Thêm cơ sở</Button>}
        />
      ) : (
        <ul className="surface-card divide-y divide-line overflow-hidden">
          {venues.map((venue) => {
            const imgs = Array.isArray(venue.images) ? venue.images : [];
            const cover = imgs.length > 0
              ? (typeof imgs[0] === 'string' ? String(imgs[0]) : (imgs[0] as { url?: string }).url ?? null)
              : null;
            const inactiveCourts = venue.courts.filter((court) => !court.active);
            const venueStopped = venue.courts.length > 0 && inactiveCourts.length === venue.courts.length;
            const [statusLabel, statusTone] = venue.courts.length === 0 ? ['Thiếu sân con', 'warning'] : venueStopped ? ['Ngừng hoạt động', 'danger'] : inactiveCourts.length ? [`Ngừng ${inactiveCourts.length} sân`, 'warning'] : ['Đang hoạt động', 'success'];
            return (
              <li key={venue.id}>
                <Link to={`/manage/venues/${venue.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-canvas">
                  <span className={`grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-green-600 to-brand-navy font-display text-xl font-extrabold text-white ${venueStopped ? 'grayscale' : ''}`} aria-hidden="true">
                    {venue.name.slice(0, 1).toUpperCase()}
                    {cover && /^(?:https?:\/\/|\/)/i.test(cover) && <img src={cover} alt="" loading="lazy" className="col-start-1 row-start-1 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-ink-900">{venue.name}</strong>
                    <span className="mt-0.5 flex items-center gap-1 truncate text-sm text-ink-500"><Icon name="pin" className="h-4 w-4" />{venue.address}</span>
                  </span>
                  <span className="hidden text-sm text-ink-500 sm:block">{venue.courts.length} sân con</span>
                  <Badge tone={statusTone as 'success'}>{statusLabel}</Badge>
                  <span className="hidden lg:block"><BusinessCode code={venue.businessCode} label="Mã cơ sở" /></span>
                  <Icon name="chevronRight" className="h-5 w-5 text-ink-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

