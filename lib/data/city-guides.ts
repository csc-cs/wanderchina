import type { CityGuideMap } from '@/types/homepage';

// Static city guide content (English, overseas-traveler friendly).
// All values are frozen string literals — SSR/CSR safe (no Date.now/Math.random).
// Key set MUST equal CITY_CODE_SET (see tests). Prices/policies intentionally
// avoided; these are evergreen, not real-time, descriptions.

export const CITY_GUIDES: CityGuideMap = {
  beijing: {
    intro:
      'China’s capital packs imperial grandeur and modern energy into one city. Walk the Forbidden City, climb the Great Wall, then lose yourself in hutong alleys where life has barely changed for centuries.',
    best_season: 'Spring (Apr–May) and autumn (Sep–Oct) for clear skies and mild weather; avoid summer heat and winter smog.',
    highlights: [
      'Forbidden City & Tiananmen Square',
      'Mutianyu or Jinshanling section of the Great Wall',
      'Temple of Heaven at dawn',
      'Hutongs (Nanluoguxiang) by rickshaw',
    ],
    tips: [
      'Book the Forbidden City online days ahead — tickets sell out.',
      'Use the subway; it is cheap, fast and beats Beijing traffic.',
      'Carry your passport — many sights require real-name entry.',
    ],
  },
  shanghai: {
    intro:
      'A futuristic skyline meets 1920s art-deco lanes in China’s most cosmopolitan city. The Bund faces the neon towers of Pudong, while the former French Concession hides leafy cafés and boutiques.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov) are most pleasant; summers are hot and humid.',
    highlights: [
      'The Bund at night',
      'Shanghai Tower observation deck',
      'Yu Garden & City God Temple bazaar',
      'French Concession café stroll',
    ],
    tips: [
      'Take a Huangpu River night cruise for the best skyline view.',
      'Get a metro card — the network is vast and cheap.',
      'Avoid Yu Garden on weekends; it gets very crowded.',
    ],
  },
  xian: {
    intro:
      'The ancient capital at the start of the Silk Road, Xi’an is best known for the Terracotta Army and a city wall you can cycle on. The Muslim Quarter serves some of China’s best street food.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov); winters are dry and cold but fewer crowds.',
    highlights: [
      'Terracotta Army',
      'Cycling the Ancient City Wall',
      'Muslim Quarter food crawl',
      'Giant Wild Goose Pagoda',
    ],
    tips: [
      'Visit the Terracotta Army early — tour groups arrive mid-morning.',
      'Rent a bike on the wall at sunset.',
      'Try yangrou paomo and roujiamo in the Muslim Quarter.',
    ],
  },
  chengdu: {
    intro:
      'Laid-back Chengdu is the home of giant pandas, fiery hotpot and teahouse culture. It is the gateway to Sichuan’s mountains and the research base where you can watch pandas at their most active.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov); go early morning to see pandas feeding.',
    highlights: [
      'Chengdu Panda Base',
      'Jinli Ancient Street',
      'Sichuan hotpot dinner',
      'People’s Park teahouse',
    ],
    tips: [
      'Reach the panda base before 9am — pandas nap after feeding.',
      'Ask for “wei la” (mild spice) if you are not used to Sichuan heat.',
      'A day trip to Leshan Giant Buddha is worth it.',
    ],
  },
  hangzhou: {
    intro:
      'Marco Polo called it “the finest city in the world.” Hangzhou revolves around West Lake — willow-lined causeways, pagodas and tea fields that inspired poets for a thousand years.',
    best_season: 'Spring (Mar–May) for blossoms; autumn (Sep–Nov) for crisp air and colored leaves.',
    highlights: [
      'West Lake boat ride',
      'Lingyin Temple & Feilai Peak',
      'Longjing (Dragon Well) tea fields',
      'Hefang Street old quarter',
    ],
    tips: [
      'Walk the Su Causeway early to avoid tour groups.',
      'Try Longjing tea at a hillside farm, not a tourist shop.',
      'West Lake is free; the temples charge admission.',
    ],
  },
  guilin: {
    intro:
      'Guilin’s karst peaks rise straight out of the Li River like a scroll painting come to life. The real magic is downstream — a river cruise to Yangshuo through some of China’s most iconic scenery.',
    best_season: 'April–October; spring is greenest, autumn clearest, summer hot and lush.',
    highlights: [
      'Li River cruise to Yangshuo',
      'Longji Rice Terraces',
      'Elephant Trunk Hill',
      'Reed Flute Cave',
    ],
    tips: [
      'Book the 4-star Li River cruise rather than the cheapest boat.',
      'Stay a night in Yangshuo and bike the countryside.',
      'The rice terraces are a separate full-day trip.',
    ],
  },
  lijiang: {
    intro:
      'A UNESCO-listed old town of cobblestone lanes, canals and Naxi culture, Lijiang sits below the snow-capped Jade Dragon Snow Mountain. It is touristy but still enchanting after the day-trippers leave.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov); winter is dry and sunny with mountain snow.',
    highlights: [
      'Lijiang Old Town',
      'Jade Dragon Snow Mountain',
      'Black Dragon Pool',
      'Shuhe Ancient Town',
    ],
    tips: [
      'Stay inside the old town to enjoy it after the crowds leave.',
      'Watch for the altitude on the snow mountain cable car.',
      'Shuhe is quieter and cheaper than the main old town.',
    ],
  },
  sanya: {
    intro:
      'China’s tropical beach capital on Hainan Island. Sanya means warm water, coconut palms and resorts — the closest thing to Southeast Asia without leaving the country.',
    best_season: 'October–April (dry season); avoid summer heat and occasional typhoons.',
    highlights: [
      'Yalong Bay beach',
      'Wuzhizhou Island snorkeling',
      'Nanshan Temple & Guanyin statue',
      'Sanya Bay sunset',
    ],
    tips: [
      'Yalong Bay has the clearest water; Dadonghai is more lively.',
      'Bargain hard at seafood markets or have the hotel cook it.',
      'Book flights early around Chinese New Year — prices spike.',
    ],
  },
  chongqing: {
    intro:
      'A mountain city where roads run over roofs and trains pass through buildings. Chongqing is famous for numbing-spicy hotpot and the cliffside stilt houses of Hongya Cave glowing after dark.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov); summers are famously hot.',
    highlights: [
      'Hongya Cave at night',
      'Yangtze River Cableway',
      'Ciqikou Ancient Town',
      'Wulong Three Natural Bridges',
    ],
    tips: [
      'Take the Hongya Cave elevator to the 11th floor — the road is up there.',
      'Ride the cableway south→north to dodge the longest queues.',
      'Hotpot spice levels are intense; ask for a mild “yuanyang” split pot.',
    ],
  },
  nanjing: {
    intro:
      'Six dynasties made Nanjing their capital, leaving city walls, imperial tombs and tree-lined boulevards. The Sun Yat-sen Mausoleum and Confucius Temple on the Qinhuai River anchor its history.',
    best_season: 'Autumn (Oct–Nov) for ginkgo and maple; spring for plum and cherry blossoms.',
    highlights: [
      'Sun Yat-sen Mausoleum',
      'Ming Xiaoling Mausoleum',
      'Confucius Temple & Qinhuai River boat ride',
      'Nanjing Museum',
    ],
    tips: [
      'Reserve the free Sun Yat-sen Mausoleum online days ahead.',
      'Eat in the side lanes near the Confucius Temple, not the scenic core.',
      'Nanjing Museum is free but closed Mondays.',
    ],
  },
  suzhou: {
    intro:
      'The “Venice of the East” is all gardens and canals. Suzhou’s classical gardens — especially the Humble Administrator’s Garden — distill the Chinese ideal of landscape in miniature.',
    best_season: 'Spring (Mar–May) for blossoms; summer for lotus; autumn for crisp garden light.',
    highlights: [
      'Humble Administrator’s Garden',
      'Lion Grove Garden rock maze',
      'Pingjiang Road canal street',
      'Suzhou Museum (I.M. Pei)',
    ],
    tips: [
      'Reserve the Humble Administrator’s Garden a week ahead in peak season.',
      'Take a hand-rowed boat on Pingjiang Road and hear pingtan singing.',
      'Suzhou Museum is free but reserve online; closed Mondays.',
    ],
  },
  xiamen: {
    intro:
      'A breezy island city of colonial villas and relaxed lanes. The car-free island of Gulangyu is the highlight — piano heritage, old consulates and a laid-back café scene a ferry ride away.',
    best_season: 'October–April for mild weather; summers are hot and humid.',
    highlights: [
      'Gulangyu Island',
      'Xiamen Botanical Garden',
      'Nanputuo Temple',
      'Huandao Road coastal cycle',
    ],
    tips: [
      'Book the Gulangyu ferry days ahead — tickets are limited.',
      'Cycle Huandao Road at sunrise for Huangcuo Beach.',
      'Zengcuo’an street food is touristy — eat one street back.',
    ],
  },
  qingdao: {
    intro:
      'A seaside city of red roofs, German-era villas and, of course, Tsingtao beer. The century-old Zhanqiao Pier and the Badaguan villa district define its easy-going coastal charm.',
    best_season: 'Summer (Jun–Aug) for sea breeze and the beer festival; winter for feeding gulls.',
    highlights: [
      'Zhanqiao Pier',
      'Badaguan villa district',
      'Mount Lao',
      'Tsingtao Beer Museum',
    ],
    tips: [
      'Visit Zhanqiao at dusk for the Huilan Pavilion silhouette.',
      'Walk Badaguan — the lanes are best explored on foot.',
      'The fresh draft at the beer museum is included in the ticket.',
    ],
  },
  zhangjiajie: {
    intro:
      'The otherworldly sandstone pillars of Zhangjiajie inspired the floating mountains in Avatar. Deep valleys, a glass bridge and the Tianmen Mountain cable car make it an adventure hub.',
    best_season: 'April–October; spring is greenest, autumn clearest, summer lush and warm.',
    highlights: [
      'Zhangjiajie National Forest Park (Yuanjiajie)',
      'Tianmen Mountain cable car',
      'Grand Canyon Glass Bridge',
      'Yellow Dragon Cave',
    ],
    tips: [
      'Get the 4-day park pass — it is huge; use the free shuttle buses.',
      'Book the Tianmen A-line cable car a week ahead — it sells out.',
      'Wear non-slip shoes; most routes involve long walks.',
    ],
  },
  dali: {
    intro:
      'Between the Cangshan mountains and Erhai Lake, Dali is the Bai-minority old town that became a backpacker legend. Rent an e-bike and circle the lake at your own pace.',
    best_season: 'November–March for clear, mild days; spring for blossoms.',
    highlights: [
      'Erhai Lake e-bike loop',
      'Dali Ancient Town',
      'Three Pagodas of Chongsheng Temple',
      'Xizhou Ancient Town',
    ],
    tips: [
      'Rent an e-bike; the west shore of Erhai has the best photo stops.',
      'Stay inside the old town for morning quiet before tour groups.',
      'Try Xizhou baba (flatbread) at a family stall.',
    ],
  },
  guangzhou: {
    intro:
      'The capital of Cantonese food and culture. Guangzhou blends a glittering Canton Tower skyline with old arcade streets, dim sum at dawn and one of China’s oldest trading ports.',
    best_season: 'October–December for mild, dry weather; spring is humid with rain.',
    highlights: [
      'Canton Tower night view',
      'Shamian Island colonial streets',
      'Chen Clan Ancestral Hall',
      'Dim sum at a traditional teahouse',
    ],
    tips: [
      'Go for dim sum before 10am — that is when locals eat it.',
      'Take a Pearl River night cruise past the Canton Tower.',
      'The subway is extensive; use it to beat traffic.',
    ],
  },
  shenzhen: {
    intro:
      'China’s tech capital and a gateway from Hong Kong. Shenzhen is young, green and full of parks, with a modern skyline, theme parks and easy access to beaches and hiking.',
    best_season: 'October–March for pleasant weather; avoid the hot, wet summer.',
    highlights: [
      'Lianhuashan Park city view',
      'Window of the World',
      'Dameisha Beach',
      'OCT Loft creative district',
    ],
    tips: [
      'Climb Lianhuashan at dusk for the skyline.',
      'Shenzhen is a great base for a Hong Kong day trip.',
      'The metro is cheap, fast and covers the whole city.',
    ],
  },
  wuhan: {
    intro:
      'A sprawling city where the Yangtze and Han rivers meet. Wuhan is famous for the Yellow Crane Tower, cherry blossoms at Wuhan University and a legendary breakfast culture.',
    best_season: 'Spring (Mar–Apr) for cherry blossoms; autumn (Sep–Nov) for mild weather.',
    highlights: [
      'Yellow Crane Tower',
      'Wuhan University cherry blossoms',
      'East Lake (Donghu)',
      'Hubu Alley breakfast street',
    ],
    tips: [
      'Cherry blossom season at the university requires advance booking.',
      'Try re gan mian (hot dry noodles) for breakfast.',
      'Take the ferry across the Yangtze for a cheap river view.',
    ],
  },
  changsha: {
    intro:
      'The capital of Hunan, home to spicy cuisine and the island of Orange Isle in the Xiang River. Changsha is young, lively and famous for its night markets and street snacks.',
    best_season: 'Spring (Mar–May) and autumn (Sep–Nov); summers are hot, winters damp.',
    highlights: [
      'Orange Isle (Juzizhou)',
      'Yuelu Mountain & Academy',
      'Taiping Old Street',
      'Hunan cuisine food crawl',
    ],
    tips: [
      'Hunan food is very spicy — say “bu la” for no chili.',
      'Walk Orange Isle at sunset for the river view.',
      'Try stinky tofu and sugar oil baba at the night market.',
    ],
  },
  kunming: {
    intro:
      'The “City of Eternal Spring” sits on a mild plateau, making it pleasant year-round. It is the gateway to Yunnan’s Stone Forest, rice terraces and ethnic minority villages.',
    best_season: 'Year-round; spring (Mar–May) for blossoms, autumn for clear skies.',
    highlights: [
      'Green Lake (Cuihu) Park',
      'Stone Forest (Shilin)',
      'Yuantong Temple',
      'Western Hills & Dragon Gate',
    ],
    tips: [
      'Kunming is mild but the sun is strong — bring sun protection.',
      'The Stone Forest is a full-day trip by train or bus.',
      'Use Kunming as a base for Dali, Lijiang and Shangri-La.',
    ],
  },
  lhasa: {
    intro:
      'The spiritual heart of Tibet, dominated by the Potala Palace. Lhasa rewards slow acclimatization and an open mind, with incense-filled temples and pilgrims circling the Jokhang.',
    best_season: 'May–October; winters are cold but dry with fewer visitors.',
    highlights: [
      'Potala Palace',
      'Jokhang Temple & Barkhor Street',
      'Sera Monastery debates',
      'Norbulingka summer palace',
    ],
    tips: [
      'Acclimatize for 1–2 days — the altitude is over 3,600m.',
      'You need a Tibet Travel Permit to visit; book through an agency.',
      'Walk the Barkhor clockwise with the pilgrims.',
    ],
  },
  harbin: {
    intro:
      'China’s “Ice City” is a Russian-influenced winter wonderland. The Ice and Snow Festival turns the city into a frozen sculpture garden, while St. Sophia Cathedral recalls its past.',
    best_season: 'Winter (Dec–Feb) for the ice festival; summer for a cooler escape.',
    highlights: [
      'Harbin Ice and Snow Festival',
      'Saint Sophia Cathedral',
      'Central Street (Zhongyang Dajie)',
      'Sun Island snow sculptures',
    ],
    tips: [
      'Dress in serious layers — winter temperatures drop far below freezing.',
      'The ice festival is best at night when the sculptures light up.',
      'Try Russian-style food on Central Street.',
    ],
  },
  dalian: {
    intro:
      'A breezy port city on the Liaodong Peninsula, shaped by Russian and Japanese history. Dalian offers coastal squares, beaches and a relaxed, European-influenced feel.',
    best_season: 'May–October; summers are warm and pleasant for the coast.',
    highlights: [
      'Xinghai Bay & square',
      'Bangchui Island',
      'Laohutan Ocean Park',
      'Russian Street',
    ],
    tips: [
      'Rent a bike along the coastal Binhai Road.',
      'Seafood is the local specialty — try it at a seafood market.',
      'Dalian is walkable; the tram network is a fun way to get around.',
    ],
  },
  huangshan: {
    intro:
      'The Yellow Mountain is China’s most celebrated peak — granite cliffs, gnarled pines and a sea of clouds that has inspired painters for centuries. Nearby villages like Hongcun add charm.',
    best_season: 'Spring (Apr–May) and autumn (Sep–Nov); winter snow is stunning but cold.',
    highlights: [
      'Huangshan sunrise & sea of clouds',
      'Xihai Grand Canyon',
      'Hongcun ancient village',
      'Hot springs at the foot',
    ],
    tips: [
      'Stay overnight on the mountain to catch sunrise — book the hotels early.',
      'Cable cars save hours of climbing; take one up and one down.',
      'Watch your step on wet granite paths — they get slippery.',
    ],
  },
  luoyang: {
    intro:
      'One of China’s ancient capitals, Luoyang is home to the Longmen Grottoes — thousands of Buddhist statues carved into a river cliff — and the famous Luoyang peonies each spring.',
    best_season: 'April for the peony festival; spring and autumn otherwise.',
    highlights: [
      'Longmen Grottoes',
      'White Horse Temple',
      'Luoyang Museum',
      'Peony Garden (spring)',
    ],
    tips: [
      'Visit Longmen early — it faces west and gets hot in the afternoon.',
      'The peony festival (April) draws huge crowds; book hotels early.',
      'White Horse Temple is considered the first Buddhist temple in China.',
    ],
  },
  dunhuang: {
    intro:
      'A Silk Road oasis on the edge of the desert, Dunhuang is famous for the Mogao Caves — a thousand years of Buddhist art — and the singing sand dunes of Mingsha.',
    best_season: 'May–October; spring and autumn are mildest, summer is hot and dry.',
    highlights: [
      'Mogao Caves',
      'Mingsha Mountain & Crescent Lake',
      'Yumen Pass',
      'Dunhuang night market',
    ],
    tips: [
      'Mogao Cave tickets are strictly limited — book well ahead.',
      'Visit the dunes at sunset and rent shoe covers for the sand.',
      'Carry water and sun protection in the desert.',
    ],
  },
  guiyang: {
    intro:
      'The cool, green capital of Guizhou province, known for its waterfalls, karst caves and laid-back pace. Guiyang is a budget-friendly base for exploring minority villages and nature.',
    best_season: 'May–September for the greenest scenery; the city stays cool in summer.',
    highlights: [
      'Jiaxiu Tower',
      'Qianling Park',
      'Qingyan Ancient Town',
      'Huangguoshu Waterfall (day trip)',
    ],
    tips: [
      'Guiyang stays cool in summer — it is a popular heat escape.',
      'Try sour fish soup (suan tang yu), the local specialty.',
      'Huangguoshu Waterfall is a full-day trip from the city.',
    ],
  },
  xishuangbanna: {
    intro:
      'A tropical corner of Yunnan bordering Laos and Myanmar, home to the Dai ethnic minority, rainforests and Buddhist temples. It feels more like Southeast Asia than the rest of China.',
    best_season: 'November–April (dry season); avoid the wet, hot summer.',
    highlights: [
      'Dai Ethnic Garden',
      'Manting Park',
      'Wild Elephant Valley',
      'Mengle Buddhist Temple',
    ],
    tips: [
      'Visit during the Water-Splashing Festival (April) for the biggest event.',
      'Dress modestly at temples and remove your shoes.',
      'Tropical fruit is cheap and excellent here.',
    ],
  },
  shangrila: {
    intro:
      'High on the Tibetan plateau, Shangri-La is a land of monasteries, grasslands and snow peaks. The Songzanlin Monastery — a Tibetan “Little Potala” — anchors the town.',
    best_season: 'May–October; summers are mild, winters cold and snowy.',
    highlights: [
      'Songzanlin Monastery',
      'Dukezong Ancient Town',
      'Pudacuo National Park',
      'Napa Lake',
    ],
    tips: [
      'Altitude is over 3,200m — take it easy on arrival.',
      'Visit Songzanlin early for quiet courtyards.',
      'Nights are cold even in summer; pack a warm layer.',
    ],
  },
  beihai: {
    intro:
      'A coastal city on the Gulf of Tonkin, Beihai is known for the fine white sands of Silver Beach and the old arcade streets of its historic quarter. Weizhou Island is a volcanic gem offshore.',
    best_season: 'October–April for dry, mild weather; summer is hot with rain.',
    highlights: [
      'Silver Beach',
      'Weizhou Island',
      'Beihai Old Street (arcades)',
      'Guantouling Forest Park',
    ],
    tips: [
      'Take the ferry to Weizhou Island and stay overnight.',
      'Seafood is fresh and cheap — pick your own at the market.',
      'Old Street is best at dusk when the arcades light up.',
    ],
  },
};
