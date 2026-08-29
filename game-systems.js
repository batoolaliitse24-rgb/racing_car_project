// WEATHER SYSTEM
    // ==========================================
    function getWeatherForLevel(level) {
        const idx = Math.floor((level - 1) / 2) % 4;
        return ['day', 'night', 'rain', 'fog'][idx];
    }
    function setWeatherForLevel(level) {
        const w = getWeatherForLevel(level);
        if (w !== currentWeather) {
            currentWeather = w;
            if (w === 'rain') initWeatherParticles();
        }
    }
    function initWeatherParticles() {
        weatherParticles = [];
        const count = 70;
        for (let i = 0; i < count; i++) {
            weatherParticles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                len: 10 + Math.random() * 14,
                speed: 420 + Math.random() * 320
            });
        }
    }
    function updateRain(dt) {
        weatherParticles.forEach(p => {
            p.y += p.speed * dt;
            p.x -= p.speed * 0.15 * dt;
            if (p.y > canvas.height) {
                p.y = -20;
                p.x = Math.random() * canvas.width;
            }
        });
    }
    function renderRain() {
        ctx.strokeStyle = 'rgba(186, 216, 255, 0.55)';
        ctx.lineWidth = 2;
        weatherParticles.forEach(p => {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 6, p.y - p.len);
            ctx.stroke();
        });
        ctx.fillStyle = 'rgba(56, 120, 180, 0.10)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    function renderFog() {
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.65);
        grad.addColorStop(0, 'rgba(226, 232, 240, 0.55)');
        grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height * 0.65);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    function renderNight() {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        [-1, 1].forEach(dir => {
            const lx = player.x + player.width / 2 + dir * player.width * 0.28;
            const ly = player.y + 6;
            const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly - 140, 115);
            grad.addColorStop(0, 'rgba(255, 247, 200, 0.55)');
            grad.addColorStop(1, 'rgba(255, 247, 200, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(lx - 6, ly);
            ctx.lineTo(lx - 55, ly - 150);
            ctx.lineTo(lx + 55, ly - 150);
            ctx.lineTo(lx + 6, ly);
            ctx.closePath();
            ctx.fill();
        });
        ctx.restore();
    }

    // ==========================================
    // PARTICLE SYSTEM (exhaust smoke + explosions)
    // ==========================================
    function spawnExhaust() {
        particles.push({
            x: player.x + player.width / 2 + (Math.random() - 0.5) * 6,
            y: player.y + player.height - 4,
            vx: (Math.random() - 0.5) * 24,
            vy: 55 + Math.random() * 45,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
            size: 3 + Math.random() * 3,
            color: nitroTimer > 0 ? '#F97316' : '#94A3B8',
            type: 'smoke'
        });
    }
    function spawnExplosion(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 60 + Math.random() * 190;
            particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.4 + Math.random() * 0.4,
                maxLife: 0.8,
                size: 2 + Math.random() * 4,
                color,
                type: 'spark'
            });
        }
    }
    function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= dt;
            if (p.life <= 0) { particles.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.type === 'spark') { p.vy += 220 * dt; p.vx *= (1 - 2 * dt); }
            if (p.type === 'smoke') { p.vy *= (1 - 1.2 * dt); }
        }
    }
    function renderParticles() {
        particles.forEach(p => {
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    }

    // ==========================================
    // STATUS BADGES (active power-up timers)
    // ==========================================
    function updateStatusBadgesUI() {
        let html = '';
        if (nitroTimer > 0) html += '<span class="badge nitro">⚡ نيترو ' + nitroTimer.toFixed(1) + '</span>';
        if (magnetTimer > 0) html += '<span class="badge magnet">🧲 مغناطيس ' + magnetTimer.toFixed(1) + '</span>';
        if (slowdownTimer > 0) html += '<span class="badge slow">⏱ تباطؤ ' + slowdownTimer.toFixed(1) + '</span>';
        if (player.hasShield) html += '<span class="badge shield">🛡 درع نشط</span>';
        statusBadges.innerHTML = html;
    }

    // ==========================================
    // UNIFIED RESET SYSTEM
    // ==========================================
    function resetGameState() {
        if (animationFrameId !== null) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }

        distance = 0;
        raceMaxSpeed = MAX_SPEED * (activeCar.speed || 1);
        currentSpeed = INITIAL_SPEED * (activeCar.speed || 1);
        lastTimeStamp = 0;
        slowdownTimer = 0;
        nitroTimer = 0;
        magnetTimer = 0;
        currentLevel = 1;
        currentWeather = 'day';
        obstacles = [];
        collectibles = [];
        particles = [];
        weatherParticles = [];
        lineOffset = 0;
        isRunning = false;
        isPaused = false;

        player.hasShield = !!activeCar.shieldStart;
        player.lane = Math.floor(LANE_COUNT / 2);
        player.tilt = 0;
        player.x = getLaneCenterX(player.lane);
        player.targetX = player.x;

        distVal.textContent = '0 م';
        levelVal.textContent = '1';
        speedVal.textContent = '0';
        updateStatusBadgesUI();
    }

    // ==========================================
    // ENTITY SPAWNING
    // ==========================================
    function getDifficultyProfile(level) {
        const progress = Math.max(0, level - 1);
        return {
            maxObstacles: Math.min(LANE_COUNT - 1, 1 + Math.floor(progress / 2)),
            rowSpacing: Math.max(MIN_ROW_SPACING, ROW_SPACING - progress * 13),
            collectibleChance: Math.max(0.42, 0.65 - progress * 0.018)
        };
    }

    function pickCollectibleType() {
        const r = Math.random();
        if (r < 0.45) return 'COIN';
        if (r < 0.60) return 'SLOWDOWN';
        if (r < 0.75) return 'SHIELD';
        if (r < 0.90) return 'MAGNET';
        return 'NITRO';
    }

    function spawnRow() {
        if (!isRunning) return;

        const difficulty = getDifficultyProfile(currentLevel);
        const obstacleCount = Math.floor(Math.random() * difficulty.maxObstacles) + 1;
        const availableLanes = Array.from({ length: LANE_COUNT }, (_, i) => i);
        const selectedObstacleLanes = [];

        for (let i = 0; i < obstacleCount; i++) {
            const randomIndex = Math.floor(Math.random() * availableLanes.length);
            selectedObstacleLanes.push(availableLanes.splice(randomIndex, 1)[0]);
        }

        const obsWidth = Math.min(laneWidth * 0.62, 48);
        const obsHeight = obsWidth * 1.55;

        selectedObstacleLanes.forEach(laneIdx => {
            const obsX = roadX + roadWidth - (laneIdx + 0.5) * laneWidth - (obsWidth / 2);
            obstacles.push({
                x: obsX, y: -obsHeight - 15,
                width: obsWidth, height: obsHeight,
                color: '#EF4444'
            });
        });

        if (availableLanes.length > 0 && Math.random() < difficulty.collectibleChance) {
            const freeLane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
            const type = pickCollectibleType();
            const colX = roadX + roadWidth - (freeLane + 0.5) * laneWidth;

            collectibles.push({ x: colX, y: -40, radius: 14, type: type });
        }
    }

    // ==========================================
