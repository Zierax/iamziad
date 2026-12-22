/* ============================================================
   MALWARS sprites v2 — string-art pixels, one shared palette.
   Every frame is an array of equal-length strings; '.' is
   transparent. Frames are rasterised once and cached.
   ============================================================ */
(() => {
  'use strict';
  const MALWARS = (window.MALWARS = window.MALWARS || {});

  const PAL = {
    k: '#15120e',
    w: '#eee6d7',
    a: '#d9ee4c',
    r: '#ff6b3d',
    d: '#c43206',
    m: '#86dba6',
    c: '#5cc0ea',
    p: '#b18cff',
    s: '#e8b98a',
    h: '#2a2018',
    g: '#3f7d5a',
    x: '#8c8174',
    b: '#4a6fa5',
    y: '#ffd166',
    o: '#ff9f43',
    n: '#1b4a36',
    u: '#22325a',
    q: '#f472b6'
  };

  const ART = {};

  /* ================= HERO · SMALL (14x18) ================= */

  const HS_TOP = [
    '....hhhh......',
    '...hhhhhh.....',
    '..hhhhhhhh....',
    '..hhsssshh....',
    '..hhsksksh....',
    '..hhsssshh....',
    '..hhhsshhh....',
    '...rrrrrr.....',
    '..rrrrrrrr....',
    '.rrrrrrrrrr...',
    '.rrrrrrrraaaa.',
    '.rrrrrrrakkka.',
    '.rrrrrrrakkwa.',
    '..rrrrrraaaaa.'
  ];

  ART.hero_idle = [
    HS_TOP.concat([
      '...bbbbbb.....',
      '...bb.bb......',
      '..kkk.kkk.....',
      '..kk...kk.....'
    ]),
    HS_TOP.map((row, i) => (i === 4 ? '..hhsssshh....' : row)).concat([
      '...bbbbbb.....',
      '...bb.bb......',
      '..kkk.kkk.....',
      '..kk...kk.....'
    ])
  ];

  ART.hero_run = [
    HS_TOP.concat([
      '...bbbbbb.....',
      '..bbb.bbb.....',
      '.kkk...kkk....',
      'kk.......kk...'
    ]),
    HS_TOP.concat([
      '...bbbbbb.....',
      '...bbbbb......',
      '...kkkkk......',
      '...kkk........'
    ]),
    HS_TOP.concat([
      '...bbbbbb.....',
      '...bbb.bbb....',
      '..kkk...kkk...',
      '..kk......kk..'
    ]),
    HS_TOP.concat([
      '...bbbbbb.....',
      '...bbbbb......',
      '...kkkkk......',
      '...kkk........'
    ])
  ];

  ART.hero_jump = [
    HS_TOP.concat([
      '...bbbbbb.....',
      '..bbbbbb......',
      '.kkk..kkk.....',
      'kk......kk....'
    ])
  ];

  ART.hero_fall = [
    HS_TOP.concat([
      '...bbbbbb.....',
      '..bbbbbbbb....',
      '.kkk....kkk...',
      'kk........kk..'
    ])
  ];

  /* ================= HERO · BIG (16x28) ================= */

  const HB_TOP = [
    '.....hhhhh......',
    '....hhhhhhh.....',
    '...hhhhhhhhh....',
    '...hhsssssshh...',
    '...hhskssksh....',
    '...hhssssssh....',
    '....hsssssh.....',
    '....rrrrrr......',
    '...rrrrrrrr.....',
    '..rrrrrrrrrr....',
    '..rrrrrrrrrr....',
    '.rrrrrrrrrraaaa.',
    '.rrrrrrrrrakkka.',
    '.rrrrrrrrrakkwa.',
    '.rrrrrrrrrakkwa.',
    '..rrrrrrrraaaaa.',
    '..rrrrrrrrr.....'
  ];

  const HB_LEGS_IDLE = [
    '...bbbbbbb......',
    '...bbbbbbb......',
    '...bbb.bbb......',
    '...bbb.bbb......',
    '...bbb.bbb......',
    '...kkk.kkk......',
    '...kkk.kkk......',
    '..kkkk.kkkk.....',
    '..kkkk.kkkk.....',
    '.kkkk...kkkk....',
    '.kkkk...kkkk....'
  ];

  ART.hero_big_idle = [
    HB_TOP.concat(HB_LEGS_IDLE),
    HB_TOP.map((row, i) => (i === 4 ? '...hhssssssh....' : row)).concat(HB_LEGS_IDLE)
  ];

  const HB_LEGS_RUN_A = [
    '...bbbbbbb......',
    '...bbbbbbb......',
    '...bbbbbbb......',
    '...bbb.bbb......',
    '...bbb.bbb......',
    '...kkk.kkk......',
    '...kkk.kkk......',
    '..kkkk.kkkk.....',
    '.kkkk...kkkk....',
    'kkkk.....kkkk...',
    'kkkk.....kkkk...'
  ];

  const HB_LEGS_RUN_B = [
    '...bbbbbbb......',
    '...bbbbbbb......',
    '...bbbbbbb......',
    '...bbb.bbb......',
    '...bbb.bbb......',
    '...kkk.kkk......',
    '...kkk.kkk......',
    '..kkkk.kkkk.....',
    '..kkkk.kkkk.....',
    '...kkk.kkk......',
    '...kkk.kkk......'
  ];

  ART.hero_big_run = [
    HB_TOP.concat(HB_LEGS_RUN_A),
    HB_TOP.concat(HB_LEGS_RUN_B),
    HB_TOP.concat(HB_LEGS_RUN_A.map(row => row)),
    HB_TOP.concat(HB_LEGS_RUN_B)
  ];

  ART.hero_big_jump = [
    [
      '.....hhhhh......',
      '....hhhhhhh.....',
      '...hhhhhhhhh....',
      '...hhsssssshh...',
      '...hhskssksh....',
      '...hhssssssh....',
      '....hsssssh.....',
      '....rrrrrr......',
      '...rrrrrrrr.....',
      '..rrrrrrrrrr....',
      '..rrrrrrrrrr....',
      '.rrrrrrrrrraaaa.',
      '.rrrrrrrrrakkka.',
      '.rrrrrrrrrakkwa.',
      '.rrrrrrrrrakkwa.',
      '..rrrrrrrraaaaa.',
      '..rrrrrrrrr.....',
      '...bbbbbbb......',
      '...bbbbbbb......',
      '..bbbbbbbb......',
      '..bbbbbbbb......',
      '.bbb....bbb.....',
      '.kkk....kkk.....',
      'kkk......kkk....',
      'kk........kk....',
      '................',
      '................',
      '................'
    ]
  ];

  ART.hero_big_fall = [
    [
      '.....hhhhh......',
      '....hhhhhhh.....',
      '...hhhhhhhhh....',
      '...hhsssssshh...',
      '...hhskssksh....',
      '...hhssssssh....',
      '....hsssssh.....',
      '....rrrrrr......',
      '...rrrrrrrr.....',
      '..rrrrrrrrrr....',
      '..rrrrrrrrrr....',
      '.rrrrrrrrrraaaa.',
      '.rrrrrrrrrakkka.',
      '.rrrrrrrrrakkwa.',
      '.rrrrrrrrrakkwa.',
      '..rrrrrrrraaaaa.',
      '..rrrrrrrrr.....',
      '...bbbbbbb......',
      '...bbbbbbb......',
      '..bbbbbbbb......',
      '..bbbbbbbb......',
      '.bbb......bbb...',
      '.kkk......kkk...',
      'kk..........kk..',
      '................',
      '................',
      '................',
      '................'
    ]
  ];

  ART.hero_big_shoot = [
    [
      '.....hhhhh......',
      '....hhhhhhh.....',
      '...hhhhhhhhh....',
      '...hhsssssshh...',
      '...hhskssksh....',
      '...hhssssssh....',
      '....hsssssh.....',
      '....rrrrrr......',
      '...rrrrrrrr.....',
      '..rrrrrrrrrr....',
      '...rrrrrrraaaa..',
      '...rrrrrrakkkayy',
      '...rrrrrrakkwaky',
      '...rrrrrrakkwayy',
      '...rrrrrrraaaa..',
      '....rrrrrrr.....',
      '....rrrrrr......',
      '...bbbbbbb......',
      '...bbbbbbb......',
      '...bbb.bbb......',
      '...bbb.bbb......',
      '...bbb.bbb......',
      '...kkk.kkk......',
      '...kkk.kkk......',
      '..kkkk.kkkk.....',
      '.kkkk...kkkk....',
      'kkkk.....kkkk...',
      '................'
    ]
  ];

  /* ================= MALWARE ================= */

  ART.virus = [[
    '....m....m......',
    '...mm.m..mm.m...',
    '..mmm.mmmm.mmm..',
    '..mmmmmmmmmmmm..',
    '.mmmwwwwwwwwmmm.',
    '.mmwwkwwwwkwwmm.',
    'mmmwwwwwwwwwwmmm',
    'mmwwwwkkkkwwwwmm',
    'mmmwwwwwwwwwwmmm',
    '.mmwwwwwwwwwwmm.',
    '.mmmwwwwwwwwmmm.',
    '..mmmmmmmmmmmm..',
    '.m.m.m..m.m.m...',
    'm..m..m..m..m...'
  ], [
    'm....m....m.....',
    '.mm.m..mm.m..m..',
    '..mmm.mmmm.mmm..',
    '..mmmmmmmmmmmm..',
    '.mmmwwwwwwwwmmm.',
    '.mmwwkwwwwkwwmm.',
    'mmmwwwwwwwwwwmmm',
    'mmwwwwkkkkwwwwmm',
    'mmmwwwwwwwwwwmmm',
    '.mmwwwwwwwwwwmm.',
    '.mmmwwwwwwwwmmm.',
    '..mmmmmmmmmmmm..',
    'm.m.m....m.m.m..',
    '..m..m..m..m..m.'
  ]];

  ART.worm = [[
    '....................',
    '....ppp....ppp......',
    '...ppppp..ppppp.....',
    '..ppppppppppppppp...',
    '.ppppppppppppwwpp...',
    '.ppppppppppppkwpp...',
    '.ppppppppppppwwpp...',
    '..ppppppppppppppp...',
    '....pp..pp..pp......',
    '....................'
  ], [
    '....................',
    '.....ppp....ppp.....',
    '....ppppp..ppppp....',
    '...pppppppppppppp...',
    '..ppppppppppppwwpp..',
    '..ppppppppppppkwpp..',
    '..ppppppppppppwwpp..',
    '...pppppppppppppp...',
    '...pp..pp..pp.......',
    '....................'
  ]];

  ART.bit = [[
    '..ppp...',
    '.ppppp..',
    'pwkwkpp.',
    '.ppppp..',
    '..ppp...',
    '........'
  ], [
    '..ppp...',
    '.ppppp..',
    'pkwkwpp.',
    '.ppppp..',
    '..ppp...',
    '........'
  ]];

  ART.spy = [[
    '......cc........',
    '......cc........',
    '....cccccc......',
    '...cccccccc.....',
    '..ccwwwwwwcc....',
    '..cwwkkkkwwc....',
    '..cwwkkkkwwc....',
    '..ccwwwwwwcc....',
    '...cccccccc.....',
    '....cccccc......',
    '...cc....cc.....',
    '..cc......cc....'
  ], [
    '......cc........',
    '......cc........',
    '....cccccc......',
    '...cccccccc.....',
    '..ccwwwwwwcc....',
    '..cwwwwwwwwc....',
    '..cwwwwwwwwc....',
    '..ccwwwwwwcc....',
    '...cccccccc.....',
    '....cccccc......',
    '...cc....cc.....',
    '..cc......cc....'
  ]];

  ART.trojan = [[
    '.....y....y.....',
    '....yy....yy....',
    '....yyyyyyyy....',
    '.....yyyyyy.....',
    '...yyyyyyyyyy...',
    '..yyyyyyyyyyyy..',
    '..ywwwwwwwwwwy..',
    '..ywkkwwwwkkwy..',
    '..ywkkwwwwkkwy..',
    '..ywwwwwwwwwwy..',
    '..yywwwwwwwwyy..',
    '..yyyyyyyyyyyy..',
    '..yy..yyyy..yy..',
    '..yy..yyyy..yy..',
    '..yyyyyyyyyyyy..',
    '................'
  ], [
    '.....y....y.....',
    '....yy....yy....',
    '....yyyyyyyy....',
    '.....yyyyyy.....',
    '...yyyyyyyyyy...',
    '..yyyyyyyyyyyy..',
    '..ykkkkkkkkkky..',
    '..ykwwkwwkwwky..',
    '..ykwwkwwkwwky..',
    '..ykkkkkkkkkky..',
    '..yywwwwwwwwyy..',
    '..yyyyyyyyyyyy..',
    '..yy..yyyy..yy..',
    '..yy..yyyy..yy..',
    '..yyyyyyyyyyyy..',
    '................'
  ]];

  ART.adware = [[
    '.kkkkkkkkkkkk.',
    '.kwwwwwwwwwwk.',
    '.kwkkkkkkkkwk.',
    '.kwwwwwwwwwwk.',
    '.kwkkwwwwkkwk.',
    '.kwkkwwwwkkwk.',
    '.kwwwwwwwwwwk.',
    '.kwwwkkkkwwwk.',
    '.kwwwwwwwwwwk.',
    '.kwwwwwwwwwwk.',
    '.kkkkkkkkkkkk.',
    '...kk....kk...'
  ], [
    '.kkkkkkkkkkkk.',
    '.kwwwwwwwwwwk.',
    '.kwkkkkkkkkwk.',
    '.kwwwwwwwwwwk.',
    '.kwkwwwwwwkwk.',
    '.kwkwwwwwwkwk.',
    '.kwwwwwwwwwwk.',
    '.kwwwkwwkwwwk.',
    '.kwwwwwwwwwwk.',
    '.kwwwwwwwwwwk.',
    '.kkkkkkkkkkkk.',
    '...kk....kk...'
  ]];

  /* boss authored at 24x20, drawn at 2x */
  ART.boss = [[
    '....dd..........dd......',
    '...dddd........dddd.....',
    '...dddd........dddd.....',
    '....dddd......dddd......',
    '....dddd......dddd......',
    '.....dddd....dddd.......',
    '......dddddddddd........',
    '....dddddddddddddd......',
    '...dddddddddddddddd.....',
    '..dddddddddddddddddd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwwaawwwaawwwkdd....',
    '..ddkwwaawwwaawwwkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkwwwkwwkwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..dddddddddddddddddd....'
  ], [
    '....dd..........dd......',
    '...dddd........dddd.....',
    '...dddd........dddd.....',
    '....dddd......dddd......',
    '....dddd......dddd......',
    '.....dddd....dddd.......',
    '......dddddddddd........',
    '....dddddddddddddd......',
    '...dddddddddddddddd.....',
    '..dddddddddddddddddd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwrrwwwwrrwwwkdd....',
    '..ddkwrrwwwwrrwwwkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkwwwkaakwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..dddddddddddddddddd....'
  ], [
    '....dd..........dd......',
    '...dddd........dddd.....',
    '...dddd........dddd.....',
    '....dddd......dddd......',
    '....dddd......dddd......',
    '.....dddd....dddd.......',
    '......dddddddddd........',
    '....dddddddddddddd......',
    '...dddddddddddddddd.....',
    '..dddddddddddddddddd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwwaawwwaawwwkdd....',
    '..ddkwwaawwwaawwwkdd....',
    '..ddkwwwwwwwwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkwwwkaakwwwwwkdd....',
    '..ddkwwwkkkkwwwwwkdd....',
    '..ddkkkkkkkkkkkkkkdd....',
    '..dddddddddddddddddd....'
  ]];

  ART.rootkit = [[
    '......kkkk......',
    '.....kkuukk.....',
    '....kkuuuukk....',
    '....kkuuuukk....',
    '....kkaakkaak...',
    '....kkaakkaak...',
    '....kkuuuukk....',
    '...kkuuuuuukk...',
    '...kkuuuuuukk...',
    '..kkuuuuuuuukk..',
    '..kkuuuuuuuukk..',
    '.kkuuuuuuuuuukk.',
    '.kku.kuuu.kuuk..',
    '.kk..kuu..kk....',
    '..k...kk...k....',
    '................'
  ], [
    '......kkkk......',
    '.....kkuukk.....',
    '....kkuuuukk....',
    '....kkuuuukk....',
    '....kkkkkkkk....',
    '....kkkkkkkk....',
    '....kkuuuukk....',
    '...kkuuuuuukk...',
    '...kkuuuuuukk...',
    '..kkuuuuuuuukk..',
    '..kkuuuuuuuukk..',
    '.kkuuuuuuuuuukk.',
    'kku..kuuu..kuukk',
    'kk...kuu...kk...',
    'k....kk.....k...',
    '................'
  ]];

  /* ================= ITEMS ================= */

  ART.cmd = [[
    'kkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwk',
    'kwkkkkkkkkkkwk',
    'kwkwwwwwwwwkwk',
    'kwkwaawwwwwkwk',
    'kwkwwwwwwwwkwk',
    'kwkwaawwwwwkwk',
    'kwkwwwwwwwwkwk',
    'kwkwwwwwwwwkwk',
    'kwkwwwwwwwwkwk',
    'kwkkkkkkkkkkwk',
    'kwwwwwwwwwwwwk',
    'kkkkkkkkkkkkkk',
    'kkkkkkkkkkkkkk'
  ]];


  ART.chip = [[
    '...kk...',
    '..kaak..',
    '.kawwak.',
    'kawwwwak',
    'kawwwwak',
    '.kawwak.',
    '..kaak..',
    '...kk...'
  ], [
    '...kk...',
    '...kk...',
    '..kaak..',
    '.kawwak.',
    '.kawwak.',
    '..kaak..',
    '...kk...',
    '...kk...'
  ]];

  ART.coffee = [[
    '............',
    '...w....w...',
    '....w..w....',
    '...w....w...',
    '............',
    'kkkkkkkkkkkk',
    'kwwwwwwwwwwk',
    'kwwwwwwwwwwk',
    'kwddddddddwk',
    'kwwwwwwwwwwk',
    '.kwwwwwwwwk.',
    '..kkkkkkkk..',
    '..kkkkkkkk..',
    '............'
  ]];

  ART.heart = [[
    '..rr...rr..',
    '.rrrr.rrrrr',
    'rrrrrrrrrrr',
    'rrrrrrrrrrr',
    '.rrrrrrrrr.',
    '..rrrrrrr..',
    '...rrrrr...',
    '....rrr....',
    '.....r.....'
  ]];

  ART.patch = [[
    'mmmmmmmmmmmmmm',
    'mkkkkkkkkkkkkm',
    'mkwwwwwwwwwwkm',
    'mkwwwwwwwwwwkm',
    'mkkkkkkkkkkkkm',
    'mkwkwwwwkwwwwm',
    'mkwwwwwwwwwwkm',
    'mkwwwwwwwwwwkm',
    'mkkkkkkkkkkkkm',
    'mkwkkkkkkkkwkm',
    'mkwwwwwwwwwwkm',
    'mkwwwwwwwwwwkm',
    'mkkkkkkkkkkkkm',
    'mmmmmmmmmmmmmm'
  ]];

  ART.firewall = [[
    'rrrrrrrrrrrrrr',
    'rkkkkkkkkkkkkr',
    'rkrrrrrrrrrrkr',
    'rkrrkrrrrkrrkr',
    'rkrrrrrrrrrrkr',
    'rkrrrrkrrrrrkr',
    'rkrrraarrrrrkr',
    'rkrraraarrrrkr',
    'rkrraaaarrrrkr',
    'rkrraraarrrrkr',
    'rkrrraarrrrrkr',
    'rkrrrrrrrrrrkr',
    'rkkkkkkkkkkkkr',
    'rrrrrrrrrrrrrr'
  ]];

  ART.bolt = [[
    '...aaa..',
    '..akwka.',
    'akwwwwka',
    '..akwka.',
    '...aaa..'
  ]];

  ART.packet = [[
    '..rrrrr..',
    '.rrwwwrr.',
    'rrwwkwwrr',
    '.rrwwwrr.',
    '..rrrrr..'
  ]];

  ART.eblock = [[
    'dddddddddddddd',
    'drrrrrrrrrrrrd',
    'drkkkkkkkkkkrd',
    'drkwwwwwwwwkrd',
    'drkwkkkkkkwkrd',
    'drkwkwwwwkwkrd',
    'drkwkwwwwkwkrd',
    'drkwkwwwwkwkrd',
    'drkwkkkkkkwkrd',
    'drkwwwwwwwwkrd',
    'drkkkkkkkkkkrd',
    'drrrrrrrrrrrrd',
    'dddddddddddddd',
    'dddddddddddddd'
  ]];

  ART.door = [[
    'kkkkkkkkkkkkkkkkkk',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaakkkkkkkkkkkkaak',
    'kaakwwwwwwwwwwkaak',
    'kaakwkkkkkkkkwkaak',
    'kaakwkwwwwwwkwkaak',
    'kaakwkwkkkkwkwkaak',
    'kaakwkwkwwkwkwkaak',
    'kaakwkwkwwkwkwkaak',
    'kaakwkwkkkkwkwkaak',
    'kaakwkwwwwwwkwkaak',
    'kaakwkkkkkkkkwkaak',
    'kaakwwwwwwwwwwkaak',
    'kaakkkkkkkkkkkkaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaakkkkkkkkkkkkaak',
    'kaakwwwwwwwwwwkaak',
    'kaakwkkkkkkkkwkaak',
    'kaakwwwwwwwwwwkaak',
    'kaakkkkkkkkkkkkaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kaaaaaaaaaaaaaaaak',
    'kkkkkkkkkkkkkkkkkk'
  ]];

  const CHECK_POLE = [
    '....kkkkkkkk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '....kxxxxxxk....',
    '...kkkkkkkkkk...',
    '..kkkkkkkkkkkk..',
    '..kkkkkkkkkkkk..',
    '..kkkkkkkkkkkk..'
  ];

  ART.check_off = [
    [
      'kkkkkkkkkkkkkkkk',
      'kwwwwwwwwwwwwwwk',
      'kwkkkkkkkkkkkkwk',
      'kwkxxxxxxxxxxkwk',
      'kwkxxxxxxxxxxkwk',
      'kwkxxxxxxxxxxkwk',
      'kwkxxxxxxxxxxkwk',
      'kwkkkkkkkkkkkkwk',
      'kwwwwwwwwwwwwwwk',
      'kkkkkkkkkkkkkkkk'
    ].concat(CHECK_POLE)
  ];

  ART.check_on = [
    [
      'kkkkkkkkkkkkkkkk',
      'kwwwwwwwwwwwwwwk',
      'kwkkkkkkkkkkkkwk',
      'kwkaaaaaaaaaakwk',
      'kwkaakkkkkkaakwk',
      'kwkaakaaakaakkwk',
      'kwkaaaaaaaakkkwk',
      'kwkkkkkkkkkkkkwk',
      'kwwwwwwwwwwwwwwk',
      'kkkkkkkkkkkkkkkk'
    ].concat(CHECK_POLE)
  ];

  /* ---------------- validation (dev aid) ---------------- */

  for (const name of Object.keys(ART)) {
    ART[name].forEach((frame, fi) => {
      const w = frame[0].length;
      frame.forEach((row, ri) => {
        if (row.length !== w) console.warn(`[malwars] sprite ${name}[${fi}] row ${ri}: ${row.length} != ${w}`);
        for (const ch of row) if (ch !== '.' && !PAL[ch]) console.warn(`[malwars] sprite ${name}[${fi}] row ${ri}: unknown pixel '${ch}'`);
      });
    });
  }

  /* ---------------- rasteriser + cache ---------------- */

  const cache = new Map();

  function raster(name, frame, scale) {
    const key = `${name}:${frame}:${scale}`;
    let c = cache.get(key);
    if (c) return c;
    const frames = ART[name] || ART.virus;
    const art = frames[frame % frames.length];
    const w = art[0].length;
    const h = art.length;
    c = document.createElement('canvas');
    c.width = w * scale;
    c.height = h * scale;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = PAL[art[y][x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    cache.set(key, c);
    return c;
  }

  function size(name, frame = 0, scale = 1) {
    const frames = ART[name] || ART.virus;
    const art = frames[frame % frames.length];
    return { w: art[0].length * scale, h: art.length * scale };
  }

  /* draw anchored bottom-centre; flip mirrors around the anchor */
  function draw(ctx, name, frame, cx, by, flip = false, scale = 1, sq = null) {
    const c = raster(name, Math.floor(frame), scale);
    if (!sq && !flip) {
      ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(by - c.height));
      return;
    }
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(by));
    ctx.scale((sq ? sq.x : 1) * (flip ? -1 : 1), sq ? sq.y : 1);
    ctx.drawImage(c, -Math.round(c.width / 2), -c.height);
    ctx.restore();
  }

  MALWARS.SPRITES = { PAL, ART, draw, size };
})();
