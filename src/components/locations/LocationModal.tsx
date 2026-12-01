import React, { useEffect, useState } from 'react';
import { ImagePlus, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Location, MediaItem } from '../../types/schema';
import {
  getNextId,
  pickImageFileAsDataUrl,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';
import { CustomSelect } from '../ui/CustomSelect';
import { StarRating } from '../ui/StarRating';

export const LOCATION_TYPE_PRESETS = [
  'Локація',
  'Місто',
  'Регіон / Світ',
  'Підземелля / Данж',
  'База / Табір',
  'Будівля / Споруда',
  'Космічний об’єкт',
];

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLocation: Location | null;
  allLocations: Location[];
  allItems: MediaItem[];
  onSave: (location: Location) => Promise<void>;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  onClose,
  initialLocation,
  allLocations,
  allItems,
  onSave,
}) => {
  const { t, locationTypeLabel, mediaTypeSingular } = useI18n();
  const [name, setName] = useState('');
  const [locationType, setLocationType] = useState('Локація');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [selectedProjectIdStr, setSelectedProjectIdStr] = useState<string>('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setNewImageUrl('');
    if (initialLocation) {
      setName(initialLocation.name);
      setLocationType(initialLocation.type || 'Локація');
      setDescription(initialLocation.description || '');
      setNotes(initialLocation.notes || '');
      setRating(initialLocation.rating);
      setImageUrls(initialLocation.imageUrls || []);
      setSelectedProjectIdStr(
        initialLocation.mediaItemId !== null
          ? String(initialLocation.mediaItemId)
          : '',
      );
    } else {
      setName('');
      setLocationType('Локація');
      setDescription('');
      setNotes('');
      setRating(null);
      setImageUrls([]);
      setSelectedProjectIdStr('');
    }
  }, [isOpen, initialLocation]);

  if (!isOpen) return null;

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    if (!imageUrls.includes(trimmed)) {
      setImageUrls((prev) => [...prev, trimmed]);
    }
    setNewImageUrl('');
  };

  const handlePickLocalImage = async () => {
    const dataUrl = await pickImageFileAsDataUrl();
    if (dataUrl) {
      setImageUrls((prev) => [...prev, dataUrl]);
    }
  };

  const handleRemoveImage = (idx: number) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('locations.modal.nameError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const locId = initialLocation
        ? initialLocation.id
        : getNextId(allLocations);
      const mediaItemId = selectedProjectIdStr
        ? Number(selectedProjectIdStr)
        : null;
      const location: Location = {
        id: locId,
        name: trimmedName,
        type: locationType.trim() || 'Локація',
        description: description.trim(),
        notes: notes.trim(),
        rating,
        imageUrls,
        mediaItemId:
          mediaItemId && Number.isFinite(mediaItemId) ? mediaItemId : null,
        createdAt: initialLocation ? initialLocation.createdAt : now,
        updatedAt: now,
      };
      await onSave(location);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const typeOptions = LOCATION_TYPE_PRESETS.map((tp) => ({
    value: tp,
    label: locationTypeLabel(tp),
  }));

  const availableProjectsOptions = [
    { value: '', label: t('locations.modal.addProjectPlaceholder') },
    ...allItems.map((item) => ({
      value: String(item.id),
      label: `${item.title} (${mediaTypeSingular(item.mediaType)})`,
    })),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--pt-overlay)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialLocation
                ? t('locations.modal.editTitle')
                : t('locations.modal.createTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1.5 transition-colors hover:bg-white/5"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
          {error && (
            <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('locations.modal.nameLabel')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('locations.modal.namePlaceholder')}
                className="w-full rounded-[4px] border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('locations.modal.typeLabel')}
              </label>
              <CustomSelect
                value={locationType}
                onChange={setLocationType}
                options={typeOptions}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('locations.modal.ratingLabel')}
              </label>
              <div className="pt-1">
                <StarRating value={rating} onChange={setRating} />
              </div>
            </div>

            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('locations.modal.projectsSectionTitle')}
              </label>
              <CustomSelect
                value={selectedProjectIdStr}
                onChange={setSelectedProjectIdStr}
                options={availableProjectsOptions}
              />
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('locations.modal.imagesLabel')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder={t('locations.modal.imageUrlPlaceholder')}
                className="flex-1 rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="rounded-[4px] border px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handlePickLocalImage}
                className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {t('locations.modal.fileBtn')}
              </button>
            </div>
            {imageUrls.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {imageUrls.map((url, idx) => {
                  const safe = resolveSafeCoverUrl(url);
                  return (
                    <div
                      key={idx}
                      className="group relative h-12 w-12 overflow-hidden rounded-[4px] border"
                      style={{ borderColor: 'var(--pt-border)' }}
                    >
                      {safe ? (
                        <img
                          src={safe}
                          alt=""
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px]">
                          URL
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="absolute inset-0 flex items-center justify-center bg-black/70 opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('locations.modal.descLabel')}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('locations.modal.descPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('locations.modal.notesLabel')}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('locations.modal.notesPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div
            className="flex items-center justify-end gap-2 border-t pt-4"
            style={{ borderColor: 'var(--pt-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border px-4 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-muted)',
              }}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-[4px] px-4 py-2 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {initialLocation
                ? t('common.saveChanges')
                : t('locations.modal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
