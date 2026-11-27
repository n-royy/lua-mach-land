import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Dices, Flame, Sparkles, UserCheck, X } from 'lucide-react';
import {
  ACCENT_COLORS,
  BODY_SCALES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_STYLES,
  POSTURE_OPTIONS,
  ROBE_COLORS,
  SKIN_TONES,
  type SanctuaryId,
} from '../data/prayers';
import type {
  AccentColorId,
  BodyScaleId,
  CharacterDoc,
  HairColorId,
  HairStyleId,
  OutfitStyleId,
  PrayerPostureId,
  RobeColorId,
  SkinToneId,
} from '../firebase/firestoreService';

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
  const [outfitStyle, setOutfitStyle] = useState<OutfitStyleId>('casual');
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
      setCharacterName(existingCharacter.characterName);
      setOutfitStyle(existingCharacter.outfitStyle ?? 'casual');
      setRobeColor(existingCharacter.robeColor);
      setAccentColor(existingCharacter.accentColor ?? 'gold');
      setBodyScale(existingCharacter.bodyScale ?? 'standard');
      setSkinTone(existingCharacter.skinTone);
      setHairColor(existingCharacter.hairColor);
      setHairStyle(existingCharacter.hairStyle);
      setPosture(existingCharacter.posture);
    } else {
      setCharacterName(defaultName || 'Người hành hương');
    }
  }, [open, existingCharacter, defaultName]);

  const outfitHex = ROBE_COLORS.find((r) => r.id === robeColor)?.hex ?? '#EDE4D3';
  const accentHex = ACCENT_COLORS.find((a) => a.id === accentColor)?.hex ?? '#F59E0B';
  const skinHex = SKIN_TONES.find((s) => s.id === skinTone)?.hex ?? '#E3B694';
  const hairHex = HAIR_COLORS.find((h) => h.id === hairColor)?.hex ?? '#1B1817';
  const pantsHex =
    outfitStyle === 'robe' ? outfitHex : outfitStyle === 'aodai' ? '#F4EFE6' : '#262A34';
  const scalePreview = BODY_SCALES.find((b) => b.id === bodyScale)?.scale ?? 1.0;

  const handleRandomize = () => {
    setOutfitStyle(pickRandom(OUTFIT_STYLES));
    setRobeColor(pickRandom(ROBE_COLORS));
    setAccentColor(pickRandom(ACCENT_COLORS));
    setBodyScale(pickRandom(BODY_SCALES));
    setSkinTone(pickRandom(SKIN_TONES));
    setHairColor(pickRandom(HAIR_COLORS));
    setHairStyle(pickRandom(HAIR_STYLES));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = characterName.trim() || 'Người hành hương';
    await onSave({
      characterName: cleanedName,
      robeColor,
      outfitStyle,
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0B0A]/82 p-3 sm:p-6 overflow-y-auto"
        >
          <motion.div
            key="char-creator-card"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="char-creator-title"
            className="relative w-full max-w-4xl rounded-2xl border border-[#F5F0E6]/14 bg-[#14100E]/96 p-5 sm:p-7 shadow-[0_28px_72px_rgba(0,0,0,0.8)] my-auto max-h-[92vh] overflow-y-auto"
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

            <div className="mb-5 pr-10 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] tracking-[0.16em] text-[#F59E0B]/85">
                  Tùy chỉnh nhân vật 3D · Character Customization
                </p>
                <h2
                  id="char-creator-title"
                  className="mt-1 font-serif text-2xl sm:text-3xl font-normal text-[#F5F0E6]"
                >
                  Tinh chỉnh diện mạo & phong cách của bạn
                </h2>
              </div>

              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-3 py-1.5 text-xs text-[#F5F0E6]/82 hover:border-[#F59E0B]/45 hover:text-[#FDE68A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Dices className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Phối ngẫu nhiên</span>
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch"
            >
              {/* Left Live Full-Body Humanoid Preview */}
              <div className="md:col-span-4 flex flex-col items-center justify-between rounded-2xl border border-[#F5F0E6]/10 bg-[#0D0B0A]/85 p-4 sm:p-5">
                <div className="w-full text-center">
                  <span className="inline-block rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1 text-xs text-[#FDE68A] truncate max-w-full">
                    {characterName.trim() || 'Người hành hương'}
                  </span>
                </div>

                {/* Reactive full-body humanoid SVG preview reflecting every customization choice */}
                <svg
                  viewBox="0 0 220 270"
                  className="my-2 h-56 w-44"
                  aria-label="Xem trước nhân vật 3D"
                >
                  <defs>
                    <radialGradient id="previewAura" cx="50%" cy="48%" r="48%">
                      <stop offset="0%" stopColor={accentHex} stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#0D0B0A" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="110" cy="132" r="96" fill="url(#previewAura)" />

                  {/* Ground shadow */}
                  <ellipse cx="110" cy="244" rx="54" ry="11" fill="rgba(0,0,0,0.65)" />
                  <ellipse
                    cx="110"
                    cy="244"
                    rx="48"
                    ry="9"
                    fill="none"
                    stroke="#F59E0B"
                    strokeOpacity="0.45"
                    strokeWidth="1.8"
                  />

                  {/* Optional wooden pew bench when seated or kneeler when kneeling */}
                  {posture === 'seated' && (
                    <g>
                      <rect x="52" y="168" width="116" height="10" rx="3" fill="#7C5030" />
                      <rect x="58" y="164" width="104" height="5" rx="2" fill="#7E2828" />
                    </g>
                  )}
                  {posture === 'kneeling' && (
                    <rect x="64" y="220" width="92" height="14" rx="5" fill="#7E2828" />
                  )}

                  <g
                    transform={`translate(110, 240) scale(${scalePreview}) translate(-110, -240)`}
                  >
                    {/* Legs & Shoes */}
                    {posture === 'kneeling' ? (
                      <>
                        <rect x="92" y="176" width="14" height="44" rx="6" fill={pantsHex} />
                        <rect x="114" y="176" width="14" height="44" rx="6" fill={pantsHex} />
                      </>
                    ) : posture === 'seated' ? (
                      <>
                        <rect x="92" y="172" width="14" height="60" rx="6" fill={pantsHex} />
                        <rect x="114" y="172" width="14" height="60" rx="6" fill={pantsHex} />
                        <rect x="90" y="229" width="17" height="8" rx="4" fill="#1E1713" />
                        <rect x="113" y="229" width="17" height="8" rx="4" fill="#1E1713" />
                      </>
                    ) : (
                      <>
                        <rect x="93" y="156" width="13" height="78" rx="6" fill={pantsHex} />
                        <rect x="114" y="156" width="13" height="78" rx="6" fill={pantsHex} />
                        <rect x="91" y="231" width="16" height="8" rx="4" fill="#1E1713" />
                        <rect x="113" y="231" width="16" height="8" rx="4" fill="#1E1713" />
                      </>
                    )}

                    {/* Draped front tunic / coat / Áo Dài panel */}
                    {(outfitStyle === 'robe' ||
                      outfitStyle === 'aodai' ||
                      outfitStyle === 'coat') && (
                      <path
                        d={
                          outfitStyle === 'coat'
                            ? 'M86 150 L134 150 L138 192 L82 192 Z'
                            : 'M88 150 L132 150 L138 220 L82 220 Z'
                        }
                        fill={outfitHex}
                        fillOpacity={outfitStyle === 'aodai' ? 0.96 : 1}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="1.2"
                      />
                    )}

                    {/* Upper Torso */}
                    <path
                      d="M84 102 Q110 95 136 102 L131 158 L89 158 Z"
                      fill={outfitHex}
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="1.3"
                    />

                    {/* Accent Scarf / Collar / Stole / Trim */}
                    {outfitStyle === 'coat' && (
                      <>
                        <ellipse cx="110" cy="100" rx="18" ry="6" fill={accentHex} />
                        <rect x="112" y="102" width="10" height="32" rx="4" fill={accentHex} />
                      </>
                    )}
                    {outfitStyle === 'robe' && (
                      <>
                        <rect x="96" y="100" width="7" height="52" rx="3" fill={accentHex} />
                        <rect x="117" y="100" width="7" height="52" rx="3" fill={accentHex} />
                      </>
                    )}
                    {outfitStyle === 'aodai' && (
                      <>
                        <rect x="101" y="92" width="18" height="10" rx="3" fill={accentHex} />
                        <line
                          x1="118"
                          y1="102"
                          x2="128"
                          y2="146"
                          stroke={accentHex}
                          strokeWidth="3"
                        />
                      </>
                    )}
                    {outfitStyle === 'casual' && (
                      <>
                        <ellipse
                          cx="110"
                          cy="101"
                          rx="14"
                          ry="4.5"
                          fill="none"
                          stroke={accentHex}
                          strokeWidth="3"
                        />
                        <rect x="107.5" y="104" width="5" height="46" rx="2" fill={accentHex} />
                      </>
                    )}

                    {/* Arms */}
                    <path
                      d={
                        posture === 'kneeling' || posture === 'candle'
                          ? 'M86 106 Q78 128 104 134'
                          : posture === 'seated'
                            ? 'M86 106 Q78 136 102 152'
                            : 'M86 106 L78 152'
                      }
                      fill="none"
                      stroke={outfitHex}
                      strokeWidth="11"
                      strokeLinecap="round"
                    />
                    <path
                      d={
                        posture === 'kneeling' || posture === 'candle'
                          ? 'M134 106 Q142 128 116 134'
                          : posture === 'seated'
                            ? 'M134 106 Q142 136 118 152'
                            : 'M134 106 L142 152'
                      }
                      fill="none"
                      stroke={outfitHex}
                      strokeWidth="11"
                      strokeLinecap="round"
                    />

                    {/* Hands */}
                    {posture === 'standing' ? (
                      <>
                        <circle cx="78" cy="156" r="5.5" fill={skinHex} />
                        <circle cx="142" cy="156" r="5.5" fill={skinHex} />
                      </>
                    ) : (
                      <circle
                        cx="110"
                        cy={posture === 'seated' ? 152 : 134}
                        r="7.5"
                        fill={skinHex}
                      />
                    )}

                    {/* Candle when posture === 'candle' */}
                    {posture === 'candle' && (
                      <g>
                        <rect x="107" y="106" width="6" height="22" rx="2" fill="#FFF3D8" />
                        <circle cx="110" cy="98" r="12" fill="#F59E0B" fillOpacity="0.32" />
                        <path d="M110 89 Q114 97 110 104 Q106 97 110 89 Z" fill="#FDE68A" />
                      </g>
                    )}

                    {/* Neck */}
                    <rect x="103" y="84" width="14" height="14" rx="5" fill={skinHex} />

                    {/* Long hair back layer */}
                    {hairStyle === 'long' && (
                      <path
                        d="M88 64 Q83 96 87 122 L133 122 Q137 96 132 64 Z"
                        fill={hairHex}
                      />
                    )}

                    {/* Head */}
                    <ellipse cx="110" cy="70" rx="19" ry="22" fill={skinHex} />

                    {/* Subtle Eyes */}
                    <circle cx="103" cy="70" r="1.9" fill="#1B1411" />
                    <circle cx="117" cy="70" r="1.9" fill="#1B1411" />

                    {/* Hair / Hood */}
                    {hairStyle === 'hooded' ? (
                      <path
                        d="M86 84 Q86 44 110 44 Q134 44 134 84 Q124 66 110 66 Q96 66 86 84 Z"
                        fill={outfitHex}
                        stroke="rgba(255,255,255,0.2)"
                        strokeWidth="1.4"
                      />
                    ) : (
                      <>
                        <path
                          d="M90 68 Q91 46 110 46 Q129 46 130 68 Q121 58 110 58 Q99 58 90 68 Z"
                          fill={hairHex}
                        />
                        {hairStyle === 'parted' && (
                          <path
                            d="M91 66 Q104 56 108 64 Q116 54 129 66"
                            fill="none"
                            stroke={hairHex}
                            strokeWidth="6"
                            strokeLinecap="round"
                          />
                        )}
                        {hairStyle === 'bun' && (
                          <circle cx="110" cy="43" r="8.5" fill={hairHex} />
                        )}
                      </>
                    )}
                  </g>
                </svg>

                <div className="space-y-1 text-center">
                  <p className="text-xs font-medium text-[#F5F0E6]/85">
                    {OUTFIT_STYLES.find((o) => o.id === outfitStyle)?.label}
                  </p>
                  <p className="text-[11px] text-[#F5F0E6]/52">
                    {POSTURE_OPTIONS.find((p) => p.id === posture)?.desc}
                  </p>
                </div>
              </div>

              {/* Right Customization Controls */}
              <div className="md:col-span-8 flex flex-col justify-between space-y-4">
                {/* Row 1: Character Name + Body Height */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor="char-name-input"
                      className="block text-xs text-[#F5F0E6]/72 mb-1.5"
                    >
                      Tên hiển thị / Display Name
                    </label>
                    <input
                      id="char-name-input"
                      type="text"
                      required
                      maxLength={40}
                      value={characterName}
                      onChange={(e) => setCharacterName(e.target.value)}
                      placeholder="Nhập tên của bạn..."
                      className="w-full rounded-xl border border-[#F5F0E6]/14 bg-[#0D0B0A]/80 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#F5F0E6]/32 focus:border-[#F59E0B]/60 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Vóc dáng / Height</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BODY_SCALES.map((bs) => (
                        <button
                          key={bs.id}
                          type="button"
                          onClick={() => setBodyScale(bs.id)}
                          className={`rounded-xl border px-2 py-2.5 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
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

                {/* Row 2: Outfit Style */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Kiểu trang phục / Outfit Style</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {OUTFIT_STYLES.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setOutfitStyle(o.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left text-[11px] transition-colors cursor-pointer ${
                          outfitStyle === o.id
                            ? 'border-[#F59E0B]/65 bg-[#F59E0B]/16 text-[#FDE68A]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/72 hover:border-[#F5F0E6]/25'
                        }`}
                      >
                        <span className="block font-medium truncate">{o.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 3: Primary Outfit Color + Accent Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Màu trang phục / Main Color</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ROBE_COLORS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRobeColor(r.id)}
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
                          <span className="truncate">{r.label.split(' / ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Màu khăn & viền / Accent</p>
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

                {/* Row 4: Skin Tone + Hair Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Tông da / Skin Tone</p>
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
                    <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Màu tóc / Hair Color</p>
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

                {/* Row 5: Hair Style */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Kiểu tóc / Hair Style</p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {HAIR_STYLES.map((hs) => (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={() => setHairStyle(hs.id)}
                        className={`rounded-xl border px-2 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          hairStyle === hs.id
                            ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#F5F0E6]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                        }`}
                      >
                        {hs.label.split(' / ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 6: Default Prayer Posture */}
                <div>
                  <p className="text-xs text-[#F5F0E6]/72 mb-1.5">Tư thế mặc định / Default Posture</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {POSTURE_OPTIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPosture(p.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          posture === p.id
                            ? 'border-[#F59E0B]/65 bg-[#F59E0B]/14 text-[#F5F0E6]'
                            : 'border-[#F5F0E6]/10 bg-[#0D0B0A]/55 text-[#F5F0E6]/70 hover:border-[#F5F0E6]/25'
                        }`}
                      >
                        {p.id === 'candle' ? (
                          <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-[#F5F0E6]/60" />
                        )}
                        <span className="truncate">{p.label.split(' / ')[0]}</span>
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
