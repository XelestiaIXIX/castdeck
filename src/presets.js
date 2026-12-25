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
        label: { en: 'Photorealistic', zh: '写实摄影' },
        en: 'Rendering medium: photorealistic photography with natural skin texture, authentic lens optics, realistic light falloff, and natural depth of field.',
        zh: '成像方式：写实摄影。真实光学透视、自然皮肤纹理、真实光线衰减与景深，不做插画化或平涂。'
      },
      {
        key: 'anime2d',
        label: { en: '2D Anime Cel', zh: '2D 动漫赛璐璐' },
        en: 'Rendering medium: pure 2D anime cel-shaded illustration. Replace photographic shading and skin pores with crisp line art, flat color blocks, hard-edged shadows, and stylized anime proportions.',
        zh: '成像方式：纯 2D 动漫赛璐璐插画。将参考图的写实光影与毛孔质感替换为干净描线、平涂色块、硬边阴影与动画比例。'
      },
      {
        key: 'semi_real',
        label: { en: 'Semi-Real Digital Painting', zh: '半写实厚涂' },
        en: 'Rendering medium: semi-realistic digital painting with expressive painterly brushwork, sculpted volumetric shading, and stylized clarity instead of raw camera photography.',
        zh: '成像方式：半写实数字厚涂。以富有表现力的笔触与立体体积光影取代生硬的相机照片质感。'
      },
      {
        key: 'cel_illustration',
        label: { en: 'Modern Editorial Illustration', zh: '现代轻插画' },
        en: 'Rendering medium: clean modern editorial illustration with delicate colored outlines, soft gradient washes, and crisp graphic shapes.',
        zh: '成像方式：现代轻时尚插画。纤细彩线、柔和渐变平涂与利落的图形感造型。'
      },
      {
        key: 'watercolor',
        label: { en: 'Watercolor & Ink', zh: '水彩墨线' },
        en: 'Rendering medium: traditional watercolor painting on textured cold-press paper with fluid pigment blooms, translucent washes, and loose ink contour lines.',
        zh: '成像方式：纸本水彩与钢笔墨线。水痕晕染、通透叠色与略带呼吸感的纸纹肌理。'
      },
      {
        key: 'manga_ink',
        label: { en: 'Monochrome Manga Ink', zh: '黑白漫画网点' },
        en: 'Rendering medium: black-and-white Japanese manga ink page using crisp G-pen linework, screentone shading, solid blacks, and dramatic hatching.',
        zh: '成像方式：黑白日漫钢笔原稿。利落 G 笔线条、网点纸明暗、纯黑块面与速度线张力。'
      },
      {
        key: 'pixel_art',
        label: { en: '16-Bit Pixel Art', zh: '16-bit 像素风' },
        en: 'Rendering medium: crisp handcrafted 16-bit pixel art with a curated limited color palette, clean pixel clusters, and intentional dithering.',
        zh: '成像方式：精致 16-bit 像素艺术。严格受限的调色板、干净像素簇与复古抖动过渡。'
      },
      {
        key: 'oil_painting',
        label: { en: 'Classical Oil Painting', zh: '古典油画' },
        en: 'Rendering medium: classical oil painting on canvas featuring rich impasto brushwork, warm glazes, chiaroscuro modeling, and subtle canvas weave.',
        zh: '成像方式：布面古典油画。厚重堆叠笔触、暖调罩染、明暗法塑形与细微画布纹理。'
      }
    ],
    mood: [
      {
        key: 'cinematic_warm',
        label: { en: 'Warm Golden Hour', zh: '暖金电影感' },
        en: 'Lighting and mood: warm golden-hour rim light, soft amber bounce, gentle halation, and rich cinematic contrast.',
        zh: '光影调性：暖金色黄昏轮廓光、柔和琥珀反光、轻微光晕与电影级明暗对比。'
      },
      {
        key: 'neon_nocturne',
        label: { en: 'Neon Nocturne', zh: '霓虹雨夜' },
        en: 'Lighting and mood: moody night scene lit by cyan and magenta neon reflections, wet specular surfaces, and deep indigo shadows.',
        zh: '光影调性：深夜霓虹氛围，青色与品红高光反射、湿润表面质感与深邃靛蓝暗部。'
      },
      {
        key: 'vintage_film',
        label: { en: 'Vintage 35mm Film', zh: '复古 35mm 胶片' },
        en: 'Lighting and mood: nostalgic 35mm analog color palette, slightly lifted faded shadows, organic fine grain, and soft highlight roll-off.',
        zh: '光影调性：怀旧 35mm 胶片色偏、略微提亮的褪色暗部、细密有机颗粒与柔和的高光滚降。'
      },
      {
        key: 'soft_daylight',
        label: { en: 'Airy Soft Daylight', zh: '通透自然日光' },
        en: 'Lighting and mood: diffused window daylight, low-contrast airy highlights, clean neutral tones, and natural open shadows.',
        zh: '光影调性：漫射窗边自然光、清透低反差亮部、干净中性色调与柔和透气阴影。'
      },
      {
        key: 'gothic_chiaroscuro',
        label: { en: 'Dramatic Chiaroscuro', zh: '戏剧明暗对照' },
        en: 'Lighting and mood: dramatic chiaroscuro with a tight directional key light carving the silhouette out of deep velvet shadows.',
        zh: '光影调性：强烈明暗对照法，单一方向性主光从丝绒般深暗背景中雕刻出人物轮廓。'
      },
      {
        key: 'ethereal_pastel',
        label: { en: 'Ethereal Pastel Glow', zh: '轻盈粉彩光感' },
        en: 'Lighting and mood: luminous pastel color harmony, soft backlit bloom, delicate cool-warm shifts, and dreamy airy atmosphere.',
        zh: '光影调性：轻盈粉彩配色、柔和逆光辉光、细腻冷暖过渡与梦幻呼吸感。'
      }
    ]
  };

  const SHOTS = {
    lens: {
      label: { en: 'Lens View', zh: '镜头视角' },
      prefix: { en: 'Lens: ', zh: '镜头：' },
      model: {
        en: 'your choice — pick one striking, story-fitting camera viewpoint (low angle, high angle, close wide-angle, telephoto compression, Dutch angle, or POV) to replace the default flat eye-level shot.',
        zh: '由你来挑——按原文情绪选一个具体且有张力的视角（仰视、俯视、贴近广角、长焦压缩、倾斜画面或第一人称），把默认的平视正面中景换掉。'
      },
      items: [
        { key: 'wide', label: { en: 'Wide Close', zh: '广角贴近' }, en: 'wide-angle close perspective with pronounced foreground-to-background depth.', zh: '广角近距离透视，近大远小纵深感明显。' },
        { key: 'tele', label: { en: 'Telephoto', zh: '长焦压缩' }, en: 'telephoto compression flattening spatial depth with softly melted background layers.', zh: '长焦压缩视角，空间被拉平，背景化成柔和色块。' },
        { key: 'fisheye', label: { en: 'Fisheye', zh: '鱼眼' }, en: 'fisheye distortion curving the outer frame lines outward.', zh: '鱼眼广角畸变，画面边缘自然向外弯曲。' },
        { key: 'low', label: { en: 'Low Angle', zh: '低角度仰视' }, en: 'low-angle viewpoint looking upward so the character reads taller and commanding.', zh: '低角度仰视，视线自下而上，人物更修长挺拔。' },
        { key: 'high', label: { en: 'High Angle', zh: '高角度俯视' }, en: 'high-angle viewpoint looking downward at the character.', zh: '高角度俯视，视线自上而下观察人物。' },
        { key: 'topdown', label: { en: 'Top-Down', zh: '正上方俯视' }, en: 'straight top-down overhead angle from directly above.', zh: '正上方垂直俯视，如同从天花板向下看。' },
        { key: 'dutch', label: { en: 'Dutch Angle', zh: '倾斜水平线' }, en: 'tilted Dutch angle horizon creating subtle kinetic tension.', zh: '倾斜的画面水平线（Dutch angle），带来轻微戏剧张力。' },
        { key: 'pov', label: { en: 'First-Person POV', zh: '第一人称视角' }, en: 'intimate first-person POV as if standing within arm’s reach.', zh: '第一人称 POV 视角，如同站在伸手可及的距离。' }
      ]
    },
    camera: {
      label: { en: 'Camera Preset', zh: '相机预设' },
      prefix: { en: 'Camera: ', zh: '相机：' },
      model: {
        en: 'your choice — choose a cohesive focal length, aperture feel, shutter motion, and lighting setup that best elevates this exact scene.',
        zh: '由你来挑——按画面氛围选一套协调的焦距、景深虚化、快门与光影质感。'
      },
      items: [
        { key: 'portrait_85', label: { en: '85mm f/1.4 Portrait', zh: '85mm f/1.4 人像' }, en: '85mm f/1.4 prime look, creamy shallow depth of field, sharp eye focus, minimal distortion.', zh: '85mm f/1.4 定焦质感，奶油般浅景深，眼部锐利合焦，畸变极低。' },
        { key: 'street_35', label: { en: '35mm f/2 Street', zh: '35mm f/2 街拍' }, en: '35mm f/2 documentary framing, environmental depth kept legible, candid film grain.', zh: '35mm f/2 人文街拍感，保留清晰环境层次与自然细微颗粒。' },
        { key: 'cinematic_anamorphic', label: { en: '50mm Anamorphic', zh: '50mm 变形宽银幕' }, en: '50mm anamorphic cinema lens look, oval bokeh highlights, subtle horizontal flare.', zh: '50mm 变形宽银幕电影镜头感，椭圆焦外光斑与轻微横向眩光。' },
        { key: 'vintage_flash', label: { en: 'Direct Flash Compact', zh: '直闪复古卡片机' }, en: 'direct on-camera flash snapshot aesthetic, crisp foreground falloff, deep quick shadows, candid raw energy.', zh: '直闪复古卡片机质感，前景明亮通透、背景迅速压暗，生猛抓拍感。' },
        { key: 'macro_detail', label: { en: '100mm Close Detail', zh: '100mm 近摄细节' }, en: 'close-focus lens capturing razor-thin focal plane across eyelashes, fabric weave, and specular highlights.', zh: '近摄微距感，极浅焦点落在睫毛、织物纹理与细小高光上。' }
      ]
    },
    composition: {
      label: { en: 'Composition', zh: '构图机制' },
      prefix: { en: 'Composition: ', zh: '构图：' },
      model: {
        en: 'your choice — select a dynamic framing strategy (rule of thirds, negative space, frame-within-a-frame, leading lines, or asymmetric balance) instead of defaulting to a static center pose.',
        zh: '由你来挑——选用有设计感的构图（三分法、大留白、框中框、引导线或非对称平衡），替代呆板的居中摆拍。'
      },
      items: [
        { key: 'thirds', label: { en: 'Rule of Thirds', zh: '三分法' }, en: 'rule-of-thirds placement with the character offset onto a vertical power line.', zh: '三分法构图，人物偏置在视觉三分线上，视线前方留呼吸空间。' },
        { key: 'centered', label: { en: 'Iconic Centered', zh: '对称居中' }, en: 'deliberately symmetrical centered composition anchoring strong presence.', zh: '刻意对称的居中构图，强化仪式感与焦点张力。' },
        { key: 'negative_space', label: { en: 'Negative Space', zh: '大面积留白' }, en: 'generous quiet negative space letting atmosphere and scale breathe around the subject.', zh: '大面积安静留白，让空气感与环境尺度包围人物。' },
        { key: 'frame_in_frame', label: { en: 'Frame in Frame', zh: '框中框' }, en: 'layered frame-within-a-frame using doorways, window panes, foliage, or foreground silhouettes.', zh: '利用门框、窗格、枝叶或前景剪影形成框中框纵深。' },
        { key: 'diagonal', label: { en: 'Diagonal Motion', zh: '对角线动势' }, en: 'dynamic diagonal composition carrying energy across the canvas.', zh: '对角线构图，让视线与动态能量斜贯画面。' }
      ]
    },
    pose: {
      label: { en: 'Pose', zh: '动作姿态' },
      prefix: { en: 'Pose: ', zh: '姿势：' },
      wantsBody: true,
      model: {
        en: 'your choice — invent a natural, in-the-moment body pose that matches the scene instead of copying any stiff standing reference pose.',
        zh: '由你来挑——结合场景设计自然有故事感的当下动作，不要照抄参考图里僵硬的立正站姿。'
      },
      items: [
        { key: 'natural_candid', label: { en: 'Candid Pause', zh: '抓拍瞬间' }, wantsBody: true, en: 'caught mid-moment turning gently toward the viewer with relaxed asymmetric shoulders.', zh: '自然的抓拍停顿瞬间，双肩放松不对称，微微转身回看。' },
        { key: 'walking', label: { en: 'Mid-Stride Walk', zh: '行走动态' }, wantsBody: true, en: 'walking gracefully forward with natural momentum in hair and clothing.', zh: '自然迈步向前行走，发丝与衣角带出轻盈动势。' },
        { key: 'seated_relaxed', label: { en: 'Relaxed Seated', zh: '放松坐姿' }, wantsBody: true, en: 'seated comfortably with natural weight distribution and casual hand placement.', zh: '自然放松的坐姿，重心下沉，手部姿态随意不僵硬。' },
        { key: 'leaning', label: { en: 'Leaning Casual', zh: '倚靠放松' }, wantsBody: true, en: 'leaning casually against a nearby wall, railing, or doorframe with effortless posture.', zh: '慵懒倚靠在墙面、栏杆或门框旁，体态舒展自然。' },
        { key: 'action_dynamic', label: { en: 'Dynamic Action', zh: '强动态动作' }, wantsBody: true, en: 'energetic twisting action pose with strong S-curve balance and flowing motion.', zh: '富有张力的扭转动态姿势，身体呈现生动曲线与流动感。' },
        { key: 'back_turn', label: { en: 'Over-Shoulder Look', zh: '回眸侧背' }, wantsBody: true, en: 'angled three-quarter back view looking over the shoulder toward the camera.', zh: '四分之三背影回眸，从肩头回望镜头。' }
      ]
    },
    expression: {
      label: { en: 'Expression', zh: '神情表情' },
      prefix: { en: 'Expression: ', zh: '表情：' },
      model: {
        en: 'your choice — choose an expressive, nuanced micro-expression fitting the story moment rather than a blank passport stare.',
        zh: '由你来挑——根据画面情绪给出细腻有戏的微表情，取代呆板的证件照表情。'
      },
      items: [
        { key: 'calm', label: { en: 'Calm Composed', zh: '沉静从容' }, en: 'calm, composed gaze with softened eyelids and subtle poise.', zh: '沉静从容的目光，眼睑柔和，自带克制气场。' },
        { key: 'gentle_smile', label: { en: 'Gentle Smile', zh: '轻柔和笑' }, en: 'warm, understated smile reaching the eyes naturally.', zh: '温暖克制的浅笑，笑意自然透到眼底。' },
        { key: 'playful_smirk', label: { en: 'Playful Smirk', zh: '狡黠微勾' }, en: 'knowing half-smile with an intrigued glint in the eyes.', zh: '略带狡黠的轻挑弧度，眼神里藏着一点兴味。' },
        { key: 'focused', label: { en: 'Deep Focus', zh: '专注凝神' }, en: 'absorbed, focused expression engaged intently with the task or horizon.', zh: '全神贯注的凝神神态，视线牢牢落在眼前事物或远方。' },
        { key: 'melancholic', label: { en: 'Quiet Melancholy', zh: '轻盈落寞' }, en: 'quiet, wistful expression with slightly parted lips and reflective eyes.', zh: '克制而温柔的落寞神情，眼神仿佛停在某段回忆里。' },
        { key: 'surprised', label: { en: 'Caught Surprised', zh: '微怔一瞬' }, en: 'spontaneous slightly surprised glance as if noticing someone just entered the room.', zh: '微怔的瞬间神态，仿佛刚好注意到有人推门进来。' }
      ]
    },
    space: {
      label: { en: 'Scene Space', zh: '场景空间' },
      prefix: { en: 'Setting: ', zh: '场景：' },
      model: {
        en: 'your choice — design a rich, lived-in environment that matches the prompt mood instead of leaving a blank studio backdrop.',
        zh: '由你来挑——为画面设计一个真实、有呼吸感的完整场景，取代参考图上的纯色棚拍背景。'
      },
      items: [
        { key: 'cafe_window', label: { en: 'Rainy Café Window', zh: '雨天咖啡馆窗边' }, en: 'cozy corner table by a rain-streaked café window, warm interior lamps contrasting cool street reflections.', zh: '雨滴挂满玻璃的咖啡馆窗边角落，暖色吊灯与窗外冷色街景形成对比。' },
        { key: 'rainy_street', label: { en: 'Evening Wet Street', zh: '傍晚湿漉街角' }, en: 'dusk city street after rain with glowing storefront reflections across dark asphalt.', zh: '雨后黄昏的城市街角，店铺灯火在湿润柏油路上拉出倒影。' },
        { key: 'library_study', label: { en: 'Sunlit Archive Library', zh: '光影档案图书馆' }, en: 'tall wooden archive shelves, floating dust motes in shafts of light, open notebooks and brass desk lamp.', zh: '高耸木质书架与档案室，斜射光柱里漂浮着微尘，桌上有摊开的笔记与黄铜台灯。' },
        { key: 'rooftop_dusk', label: { en: 'Rooftop Twilight', zh: '天台暮色' }, en: 'breezy rooftop terrace overlooking twilight skyline silhouettes under fading amber-violet clouds.', zh: '微风拂过的城市天台，远方是暮色天际线与渐变的琥珀紫云层。' },
        { key: 'forest_sunlight', label: { en: 'Dappled Forest Path', zh: '林间斑驳光影' }, en: 'quiet woodland clearing filtered by dappled canopy sunlight, soft moss, and gentle depth haze.', zh: '静谧林间空地，树冠筛下斑驳日光，青苔与轻微林雾拉开层次。' },
        { key: 'minimal_interior', label: { en: 'Editorial Minimal Room', zh: '极简建筑室内' }, en: 'calm architectural interior with linen curtains, sculptural light bands across matte plaster walls.', zh: '安静的极简建筑空间，亚麻窗帘与几何光影落在哑光墙面上。' }
      ]
    },
    ratio: {
      label: { en: 'Aspect Ratio', zh: '画面比例' },
      prefix: { en: 'Aspect ratio: ', zh: '画面比例：' },
      items: [
        { key: '1:1', label: { en: '1:1 Square', zh: '1:1 方图' }, en: '1:1 square canvas.', zh: '1:1 正方形画幅。' },
        { key: '3:4', label: { en: '3:4 Portrait', zh: '3:4 竖版' }, en: '3:4 vertical portrait canvas.', zh: '3:4 竖版画幅。' },
        { key: '4:3', label: { en: '4:3 Classic', zh: '4:3 经典横版' }, en: '4:3 classic horizontal canvas.', zh: '4:3 经典横版画幅。' },
        { key: '9:16', label: { en: '9:16 Tall', zh: '9:16 手机竖屏' }, en: '9:16 tall vertical canvas.', zh: '9:16 竖屏长画幅。' },
        { key: '16:9', label: { en: '16:9 Wide', zh: '16:9 宽银幕' }, en: '16:9 widescreen cinematic canvas.', zh: '16:9 宽屏电影画幅。' }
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
        zh: spec.model.zh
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
