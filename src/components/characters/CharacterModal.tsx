import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImagePlus,
  MapPin,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  Character,
  CharacterLocation,
  CharacterProject,
  CharacterTag,
  Location,
  MediaItem,
  Tag,
} from '../../types/schema';
import {
  getNextId,
  pickImageFileAsDataUrl,
  resolveSafeCoverUrl,
} from '../../utils/mediaHelpers';
import { CustomSelect } from '../ui/CustomSelect';
import { StarRating } from '../ui/StarRating';

export interface CharacterModalSavePayload {
  character: Character;
  projects: CharacterProject[];
  tags: CharacterTag[];
  locations: CharacterLocation[];
  newInlineTags: Tag[];
}

interface CharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCharacter: Character | null;
  allCharacters: Character[];
  allItems: MediaItem[];
  allTags: Tag[];
  allLocations: Location[];
  existingProjects: CharacterProject[];
  existingTags: CharacterTag[];
  existingLocations: CharacterLocation[];
  onSave: (payload: CharacterModalSavePayload) => Promise<void>;
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  isOpen,
  onClose,
  initialCharacter,
  allCharacters,
  allItems,
  allTags,
  allLocations,
  existingProjects,
  existingTags,
  existingLocations,
  onSave,
}) => {
  const { t, mediaTypeSingular } = useI18n();
  const [name, setName] = useState('');
  const [alternativeName, setAlternativeName] = useState('');
  const [description, setDescription] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [notes, setNotes] = useState('');
  const [secrets, setSecrets] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [imageUrl, setImageUrl] = useState('');

  const [linkedProjectIds, setLinkedProjectIds] = useState<number[]>([]);
  const [selectedProjectIdToAdd, setSelectedProjectIdToAdd] =
    useState<string>('');

  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [newTagName, setNewTagName] = useState('');
  const [newInlineTags, setNewInlineTags] = useState<Tag[]>([]);

  const [linkedLocations, setLinkedLocations] = useState<
    Array<{ locationId: number; relationType: string }>
  >([]);
  const [selectedLocationIdToAdd, setSelectedLocationIdToAdd] =
    useState<string>('');
  const [locationRelationToAdd, setLocationRelationToAdd] = useState('');

  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowSecrets(false);
    setNewInlineTags([]);
    setNewTagName('');
    setSelectedProjectIdToAdd('');
    setSelectedLocationIdToAdd('');
    setLocationRelationToAdd('');

    if (initialCharacter) {
      setName(initialCharacter.name);
      setAlternativeName(initialCharacter.alternativeName || '');
      setDescription(initialCharacter.description || '');
      setRating(initialCharacter.rating);
      setReview(initialCharacter.review || '');
      setNotes(initialCharacter.notes || '');
      setSecrets(initialCharacter.secrets || '');
      setImageUrl(initialCharacter.imageUrl || '');

      const charProjs = existingProjects
        .filter((cp) => cp.characterId === initialCharacter.id)
        .map((cp) => cp.mediaItemId);
      setLinkedProjectIds(charProjs);

      const charTags = existingTags
        .filter((ct) => ct.characterId === initialCharacter.id)
        .map((ct) => ct.tagId);
      setSelectedTagIds(charTags);

      const charLocs = existingLocations
        .filter((cl) => cl.characterId === initialCharacter.id)
        .map((cl) => ({
          locationId: cl.locationId,
          relationType: cl.relationType || '',
        }));
      setLinkedLocations(charLocs);
    } else {
      setName('');
      setAlternativeName('');
      setDescription('');
      setRating(null);
      setReview('');
      setNotes('');
      setSecrets('');
      setImageUrl('');
      setLinkedProjectIds([]);
      setSelectedTagIds([]);
      setLinkedLocations([]);
    }
  }, [
    isOpen,
    initialCharacter,
    existingProjects,
    existingTags,
    existingLocations,
  ]);

  if (!isOpen) return null;

  const combinedTags = [...allTags, ...newInlineTags];

  const handlePickLocalImage = async () => {
    const dataUrl = await pickImageFileAsDataUrl();
    if (dataUrl) {
      setImageUrl(dataUrl);
    }
  };

  const handleAddProjectLink = () => {
    const mediaItemId = Number(selectedProjectIdToAdd);
    if (!mediaItemId) return;
    if (linkedProjectIds.includes(mediaItemId)) return;
    setLinkedProjectIds((prev) => [...prev, mediaItemId]);
    setSelectedProjectIdToAdd('');
  };

  const handleRemoveProjectLink = (mediaItemId: number) => {
    setLinkedProjectIds((prev) => prev.filter((id) => id !== mediaItemId));
  };

  const handleToggleTag = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  };

  const handleCreateInlineTag = () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const existing = combinedTags.find(
      (tag) => tag.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      if (!selectedTagIds.includes(existing.id)) {
        setSelectedTagIds((prev) => [...prev, existing.id]);
      }
      setNewTagName('');
      return;
    }
    const now = Date.now();
    const nextId = getNextId(combinedTags);
    const created: Tag = {
      id: nextId,
      name: trimmed,
      category: 'PROJECT',
      colorHex: '#84CC16',
      createdAt: now,
      updatedAt: now,
    };
    setNewInlineTags((prev) => [...prev, created]);
    setSelectedTagIds((prev) => [...prev, created.id]);
    setNewTagName('');
  };

  const handleAddLocationLink = () => {
    const locationId = Number(selectedLocationIdToAdd);
    if (!locationId) return;
    if (linkedLocations.some((l) => l.locationId === locationId)) return;
    setLinkedLocations((prev) => [
      ...prev,
      { locationId, relationType: locationRelationToAdd.trim() },
    ]);
    setSelectedLocationIdToAdd('');
    setLocationRelationToAdd('');
  };

  const handleRemoveLocationLink = (locationId: number) => {
    setLinkedLocations((prev) =>
      prev.filter((l) => l.locationId !== locationId),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('characters.modal.nameError'));
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const charId = initialCharacter
        ? initialCharacter.id
        : getNextId(allCharacters);

      const character: Character = {
        id: charId,
        name: trimmedName,
        alternativeName: alternativeName.trim(),
        description: description.trim(),
        rating,
        review: review.trim(),
        notes: notes.trim(),
        secrets: secrets.trim(),
        imageUrl: imageUrl.trim(),
        createdAt: initialCharacter ? initialCharacter.createdAt : now,
        updatedAt: now,
      };

      const projects: CharacterProject[] = linkedProjectIds.map((pid) => ({
        characterId: charId,
        mediaItemId: pid,
        createdAt: now,
      }));

      const tags: CharacterTag[] = selectedTagIds.map((tagId) => ({
        characterId: charId,
        tagId,
      }));

      const locations: CharacterLocation[] = linkedLocations.map((l) => ({
        characterId: charId,
        locationId: l.locationId,
        relationType: l.relationType,
        createdAt: now,
      }));

      await onSave({
        character,
        projects,
        tags,
        locations,
        newInlineTags,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const availableItemsOptions = [
    { value: '', label: t('characters.modal.selectProjectPlaceholder') },
    ...allItems
      .filter((item) => !linkedProjectIds.includes(item.id))
      .map((item) => ({
        value: String(item.id),
        label: `${item.title} (${mediaTypeSingular(item.mediaType)})`,
      })),
  ];

  const availableLocationsOptions = [
    { value: '', label: t('characters.modal.selectLocationPlaceholder') },
    ...allLocations
      .filter((loc) => !linkedLocations.some((l) => l.locationId === loc.id))
      .map((loc) => ({
        value: String(loc.id),
        label: loc.name,
      })),
  ];

  const safeAvatar = resolveSafeCoverUrl(imageUrl);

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
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[6px] border shadow-2xl"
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
            <User className="h-5 w-5" style={{ color: 'var(--pt-accent)' }} />
            <h2
              className="text-base font-bold"
              style={{ color: 'var(--pt-text)' }}
            >
              {initialCharacter
                ? t('characters.modal.editTitle')
                : t('characters.modal.createTitle')}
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
          className="flex-1 space-y-5 overflow-y-auto p-5"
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
                {t('characters.modal.nameLabel')}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('characters.modal.namePlaceholder')}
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
                {t('characters.modal.altNameLabel')}
              </label>
              <input
                type="text"
                value={alternativeName}
                onChange={(e) => setAlternativeName(e.target.value)}
                placeholder={t('characters.modal.altNamePlaceholder')}
                className="w-full rounded-[4px] border px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('characters.modal.ratingLabel')}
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
                {t('characters.modal.imagesLabel')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder={t('characters.modal.imageUrlPlaceholder')}
                  className="flex-1 rounded-[4px] border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--pt-bg)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                />
                <button
                  type="button"
                  onClick={handlePickLocalImage}
                  className="inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-2 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: 'var(--pt-surface-2)',
                    borderColor: 'var(--pt-border)',
                    color: 'var(--pt-text)',
                  }}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {t('characters.modal.fileBtn')}
                </button>
              </div>
              {safeAvatar ? (
                <div className="mt-2 flex items-center gap-2">
                  <img
                    src={safeAvatar}
                    alt=""
                    className="h-12 w-12 rounded-[4px] object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-xs text-red-400 hover:underline"
                  >
                    {t('common.delete')}
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium"
              style={{ color: 'var(--pt-muted)' }}
            >
              {t('characters.modal.descLabel')}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('characters.modal.descPlaceholder')}
              className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--pt-bg)',
                borderColor: 'var(--pt-border)',
                color: 'var(--pt-text)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('characters.modal.reviewLabel')}
              </label>
              <textarea
                rows={2}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder={t('characters.modal.reviewPlaceholder')}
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
                {t('characters.modal.notesLabel')}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('characters.modal.notesPlaceholder')}
                className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className="text-xs font-medium"
                style={{ color: 'var(--pt-muted)' }}
              >
                {t('characters.modal.secretsLabel')}
              </label>
              <button
                type="button"
                onClick={() => setShowSecrets((s) => !s)}
                className="inline-flex items-center gap-1 text-xs"
                style={{ color: 'var(--pt-accent)' }}
              >
                {showSecrets ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />{' '}
                    {t('characters.modal.hideSecrets')}
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />{' '}
                    {t('characters.modal.showSecrets')}
                  </>
                )}
              </button>
            </div>
            {showSecrets ? (
              <textarea
                rows={2}
                value={secrets}
                onChange={(e) => setSecrets(e.target.value)}
                placeholder={t('characters.modal.secretsPlaceholder')}
                className="w-full rounded-[4px] border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-bg)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
            ) : (
              <div
                onClick={() => setShowSecrets(true)}
                className="cursor-pointer rounded-[4px] border border-dashed px-3 py-2 text-xs"
                style={{
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-muted)',
                }}
              >
                {secrets
                  ? t('characters.modal.secretsHiddenHasText')
                  : t('characters.modal.secretsHiddenEmpty')}
              </div>
            )}
          </div>

          <div
            className="rounded-[4px] border p-3"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <label
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('characters.modal.projectsSectionTitle')}
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[200px] flex-1">
                <CustomSelect
                  value={selectedProjectIdToAdd}
                  onChange={setSelectedProjectIdToAdd}
                  options={availableItemsOptions}
                />
              </div>
              <button
                type="button"
                onClick={handleAddProjectLink}
                disabled={!selectedProjectIdToAdd}
                className="inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('common.add')}
              </button>
            </div>
            {linkedProjectIds.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {linkedProjectIds.map((pid) => {
                  const item = allItems.find((i) => i.id === pid);
                  return (
                    <div
                      key={pid}
                      className="flex items-center justify-between rounded-[4px] border px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-surface)',
                        borderColor: 'var(--pt-border)',
                      }}
                    >
                      <span
                        className="font-medium"
                        style={{ color: 'var(--pt-text)' }}
                      >
                        {item ? item.title : `#${pid}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveProjectLink(pid)}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="rounded-[4px] border p-3"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <label
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('characters.modal.locationsSectionTitle')}
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-[180px] flex-1">
                <CustomSelect
                  value={selectedLocationIdToAdd}
                  onChange={setSelectedLocationIdToAdd}
                  options={availableLocationsOptions}
                />
              </div>
              <input
                type="text"
                value={locationRelationToAdd}
                onChange={(e) => setLocationRelationToAdd(e.target.value)}
                placeholder={t('characters.modal.locationNotePlaceholder')}
                className="w-44 rounded-[4px] border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={handleAddLocationLink}
                disabled={!selectedLocationIdToAdd}
                className="inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--pt-accent)',
                  color: 'var(--pt-accent-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('common.add')}
              </button>
            </div>
            {linkedLocations.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {linkedLocations.map((l) => {
                  const loc = allLocations.find((x) => x.id === l.locationId);
                  return (
                    <div
                      key={l.locationId}
                      className="flex items-center justify-between rounded-[4px] border px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--pt-surface)',
                        borderColor: 'var(--pt-border)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        <MapPin
                          className="h-3.5 w-3.5"
                          style={{ color: 'var(--pt-accent)' }}
                        />
                        <span
                          className="font-medium"
                          style={{ color: 'var(--pt-text)' }}
                        >
                          {loc ? loc.name : `#${l.locationId}`}
                        </span>
                        {l.relationType && (
                          <span style={{ color: 'var(--pt-muted)' }}>
                            • {l.relationType}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveLocationLink(l.locationId)}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="rounded-[4px] border p-3"
            style={{
              backgroundColor: 'var(--pt-bg)',
              borderColor: 'var(--pt-border)',
            }}
          >
            <label
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--pt-text)' }}
            >
              {t('characters.modal.tagsSectionTitle')}
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {combinedTags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleTag(tag.id)}
                    className="rounded-[3px] border px-2 py-0.5 text-xs transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'var(--pt-accent-soft)'
                        : 'var(--pt-surface)',
                      borderColor: active
                        ? 'var(--pt-accent)'
                        : 'var(--pt-border)',
                      color: active ? 'var(--pt-accent)' : 'var(--pt-muted)',
                    }}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateInlineTag();
                  }
                }}
                placeholder={t('characters.modal.newTagPlaceholder')}
                className="flex-1 rounded-[4px] border px-2.5 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--pt-surface)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              />
              <button
                type="button"
                onClick={handleCreateInlineTag}
                className="rounded-[4px] border px-2.5 py-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--pt-surface-2)',
                  borderColor: 'var(--pt-border)',
                  color: 'var(--pt-text)',
                }}
              >
                {t('characters.modal.createTagBtn')}
              </button>
            </div>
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
              {initialCharacter
                ? t('common.saveChanges')
                : t('characters.modal.submitCreate')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
