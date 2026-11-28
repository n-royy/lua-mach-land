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

  const outfitHex = ROBE_COLORS.find((r) => r.id === robeColor)?.hex ?? '#EDE4D3';
  const accentHex = ACCENT_COLORS.find((a) => a.id === accentColor)?.hex ?? '#F59E0B';
  const skinHex = SKIN_TONES.find((s) => s.id === skinTone)?.hex ?? '#E3B694';
  const hairHex = HAIR_COLORS.find((h) => h.id === hairColor)?.hex ?? '#1B1817';
  const scalePreview = BODY_SCALES.find((b) => b.id === bodyScale)?.scale ?? 1.0;

  const isStreetSneaker =
    normOutfit === 'm_street_hoodie' ||
    normOutfit === 'm_bomber' ||
    normOutfit === 'f_street_crop' ||
    normOutfit === 'f_street_hoodie';
  const shoeHex = isStreetSneaker ? '#F1EFEA' : isFemale && normOutfit === 'f_aodai' ? '#E5D6C5' : '#1E1713';

  const pantsHex =
    normOutfit === 'm_robe' || normOutfit === 'f_robe' || normOutfit === 'm_suit'
      ? outfitHex
      : normOutfit === 'm_aodai' || normOutfit === 'f_aodai'
        ? '#F4EFE6'
        : normOutfit === 'm_bomber'
          ? '#2B3D5A'
          : '#252933';

  const bareLegs =
    normOutfit === 'f_dress' || normOutfit === 'f_blazer' || normOutfit === 'f_street_crop';
  const legFill = bareLegs ? skinHex : pantsHex;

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

  // Silhouette proportions for Male vs Female preview
  const shoulderHalf = isFemale ? 21 : 27;
  const waistHalf = isFemale ? 14 : 21;
  const hipHalf = isFemale ? 21 : 20;
  const legW = isFemale ? 11 : 13;
  const legLeftX = isFemale ? 96 : 93;
  const legRightX = isFemale ? 113 : 114;
  const armStroke = isFemale ? 9 : 11;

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

                {/* Reactive full-body humanoid SVG preview reflecting Male/Female & all 16 outfits */}
                <svg
                  viewBox="0 0 220 272"
                  className="my-2 h-60 w-48"
                  aria-label="Xem trước nhân vật 3D"
                >
                  <defs>
                    <radialGradient id="previewAura" cx="50%" cy="48%" r="48%">
                      <stop offset="0%" stopColor={accentHex} stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#0D0B0A" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="110" cy="134" r="96" fill="url(#previewAura)" />

                  {/* Ground shadow */}
                  <ellipse cx="110" cy="246" rx="52" ry="10.5" fill="rgba(0,0,0,0.65)" />
                  <ellipse
                    cx="110"
                    cy="246"
                    rx="46"
                    ry="8.5"
                    fill="none"
                    stroke="#F59E0B"
                    strokeOpacity="0.45"
                    strokeWidth="1.6"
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
                    transform={`translate(110, 242) scale(${scalePreview * (isFemale ? 0.96 : 1.0)}) translate(-110, -242)`}
                  >
                    {/* Back Hair Layers for Long / Wavy / Bob / Ponytail */}
                    {(hairStyle === 'long' || hairStyle === 'wavy') && (
                      <path
                        d={
                          hairStyle === 'wavy'
                            ? 'M86 64 Q77 96 84 128 Q94 134 110 130 Q126 134 136 128 Q143 96 134 64 Z'
                            : 'M88 64 Q83 98 87 126 L133 126 Q137 98 132 64 Z'
                        }
                        fill={hairHex}
                      />
                    )}
                    {hairStyle === 'bob' && (
                      <path
                        d="M88 64 Q84 82 90 95 L130 95 Q136 82 132 64 Z"
                        fill={hairHex}
                      />
                    )}
                    {hairStyle === 'ponytail' && (
                      <g>
                        <path
                          d="M118 52 Q138 66 132 104 Q122 96 116 74 Z"
                          fill={hairHex}
                        />
                        <circle cx="122" cy="54" r="4.5" fill={accentHex} />
                      </g>
                    )}

                    {/* Legs & Footwear */}
                    {posture === 'kneeling' ? (
                      <>
                        <rect x={legLeftX} y="176" width={legW} height="44" rx="5.5" fill={legFill} />
                        <rect x={legRightX} y="176" width={legW} height="44" rx="5.5" fill={legFill} />
                      </>
                    ) : posture === 'seated' ? (
                      <>
                        <rect x={legLeftX} y="172" width={legW} height="60" rx="5.5" fill={legFill} />
                        <rect x={legRightX} y="172" width={legW} height="60" rx="5.5" fill={legFill} />
                        {normOutfit === 'f_street_crop' && (
                          <>
                            <rect x={legLeftX - 0.5} y="218" width={legW + 1} height="13" rx="2" fill="#F6F3EC" />
                            <rect x={legRightX - 0.5} y="218" width={legW + 1} height="13" rx="2" fill="#F6F3EC" />
                          </>
                        )}
                        <rect x={legLeftX - 2} y="229" width={legW + 4} height="8" rx="4" fill={shoeHex} />
                        <rect x={legRightX - 2} y="229" width={legW + 4} height="8" rx="4" fill={shoeHex} />
                      </>
                    ) : (
                      <>
                        <rect x={legLeftX} y="156" width={legW} height="78" rx="5.5" fill={legFill} />
                        <rect x={legRightX} y="156" width={legW} height="78" rx="5.5" fill={legFill} />
                        {normOutfit === 'f_street_crop' && (
                          <>
                            <rect x={legLeftX - 0.5} y="219" width={legW + 1} height="14" rx="2" fill="#F6F3EC" />
                            <rect x={legRightX - 0.5} y="219" width={legW + 1} height="14" rx="2" fill="#F6F3EC" />
                          </>
                        )}
                        <rect x={legLeftX - 2} y="231" width={legW + 4} height="8" rx="4" fill={shoeHex} />
                        <rect x={legRightX - 2} y="231" width={legW + 4} height="8" rx="4" fill={shoeHex} />
                      </>
                    )}

                    {/* Lower Outfit Silhouettes: Skirts, Dresses, Coats, Áo Dài, Robes */}
                    {normOutfit === 'f_dress' && (
                      <g>
                        <path
                          d="M95 148 L125 148 L142 208 L78 208 Z"
                          fill={outfitHex}
                          stroke="rgba(255,255,255,0.14)"
                          strokeWidth="1.2"
                        />
                        <line x1="80" y1="204" x2="140" y2="204" stroke={accentHex} strokeWidth="2.5" />
                      </g>
                    )}
                    {normOutfit === 'f_coat_dress' && (
                      <path
                        d="M93 148 L127 148 L140 206 L80 206 Z"
                        fill={outfitHex}
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="1.2"
                      />
                    )}
                    {normOutfit === 'f_cardigan' && (
                      <g>
                        <path
                          d="M94 148 L126 148 L141 218 L79 218 Z"
                          fill={pantsHex}
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="1.2"
                        />
                        <line x1="81" y1="214" x2="139" y2="214" stroke={accentHex} strokeWidth="2.2" />
                      </g>
                    )}
                    {normOutfit === 'f_blazer' && (
                      <path
                        d="M95 149 L125 149 L132 188 L88 188 Z"
                        fill={pantsHex}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="1.2"
                      />
                    )}
                    {normOutfit === 'f_street_crop' && (
                      <g>
                        <path
                          d="M95 148 L125 148 L136 182 L84 182 Z"
                          fill={pantsHex}
                          stroke="rgba(255,255,255,0.14)"
                          strokeWidth="1.2"
                        />
                        <line x1="98" y1="150" x2="92" y2="181" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="110" y1="150" x2="110" y2="181" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="122" y1="150" x2="128" y2="181" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="86" y1="178" x2="134" y2="178" stroke={accentHex} strokeWidth="2.4" />
                      </g>
                    )}
                    {normOutfit === 'f_street_hoodie' && (
                      <path
                        d="M88 144 L132 144 L135 174 L85 174 Z"
                        fill={outfitHex}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="1.2"
                      />
                    )}
                    {(normOutfit === 'm_aodai' ||
                      normOutfit === 'f_aodai' ||
                      normOutfit === 'm_robe' ||
                      normOutfit === 'f_robe' ||
                      normOutfit === 'm_trench') && (
                      <path
                        d={
                          normOutfit === 'm_trench'
                            ? 'M86 150 L134 150 L138 195 L82 195 Z'
                            : isFemale
                              ? 'M94 148 L126 148 L134 220 L86 220 Z'
                              : 'M88 150 L132 150 L137 218 L83 218 Z'
                        }
                        fill={outfitHex}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="1.2"
                      />
                    )}

                    {/* Upper Torso (Gender-contoured) */}
                    <path
                      d={
                        isFemale
                          ? `M${110 - shoulderHalf} 102 Q110 96 ${110 + shoulderHalf} 102 L${110 + waistHalf} 145 L${110 + hipHalf} 156 L${110 - hipHalf} 156 L${110 - waistHalf} 145 Z`
                          : `M${110 - shoulderHalf} 101 Q110 95 ${110 + shoulderHalf} 101 L${110 + waistHalf} 157 L${110 - waistHalf} 157 Z`
                      }
                      fill={outfitHex}
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="1.3"
                    />

                    {/* Style-Specific Upper Torso Details */}
                    {normOutfit === 'm_suit' && (
                      <g>
                        <polygon points="101,100 119,100 110,130" fill="#F7F3EA" />
                        <polygon points="108,104 112,104 113,134 110,139 107,134" fill={accentHex} />
                        <rect x="118" y="114" width="9" height="3" rx="1" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'm_shirt' && (
                      <g>
                        <ellipse cx="110" cy="101" rx="14" ry="4.5" fill="none" stroke={accentHex} strokeWidth="2.8" />
                        <rect x="108" y="104" width="4" height="48" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {(normOutfit === 'm_street_hoodie' || normOutfit === 'f_street_hoodie') && (
                      <g>
                        <rect x={isFemale ? 93 : 87} y="116" width={isFemale ? 34 : 46} height="6" rx="2" fill={accentHex} />
                        <line x1="104" y1="101" x2="104" y2="124" stroke="#F7F3EA" strokeWidth="2" strokeLinecap="round" />
                        <line x1="116" y1="101" x2="116" y2="124" stroke="#F7F3EA" strokeWidth="2" strokeLinecap="round" />
                        <rect x="96" y="139" width="28" height="14" rx="4" fill="rgba(0,0,0,0.22)" />
                      </g>
                    )}
                    {normOutfit === 'm_bomber' && (
                      <g>
                        <rect x="103" y="100" width="14" height="54" fill="#F7F3EA" />
                        <ellipse cx="110" cy="100" rx="15" ry="4.5" fill="none" stroke={accentHex} strokeWidth="3.2" />
                        <rect x="89" y="150" width="42" height="6" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {(normOutfit === 'm_aodai' || normOutfit === 'f_aodai') && (
                      <g>
                        <rect x="102" y="92" width="16" height="9" rx="3" fill={accentHex} />
                        <line x1="116" y1="102" x2="125" y2="144" stroke={accentHex} strokeWidth="2.8" />
                        <circle cx="110" cy="116" r="4" fill={accentHex} />
                      </g>
                    )}
                    {(normOutfit === 'm_robe' || normOutfit === 'f_robe') && (
                      <g>
                        <rect x="97" y="100" width="6.5" height="52" rx="3" fill={accentHex} />
                        <rect x="116.5" y="100" width="6.5" height="52" rx="3" fill={accentHex} />
                        <rect x={isFemale ? 95 : 89} y="146" width={isFemale ? 30 : 42} height="4.5" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {(normOutfit === 'm_trench' || normOutfit === 'f_coat_dress') && (
                      <g>
                        <ellipse cx="110" cy="100" rx="17" ry="6" fill={accentHex} />
                        <rect x="112" y="102" width="9" height="31" rx="4" fill={accentHex} />
                        <circle cx="104" cy="134" r="2.2" fill="rgba(0,0,0,0.38)" />
                        <circle cx="116" cy="134" r="2.2" fill="rgba(0,0,0,0.38)" />
                        <rect x={isFemale ? 95 : 89} y="145" width={isFemale ? 30 : 42} height="4.5" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'm_sweater' && (
                      <g>
                        <rect x="101" y="91" width="18" height="11" rx="4" fill="rgba(0,0,0,0.22)" />
                        <rect x="86" y="114" width="48" height="8" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'f_dress' && (
                      <g>
                        <path d="M99 100 Q110 112 121 100 Z" fill={skinHex} />
                        <path d="M100 102 Q110 111 120 102" fill="none" stroke={accentHex} strokeWidth="2.2" />
                        <rect x="95" y="143" width="30" height="5" rx="2.5" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'f_blazer' && (
                      <g>
                        <rect x="103" y="100" width="14" height="48" fill="#F7F3EA" />
                        <polygon points="103,106 117,106 110,113" fill={accentHex} />
                        <rect x="106" y="105" width="8" height="4" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'f_street_crop' && (
                      <g>
                        <rect x="101" y="100" width="18" height="47" fill="#F7F3EA" />
                        <rect x="94" y="138" width="32" height="4.5" rx="2" fill={accentHex} />
                      </g>
                    )}
                    {normOutfit === 'f_cardigan' && (
                      <g>
                        <rect x="103" y="100" width="14" height="48" fill="#F7F3EA" />
                        <ellipse cx="110" cy="100" rx="13" ry="4" fill="none" stroke={accentHex} strokeWidth="2.6" />
                        <circle cx="116" cy="116" r="2" fill={accentHex} />
                        <circle cx="116" cy="126" r="2" fill={accentHex} />
                        <circle cx="116" cy="136" r="2" fill={accentHex} />
                      </g>
                    )}

                    {/* Arms */}
                    <path
                      d={
                        posture === 'kneeling' || posture === 'candle'
                          ? `M${110 - shoulderHalf + 1} 106 Q78 128 104 134`
                          : posture === 'seated'
                            ? `M${110 - shoulderHalf + 1} 106 Q78 136 102 152`
                            : `M${110 - shoulderHalf + 1} 106 L${isFemale ? 82 : 77} 152`
                      }
                      fill="none"
                      stroke={normOutfit === 'f_dress' ? skinHex : outfitHex}
                      strokeWidth={armStroke}
                      strokeLinecap="round"
                    />
                    <path
                      d={
                        posture === 'kneeling' || posture === 'candle'
                          ? `M${110 + shoulderHalf - 1} 106 Q142 128 116 134`
                          : posture === 'seated'
                            ? `M${110 + shoulderHalf - 1} 106 Q142 136 118 152`
                            : `M${110 + shoulderHalf - 1} 106 L${isFemale ? 138 : 143} 152`
                      }
                      fill="none"
                      stroke={normOutfit === 'f_dress' ? skinHex : outfitHex}
                      strokeWidth={armStroke}
                      strokeLinecap="round"
                    />
                    {/* Short sleeve caps for f_dress */}
                    {normOutfit === 'f_dress' && (
                      <>
                        <circle cx={110 - shoulderHalf} cy="108" r="6" fill={outfitHex} />
                        <circle cx={110 + shoulderHalf} cy="108" r="6" fill={outfitHex} />
                      </>
                    )}

                    {/* Hands */}
                    {posture === 'standing' ? (
                      <>
                        <circle cx={isFemale ? 82 : 77} cy="156" r={isFemale ? 4.8 : 5.5} fill={skinHex} />
                        <circle cx={isFemale ? 138 : 143} cy="156" r={isFemale ? 4.8 : 5.5} fill={skinHex} />
                      </>
                    ) : (
                      <circle
                        cx="110"
                        cy={posture === 'seated' ? 152 : 134}
                        r={isFemale ? 6.8 : 7.5}
                        fill={skinHex}
                      />
                    )}

                    {/* Held Candle */}
                    {posture === 'candle' && (
                      <g>
                        <rect x="107" y="106" width="6" height="22" rx="2" fill="#FFF3D8" />
                        <circle cx="110" cy="98" r="12" fill="#F59E0B" fillOpacity="0.32" />
                        <path d="M110 89 Q114 97 110 104 Q106 97 110 89 Z" fill="#FDE68A" />
                      </g>
                    )}

                    {/* Neck */}
                    <rect
                      x={isFemale ? 104.5 : 103}
                      y="84"
                      width={isFemale ? 11 : 14}
                      height="14"
                      rx="5"
                      fill={skinHex}
                    />

                    {/* Head */}
                    <ellipse
                      cx="110"
                      cy="70"
                      rx={isFemale ? 17.5 : 19}
                      ry={isFemale ? 21 : 22}
                      fill={skinHex}
                    />

                    {/* Eyes, Brows & Female Lashes/Lips */}
                    <circle cx="103.5" cy="70" r={isFemale ? 2.1 : 1.9} fill="#1B1411" />
                    <circle cx="116.5" cy="70" r={isFemale ? 2.1 : 1.9} fill="#1B1411" />
                    {isFemale ? (
                      <>
                        <path d="M100 67.5 Q103.5 66 106 68" fill="none" stroke="#1B1411" strokeWidth="1.2" strokeLinecap="round" />
                        <path d="M114 68 Q116.5 66 120 67.5" fill="none" stroke="#1B1411" strokeWidth="1.2" strokeLinecap="round" />
                        <ellipse cx="110" cy="80.5" rx="3.4" ry="1.4" fill="#C97B84" />
                      </>
                    ) : (
                      <>
                        <line x1="100" y1="65" x2="106.5" y2="65.5" stroke={hairHex} strokeWidth="2.1" strokeLinecap="round" />
                        <line x1="113.5" y1="65.5" x2="120" y2="65" stroke={hairHex} strokeWidth="2.1" strokeLinecap="round" />
                      </>
                    )}

                    {/* Front Hair / Hood */}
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
                          d="M91 67 Q92 46 110 46 Q128 46 129 67 Q121 57 110 57 Q99 57 91 67 Z"
                          fill={hairHex}
                        />
                        {hairStyle === 'parted' && (
                          <path
                            d="M92 65 Q104 56 108 64 Q116 54 128 65"
                            fill="none"
                            stroke={hairHex}
                            strokeWidth="5.5"
                            strokeLinecap="round"
                          />
                        )}
                        {hairStyle === 'undercut' && (
                          <path
                            d="M96 55 Q110 38 124 53 Q115 50 100 56 Z"
                            fill={hairHex}
                          />
                        )}
                        {hairStyle === 'bun' && (
                          <g>
                            <circle cx="110" cy="42" r="8.5" fill={hairHex} />
                            <ellipse cx="110" cy="48" rx="9" ry="2.2" fill={accentHex} />
                          </g>
                        )}
                        {(hairStyle === 'long' || hairStyle === 'wavy' || hairStyle === 'bob') && (
                          <>
                            <path d="M92 64 Q89 79 93 92" fill="none" stroke={hairHex} strokeWidth="4.5" strokeLinecap="round" />
                            <path d="M128 64 Q131 79 127 92" fill="none" stroke={hairHex} strokeWidth="4.5" strokeLinecap="round" />
                          </>
                        )}
                      </>
                    )}
                  </g>
                </svg>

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
