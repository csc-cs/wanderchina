import { CITY_COLOR_MAP } from './city';

export interface CityConfig {
  code: string;
  name_en: string;
  name_zh: string;
  tagline: string;
  cover_url: string;
}

// 30 cities: 8 original MVP + 7 expansion + 15 more popular destinations.
// Cover images: all use Pexels (images.pexels.com) free stock photos that match
// each city's landmark. Pexels CDN is reachable from China, unlike Wikimedia.
export const CITIES: CityConfig[] = [
  {
    code: 'beijing',
    name_en: 'Beijing',
    name_zh: '北京',
    tagline: 'Capital of dynasties',
    cover_url: 'https://images.pexels.com/photos/20683315/pexels-photo-20683315.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'shanghai',
    name_en: 'Shanghai',
    name_zh: '上海',
    tagline: 'East-meets-West',
    cover_url: 'https://images.pexels.com/photos/37011820/pexels-photo-37011820.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'xian',
    name_en: "Xi'an",
    name_zh: '西安',
    tagline: 'Ancient Silk Road',
    cover_url: 'https://images.pexels.com/photos/11105685/pexels-photo-11105685.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'chengdu',
    name_en: 'Chengdu',
    name_zh: '成都',
    tagline: 'Home of pandas',
    cover_url: 'https://images.pexels.com/photos/27403197/pexels-photo-27403197.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'hangzhou',
    name_en: 'Hangzhou',
    name_zh: '杭州',
    tagline: 'West Lake serenity',
    cover_url: 'https://images.pexels.com/photos/40179185/pexels-photo-40179185.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'guilin',
    name_en: 'Guilin',
    name_zh: '桂林',
    tagline: 'Karst mountains',
    cover_url: 'https://images.pexels.com/photos/36304649/pexels-photo-36304649.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'lijiang',
    name_en: 'Lijiang',
    name_zh: '丽江',
    tagline: 'Old town vibes',
    cover_url: 'https://images.pexels.com/photos/8936979/pexels-photo-8936979.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'sanya',
    name_en: 'Sanya',
    name_zh: '三亚',
    tagline: 'Tropical beach escape',
    cover_url: 'https://images.pexels.com/photos/39555092/pexels-photo-39555092.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'chongqing',
    name_en: 'Chongqing',
    name_zh: '重庆',
    tagline: 'Mountain city & hotpot',
    cover_url: 'https://images.pexels.com/photos/34021105/pexels-photo-34021105.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'nanjing',
    name_en: 'Nanjing',
    name_zh: '南京',
    tagline: 'Six dynasties capital',
    cover_url: 'https://images.pexels.com/photos/31931596/pexels-photo-31931596.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'suzhou',
    name_en: 'Suzhou',
    name_zh: '苏州',
    tagline: 'Gardens & canals',
    cover_url: 'https://images.pexels.com/photos/41840776/pexels-photo-41840776.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'xiamen',
    name_en: 'Xiamen',
    name_zh: '厦门',
    tagline: 'Island breeze & lanes',
    cover_url: 'https://images.pexels.com/photos/37714921/pexels-photo-37714921.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'qingdao',
    name_en: 'Qingdao',
    name_zh: '青岛',
    tagline: 'Red roofs & sea air',
    cover_url: 'https://images.pexels.com/photos/16864552/pexels-photo-16864552.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'zhangjiajie',
    name_en: 'Zhangjiajie',
    name_zh: '张家界',
    tagline: 'Avatar sandstone peaks',
    cover_url: 'https://images.pexels.com/photos/39014236/pexels-photo-39014236.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'dali',
    name_en: 'Dali',
    name_zh: '大理',
    tagline: 'Lakeside calm',
    cover_url: 'https://images.pexels.com/photos/41292236/pexels-photo-41292236.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'guangzhou',
    name_en: 'Guangzhou',
    name_zh: '广州',
    tagline: 'Cantonese food capital',
    cover_url: 'https://images.pexels.com/photos/39593127/pexels-photo-39593127.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'shenzhen',
    name_en: 'Shenzhen',
    name_zh: '深圳',
    tagline: 'Silicon Valley of China',
    cover_url: 'https://images.pexels.com/photos/31017157/pexels-photo-31017157.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'wuhan',
    name_en: 'Wuhan',
    name_zh: '武汉',
    tagline: 'Yangtze river junction',
    cover_url: 'https://images.pexels.com/photos/19296980/pexels-photo-19296980.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'changsha',
    name_en: 'Changsha',
    name_zh: '长沙',
    tagline: 'Spicy Hunan soul',
    cover_url: 'https://images.pexels.com/photos/35422113/pexels-photo-35422113.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'kunming',
    name_en: 'Kunming',
    name_zh: '昆明',
    tagline: 'City of eternal spring',
    cover_url: 'https://images.pexels.com/photos/34628212/pexels-photo-34628212.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'lhasa',
    name_en: 'Lhasa',
    name_zh: '拉萨',
    tagline: 'Rooftop of the world',
    cover_url: 'https://images.pexels.com/photos/38146264/pexels-photo-38146264.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'harbin',
    name_en: 'Harbin',
    name_zh: '哈尔滨',
    tagline: 'Ice festival & Russian flair',
    cover_url: 'https://images.pexels.com/photos/32527785/pexels-photo-32527785.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'dalian',
    name_en: 'Dalian',
    name_zh: '大连',
    tagline: 'Seaside cosmopolitan port',
    cover_url: 'https://images.pexels.com/photos/41772126/pexels-photo-41772126.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'huangshan',
    name_en: 'Huangshan',
    name_zh: '黄山',
    tagline: 'The classic ink mountain',
    cover_url: 'https://images.pexels.com/photos/31582901/pexels-photo-31582901.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'luoyang',
    name_en: 'Luoyang',
    name_zh: '洛阳',
    tagline: 'Peonies & Longmen Grottoes',
    cover_url: 'https://images.pexels.com/photos/34932054/pexels-photo-34932054.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'dunhuang',
    name_en: 'Dunhuang',
    name_zh: '敦煌',
    tagline: 'Silk Road oasis',
    cover_url: 'https://images.pexels.com/photos/25974825/pexels-photo-25974825.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'guiyang',
    name_en: 'Guiyang',
    name_zh: '贵阳',
    tagline: 'Cool plateau capital',
    cover_url: 'https://images.pexels.com/photos/16483319/pexels-photo-16483319.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'xishuangbanna',
    name_en: 'Xishuangbanna',
    name_zh: '西双版纳',
    tagline: 'Tropical rainforest & Dai culture',
    cover_url: 'https://images.pexels.com/photos/14013575/pexels-photo-14013575.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'shangrila',
    name_en: 'Shangri-La',
    name_zh: '香格里拉',
    tagline: 'Tibetan plateau paradise',
    cover_url: 'https://images.pexels.com/photos/36888061/pexels-photo-36888061.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
  {
    code: 'beihai',
    name_en: 'Beihai',
    name_zh: '北海',
    tagline: 'Silver Beach & old streets',
    cover_url: 'https://images.pexels.com/photos/39616041/pexels-photo-39616041.jpeg?auto=compress&cs=tinysrgb&w=1200',
  },
];

export const CITY_CODE_SET = new Set(CITIES.map((c) => c.code));

export { CITY_COLOR_MAP };
