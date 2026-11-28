import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Dices, Flame, Sparkles, UserCheck, X } from 'lucide-react';
import {
  ACCENT_COLORS,
  BODY_SCALES,
  CHARACTER_GENDERS,
  HAIR_COLORS,
  OUTFIT_STYLES,
  OUTFIT_STYLE_CATEGORIES,
  POSTURE_OPTIONS,
  ROBE_COLORS,
  SKIN_TONES,
  getHairStylesForGender,
  getOutfitCategory,
  getOutfitsForGenderAndCategory,
  resolveNormalizedOutfit,
  type OutfitStyleCategoryId,
  type SanctuaryId,
} from '../data/prayers';
import type {
  AccentColorId,
  BodyScaleId,
  CharacterDoc,
  CharacterGender,
  HairColorId,
  HairStyleId,
  OutfitStyleId,
  PrayerPostureId,
  RobeColorId,
  SkinToneId,
} from '../firebase/firestoreService';
import { CharacterPreview3D } from './CharacterPreview3D';

interface CharacterCreatorModalProps {
  open: boolean;
  existingCharacter: CharacterDoc | null;
  defaultName: string;
  activeSanctuary: SanctuaryId;
  activeScheduleId: string;
  saving: boolean;
  allowClose: boolean;
  onClose: () => void;
  onSave: (data: Omit<CharacterDoc, 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

function pickRandom<T>(arr: { id: T }[]): T {
  return arr[Math.floor(Math.random() * arr.length)].id;
}

export function CharacterCreatorModal({
  open,
  existingCharacter,
  defaultName,
  activeSanctuary,
  activeScheduleId,
  saving,
  allowClose,
  onClose,
  onSave,
}: CharacterCreatorModalProps) {
  const [characterName, setCharacterName] = useState(defaultName);
  const [gender, setGender] = useState<CharacterGender>('male');
  const [styleCategory, setStyleCategory] = useState<OutfitStyleCategoryId>('elegant');
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyleId>('m_suit');
  const [robeColor, setRobeColor] = useState<RobeColorId>('ivory');
  const [accentColor, setAccentColor] = useState<AccentColorId>('gold');
  const [bodyScale, setBodyScale] = useState<BodyScaleId>('standard');
  const [skinTone, setSkinTone] = useState<SkinToneId>('warm');
  const [hairColor, setHairColor] = useState<HairColorId>('obsidian');
  const [hairStyle, setHairStyle] = useState<HairStyleId>('short');
  const [posture, setPosture] = useState<PrayerPostureId>('seated');

  useEffect(() => {
    if (!open) return;
    if (existingCharacter) {
      const nextGender: CharacterGender = existingCharacter.gender ?? 'male';
      const normOutfit = resolveNormalizedOutfit(existingCharacter.outfitStyle, nextGender);
      const nextCategory = getOutfitCategory(normOutfit, nextGender);
      const allowedHairs = getHairStylesForGender(nextGender);
      const safeHair = allowedHairs.some((h) => h.id === existingCharacter.hairStyle)
        ? existingCharacter.hairStyle
        : allowedHairs[0].id;

      setCharacterName(existingCharacter.characterName);
      setGender(nextGender);
      setStyleCategory(nextCategory);
      setOutfitStyle(normOutfit);
      setRobeColor(existingCharacter.robeColor);
      setAccentColor(existingCharacter.accentColor ?? 'gold');
      setBodyScale(existingCharacter.bodyScale ?? 'standard');
      setSkinTone(existingCharacter.skinTone);
      setHairColor(existingCharacter.hairColor);
      setHairStyle(safeHair);
      setPosture(existingCharacter.posture);
    } else {
      setCharacterName(defaultName || 'Người hành hương');
    }
  }, [open, existingCharacter, defaultName]);

  const handleSelectGender = (nextGender: CharacterGender) => {
    if (nextGender === gender) return;
    setGender(nextGender);

    // Keep the same style category and switch to the corresponding gender outfit
    const matchingOutfits = getOutfitsForGenderAndCategory(nextGender, styleCategory);
    if (matchingOutfits.length > 0) {
      setOutfitStyle(matchingOutfits[0].id);
    }

    // Switch to a gender-matched hairstyle if current isn't in the new gender's list
    const allowedHairs = getHairStylesForGender(nextGender);
    if (!allowedHairs.some((h) => h.id === hairStyle)) {
      setHairStyle(nextGender === 'female' ? 'long' : 'short');
    }
  };

  const handleSelectStyleCategory = (nextCat: OutfitStyleCategoryId) => {
    setStyleCategory(nextCat);
    const matchingOutfits = getOutfitsForGenderAndCategory(gender, nextCat);
    if (matchingOutfits.length > 0 && !matchingOutfits.some((o) => o.id === outfitStyle)) {
      setOutfitStyle(matchingOutfits[0].id);
    }
  };

  const isFemale = gender === 'female';
  const normOutfit = resolveNormalizedOutfit(outfitStyle, gender);
  const currentCategoryOutfits = getOutfitsForGenderAndCategory(gender, styleCategory);
  const currentGenderHairStyles = getHairStylesForGender(gender);
  const activeOutfitMeta =
    OUTFIT_STYLES.find((o) => o.id === normOutfit) ?? currentCategoryOutfits[0];

  const previewCharacter: Omit<CharacterDoc, 'createdAt' | 'updatedAt'> = {
    uid: existingCharacter?.uid ?? 'preview-avatar',
    characterName: characterName.trim() || 'Người hành hương',
    gender,
    robeColor,
    outfitStyle: normOutfit,
    accentColor,
    bodyScale,
    skinTone,
    hairColor,
    hairStyle,
    posture,
    sanctuaryId: activeSanctuary,
    activeScheduleId,
    isAttending: true,
  };

  const handleRandomize = () => {
    const nextCat = pickRandom(OUTFIT_STYLE_CATEGORIES);
    const outfitsInCat = getOutfitsForGenderAndCategory(gender, nextCat);
    const allowedHairs = getHairStylesForGender(gender);
    setStyleCategory(nextCat);
    setOutfitStyle(pickRandom(outfitsInCat));
    setRobeColor(pickRandom(ROBE_COLORS));
    setAccentColor(pickRandom(ACCENT_COLORS));
    setBodyScale(pickRandom(BODY_SCALES));
    setSkinTone(pickRandom(SKIN_TONES));
    setHairColor(pickRandom(HAIR_COLORS));
    setHairStyle(pickRandom(allowedHairs));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = characterName.trim() || 'Người hành hương';
    await onSave({
      characterName: cleanedName,
      gender,
      robeColor,
      outfitStyle: normOutfit,
      accentColor,
      bodyScale,
      skinTone,
      hairColor,
      hairStyle,
      posture,
      sanctuaryId: activeSanctuary,
      activeScheduleId,
      isAttending: true,
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="char-creator-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (allowClose) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0B0A]/84 p-3 sm:p-5 overflow-y-auto"
        >
          <motion.div
            key="char-creator-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="char-creator-title"
            className="relative w-full max-w-5xl rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/97 p-4 sm:p-6 shadow-[0_28px_72px_rgba(0,0,0,0.82)] my-auto max-h-[93vh] overflow-y-auto"
          >
            {allowClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="absolute top-4 right-4 sm:top-5 sm:right-5 flex h-9 w-9 items-center justify-center rounded-full text-[#F5F0E6]/55 transition-colors hover:bg-[#F5F0E6]/10 hover:text-[#F5F0E6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Modal Header */}
            <div className="mb-4 pr-10 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#F59E0B]/85">
                  Tùy chỉnh nhân vật 3D · Nam & Nữ theo phong cách
                </p>
                <h2
                  id="char-creator-title"
                  className="mt-0.5 font-serif text-xl sm:text-2xl font-normal text-[#F5F0E6]"
                >
                  Chọn nhân vật & phối đồ theo style của bạn
                </h2>
              </div>

              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-3 py-2 text-xs text-[#F5F0E6]/85 hover:border-[#F59E0B]/50 hover:text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Dices className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Phối ngẫu nhiên</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
            >
              {/* Left Live Full-Body Humanoid Preview */}
              <div className="lg:col-span-4 flex flex-col items-center justify-between rounded-2xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/88 p-4 sm:p-5">
                <div className="w-full text-center space-y-1">
                  <p className="text-sm font-medium text-[#FDE68A] truncate">
                    {characterName.trim() || 'Người hành hương'}
                  </p>
                  <p className="text-[11px] text-[#F5F0E6]/58">
                    {isFemale ? 'Nhân vật Nữ' : 'Nhân vật Nam'}
                    <span aria-hidden="true"> · </span>
                    {OUTFIT_STYLE_CATEGORIES.find((c) => c.id === styleCategory)?.label}
                  </p>
                </div>

                {/* Interactive live 3D studio preview reflecting Male/Female & all 16 outfits */}
                <CharacterPreview3D character={previewCharacter} />

                <div className="space-y-1 text-center">
                  <p className="text-xs font-medium text-[#F5F0E6]/90">
                    {activeOutfitMeta?.label}
                  </p>
                  <p className="text-[11px] text-[#F5F0E6]/55 leading-relaxed">
                    {activeOutfitMeta?.desc}
                  </p>
                </div>
              </div>

              {/* Right Customization Controls */}
              <div className="lg:col-span-8 flex flex-col justify-between space-y-3.5">
                {/* Row 1: Character Selection (Nam / Nữ) */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Chọn nhân vật</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CHARACTER_GENDERS.map((g) => {
                      const active = gender === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleSelectGender(g.id)}
                          aria-pressed={active}
                          className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#F59E0B]/75 bg-[#F59E0B]/16 text-[#FDE68A]'
                              : 'border-[#F5F0E6]/12 bg-[#0D0B0A]/65 text-[#F5F0E6]/75 hover:border-[#F5F0E6]/28'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{g.label}</span>
                            <span
                              className={`text-[11px] ${
                                active ? 'text-[#F59E0B]' : 'text-[#F5F0E6]/40'
                              }`}
                            >
                              {active ? 'Đang chọn' : 'Chọn'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#F5F0E6]/55 truncate">
                            {g.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 2: Display Name + Body Scale */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor="char-name-input"
                      className="block text-xs text-[#F5F0E6]/75 mb-1.5"
                    >
                      Tên hiển thị
                    </label>
                    <input
                      id="char-name-input"
                      type="text"
                      required
                      maxLength={40}
                      value={characterName}
                      onChange={(e) => setCharacterName(e.target.value)}
                      placeholder="Nhập tên của bạn..."
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-3.5 py-2 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Vóc dáng</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BODY_SCALES.map((bs) => (
                        <button
                          key={bs.id}
                          type="button"
                          onClick={() => setBodyScale(bs.id)}
                          className={`rounded-xl border px-2 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                            bodyScale === bs.id
                              ? 'border-[#F59E0B]/65 bg-[#F59E0B]/16 text-[#FDE68A]'
                              : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                          }`}
                        >
                          {bs.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 3: Style Category Tabs + Gender-Corresponding Outfits */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#F5F0E6]/75">
                      Trang phục {isFemale ? 'Nữ' : 'Nam'} theo style
                    </p>
                    <div
                      role="tablist"
                      aria-label="Chọn phong cách trang phục"
                      className="flex flex-wrap items-center gap-1 rounded-xl bg-[#0D0B0A]/80 p-1 border border-[#F5F0E6]/10"
                    >
                      {OUTFIT_STYLE_CATEGORIES.map((cat) => {
                        const active = styleCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => handleSelectStyleCategory(cat.id)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#F59E0B]/22 text-[#FDE68A]'
                                : 'text-[#F5F0E6]/65 hover:text-[#F5F0E6]'
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {currentCategoryOutfits.map((o) => {
                      const active = normOutfit === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setOutfitStyle(o.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#F59E0B]/70 bg-[#F59E0B]/16 text-[#FDE68A]'
                              : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/78 hover:border-[#F5F0E6]/25'
                          }`}
                        >
                          <span className="block text-xs font-medium truncate">{o.label}</span>
                          <span className="mt-0.5 block text-[11px] text-[#F5F0E6]/52 line-clamp-1">
                            {o.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 4: Primary Outfit Color + Accent Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Màu trang phục chính</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {ROBE_COLORS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRobeColor(r.id)}
                          title={r.label}
                          className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                            robeColor === r.id
                              ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#F5F0E6]'
                              : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: r.hex }}
                          />
                          <span className="truncate">{r.label.split(' ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Màu phụ kiện & điểm nhấn</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ACCENT_COLORS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAccentColor(a.id)}
                          className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                            accentColor === a.id
                              ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#F5F0E6]'
                              : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: a.hex }}
                          />
                          <span className="truncate">{a.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 5: Skin Tone + Hair Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Tông da</p>
                    <div className="flex items-center gap-2">
                      {SKIN_TONES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSkinTone(s.id)}
                          title={s.label}
                          aria-label={s.label}
                          className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                            skinTone === s.id
                              ? 'border-[#F59E0B] scale-110'
                              : 'border-white/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: s.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Màu tóc</p>
                    <div className="flex items-center gap-2">
                      {HAIR_COLORS.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => setHairColor(h.id)}
                          title={h.label}
                          aria-label={h.label}
                          className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                            hairColor === h.id
                              ? 'border-[#F59E0B] scale-110'
                              : 'border-white/15 hover:scale-105'
                          }`}
                          style={{ backgroundColor: h.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 6: Gender-Curated Hair Style */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/75 mb-1.5">
                    Kiểu tóc {isFemale ? 'Nữ' : 'Nam'}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {currentGenderHairStyles.map((hs) => (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => setHairStyle(hs.id)}
                        className={`rounded-xl border px-2 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap truncate ${
                          hairStyle === hs.id
                            ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#FDE68A]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                        }`}
                      >
                        {hs.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 7: Default Prayer Posture */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/75 mb-1.5">Tư thế mặc định</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {POSTURE_OPTIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPosture(p.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          posture === p.id
                            ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#FDE68A]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                        }`}
                      >
                        {p.id === 'candle' ? (
                          <Flame className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-[#F5F0E6]/60 shrink-0" />
                        )}
                        <span className="truncate">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-end gap-3">
                  {allowClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-xl px-4 py-2.5 text-xs text-[#F5F0E6]/65 hover:text-[#F5F0E6] cursor-pointer"
                    >
                      Hủy
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#F59E0B]/60 bg-[#F59E0B]/22 px-5 py-2.5 text-xs font-medium text-[#F5F0E6] transition-colors hover:bg-[#F59E0B]/34 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="h-4 w-4 text-[#F59E0B]" />
                    <span>{saving ? 'Đang lưu...' : 'Lưu tùy chỉnh nhân vật'}</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
