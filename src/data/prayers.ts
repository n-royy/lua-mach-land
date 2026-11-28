import type {
  AccentColorId,
  BodyScaleId,
  CharacterGender,
  HairColorId,
  HairStyleId,
  OutfitStyleId,
  PrayerPostureId,
  RobeColorId,
  SkinToneId,
} from '../firebase/firestoreService';

export type SanctuaryId = 'taize' | 'rio' | 'notredame' | 'assisi';
export type DisplayLanguage = 'both' | 'vi' | 'en';
export type UserSiteZone = 'hub' | 'community' | 'solo' | 'recreation';
export type AppSiteMode = 'user' | 'admin';
export type HubPortalId = 'solo_chapel' | 'recreation';
export type ChurchPosture = 'kneel' | 'sit' | 'stand';

export type SacredCenterpieceId =
  | 'crucifix_altar'
  | 'jesus_grace'
  | 'virgin_mary'
  | 'saint_joseph'
  | 'sacred_heart'
  | 'taize_cross'
  | 'taize_peace';

export type LightingMoodId = 'warm' | 'golden' | 'sapphire' | 'moonlight';

export interface SacredCenterpieceOption {
  id: SacredCenterpieceId;
  nameVi: string;
  nameEn: string;
  categoryVi: string;
  categoryEn: string;
  descriptionVi: string;
  imageUrl: string;
  frameAccentHex: string;
}

export const SACRED_CENTERPIECES: SacredCenterpieceOption[] = [
  {
    id: 'crucifix_altar',
    nameVi: 'Tượng Thánh Giá Chúa Giêsu',
    nameEn: 'Sanctuary Crucifix',
    categoryVi: 'Thánh Giá',
    categoryEn: 'Crucifix',
    descriptionVi:
      'Tượng Thánh Giá gỗ óc chó điêu khắc trang nghiêm với tượng Chúa Giêsu chịu nạn bằng ngà cẩm thạch sáng dịu.',
    imageUrl: '/src/assets/images/statue_crucifix_altar_1795769738417.jpg',
    frameAccentHex: '#F59E0B',
  },
  {
    id: 'jesus_grace',
    nameVi: 'Tượng Chúa Giêsu Nhân Lành',
    nameEn: 'Christ of Mercy Statue',
    categoryVi: 'Tượng Chúa',
    categoryEn: 'Statue of Christ',
    descriptionVi:
      'Tượng cẩm thạch trắng Carrara với gương mặt nhân từ sắc nét và vòng tay rộng mở đón nhận mọi tâm hồn.',
    imageUrl: '/src/assets/images/statue_jesus_grace_1795766038623.jpg',
    frameAccentHex: '#F5B95B',
  },
  {
    id: 'virgin_mary',
    nameVi: 'Tượng Đức Mẹ Ban Ơn',
    nameEn: 'Our Lady of Grace Statue',
    categoryVi: 'Tượng Đức Mẹ',
    categoryEn: 'Statue of Virgin Mary',
    descriptionVi:
      'Tượng Đức Mẹ Maria gương mặt hiền hậu thanh thoát, áo choàng xanh ngà viền vàng dịu nhẹ trong ánh nến.',
    imageUrl: '/src/assets/images/statue_virgin_mary_1795766040854.jpg',
    frameAccentHex: '#93C5FD',
  },
  {
    id: 'saint_joseph',
    nameVi: 'Tượng Thánh Giuse',
    nameEn: 'Statue of Saint Joseph',
    categoryVi: 'Tượng Thánh Giuse',
    categoryEn: 'Statue of Saint Joseph',
    descriptionVi:
      'Tượng Thánh Cả Giuse tay cầm nhành huệ trắng thanh khiết, gương mặt hiền hòa che chở trong ánh nến nhà thờ.',
    imageUrl: '/src/assets/images/statue_saint_joseph_1795769738625.jpg',
    frameAccentHex: '#EAB308',
  },
  {
    id: 'sacred_heart',
    nameVi: 'Tượng Thánh Tâm Chúa Giêsu',
    nameEn: 'Sacred Heart of Jesus',
    categoryVi: 'Tượng Chúa',
    categoryEn: 'Statue of Christ',
    descriptionVi:
      'Tượng Thánh Tâm điêu khắc tinh xảo với ánh vàng tỏa sáng từ trái tim yêu thương và ánh nhìn bình an.',
    imageUrl: '/src/assets/images/statue_sacred_heart_1795766039895.jpg',
    frameAccentHex: '#F59E0B',
  },
  {
    id: 'taize_cross',
    nameVi: 'Thánh Giá Biểu Tượng Taizé',
    nameEn: 'Taizé Cross of Reconciliation',
    categoryVi: 'Ảnh Thánh Taizé',
    categoryEn: 'Taizé Sacred Icon',
    descriptionVi:
      'Thánh giá vẽ tay truyền thống cộng đoàn Taizé với sắc vàng son và ánh nến cầu nguyện dịu ấm.',
    imageUrl: '/src/assets/images/icon_taize_cross_1795766042047.jpg',
    frameAccentHex: '#EA8C3F',
  },
  {
    id: 'taize_peace',
    nameVi: 'Ảnh Thánh Ánh Sáng & Bình An Taizé',
    nameEn: 'Taizé Light & Dove of Peace',
    categoryVi: 'Ảnh Thánh Taizé',
    categoryEn: 'Taizé Sacred Art',
    descriptionVi:
      'Tác phẩm nghệ thuật thánh mô tả chim bồ câu bình an, bàn thờ nến ấm và nhánh ô-liu cầu nguyện.',
    imageUrl: '/src/assets/images/icon_taize_peace_light_1795766042051.jpg',
    frameAccentHex: '#FCD34D',
  },
];

export interface LightingMoodOption {
  id: LightingMoodId;
  labelVi: string;
  labelEn: string;
  swatchHex: string;
  exposureDelta: number;
  tintHex: number;
}

export const LIGHTING_MOODS: LightingMoodOption[] = [
  {
    id: 'warm',
    labelVi: 'Ánh Nến Ấm',
    labelEn: 'Warm Candlelight',
    swatchHex: '#F59E0B',
    exposureDelta: 0.04,
    tintHex: 0xffb347,
  },
  {
    id: 'golden',
    labelVi: 'Hoàng Hôn Vàng',
    labelEn: 'Golden Sunset',
    swatchHex: '#FB923C',
    exposureDelta: 0.08,
    tintHex: 0xffa652,
  },
  {
    id: 'sapphire',
    labelVi: 'Saphia Thánh Đường',
    labelEn: 'Cathedral Sapphire',
    swatchHex: '#818CF8',
    exposureDelta: 0.02,
    tintHex: 0x93a8ff,
  },
  {
    id: 'moonlight',
    labelVi: 'Ánh Trăng Tĩnh Lặng',
    labelEn: 'Quiet Moonlight',
    swatchHex: '#CBD5E1',
    exposureDelta: -0.02,
    tintHex: 0xcbd5f5,
  },
];

export interface SanctuaryConfig {
  id: SanctuaryId;
  name: string;
  nameEn: string;
  shortName: string;
  country: string;
  subtitle: string;
  subtitleEn: string;
  atmosphereLabel: string;
  defaultCenterpieceId: SacredCenterpieceId;
  defaultLightingMood: LightingMoodId;
}

export const SANCTUARIES: SanctuaryConfig[] = [
  {
    id: 'taize',
    name: 'Đồi Nến Ấm · Nguyện Đường Rừng Thông',
    nameEn: 'Pinewood Candlelight Sanctuary',
    shortName: 'Đồi Nến Ấm',
    country: 'Rừng Thông / Pinewood',
    subtitle: 'Nguyện đường gỗ mở rộng giữa rừng thông chạng vạng, đèn lồng ấm và biển nến dịu êm',
    subtitleEn: 'Spacious open-timber woodland chapel bathed in twilight lanterns and soft candlelight',
    atmosphereLabel: 'Mưa rừng nhẹ / Soft Forest Rain',
    defaultCenterpieceId: 'jesus_grace',
    defaultLightingMood: 'warm',
  },
  {
    id: 'rio',
    name: 'Đỉnh Mây Hoàng Hôn · Biển Mây Bình An',
    nameEn: 'Cloudtop Sunset Horizon',
    shortName: 'Đỉnh Mây Hoàng Hôn',
    country: 'Biển Mây / Above the Clouds',
    subtitle: 'Sân đá trắng rộng mở trên biển mây chiều tà, hồ gương vô cực và gió núi dịu nhẹ',
    subtitleEn: 'Expansive travertine terrace above drifting sunset clouds with a mirror infinity rim',
    atmosphereLabel: 'Gió biển mây / High Breeze',
    defaultCenterpieceId: 'sacred_heart',
    defaultLightingMood: 'golden',
  },
  {
    id: 'notredame',
    name: 'Vòm Kính Ánh Sáng · Thánh Đường Hoàng Hôn',
    nameEn: 'Cathedral of Aurora Glass',
    shortName: 'Vòm Kính Ánh Sáng',
    country: 'Thánh Đường / Grand Nave',
    subtitle: 'Đại sảnh vòm đá cao vút rộng thênh thang với luồng nắng xuyên qua khung kính hoa hồng',
    subtitleEn: 'Soaring vaulted sanctuary with luminous stained-glass sunbeams and hanging candle halos',
    atmosphereLabel: 'Chuông chiều ngân / Evening Chimes',
    defaultCenterpieceId: 'virgin_mary',
    defaultLightingMood: 'sapphire',
  },
  {
    id: 'assisi',
    name: 'Hồ Nguyệt Ảnh · Vườn Đom Đóm Đêm',
    nameEn: 'Moonlight Lake & Firefly Garden',
    shortName: 'Hồ Nguyệt Ảnh',
    country: 'Hồ Đêm / Alpine Lake',
    subtitle: 'Đảo đá nổi giữa mặt hồ trăng trong vắt, hoa đăng trôi nhẹ và hàng trăm đom đóm đêm',
    subtitleEn: 'Floating stone sanctuary on a moonlit alpine lake with glowing lotus lanterns and fireflies',
    atmosphereLabel: 'Sóng hồ đêm / Night Lake Ripples',
    defaultCenterpieceId: 'taize_cross',
    defaultLightingMood: 'moonlight',
  },
];

export interface UpcomingGameItem {
  id: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  categoryVi: string;
  playersLabel: string;
}

export const UPCOMING_GAMES: UpcomingGameItem[] = [
  {
    id: 'candle-harmony',
    titleVi: 'Xếp Nến Ánh Sáng',
    titleEn: 'Candlelight Harmony',
    descriptionVi:
      'Trò chơi giải đố nhẹ nhàng sắp xếp các ngọn nến cùng hòa âm tạo nên chuỗi ánh sáng bình an trước giờ kinh.',
    categoryVi: 'Giải đố thư giãn',
    playersLabel: '1 người · Đang phát triển',
  },
  {
    id: 'scripture-crossword',
    titleVi: 'Ô Chữ Lời Chúa',
    titleEn: 'Scripture Crossword',
    descriptionVi:
      'Khám phá các câu Kinh Thánh song ngữ Việt – Anh qua những ô chữ tinh tế giúp tâm trí tĩnh lặng.',
    categoryVi: 'Tri thức & Thư giãn',
    playersLabel: '1–4 người · Đang phát triển',
  },
  {
    id: 'cathedral-chimes',
    titleVi: 'Giai Điệu Chuông Nhà Thờ',
    titleEn: 'Cathedral Bell Chimes',
    descriptionVi:
      'Lắng nghe và gõ lại chuỗi âm thanh chuông đồng ngân vang theo giai điệu thánh ca Taizé chậm rãi.',
    categoryVi: 'Âm nhạc cảm thụ',
    playersLabel: '1 người · Đang phát triển',
  },
  {
    id: 'pilgrim-garden',
    titleVi: 'Khu Vườn Hành Hương Chung',
    titleEn: 'Shared Pilgrim Garden',
    descriptionVi:
      'Trò chuyện ôn hòa và cùng bạn bè gieo trồng nhánh ô-liu trong sân chờ trước khi chuông gọi vào nhà thờ.',
    categoryVi: 'Cộng đoàn chờ giờ',
    playersLabel: 'Nhiều người · Đang phát triển',
  },
];

export interface TaizeChantLine {
  vietnamese: string;
  english: string;
  /** Sung choir melody frequencies (Hz) for this phrase */
  melody: number[];
  /** Vowel sequence for formant choir synthesis */
  vowels: ('a' | 'e' | 'i' | 'o' | 'u')[];
}

export interface TaizeChant {
  id: string;
  titleVi: string;
  titleEn: string;
  chordKey: 'dm' | 'f' | 'am' | 'gm';
  lines: TaizeChantLine[];
}

export const TAIZE_CHANTS: TaizeChant[] = [
  {
    id: 'nothing-can-trouble',
    titleVi: 'Đừng Để Gì Làm Con Xao Xuyến',
    titleEn: 'Nothing Can Trouble',
    chordKey: 'dm',
    lines: [
      {
        vietnamese: 'Đừng để gì làm con xao xuyến, đừng để gì khiến con sợ hãi.',
        english: 'Nothing can trouble, nothing can frighten.',
        melody: [293.66, 329.63, 349.23, 329.63, 293.66, 261.63],
        vowels: ['a', 'o', 'a', 'e', 'o', 'u'],
      },
      {
        vietnamese: 'Ai giữ Chúa trong tâm hồn sẽ chẳng bao giờ thiếu thốn chi.',
        english: 'Those who seek God shall never go wanting.',
        melody: [349.23, 392.0, 440.0, 392.0, 349.23, 329.63],
        vowels: ['o', 'a', 'a', 'o', 'e', 'a'],
      },
      {
        vietnamese: 'Mọi sự trên đời rồi sẽ qua đi, chỉ một mình Chúa không hề thay đổi.',
        english: 'Everything passes, God alone remains unchanging.',
        melody: [329.63, 349.23, 392.0, 349.23, 329.63, 293.66],
        vowels: ['e', 'a', 'o', 'a', 'e', 'o'],
      },
      {
        vietnamese: 'Chỉ mình Chúa là đủ cho đời con nghỉ yên.',
        english: 'God alone fills us with lasting peace.',
        melody: [261.63, 293.66, 329.63, 293.66],
        vowels: ['o', 'a', 'i', 'a'],
      },
    ],
  },
  {
    id: 'where-love-is',
    titleVi: 'Đâu Có Tình Yêu Thương',
    titleEn: 'Where Charity and Love Prevail',
    chordKey: 'f',
    lines: [
      {
        vietnamese: 'Đâu có tình yêu thương và lòng nhân ái dịu hiền,',
        english: 'Live in charity and steadfast love,',
        melody: [349.23, 392.0, 440.0, 440.0, 392.0, 349.23],
        vowels: ['i', 'a', 'a', 'o', 'e', 'a'],
      },
      {
        vietnamese: 'Ở đấy có Đức Chúa Trời luôn hiện diện bên ta.',
        english: 'Live in charity; God will dwell with you.',
        melody: [392.0, 440.0, 523.25, 440.0, 392.0, 349.23],
        vowels: ['o', 'a', 'e', 'o', 'u', 'a'],
      },
      {
        vietnamese: 'Tình yêu thương quy tụ mọi tâm hồn nên một trong bình an.',
        english: 'Gathered in one spirit by a boundless love.',
        melody: [440.0, 392.0, 349.23, 329.63, 349.23],
        vowels: ['a', 'e', 'i', 'o', 'a'],
      },
      {
        vietnamese: 'Hãy thứ tha và trao nhau ánh sáng của hy vọng.',
        english: 'Forgive one another and share the quiet light of hope.',
        melody: [329.63, 349.23, 392.0, 349.23],
        vowels: ['o', 'a', 'i', 'o'],
      },
    ],
  },
  {
    id: 'bless-the-lord',
    titleVi: 'Hồn Tôi Ơi, Hãy Chúc Tụng Chúa',
    titleEn: 'Bless the Lord, My Soul',
    chordKey: 'am',
    lines: [
      {
        vietnamese: 'Hồn tôi ơi, hãy chúc tụng Chúa và ca ngợi Danh thánh Ngài.',
        english: 'Bless the Lord, my soul, and bless His holy name.',
        melody: [329.63, 392.0, 440.0, 440.0, 392.0, 329.63],
        vowels: ['e', 'o', 'a', 'o', 'e', 'a'],
      },
      {
        vietnamese: 'Chính Người dẫn dắt tôi bước vào nguồn sống bình an.',
        english: 'Bless the Lord, my soul, who leads me into life.',
        melody: [392.0, 440.0, 493.88, 440.0, 392.0, 329.63],
        vowels: ['o', 'i', 'a', 'o', 'i', 'a'],
      },
      {
        vietnamese: 'Lòng nhân hậu Chúa trải dài đến muôn ngàn thế hệ.',
        english: 'Your gentle mercy endures through every generation.',
        melody: [293.66, 329.63, 392.0, 329.63, 293.66],
        vowels: ['a', 'e', 'o', 'u', 'a'],
      },
      {
        vietnamese: 'Trong ánh sáng của Ngài, tâm hồn con tìm thấy chốn nghỉ ngơi.',
        english: 'In Your quiet light, my spirit finds its rest.',
        melody: [261.63, 293.66, 329.63, 261.63],
        vowels: ['i', 'o', 'a', 'e'],
      },
    ],
  },
  {
    id: 'hear-my-prayer',
    titleVi: 'Lạy Chúa, Xin Lắng Nghe Lời Con',
    titleEn: 'O Lord, Hear My Prayer',
    chordKey: 'gm',
    lines: [
      {
        vietnamese: 'Lạy Chúa, xin lắng nghe lời con tha thiết nguyện cầu,',
        english: 'O Lord, hear my prayer, O Lord, hear my prayer,',
        melody: [392.0, 349.23, 392.0, 440.0, 392.0, 349.23],
        vowels: ['o', 'o', 'i', 'a', 'e', 'a'],
      },
      {
        vietnamese: 'Khi con kêu cầu trong đêm tối, xin Ngài đáp lời con.',
        english: 'When I call, answer me in tenderness and grace.',
        melody: [349.23, 392.0, 466.16, 440.0, 392.0],
        vowels: ['e', 'a', 'a', 'e', 'a'],
      },
      {
        vietnamese: 'Xin ngự đến và ở lại bên con trong sự thinh lặng này.',
        english: 'Come and listen to me in the quiet of this sanctuary.',
        melody: [466.16, 440.0, 392.0, 349.23, 329.63],
        vowels: ['o', 'i', 'u', 'i', 'a'],
      },
      {
        vietnamese: 'Trong vòng tay bình an của Ngài, mọi âu lo đều tan biến.',
        english: 'In Your peaceful embrace, every burden gently fades.',
        melody: [349.23, 329.63, 293.66, 349.23],
        vowels: ['i', 'o', 'a', 'e'],
      },
    ],
  },
  {
    id: 'come-holy-spirit',
    titleVi: 'Lạy Chúa Thánh Thần, Xin Ngự Đến',
    titleEn: 'Come, Holy Spirit, Light of Hearts',
    chordKey: 'dm',
    lines: [
      {
        vietnamese: 'Lạy Chúa Thánh Thần, xin ngự xuống sưởi ấm hồn con.',
        english: 'Come, Holy Spirit, kindle in us the fire of Your love.',
        melody: [293.66, 349.23, 440.0, 392.0, 349.23, 329.63],
        vowels: ['o', 'o', 'i', 'a', 'o', 'a'],
      },
      {
        vietnamese: 'Xin chiếu soi ánh sáng dịu êm vào nơi sâu thẳm cõi lòng.',
        english: 'Shine Your gentle light into the stillness of our hearts.',
        melody: [349.23, 392.0, 440.0, 523.25, 440.0],
        vowels: ['a', 'e', 'i', 'o', 'a'],
      },
      {
        vietnamese: 'Đấng ủi an tuyệt vời, xin chữa lành mọi vết thương mệt mỏi.',
        english: 'Gentle Comforter, heal every weary and anxious soul.',
        melody: [392.0, 349.23, 329.63, 293.66, 329.63],
        vowels: ['e', 'o', 'i', 'a', 'o'],
      },
      {
        vietnamese: 'Xin ban cho thế giới niềm bình an sâu thẳm bền vững.',
        english: 'Grant our world a deep and abiding peace.',
        melody: [349.23, 329.63, 293.66, 293.66],
        vowels: ['a', 'o', 'i', 'a'],
      },
    ],
  },
];

export interface ScriptureVerse {
  id: string;
  textVi: string;
  textEn: string;
  referenceVi: string;
  referenceEn: string;
  reflectionVi: string;
}

export const SCRIPTURES: ScriptureVerse[] = [
  {
    id: 'psalm-23',
    textVi:
      'Chúa là mục tử chăn dắt tôi, tôi chẳng thiếu thốn gì. Người đưa tôi tới dòng nước trong lành và bổ sức cho tôi.',
    textEn:
      'The Lord is my shepherd, I lack nothing. He leads me beside quiet waters and refreshes my soul.',
    referenceVi: 'Thánh Vịnh 23, 1-3',
    referenceEn: 'Psalm 23:1-3',
    reflectionVi: 'Hãy thả lỏng đôi vai và tin rằng bạn luôn được nâng đỡ trong từng nhịp thở.',
  },
  {
    id: 'matthew-11-28',
    textVi:
      'Tất cả những ai đang vất vả mang gánh nặng nề, hãy đến cùng tôi, tôi sẽ cho nghỉ ngơi bồi dưỡng.',
    textEn: 'Come to me, all you who are weary and burdened, and I will give you rest.',
    referenceVi: 'Mát-thêu 11, 28',
    referenceEn: 'Matthew 11:28',
    reflectionVi: 'Đặt mọi âu lo xuống dưới ánh nến nhỏ này và ở lại trọn vẹn trong phút giây hiện tại.',
  },
  {
    id: 'john-14-27',
    textVi:
      'Thầy để lại bình an cho anh em, Thầy ban cho anh em bình an của Thầy. Anh em đừng xao xuyến cũng đừng sợ hãi.',
    textEn:
      'Peace I leave with you; my peace I give you. Do not let your hearts be troubled and do not be afraid.',
    referenceVi: 'Gio-an 14, 27',
    referenceEn: 'John 14:27',
    reflectionVi: 'Bình an đích thực là sự tĩnh tại sâu bên trong ngay cả giữa sóng gió cuộc đời.',
  },
  {
    id: 'psalm-46-10',
    textVi: 'Hãy dừng lại và nhận biết rằng Ta là Thiên Chúa.',
    textEn: 'Be still, and know that I am God.',
    referenceVi: 'Thánh Vịnh 46, 11',
    referenceEn: 'Psalm 46:10',
    reflectionVi: 'Giữa thế giới vội vã, sự thinh lặng là cánh cửa dịu dàng nhất để lắng nghe tiếng nói bên trong.',
  },
  {
    id: 'isaiah-41-10',
    textVi:
      'Đừng sợ, vì Ta ở với ngươi; đừng hoảng hốt, vì Ta là Thiên Chúa của ngươi. Ta củng cố ngươi, Ta trợ giúp ngươi.',
    textEn:
      'So do not fear, for I am with you; do not be dismayed, for I am your God. I will strengthen you and help you.',
    referenceVi: 'I-sai-a 41, 10',
    referenceEn: 'Isaiah 41:10',
    reflectionVi: 'Bạn không bao giờ bước đi đơn độc, ngay cả trong những đoạn đường nhiều sương mù nhất.',
  },
  {
    id: 'psalm-131-2',
    textVi: 'Hồn con, con giữ sao cho bình tĩnh và lặng yên, như trẻ thơ nép mình trong lòng mẹ.',
    textEn: 'I have calmed and quieted myself, I am like a weaned child with its mother.',
    referenceVi: 'Thánh Vịnh 131, 2',
    referenceEn: 'Psalm 131:2',
    reflectionVi: 'Không cần những lời cầu nguyện dài dòng; chỉ cần ở đây, tĩnh lặng và chân thành.',
  },
];

export interface LocalIntention {
  id: string;
  text: string;
  author: string;
  sanctuaryId: SanctuaryId;
}

export const INITIAL_INTENTIONS: LocalIntention[] = [
  {
    id: 'init-1',
    text: 'Cầu bình an và sức khỏe cho gia đình trong những ngày sắp tới.',
    author: 'Minh An',
    sanctuaryId: 'taize',
  },
  {
    id: 'init-2',
    text: 'Praying for quiet healing and strength for everyone feeling weary tonight.',
    author: 'Grace Nguyen',
    sanctuaryId: 'rio',
  },
  {
    id: 'init-3',
    text: 'Tạ ơn vì một ngày bình yên, xin giữ lòng con luôn biết yêu thương và tha thứ.',
    author: 'Gia Huy',
    sanctuaryId: 'notredame',
  },
  {
    id: 'init-4',
    text: 'Cầu nguyện cho hòa bình trên toàn thế giới và ánh sáng cho muôn người.',
    author: 'Khánh Linh',
    sanctuaryId: 'assisi',
  },
];

export const PRAYER_SUGGESTIONS: string[] = [
  'Cầu bình an cho gia đình và những người thân yêu',
  'Xin ơn chữa lành và sức mạnh vượt qua thử thách',
  'Tạ ơn Chúa vì những hồng ân nhỏ bé mỗi ngày',
  'Praying for peace, clarity, and gentle rest tonight',
];

export type OutfitStyleCategoryId = 'elegant' | 'street' | 'traditional' | 'winter';

export interface CharacterGenderOption {
  id: CharacterGender;
  label: string;
  subtitle: string;
}

export const CHARACTER_GENDERS: CharacterGenderOption[] = [
  { id: 'male', label: 'Nhân vật Nam', subtitle: 'Dáng mạnh mẽ · Đồ lịch lãm & năng động' },
  { id: 'female', label: 'Nhân vật Nữ', subtitle: 'Dáng thanh thoát · Váy, áo dài & cá tính' },
];

export interface OutfitCategoryOption {
  id: OutfitStyleCategoryId;
  label: string;
  shortDesc: string;
}

export const OUTFIT_STYLE_CATEGORIES: OutfitCategoryOption[] = [
  { id: 'elegant', label: 'Thanh lịch', shortDesc: 'Lịch lãm · Dự tiệc & công sở' },
  { id: 'street', label: 'Năng động', shortDesc: 'Đường phố · Trẻ trung cá tính' },
  { id: 'traditional', label: 'Truyền thống', shortDesc: 'Áo dài & tĩnh tâm trang trọng' },
  { id: 'winter', label: 'Thu Đông', shortDesc: 'Áo khoác dạ, len & khăn choàng' },
];

export interface GenderOutfitOption {
  id: OutfitStyleId;
  gender: CharacterGender;
  category: OutfitStyleCategoryId;
  label: string;
  desc: string;
}

export const OUTFIT_STYLES: GenderOutfitOption[] = [
  // ---- MALE OUTFITS (2 per style category) ----
  {
    id: 'm_suit',
    gender: 'male',
    category: 'elegant',
    label: 'Vest Lịch Lãm',
    desc: 'Áo vest ve cổ sắc nét, sơ mi trắng, cà vạt điểm nhấn & quần tây',
  },
  {
    id: 'm_shirt',
    gender: 'male',
    category: 'elegant',
    label: 'Sơ Mi Công Sở',
    desc: 'Áo sơ mi cổ bẻ gọn gàng, nẹp áo phối màu & quần âu tối giản',
  },
  {
    id: 'm_street_hoodie',
    gender: 'male',
    category: 'street',
    label: 'Hoodie & Jogger',
    desc: 'Áo hoodie đường phố dây rút nổi bật, quần jogger & sneaker',
  },
  {
    id: 'm_bomber',
    gender: 'male',
    category: 'street',
    label: 'Khoác Bomber',
    desc: 'Áo khoác bomber viền bo thể thao, áo thun trắng & quần jean',
  },
  {
    id: 'm_aodai',
    gender: 'male',
    category: 'traditional',
    label: 'Áo Dài Cách Tân',
    desc: 'Áo dài nam cổ đứng trang trọng, vạt thẳng & quần âu sáng màu',
  },
  {
    id: 'm_robe',
    gender: 'male',
    category: 'traditional',
    label: 'Áo Choàng Tĩnh Tâm',
    desc: 'Áo choàng dài truyền thống Taizé kèm dải khăn vai trang nghiêm',
  },
  {
    id: 'm_trench',
    gender: 'male',
    category: 'winter',
    label: 'Măng Tô & Khăn',
    desc: 'Áo khoác măng tô dáng dài hai hàng khuy cùng khăn choàng ấm áp',
  },
  {
    id: 'm_sweater',
    gender: 'male',
    category: 'winter',
    label: 'Len Cổ Lọ & Khoác',
    desc: 'Áo len cổ lọ ấm áp phối viền gile lịch sự cho ngày se lạnh',
  },

  // ---- FEMALE OUTFITS (2 per style category) ----
  {
    id: 'f_dress',
    gender: 'female',
    category: 'elegant',
    label: 'Váy Midi Thanh Lịch',
    desc: 'Đầm chữ A tôn eo dịu dàng, thắt lưng điểm nhấn & giày cao gót',
  },
  {
    id: 'f_blazer',
    gender: 'female',
    category: 'elegant',
    label: 'Blazer & Chân Váy',
    desc: 'Áo blazer nữ dáng ôm phối áo lụa, nơ cổ & chân váy thanh lịch',
  },
  {
    id: 'f_street_crop',
    gender: 'female',
    category: 'street',
    label: 'Khoác Ngắn & Váy Xếp Ly',
    desc: 'Áo khoác lửng trẻ trung, áo thun trắng, váy xếp ly & giày thể thao',
  },
  {
    id: 'f_street_hoodie',
    gender: 'female',
    category: 'street',
    label: 'Hoodie Oversize Nữ',
    desc: 'Áo hoodie dáng rộng năng động phối dây rút & sneaker cá tính',
  },
  {
    id: 'f_aodai',
    gender: 'female',
    category: 'traditional',
    label: 'Áo Dài Lụa Duyên Dáng',
    desc: 'Áo dài nữ ôm eo cổ cao, viền lụa mềm mại & quần ống rộng trắng ngà',
  },
  {
    id: 'f_robe',
    gender: 'female',
    category: 'traditional',
    label: 'Áo Choàng Tĩnh Tâm Nữ',
    desc: 'Áo choàng cầu nguyện dáng thanh thoát với khăn choàng vai & nơ lụa',
  },
  {
    id: 'f_coat_dress',
    gender: 'female',
    category: 'winter',
    label: 'Khoác Dạ & Khăn Len',
    desc: 'Áo khoác dạ thắt eo dáng xòe dịu dàng cùng khăn choàng mùa đông',
  },
  {
    id: 'f_cardigan',
    gender: 'female',
    category: 'winter',
    label: 'Cardigan & Váy Dài',
    desc: 'Áo len cardigan cài khuy phối nơ cổ & chân váy dài ấm áp',
  },
];

export function resolveNormalizedOutfit(
  outfitStyle: OutfitStyleId | undefined,
  gender: CharacterGender
): OutfitStyleId {
  if (!outfitStyle) return gender === 'female' ? 'f_dress' : 'm_suit';
  // Legacy outfit mapping
  if (outfitStyle === 'casual') return gender === 'female' ? 'f_blazer' : 'm_shirt';
  if (outfitStyle === 'coat') return gender === 'female' ? 'f_coat_dress' : 'm_trench';
  if (outfitStyle === 'aodai') return gender === 'female' ? 'f_aodai' : 'm_aodai';
  if (outfitStyle === 'robe') return gender === 'female' ? 'f_robe' : 'm_robe';
  return outfitStyle;
}

export function getOutfitsForGenderAndCategory(
  gender: CharacterGender,
  category: OutfitStyleCategoryId
): GenderOutfitOption[] {
  return OUTFIT_STYLES.filter((o) => o.gender === gender && o.category === category);
}

export function getOutfitCategory(
  outfitStyle: OutfitStyleId | undefined,
  gender: CharacterGender
): OutfitStyleCategoryId {
  const norm = resolveNormalizedOutfit(outfitStyle, gender);
  return OUTFIT_STYLES.find((o) => o.id === norm)?.category ?? 'elegant';
}

export const ROBE_COLORS: { id: RobeColorId; label: string; hex: string }[] = [
  { id: 'ivory', label: 'Trắng Ngà', hex: '#EDE4D3' },
  { id: 'obsidian', label: 'Đen Huyền', hex: '#232833' },
  { id: 'indigo', label: 'Xanh Chàm', hex: '#2D3A5F' },
  { id: 'rose', label: 'Hồng Phấn', hex: '#C97B96' },
  { id: 'amber', label: 'Vàng Nến', hex: '#B46924' },
  { id: 'forest', label: 'Xanh Rêu', hex: '#284B3E' },
  { id: 'burgundy', label: 'Đỏ Rượu', hex: '#6E2631' },
  { id: 'slate', label: 'Xám Khói', hex: '#4B5563' },
];

export const SKIN_TONES: { id: SkinToneId; label: string; hex: string }[] = [
  { id: 'fair', label: 'Sáng', hex: '#F3D4BD' },
  { id: 'warm', label: 'Ấm', hex: '#E3B694' },
  { id: 'olive', label: 'Ô-liu', hex: '#C99874' },
  { id: 'tan', label: 'Nâu nhẹ', hex: '#A5714E' },
  { id: 'deep', label: 'Nâu trầm', hex: '#6E452E' },
];

export const HAIR_COLORS: { id: HairColorId; label: string; hex: string }[] = [
  { id: 'obsidian', label: 'Đen tuyền', hex: '#1B1817' },
  { id: 'chestnut', label: 'Nâu hạt dẻ', hex: '#4A2F21' },
  { id: 'auburn', label: 'Nâu đỏ', hex: '#7C3825' },
  { id: 'golden', label: 'Vàng nắng', hex: '#C69D58' },
  { id: 'silver', label: 'Bạc ánh trăng', hex: '#C8CFD8' },
];

export const ACCENT_COLORS: { id: AccentColorId; label: string; hex: string }[] = [
  { id: 'gold', label: 'Vàng ấm', hex: '#F59E0B' },
  { id: 'ivory', label: 'Trắng kem', hex: '#F5EFE2' },
  { id: 'crimson', label: 'Đỏ thẫm', hex: '#B91C1C' },
  { id: 'sky', label: 'Xanh dịu', hex: '#60A5FA' },
  { id: 'forest', label: 'Xanh lục', hex: '#34D399' },
  { id: 'rose', label: 'Hồng phấn', hex: '#F472B6' },
];

export const BODY_SCALES: { id: BodyScaleId; label: string; scale: number }[] = [
  { id: 'compact', label: 'Nhỏ nhắn', scale: 0.92 },
  { id: 'standard', label: 'Cân đối', scale: 1.0 },
  { id: 'tall', label: 'Cao ráo', scale: 1.07 },
];

export interface GenderHairOption {
  id: HairStyleId;
  label: string;
  genders: CharacterGender[];
}

export const HAIR_STYLES: GenderHairOption[] = [
  { id: 'short', label: 'Tóc ngắn gọn', genders: ['male'] },
  { id: 'parted', label: 'Rẽ ngôi Hàn', genders: ['male'] },
  { id: 'undercut', label: 'Undercut vuốt', genders: ['male'] },
  { id: 'long', label: 'Tóc dài mượt', genders: ['male', 'female'] },
  { id: 'hooded', label: 'Mũ trùm', genders: ['male'] },
  { id: 'wavy', label: 'Xoăn sóng', genders: ['female'] },
  { id: 'ponytail', label: 'Đuôi ngựa', genders: ['female'] },
  { id: 'bun', label: 'Búi thanh lịch', genders: ['female'] },
  { id: 'bob', label: 'Tóc bob ngắn', genders: ['female'] },
];

export function getHairStylesForGender(gender: CharacterGender): GenderHairOption[] {
  return HAIR_STYLES.filter((h) => h.genders.includes(gender));
}

export const POSTURE_OPTIONS: { id: PrayerPostureId; label: string; desc: string }[] = [
  { id: 'seated', label: 'Ngồi ghế gỗ', desc: 'Ngồi trang nghiêm cùng mọi người trên ghế nhà thờ' },
  { id: 'kneeling', label: 'Quỳ cầu nguyện', desc: 'Quỳ tĩnh tâm chắp tay trên bệ quỳ' },
  { id: 'standing', label: 'Đứng trang nghiêm', desc: 'Đứng hướng về bàn thờ & thánh giá' },
  { id: 'candle', label: 'Cầm nến sáng', desc: 'Nâng ngọn nến ấm áp trước ngực' },
];

export const SAMPLE_SCHEDULES = [
  {
    title: 'Giờ Kinh Sáng · Đồi Nến Ấm',
    titleEn: 'Morning Taizé Prayer · Pinewood Chapel',
    sanctuaryId: 'taize' as SanctuaryId,
    chantId: 'bless-the-lord',
    startTime: '06:30',
    endTime: '07:15',
    daysLabel: 'Hàng ngày / Daily',
    hostNote: 'Cùng nhau dâng ngày mới giữa rừng thông và ánh nến ấm áp.',
    status: 'scheduled' as const,
  },
  {
    title: 'Hoàng Hôn Trên Biển Mây',
    titleEn: 'Sunset Contemplation · Cloudtop Horizon',
    sanctuaryId: 'rio' as SanctuaryId,
    chantId: 'where-love-is',
    startTime: '17:30',
    endTime: '18:15',
    daysLabel: 'Hàng ngày / Daily',
    hostNote: 'Lắng đọng giữa biển mây chiều tà và làn gió dịu nhẹ.',
    status: 'live' as const,
  },
  {
    title: 'Thánh Ca Tối · Vòm Kính Ánh Sáng',
    titleEn: 'Evening Chants · Cathedral of Aurora Glass',
    sanctuaryId: 'notredame' as SanctuaryId,
    chantId: 'nothing-can-trouble',
    startTime: '20:00',
    endTime: '20:45',
    daysLabel: 'Hàng ngày / Daily',
    hostNote: 'Hiệp thông dưới vòm đá cao vút và luồng sáng kính màu.',
    status: 'live' as const,
  },
  {
    title: 'Thinh Lặng Khuya · Hồ Nguyệt Ảnh',
    titleEn: 'Night Vigil · Moonlight Lake & Fireflies',
    sanctuaryId: 'assisi' as SanctuaryId,
    chantId: 'hear-my-prayer',
    startTime: '22:00',
    endTime: '22:45',
    daysLabel: 'Thứ 6 & Chủ Nhật / Fri & Sun',
    hostNote: 'Cầu nguyện tĩnh tâm bên mặt hồ trăng sáng và đom đóm đêm.',
    status: 'scheduled' as const,
  },
];
