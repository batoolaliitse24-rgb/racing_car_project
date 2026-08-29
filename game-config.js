// CONFIGURATION CONSTANTS
    // ==========================================
    const INITIAL_SPEED = 320;
    const SPEED_INCREMENT = 7;
    const MAX_SPEED = 1000;
    const LANE_COUNT = 4;
    const ROW_SPACING = 270;
    const MAX_DELTA_TIME = 0.1;
    const HITBOX_REDUCTION = 7;
    const SLOWDOWN_DURATION = 3.5;
    const NITRO_DURATION = 4;
    const NITRO_MULTIPLIER = 1.85;
    const MAGNET_DURATION = 5;
    const MAGNET_RADIUS = 150;
    const MIN_ROW_SPACING = 165;

    const COLLECTIBLE_STYLE = {
        COIN:     { color: '#F59E0B', icon: '★' },
        SLOWDOWN: { color: '#38BDF8', icon: '⏱' },
        SHIELD:   { color: '#22C55E', icon: '🛡' },
        MAGNET:   { color: '#A855F7', icon: '🧲' },
        NITRO:    { color: '#F97316', icon: '⚡' }
    };

    // Car catalog for the garage / shop system
    const CAR_CATALOG = [
        { id: 'default',   name: 'السيارة الأساسية', price: 0,    color: '#22C55E', speed: 1.00, control: 1.00, shieldStart: false },
        { id: 'blue_bolt',  name: 'البرق الأزرق',    price: 150,  color: '#38BDF8', speed: 1.10, control: 1.00, shieldStart: false },
        { id: 'gold_gt',    name: 'الذهبية GT',      price: 300,  color: '#F59E0B', speed: 1.00, control: 1.25, shieldStart: false },
        { id: 'pink_storm', name: 'العاصفة الوردية', price: 500,  color: '#EC4899', speed: 1.15, control: 1.15, shieldStart: false },
        { id: 'shadow_x',   name: 'الظل X',          price: 900,  color: '#7C3AED', speed: 1.25, control: 1.10, shieldStart: true  }
    ];
    const PROFILE_KEY = 'racing_game_profile_v1';

    // ==========================================
    // GAME SYSTEM VARIABLES
    // ==========================================
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const container = document.getElementById('game-container');

    let animationFrameId = null;
    let lastTimeStamp = 0;
    let isRunning = false;
    let isPaused = false;

    let slowdownTimer = 0;
    let nitroTimer = 0;
    let magnetTimer = 0;
    let currentLevel = 1;
    let currentWeather = 'day'; // day | night | rain | fog
    let selectedCarColor = "#22C55E";

    let totalStars = 0;
    let ownedCars = ['default'];
    let selectedCarId = 'default';
    let activeCar = CAR_CATALOG[0];
    let raceMaxSpeed = MAX_SPEED;

    let currentPlayerIndex = 0;
    const playersList = [{ name: "اللاعب 1" }, { name: "اللاعب 2" }];

    let distance = 0;
    let currentSpeed = INITIAL_SPEED;

    let roadX = 0, roadWidth = 0, laneWidth = 0, lineOffset = 0;

    const player = { lane: 1, x: 0, y: 0, width: 45, height: 75, targetX: 0, tilt: 0, hasShield: false };
    let obstacles = [];
    let collectibles = [];
    let particles = [];
    let weatherParticles = [];

    let touchStartX = 0, touchStartY = 0;

    // UI Elements
    const distVal = document.getElementById('dist-val');
    const levelVal = document.getElementById('level-val');
    const playerVal = document.getElementById('player-val');
    const bestVal = document.getElementById('best-val');
    const speedVal = document.getElementById('speed-val');
    const statusBadges = document.getElementById('status-badges');
    const starsBadge = document.getElementById('stars-badge');
    const pauseBtn = document.getElementById('pause-btn');
    const muteBtn = document.getElementById('mute-btn');
    const pauseMuteBtn = document.getElementById('pause-mute-btn');

    const gameOverlay = document.getElementById('game-overlay');
    const overlayTitle = document.getElementById('overlay-title');
    const overlaySubtitle = document.getElementById('overlay-subtitle');
    const overlayDesc = document.getElementById('overlay-desc');
    const playerNameInput = document.getElementById('player-name-input');
    const mainBtn = document.getElementById('main-btn');
    const lbList = document.getElementById('lb-list');
    const selectedCarLabel = document.getElementById('selected-car-label');

    const pauseOverlay = document.getElementById('pause-overlay');
    const resumeBtn = document.getElementById('resume-btn');
    const restartFromPauseBtn = document.getElementById('restart-from-pause-btn');
    const quitBtn = document.getElementById('quit-btn');

    const shopOverlay = document.getElementById('shop-overlay');
    const shopBtn = document.getElementById('shop-btn');
    const closeShopBtn = document.getElementById('close-shop-btn');
    const carGrid = document.getElementById('car-grid');
    const shopStarsVal = document.getElementById('shop-stars-val');

    // Color Selector (cosmetic tint on top of the chosen car)
    document.querySelectorAll('.color-opt').forEach(opt => {
        opt.addEventListener('click', (e) => {
            document.querySelectorAll('.color-opt').forEach(o => o.classList.remove('selected'));
            e.target.classList.add('selected');
            selectedCarColor = e.target.getAttribute('data-color');
        });
    });

    // ==========================================
    // RESIZE LAYOUT HANDLER
    // ==========================================
    function resizeCanvas() {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;

        roadWidth = Math.min(canvas.width * 0.88, 380);
        roadX = (canvas.width - roadWidth) / 2;
        laneWidth = roadWidth / LANE_COUNT;

        player.width = Math.min(laneWidth * 0.62, 48);
        player.height = player.width * 1.65;
        player.y = canvas.height - player.height - 90;
        player.x = getLaneCenterX(player.lane);
        player.targetX = player.x;

        if (currentWeather === 'rain') initWeatherParticles();
    }
    window.addEventListener('resize', resizeCanvas);

    function getLaneCenterX(laneIndex) {
        return roadX + roadWidth - (laneIndex + 0.5) * laneWidth - (player.width / 2);
    }

    // ==========================================
    // PLAYER PROFILE (stars, owned cars) - LocalStorage
    // ==========================================
    function readStorage(key, fallback) {
        try {
            const saved = localStorage.getItem(key);
            if (!saved) return fallback;
            const parsed = JSON.parse(saved);
            return parsed ?? fallback;
        } catch (error) {
            // Corrupt storage or privacy mode should not prevent the game from loading.
            return fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            // Saving progress is best-effort; gameplay remains available.
        }
    }

    function loadProfile() {
        const p = readStorage(PROFILE_KEY, { stars: 0, owned: ['default'], selected: 'default' });
        const validIds = new Set(CAR_CATALOG.map(car => car.id));
        totalStars = Number.isFinite(Number(p.stars)) ? Math.max(0, Math.floor(Number(p.stars))) : 0;
        ownedCars = Array.isArray(p.owned)
            ? [...new Set(p.owned.filter(id => validIds.has(id)))]
            : [];
        if (!ownedCars.includes('default')) ownedCars.unshift('default');
        selectedCarId = ownedCars.includes(p.selected) ? p.selected : 'default';
        applySelectedCar();
        updateStarsBadge();
    }
    function saveProfile() {
        writeStorage(PROFILE_KEY, { stars: totalStars, owned: ownedCars, selected: selectedCarId });
    }
    function applySelectedCar() {
        activeCar = CAR_CATALOG.find(c => c.id === selectedCarId) || CAR_CATALOG[0];
        selectedCarColor = activeCar.color;
        selectedCarLabel.textContent = 'السيارة الحالية: ' + activeCar.name;

        document.querySelectorAll('.color-opt').forEach(o => {
            o.classList.toggle('selected', o.getAttribute('data-color') === activeCar.color);
        });
    }
    function updateStarsBadge() {
        starsBadge.textContent = '⭐ ' + totalStars;
    }

    // ==========================================
    // GARAGE / SHOP RENDERING
    // ==========================================
    function renderShop() {
        shopStarsVal.textContent = '⭐ ' + totalStars;
        carGrid.innerHTML = '';
        CAR_CATALOG.forEach(car => {
            const owned = ownedCars.includes(car.id);
            const selected = selectedCarId === car.id;

            const card = document.createElement('div');
            card.className = 'car-card' + (selected ? ' selected' : '');

            const extra = car.shieldStart ? ' • 🛡 درع تلقائي كل جولة' : '';
            const buttonLabel = owned ? (selected ? 'مُختارة ✓' : 'اختيار') : ('شراء ' + car.price + ' ⭐');

            card.innerHTML =
                '<div class="car-swatch" style="background:' + car.color + ';"></div>' +
                '<div class="car-info">' +
                    '<div class="car-name">' + car.name + '</div>' +
                    '<div class="car-stats">⚡ السرعة ' + Math.round(car.speed * 100) + '%  •  🎮 التحكم ' + Math.round(car.control * 100) + '%' + extra + '</div>' +
                '</div>' +
                '<button class="car-btn" data-id="' + car.id + '">' + buttonLabel + '</button>';

            carGrid.appendChild(card);
        });

        document.querySelectorAll('.car-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                const car = CAR_CATALOG.find(c => c.id === id);
                if (ownedCars.includes(id)) {
                    selectedCarId = id;
                } else if (totalStars >= car.price) {
                    totalStars -= car.price;
                    ownedCars.push(id);
                    selectedCarId = id;
                    sfx.playPowerup();
                } else {
                    btn.classList.add('shake-btn');
                    setTimeout(() => btn.classList.remove('shake-btn'), 400);
                    return;
                }
                applySelectedCar();
                saveProfile();
                updateStarsBadge();
                renderShop();
            });
        });
    }

    shopBtn.addEventListener('click', () => {
        gameOverlay.classList.add('hidden');
        renderShop();
        shopOverlay.classList.remove('hidden');
    });
    closeShopBtn.addEventListener('click', () => {
        shopOverlay.classList.add('hidden');
        gameOverlay.classList.remove('hidden');
    });

    // ==========================================
    // LEADERBOARD STORAGE SYSTEM
    // ==========================================
    function loadLeaderboard() {
        const saved = readStorage('racing_game_lb_v2', []);
        let data = Array.isArray(saved)
            ? saved.filter(item => item && typeof item.name === 'string' && Number.isFinite(Number(item.score)))
                .map(item => ({ name: item.name.slice(0, 12), score: Math.max(0, Math.floor(Number(item.score))) }))
            : [];
        renderLeaderboard(data);
        return data;
    }

    function saveScore(name, score) {
        let data = loadLeaderboard();
        data.push({ name: name || 'لاعب مجهول', score: Math.floor(score) });
        data.sort((a, b) => b.score - a.score);
        data = data.slice(0, 5);
        writeStorage('racing_game_lb_v2', data);
        renderLeaderboard(data);
    }

    function renderLeaderboard(data) {
        lbList.innerHTML = '';
        if (data.length === 0) {
            lbList.innerHTML = '<div style="color:#64748B; font-size:12px;">لا توجد نتائج مسجلة بعد</div>';
            bestVal.textContent = '0 م';
            return;
        }
        bestVal.textContent = data[0].score + ' م';
        data.forEach((item, idx) => {
            const row = document.createElement('div');
            row.className = 'lb-item';
            const name = document.createElement('span');
            name.textContent = `${idx + 1}. ${item.name}`;
            const score = document.createElement('span');
            score.textContent = `${item.score} م`;
            score.style.color = '#F59E0B';
            score.style.fontWeight = 'bold';
            row.append(name, score);
            lbList.appendChild(row);
        });
    }

    // ==========================================
