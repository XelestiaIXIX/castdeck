(function exposePresets(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createPresets() {
  'use strict';

  const MODEL_KEY = 'model';
  const RANDOM_KEY = 'random';

  const SHOT_ORDER = ['lens', 'camera', 'composition', 'pose', 'expression', 'space', 'ratio'];
  const RANDOMIZABLE_DIMS = ['lens', 'camera', 'composition', 'pose', 'expression', 'space'];
  const MODEL_CHOICE_DIMS = ['lens', 'camera', 'composition', 'pose', 'expression', 'space'];

  const STYLES = {
    medium: [
      {
        key: 'photo',
        label: { en: 'Photorealistic', zh: '写实摄影', ja: '実写写真', ko: '실사 사진' },
        en: 'Rendering medium: photorealistic photography with natural skin texture, authentic lens optics, realistic light falloff, and natural depth of field.',
        zh: '成像方式：写实摄影。真实光学透视、自然皮肤纹理、真实光线衰减与景深，不做插画化或平涂。',
        ja: '表現媒体：実写写真。自然な肌の質感、本物の光学遠近、現実的な光の減衰と被写界深度で描写する。',
        ko: '표현 매체: 실사 사진. 자연스러운 피부 질감, 실제 렌즈 광학, 사실적인 빛 감쇠와 피사계 심도로 표현한다.'
      },
      {
        key: 'anime2d',
        label: { en: '2D Anime Cel', zh: '2D 动漫赛璐璐', ja: '2Dアニメ・セル塗り', ko: '2D 애니 셀화' },
        en: 'Rendering medium: pure 2D anime cel-shaded illustration. Replace photographic shading and skin pores with crisp line art, flat color blocks, hard-edged shadows, and stylized anime proportions.',
        zh: '成像方式：纯 2D 动漫赛璐璐插画。将参考图的写实光影与毛孔质感替换为干净描线、平涂色块、硬边阴影与动画比例。',
        ja: '表現媒体：純粋な2Dアニメのセル塗りイラスト。参照画像の写真的な陰影や毛穴質感を、明快な主線・フラットな色面・硬い影・アニメ比率に置き換える。',
        ko: '표현 매체: 순수 2D 애니메이션 셀 셰이딩 일러스트. 사진 같은 음영과 피부 모공 질감을 깔끔한 선화, 평면 채색, 하드 엣지 그림자, 애니 비율로 대체한다.'
      },
      {
        key: 'semi_real',
        label: { en: 'Semi-Real Digital Painting', zh: '半写实厚涂', ja: 'セミリアル厚塗り', ko: '반실사 디지털 페인팅' },
        en: 'Rendering medium: semi-realistic digital painting with expressive painterly brushwork, sculpted volumetric shading, and stylized clarity instead of raw camera photography.',
        zh: '成像方式：半写实数字厚涂。以富有表现力的笔触与立体体积光影取代生硬的相机照片质感。',
        ja: '表現媒体：セミリアルのデジタル厚塗り。写真のままの質感ではなく、表情豊かな筆致と立体的な陰影で描く。',
        ko: '표현 매체: 반실사 디지털 두터운 채색. 생경한 카메라 사진 질감 대신 표현력 있는 붓 터치와 입체적인 양감 음영으로 그린다.'
      },
      {
        key: 'cel_illustration',
        label: { en: 'Modern Editorial Illustration', zh: '现代轻插画', ja: 'モダン軽イラスト', ko: '모던 에디토리얼 일러스트' },
        en: 'Rendering medium: clean modern editorial illustration with delicate colored outlines, soft gradient washes, and crisp graphic shapes.',
        zh: '成像方式：现代轻时尚插画。纤细彩线、柔和渐变平涂与利落的图形感造型。',
        ja: '表現媒体：洗練されたモダンイラスト。繊細な色トレス線、柔らかなグラデーション、すっきりした造形。',
        ko: '표현 매체: 깔끔한 모던 에디토리얼 일러스트. 섬세한 컬러 선화, 부드러운 그라데이션, 세련된 그래픽 형태감.'
      },
      {
        key: 'watercolor',
        label: { en: 'Watercolor & Ink', zh: '水彩墨线', ja: '水彩＆インク線', ko: '수채화 & 잉크선' },
        en: 'Rendering medium: traditional watercolor painting on textured cold-press paper with fluid pigment blooms, translucent washes, and loose ink contour lines.',
        zh: '成像方式：纸本水彩与钢笔墨线。水痕晕染、通透叠色与略带呼吸感的纸纹肌理。',
        ja: '表現媒体：水彩紙に描かれた透明水彩とインク線画。にじみ、透明感のある重ね塗り、紙の質感を生かす。',
        ko: '표현 매체: 질감 있는 수채화지 위의 전통 수채화와 잉크 윤곽선. 물 번짐, 투명한 겹칠, 은은한 종이 결을 살린다.'
      },
      {
        key: 'manga_ink',
        label: { en: 'Monochrome Manga Ink', zh: '黑白漫画网点', ja: 'モノクロ漫画原稿', ko: '흑백 만화 잉크' },
        en: 'Rendering medium: black-and-white Japanese manga ink page using crisp G-pen linework, screentone shading, solid blacks, and dramatic hatching.',
        zh: '成像方式：黑白日漫钢笔原稿。利落 G 笔线条、网点纸明暗、纯黑块面与速度线张力。',
        ja: '表現媒体：モノクロ日本漫画の原稿風。キレのあるGペン主線、スクリーントーン、ベタ塗り、力強いカケアミで表現。',
        ko: '표현 매체: 흑백 일본 만화 원고 스타일. 날렵한 G펜 선화, 스크린톤 명암, 베타 블랙과 해칭 표현.'
      },
      {
        key: 'pixel_art',
        label: { en: '16-Bit Pixel Art', zh: '16-bit 像素风', ja: '16bitドット絵', ko: '16비트 픽셀 아트' },
        en: 'Rendering medium: crisp handcrafted 16-bit pixel art with a curated limited color palette, clean pixel clusters, and intentional dithering.',
        zh: '成像方式：精致 16-bit 像素艺术。严格受限的调色板、干净像素簇与复古抖动过渡。',
        ja: '表現媒体：精巧な16bitドット絵。限定カラーパレット、整ったピクセルクラスター、クラシックなディザリング。',
        ko: '표현 매체: 정교한 16비트 픽셀 아트. 제한된 컬러 팔레트, 깔끔한 픽셀 클러스터, 의도된 디더링 표현.'
      },
      {
        key: 'oil_painting',
        label: { en: 'Classical Oil Painting', zh: '古典油画', ja: '古典油彩画', ko: '고전 유화' },
        en: 'Rendering medium: classical oil painting on canvas featuring rich impasto brushwork, warm glazes, chiaroscuro modeling, and subtle canvas weave.',
        zh: '成像方式：布面古典油画。厚重堆叠笔触、暖调罩染、明暗法塑形与细微画布纹理。',
        ja: '表現媒体：キャンバスの古典油彩画。厚みのある筆致、温かなグレーズ、キアロスクーロの明暗、繊細な布目。',
        ko: '표현 매체: 캔버스 위의 고전 유화. 두터운 임파스토 붓질, 따뜻한 글레이즈, 키아로스쿠로 명암법과 캔버스 직조 질감.'
      }
    ],
    mood: [
      {
        key: 'cinematic_warm',
        label: { en: 'Warm Golden Hour', zh: '暖金电影感', ja: '黄金色の夕暮れ', ko: '따뜻한 골든아워' },
        en: 'Lighting and mood: warm golden-hour rim light, soft amber bounce, gentle halation, and rich cinematic contrast.',
        zh: '光影调性：暖金色黄昏轮廓光、柔和琥珀反光、轻微光晕与电影级明暗对比。',
        ja: '光と雰囲気：ゴールデンアワーの暖かなリムライト、柔らかな琥珀色のバウンス、シネマティックなコントラスト。',
        ko: '조명과 무드: 따뜻한 골든아워 림라이트, 은은한 호박색 반사광, 부드러운 할레이션과 시네마틱 대비.'
      },
      {
        key: 'neon_nocturne',
        label: { en: 'Neon Nocturne', zh: '霓虹雨夜', ja: 'ネオンの夜', ko: '네온 밤거리' },
        en: 'Lighting and mood: moody night scene lit by cyan and magenta neon reflections, wet specular surfaces, and deep indigo shadows.',
        zh: '光影调性：深夜霓虹氛围，青色与品红高光反射、湿润表面质感与深邃靛蓝暗部。',
        ja: '光と雰囲気：シアンとマゼンタのネオン反射に濡れた夜、深いインディゴの影。',
        ko: '조명과 무드: 시안·마젠타 네온 반사와 젖은 표면, 깊은 인디고 그림자가 어우러진 밤.'
      },
      {
        key: 'vintage_film',
        label: { en: 'Vintage 35mm Film', zh: '复古 35mm 胶片', ja: 'ヴィンテージ35mmフィルム', ko: '빈티지 35mm 필름' },
        en: 'Lighting and mood: nostalgic 35mm analog color palette, slightly lifted faded shadows, organic fine grain, and soft highlight roll-off.',
        zh: '光影调性：怀旧 35mm 胶片色偏、略微提亮的褪色暗部、细密有机颗粒与柔和的高光滚降。',
        ja: '光と雰囲気：懐かしい35mmアナログの色味、少し浮かせた褪色シャドウ、繊細な粒状感と柔らかなハイライト。',
        ko: '조명과 무드: 레트로 35mm 아날로그 색감, 살짝 들뜬 페이드 섀도, 자연스러운 입자감과 부드러운 하이라이트.'
      },
      {
        key: 'soft_daylight',
        label: { en: 'Airy Soft Daylight', zh: '通透自然日光', ja: '柔らかな自然光', ko: '부드러운 자연광' },
        en: 'Lighting and mood: diffused window daylight, low-contrast airy highlights, clean neutral tones, and natural open shadows.',
        zh: '光影调性：漫射窗边自然光、清透低反差亮部、干净中性色调与柔和透气阴影。',
        ja: '光と雰囲気：窓越しの拡散自然光、透明感あるローコントラスト、清潔なニュートラルトーン。',
        ko: '조명과 무드: 창가로 퍼지는 부드러운 주광, 맑은 저대비 하이라이트, 깔끔한 중성 톤과 열린 그림자.'
      },
      {
        key: 'gothic_chiaroscuro',
        label: { en: 'Dramatic Chiaroscuro', zh: '戏剧明暗对照', ja: '劇的な明暗対比', ko: '극적인 명암 대비' },
        en: 'Lighting and mood: dramatic chiaroscuro with a tight directional key light carving the silhouette out of deep velvet shadows.',
        zh: '光影调性：强烈明暗对照法，单一方向性主光从丝绒般深暗背景中雕刻出人物轮廓。',
        ja: '光と雰囲気：深い闇から輪郭を浮かび上がらせる強い指向性のキーライト、劇的な明暗法。',
        ko: '조명과 무드: 깊은 어둠 속에서 실루엣을 조각하듯 비추는 강한 방향성 키 라이트와 명암법.'
      },
      {
        key: 'ethereal_pastel',
        label: { en: 'Ethereal Pastel Glow', zh: '轻盈粉彩光感', ja: '淡いパステルの光', ko: '파스텔 글로우' },
        en: 'Lighting and mood: luminous pastel color harmony, soft backlit bloom, delicate cool-warm shifts, and dreamy airy atmosphere.',
        zh: '光影调性：轻盈粉彩配色、柔和逆光辉光、细腻冷暖过渡与梦幻呼吸感。',
        ja: '光と雰囲気：透き通るパステル調の配色、柔らかな逆光のブルーム、繊細な寒暖グラデーション。',
        ko: '조명과 무드: 투명한 파스텔 색조, 부드러운 역광 블룸, 섬세한 한난 대비와 몽환적 공기감.'
      }
    ]
  };

  const SHOTS = {
    lens: {
      label: { en: 'Lens View', zh: '镜头视角', ja: 'レンズ視点', ko: '렌즈 시점' },
      prefix: { en: 'Lens: ', zh: '镜头：', ja: 'レンズ：', ko: '렌즈: ' },
      model: {
        en: 'your choice — pick one striking, story-fitting camera viewpoint (low angle, high angle, close wide-angle, telephoto compression, Dutch angle, or POV) to replace the default flat eye-level shot.',
        zh: '由你来挑——按原文情绪选一个具体且有张力的视角（仰视、俯视、贴近广角、长焦压缩、倾斜画面或第一人称），把默认的平视正面中景换掉。',
        ja: 'お任せ——物語のムードに合う印象的な視点（ローアングル、俯瞰、広角の近距離、望遠圧縮、ダッチアングル、POV）を1つ選び、平凡なアイレベル正面構図と置き換えてください。',
        ko: '모델 선택 — 이야기의 분위기에 맞는 인상적인 시점(로우 앵글, 하이 앵글, 근접 광각, 망원 압축, 더치 앵글, 1인칭 POV) 하나를 골라 평범한 눈높이 정면 샷을 대체하세요.'
      },
      items: [
        { key: 'wide', label: { en: 'Wide Close', zh: '广角贴近', ja: '広角クローズ', ko: '광각 근접' }, en: 'wide-angle close perspective with pronounced foreground-to-background depth.', zh: '广角近距离透视，近大远小纵深感明显。', ja: '広角の近距離パースペクティブ。手前と奥の遠近感を強調。', ko: '전경과 배경의 깊이감이 뚜렷한 광각 근접 원근.' },
        { key: 'tele', label: { en: 'Telephoto', zh: '长焦压缩', ja: '望遠圧縮', ko: '망원 압축' }, en: 'telephoto compression flattening spatial depth with softly melted background layers.', zh: '长焦压缩视角，空间被拉平，背景化成柔和色块。', ja: '望遠レンズの圧縮効果で奥行きを抑え、背景を柔らかく溶かす。', ko: '공간감을 압축하고 배경을 부드럽게 흐리는 망원 시점.' },
        { key: 'fisheye', label: { en: 'Fisheye', zh: '鱼眼', ja: '魚眼', ko: '어안' }, en: 'fisheye distortion curving the outer frame lines outward.', zh: '鱼眼广角畸变，画面边缘自然向外弯曲。', ja: '画面の縁が外側へ湾曲する魚眼ディストーション。', ko: '화면 외곽이 바깥으로 휘어지는 어안 왜곡.' },
        { key: 'low', label: { en: 'Low Angle', zh: '低角度仰视', ja: 'ローアングル', ko: '로우 앵글' }, en: 'low-angle viewpoint looking upward so the character reads taller and commanding.', zh: '低角度仰视，视线自下而上，人物更修长挺拔。', ja: '下から見上げるローアングルで、凛として背が高く見える印象。', ko: '아래에서 올려다보며 인물이 돋보이는 로우 앵글.' },
        { key: 'high', label: { en: 'High Angle', zh: '高角度俯视', ja: 'ハイアングル', ko: '하이 앵글' }, en: 'high-angle viewpoint looking downward at the character.', zh: '高角度俯视，视线自上而下观察人物。', ja: '上から見下ろすハイアングル視点。', ko: '위에서 내려다보는 하이 앵글 시점.' },
        { key: 'topdown', label: { en: 'Top-Down', zh: '正上方俯视', ja: '真上俯瞰', ko: '탑다운' }, en: 'straight top-down overhead angle from directly above.', zh: '正上方垂直俯视，如同从天花板向下看。', ja: '真上の天井から見下ろす垂直俯瞰アングル。', ko: '천장 바로 위에서 내려다보는 수직 탑다운 앵글.' },
        { key: 'dutch', label: { en: 'Dutch Angle', zh: '倾斜水平线', ja: 'ダッチアングル', ko: '더치 앵글' }, en: 'tilted Dutch angle horizon creating subtle kinetic tension.', zh: '倾斜的画面水平线（Dutch angle），带来轻微戏剧张力。', ja: '水平線を傾けたダッチアングルで、ほどよい緊張感と動きを演出。', ko: '수평선을 기울여 긴장감과 역동성을 주는 더치 앵글.' },
        { key: 'pov', label: { en: 'First-Person POV', zh: '第一人称视角', ja: '一人称POV', ko: '1인칭 POV' }, en: 'intimate first-person POV as if standing within arm’s reach.', zh: '第一人称 POV 视角，如同站在伸手可及的距离。', ja: '手が届く距離に立っているかのような一人称POV視点。', ko: '손이 닿을 듯 가까운 거리의 1인칭 POV 시점.' }
      ]
    },
    camera: {
      label: { en: 'Camera Preset', zh: '相机预设', ja: 'カメラ設定', ko: '카메라 프리셋' },
      prefix: { en: 'Camera: ', zh: '相机：', ja: 'カメラ：', ko: '카메라: ' },
      model: {
        en: 'your choice — choose a cohesive focal length, aperture feel, shutter motion, and lighting setup that best elevates this exact scene.',
        zh: '由你来挑——按画面氛围选一套协调的焦距、景深虚化、快门与光影质感。',
        ja: 'お任せ——このシーンを最も引き立てる焦点距離・ボケ味・シャッター・光の組み合わせを選んでください。',
        ko: '모델 선택 — 이 장면을 가장 돋보이게 하는 초점 거리, 심도, 셔터감, 조명 조합을 선택하세요.'
      },
      items: [
        { key: 'portrait_85', label: { en: '85mm f/1.4 Portrait', zh: '85mm f/1.4 人像', ja: '85mm f/1.4 ポートレート', ko: '85mm f/1.4 인물' }, en: '85mm f/1.4 prime look, creamy shallow depth of field, sharp eye focus, minimal distortion.', zh: '85mm f/1.4 定焦质感，奶油般浅景深，眼部锐利合焦，畸变极低。', ja: '85mm f/1.4単焦点風。クリーミーな浅い被写界深度、瞳に鋭いピント、低歪み。', ko: '85mm f/1.4 단렌즈 느낌, 크리미한 얕은 심도, 눈동자에 정확한 초점.' },
        { key: 'street_35', label: { en: '35mm f/2 Street', zh: '35mm f/2 街拍', ja: '35mm f/2 スナップ', ko: '35mm f/2 스트리트' }, en: '35mm f/2 documentary framing, environmental depth kept legible, candid film grain.', zh: '35mm f/2 人文街拍感，保留清晰环境层次与自然细微颗粒。', ja: '35mm f/2のドキュメンタリー感覚。背景の空気感と繊細なフィルム粒状を残す。', ko: '35mm f/2 다큐멘터리 감각, 배경 맥락과 자연스러운 필름 입자를 살림.' },
        { key: 'cinematic_anamorphic', label: { en: '50mm Anamorphic', zh: '50mm 变形宽银幕', ja: '50mm アナモルフィック', ko: '50mm 아나모픽' }, en: '50mm anamorphic cinema lens look, oval bokeh highlights, subtle horizontal flare.', zh: '50mm 变形宽银幕电影镜头感，椭圆焦外光斑与轻微横向眩光。', ja: '50mmアナモルフィック映画レンズ風。楕円ボケと繊細な水平フレア。', ko: '50mm 아나모픽 시네마 렌즈 느낌, 타원형 보케와 은은한 수평 플레어.' },
        { key: 'vintage_flash', label: { en: 'Direct Flash Compact', zh: '直闪复古卡片机', ja: '直焚きコンパクト', ko: '직광 플래시 컴팩트' }, en: 'direct on-camera flash snapshot aesthetic, crisp foreground falloff, deep quick shadows, candid raw energy.', zh: '直闪复古卡片机质感，前景明亮通透、背景迅速压暗，生猛抓拍感。', ja: '直焚きフラッシュのスナップ感。手前を鮮明に切り取り背景は深く落ちる生々しい質感。', ko: '직광 플래시 스냅 감성, 선명한 전경과 빠르게 떨어지는 깊은 배경 그림자.' },
        { key: 'macro_detail', label: { en: '100mm Close Detail', zh: '100mm 近摄细节', ja: '100mm マクロ接写', ko: '100mm 접사 디테일' }, en: 'close-focus lens capturing razor-thin focal plane across eyelashes, fabric weave, and specular highlights.', zh: '近摄微距感，极浅焦点落在睫毛、织物纹理与细小高光上。', ja: 'まつ毛や生地の織り目、繊細なハイライトを極薄ピントで捉える接写表現。', ko: '속눈썹과 직물 결, 미세한 하이라이트에 얇게 맞는 접사 초점.' }
      ]
    },
    composition: {
      label: { en: 'Composition', zh: '构图机制', ja: '構図', ko: '구도' },
      prefix: { en: 'Composition: ', zh: '构图：', ja: '構図：', ko: '구도: ' },
      model: {
        en: 'your choice — select a dynamic framing strategy (rule of thirds, negative space, frame-within-a-frame, leading lines, or asymmetric balance) instead of defaulting to a static center pose.',
        zh: '由你来挑——选用有设计感的构图（三分法、大留白、框中框、引导线或非对称平衡），替代呆板的居中摆拍。',
        ja: 'お任せ——単調な中央配置を避け、三分割・余白・額縁構図・導線・非対称バランスなど動きのある構図を選んでください。',
        ko: '모델 선택 — 정적인 중앙 구도 대신 삼분할, 여백, 프레임 인 프레임, 유도선, 비대칭 균형 같은 역동적인 구도를 고르세요.'
      },
      items: [
        { key: 'thirds', label: { en: 'Rule of Thirds', zh: '三分法', ja: '三分割法', ko: '삼분할' }, en: 'rule-of-thirds placement with the character offset onto a vertical power line.', zh: '三分法构图，人物偏置在视觉三分线上，视线前方留呼吸空间。', ja: '三分割法で人物を縦の交線上にずらし、視線方向に余白をつくる。', ko: '인물을 삼분할선에 배치하고 시선 방향으로 여백을 확보한 구도.' },
        { key: 'centered', label: { en: 'Iconic Centered', zh: '对称居中', ja: 'シンメトリー中央', ko: '대칭 중앙' }, en: 'deliberately symmetrical centered composition anchoring strong presence.', zh: '刻意对称的居中构图，强化仪式感与焦点张力。', ja: '意図的なシンメトリー中央構図で強い存在感をつくる。', ko: '강한 존재감과 집중감을 주는 의도적 대칭 중앙 구도.' },
        { key: 'negative_space', label: { en: 'Negative Space', zh: '大面积留白', ja: '大きな余白', ko: '여백 강조' }, en: 'generous quiet negative space letting atmosphere and scale breathe around the subject.', zh: '大面积安静留白，让空气感与环境尺度包围人物。', ja: '静かな余白を広く取り、空気感と空間スケールを際立たせる。', ko: '넉넉한 여백으로 공간의 스케일과 공기감을 살린 구도.' },
        { key: 'frame_in_frame', label: { en: 'Frame in Frame', zh: '框中框', ja: '額縁構図', ko: '프레임 인 프레임' }, en: 'layered frame-within-a-frame using doorways, window panes, foliage, or foreground silhouettes.', zh: '利用门框、窗格、枝叶或前景剪影形成框中框纵深。', ja: '戸口・窓枠・草木・手前のシルエットで奥行きある額縁構図を作る。', ko: '문틀, 창문, 나뭇잎, 전경 실루엣을 활용한 겹겹의 프레임 인 프레임.' },
        { key: 'diagonal', label: { en: 'Diagonal Motion', zh: '对角线动势', ja: '対角線ダイナミクス', ko: '대각선 구도' }, en: 'dynamic diagonal composition carrying energy across the canvas.', zh: '对角线构图，让视线与动态能量斜贯画面。', ja: '画面を斜めに貫く対角線構図でエネルギーと動きを生む。', ko: '화면을 가로지르는 대각선 구도로 역동적인 에너지를 전달.' }
      ]
    },
    pose: {
      label: { en: 'Pose', zh: '动作姿态', ja: 'ポーズ', ko: '포즈' },
      prefix: { en: 'Pose: ', zh: '姿势：', ja: 'ポーズ：', ko: '포즈: ' },
      wantsBody: true,
      model: {
        en: 'your choice — invent a natural, in-the-moment body pose that matches the scene instead of copying any stiff standing reference pose.',
        zh: '由你来挑——结合场景设计自然有故事感的当下动作，不要照抄参考图里僵硬的立正站姿。',
        ja: 'お任せ——参照画像の硬い立ち姿をコピーせず、シーンに合う自然で物語性のある動作を考案してください。',
        ko: '모델 선택 — 참조 시트의 딱딱한 정자세를 복사하지 말고 장면에 어울리는 자연스러운 순간의 포즈를 만드세요.'
      },
      items: [
        { key: 'natural_candid', label: { en: 'Candid Pause', zh: '抓拍瞬间', ja: '自然な振り返り', ko: '자연스러운 포착' }, wantsBody: true, en: 'caught mid-moment turning gently toward the viewer with relaxed asymmetric shoulders.', zh: '自然的抓拍停顿瞬间，双肩放松不对称，微微转身回看。', ja: '肩の力を抜き、ふとこちらを振り返る自然な一瞬。', ko: '어깨 힘을 뺀 채 비대칭으로 자연스럽게 돌아보는 순간.' },
        { key: 'walking', label: { en: 'Mid-Stride Walk', zh: '行走动态', ja: '歩き姿', ko: '걷는 동작' }, wantsBody: true, en: 'walking gracefully forward with natural momentum in hair and clothing.', zh: '自然迈步向前行走，发丝与衣角带出轻盈动势。', ja: '髪や裾に自然な動きを感じさせながら軽やかに歩く姿。', ko: '머리카락과 옷자락의 자연스러운 흔들림과 함께 걷는 모습.' },
        { key: 'seated_relaxed', label: { en: 'Relaxed Seated', zh: '放松坐姿', ja: 'リラックス座位', ko: '편안한 앉은 자세' }, wantsBody: true, en: 'seated comfortably with natural weight distribution and casual hand placement.', zh: '自然放松的坐姿，重心下沉，手部姿态随意不僵硬。', ja: '自然な重心とくつろいだ手の置き方で座るポーズ。', ko: '자연스러운 무게중심과 편안한 손 위치로 앉은 자세.' },
        { key: 'leaning', label: { en: 'Leaning Casual', zh: '倚靠放松', ja: 'もたれかかり', ko: '기댄 자세' }, wantsBody: true, en: 'leaning casually against a nearby wall, railing, or doorframe with effortless posture.', zh: '慵懒倚靠在墙面、栏杆或门框旁，体态舒展自然。', ja: '壁や手すり、戸口に気負わず寄りかかるリラックスした立ち姿。', ko: '벽이나 난간, 문틀에 가볍게 기대어 선 여유로운 자세.' },
        { key: 'action_dynamic', label: { en: 'Dynamic Action', zh: '强动态动作', ja: 'ダイナミック動作', ko: '역동적 액션' }, wantsBody: true, en: 'energetic twisting action pose with strong S-curve balance and flowing motion.', zh: '富有张力的扭转动态姿势，身体呈现生动曲线与流动感。', ja: 'S字の重心バランスと躍動感あるひねりを効かせたアクションポーズ。', ko: 'S라인 균형과 힘찬 회전감이 살아있는 역동적 액션 포즈.' },
        { key: 'back_turn', label: { en: 'Over-Shoulder Look', zh: '回眸侧背', ja: '肩越し見返り', ko: '어깨 너머 시선' }, wantsBody: true, en: 'angled three-quarter back view looking over the shoulder toward the camera.', zh: '四分之三背影回眸，从肩头回望镜头。', ja: '斜め後ろ姿から肩越しにこちらへ視線を向ける構図。', ko: '4분의 3 뒷모습에서 어깨 너머로 카메라를 바라보는 포즈.' }
      ]
    },
    expression: {
      label: { en: 'Expression', zh: '神情表情', ja: '表情', ko: '표정' },
      prefix: { en: 'Expression: ', zh: '表情：', ja: '表情：', ko: '표정: ' },
      model: {
        en: 'your choice — choose an expressive, nuanced micro-expression fitting the story moment rather than a blank passport stare.',
        zh: '由你来挑——根据画面情绪给出细腻有戏的微表情，取代呆板的证件照表情。',
        ja: 'お任せ——無表情な証明写真のような顔を避け、場面の感情に合う繊細な微表情を選んでください。',
        ko: '모델 선택 — 무표정한 증명사진 같은 표정을 피하고 장면 감정에 맞는 섬세한 미세 표정을 선택하세요.'
      },
      items: [
        { key: 'calm', label: { en: 'Calm Composed', zh: '沉静从容', ja: '穏やかで落ち着き', ko: '차분한 표정' }, en: 'calm, composed gaze with softened eyelids and subtle poise.', zh: '沉静从容的目光，眼睑柔和，自带克制气场。', ja: '柔らかなまぶたと落ち着いた佇まいの静かな眼差し。', ko: '부드러운 눈매와 절제된 여유가 느껴지는 차분한 시선.' },
        { key: 'gentle_smile', label: { en: 'Gentle Smile', zh: '轻柔和笑', ja: '優しい微笑み', ko: '부드러운 미소' }, en: 'warm, understated smile reaching the eyes naturally.', zh: '温暖克制的浅笑，笑意自然透到眼底。', ja: '目元まで自然に和らぐ温かで控えめな微笑み。', ko: '눈가까지 자연스럽게 번지는 따뜻하고 은은한 미소.' },
        { key: 'playful_smirk', label: { en: 'Playful Smirk', zh: '狡黠微勾', ja: 'いたずらな笑み', ko: '장난스러운 미소' }, en: 'knowing half-smile with an intrigued glint in the eyes.', zh: '略带狡黠的轻挑弧度，眼神里藏着一点兴味。', ja: 'どこか楽しげな光を宿した、含みのある口元の笑み。', ko: '눈빛에 호기심이 스친 살짝 짓궂은 반미소.' },
        { key: 'focused', label: { en: 'Deep Focus', zh: '专注凝神', ja: '真剣・集中', ko: '집중한 눈빛' }, en: 'absorbed, focused expression engaged intently with the task or horizon.', zh: '全神贯注的凝神神态，视线牢牢落在眼前事物或远方。', ja: '作業や遠くの景色へ意識を強く向けた集中した表情。', ko: '눈앞의 일이나 먼 곳에 몰입한 진지하고 집중된 표정.' },
        { key: 'melancholic', label: { en: 'Quiet Melancholy', zh: '轻盈落寞', ja: '静かな物憂さ', ko: '잔잔한 쓸쓸함' }, en: 'quiet, wistful expression with slightly parted lips and reflective eyes.', zh: '克制而温柔的落寞神情，眼神仿佛停在某段回忆里。', ja: 'わずかに開いた唇と思い返すような瞳が印象的な物憂い表情。', ko: '살짝 벌어진 입술과 회상하는 듯한 눈빛의 잔잔한 우울감.' },
        { key: 'surprised', label: { en: 'Caught Surprised', zh: '微怔一瞬', ja: 'ふとした驚き', ko: '살짝 놀란 순간' }, en: 'spontaneous slightly surprised glance as if noticing someone just entered the room.', zh: '微怔的瞬间神态，仿佛刚好注意到有人推门进来。', ja: '誰かが入ってきたのに気づいた瞬間のような、さりげない驚きの視線。', ko: '누군가 방에 들어온 걸 막 알아챈 듯 살짝 놀란 시선.' }
      ]
    },
    space: {
      label: { en: 'Scene Space', zh: '场景空间', ja: 'シーン空間', ko: '배경 공간' },
      prefix: { en: 'Setting: ', zh: '场景：', ja: '背景：', ko: '배경: ' },
      model: {
        en: 'your choice — design a rich, lived-in environment that matches the prompt mood instead of leaving a blank studio backdrop.',
        zh: '由你来挑——为画面设计一个真实、有呼吸感的完整场景，取代参考图上的纯色棚拍背景。',
        ja: 'お任せ——無地のスタジオ背景を避け、プロンプトの雰囲気に合う生活感ある豊かな空間を構築してください。',
        ko: '모델 선택 — 단색 스튜디오 배경 대신 프롬프트 분위기에 어울리는 생동감 있는 공간을 구성하세요.'
      },
      items: [
        { key: 'cafe_window', label: { en: 'Rainy Café Window', zh: '雨天咖啡馆窗边', ja: '雨のカフェ窓辺', ko: '비 오는 카페 창가' }, en: 'cozy corner table by a rain-streaked café window, warm interior lamps contrasting cool street reflections.', zh: '雨滴挂满玻璃的咖啡馆窗边角落，暖色吊灯与窗外冷色街景形成对比。', ja: '雨粒のついたカフェ窓辺の席。暖かな店内照明と冷たい外の街並みが対比する。', ko: '빗방울 맺힌 카페 창가 자리, 따뜻한 실내 조명과 차가운 거리 반사의 대비.' },
        { key: 'rainy_street', label: { en: 'Evening Wet Street', zh: '傍晚湿漉街角', ja: '雨上がりの夕暮れ通り', ko: '비 온 뒤 저녁 거리' }, en: 'dusk city street after rain with glowing storefront reflections across dark asphalt.', zh: '雨后黄昏的城市街角，店铺灯火在湿润柏油路上拉出倒影。', ja: '雨上がりの黄昏の街角。店の明かりが濡れたアスファルトに映り込む。', ko: '비 온 뒤 황혼의 도시 거리, 젖은 아스팔트 위로 번지는 상점 불빛.' },
        { key: 'library_study', label: { en: 'Sunlit Archive Library', zh: '光影档案图书馆', ja: '光差し込む書庫', ko: '햇살 드는 서고' }, en: 'tall wooden archive shelves, floating dust motes in shafts of light, open notebooks and brass desk lamp.', zh: '高耸木质书架与档案室，斜射光柱里漂浮着微尘，桌上有摊开的笔记与黄铜台灯。', ja: '高い木製の書架、差し込む光に舞う埃、開いたノートと真鍮ランプのある書庫。', ko: '높은 목재 서가, 빛줄기 속에 떠다니는 먼지, 펼쳐진 노트와 황동 스탠드가 있는 서고.' },
        { key: 'rooftop_dusk', label: { en: 'Rooftop Twilight', zh: '天台暮色', ja: '屋上の夕闇', ko: '옥상 황혼' }, en: 'breezy rooftop terrace overlooking twilight skyline silhouettes under fading amber-violet clouds.', zh: '微风拂过的城市天台，远方是暮色天际线与渐变的琥珀紫云层。', ja: '風の通る都会の屋上。琥珀から紫へ移ろう空の下に街のシルエットが広がる。', ko: '바람 부는 도시 옥상, 호박빛과 보랏빛 구름 아래 펼쳐진 황혼의 스카이라인.' },
        { key: 'forest_sunlight', label: { en: 'Dappled Forest Path', zh: '林间斑驳光影', ja: '木漏れ日の森', ko: '숲속 햇살 길' }, en: 'quiet woodland clearing filtered by dappled canopy sunlight, soft moss, and gentle depth haze.', zh: '静谧林间空地，树冠筛下斑驳日光，青苔与轻微林雾拉开层次。', ja: '木漏れ日が差し込む静かな森の小道。柔らかな苔と淡い霧が奥行きを生む。', ko: '나뭇잎 사이로 햇살이 부서지는 조용한 숲속 길, 부드러운 이끼와 은은한 안개.' },
        { key: 'minimal_interior', label: { en: 'Editorial Minimal Room', zh: '极简建筑室内', ja: 'ミニマルな室内', ko: '미니멀 실내' }, en: 'calm architectural interior with linen curtains, sculptural light bands across matte plaster walls.', zh: '安静的极简建筑空间，亚麻窗帘与几何光影落在哑光墙面上。', ja: 'リネンカーテンとマットな漆喰壁に光の帯が落ちる静謐なミニマル空間。', ko: '린넨 커튼과 무광 석고 벽 위로 빛의 띠가 드리워진 미니멀 건축 공간.' }
      ]
    },
    ratio: {
      label: { en: 'Aspect Ratio', zh: '画面比例', ja: 'アスペクト比', ko: '화면 비율' },
      prefix: { en: 'Aspect ratio: ', zh: '画面比例：', ja: 'アスペクト比：', ko: '화면 비율: ' },
      items: [
        { key: '1:1', label: { en: '1:1 Square', zh: '1:1 方图', ja: '1:1 正方形', ko: '1:1 정사각형' }, en: '1:1 square canvas.', zh: '1:1 正方形画幅。', ja: '1:1 正方形キャンバス。', ko: '1:1 정사각형 캔버스.' },
        { key: '3:4', label: { en: '3:4 Portrait', zh: '3:4 竖版', ja: '3:4 縦長', ko: '3:4 세로형' }, en: '3:4 vertical portrait canvas.', zh: '3:4 竖版画幅。', ja: '3:4 縦長ポートレートキャンバス。', ko: '3:4 세로형 포트레이트 캔버스.' },
        { key: '4:3', label: { en: '4:3 Classic', zh: '4:3 经典横版', ja: '4:3 横長', ko: '4:3 가로형' }, en: '4:3 classic horizontal canvas.', zh: '4:3 经典横版画幅。', ja: '4:3 クラシック横長キャンバス。', ko: '4:3 클래식 가로형 캔버스.' },
        { key: '9:16', label: { en: '9:16 Tall', zh: '9:16 手机竖屏', ja: '9:16 縦フル', ko: '9:16 세로 풀' }, en: '9:16 tall vertical canvas.', zh: '9:16 竖屏长画幅。', ja: '9:16 縦長モバイルキャンバス。', ko: '9:16 긴 세로형 캔버스.' },
        { key: '16:9', label: { en: '16:9 Wide', zh: '16:9 宽银幕', ja: '16:9 ワイド', ko: '16:9 와이드' }, en: '16:9 widescreen cinematic canvas.', zh: '16:9 宽屏电影画幅。', ja: '16:9 シネマティックワイドキャンバス。', ko: '16:9 와이드스크린 시네마틱 캔버스.' }
      ]
    }
  };

  function findStyle(axis, key) {
    const list = STYLES[axis] || [];
    return list.find((item) => item.key === key) || null;
  }

  function findShotItem(dim, key) {
    const spec = SHOTS[dim];
    if (!spec || !key) return null;
    if (key === MODEL_KEY && spec.model) {
      return {
        key: MODEL_KEY,
        isModel: true,
        wantsBody: Boolean(spec.wantsBody),
        en: spec.model.en,
        zh: spec.model.zh,
        ja: spec.model.ja,
        ko: spec.model.ko
      };
    }
    return spec.items.find((item) => item.key === key) || null;
  }

  function roll(dim, rand = Math.random) {
    if (dim === 'medium' || dim === 'mood') {
      const pool = STYLES[dim] || [];
      if (!pool.length) return '';
      return pool[Math.floor(rand() * pool.length)].key;
    }
    const spec = SHOTS[dim];
    if (!spec || !spec.items.length) return '';
    return spec.items[Math.floor(rand() * spec.items.length)].key;
  }

  function shotWantsBody(shot) {
    if (!shot || typeof shot !== 'object') return false;
    if (shot.pose && shot.pose !== 'auto' && shot.pose !== 'none') return true;
    return false;
  }

  return {
    MODEL_KEY,
    RANDOM_KEY,
    SHOT_ORDER,
    RANDOMIZABLE_DIMS,
    MODEL_CHOICE_DIMS,
    STYLES,
    SHOTS,
    findStyle,
    findShotItem,
    roll,
    shotWantsBody
  };
});
