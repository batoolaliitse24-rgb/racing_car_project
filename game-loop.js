// GAME LOOP
    // ==========================================
    function gameLoop(timeStamp) {
        if (!isRunning || isPaused) return;

        if (!lastTimeStamp) lastTimeStamp = timeStamp;
        let dt = (timeStamp - lastTimeStamp) / 1000;
        lastTimeStamp = timeStamp;

        if (dt > MAX_DELTA_TIME) dt = MAX_DELTA_TIME;

        update(dt);
        render();

        if (isRunning && !isPaused) {
            animationFrameId = requestAnimationFrame(gameLoop);
        }
    }

    // ==========================================
    // UPDATE LOGIC
    // ==========================================
    function update(dt) {
        // Timers
        if (slowdownTimer > 0) slowdownTimer = Math.max(0, slowdownTimer - dt);
        if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
        if (nitroTimer > 0) nitroTimer = Math.max(0, nitroTimer - dt);

        let effectiveSpeed = currentSpeed;
        if (nitroTimer > 0) {
            effectiveSpeed = currentSpeed * NITRO_MULTIPLIER;
        } else if (slowdownTimer > 0) {
            effectiveSpeed = currentSpeed * 0.5;
        } else {
            const difficultyFactor = 1 + Math.min(1.4, (currentLevel - 1) * 0.055);
            currentSpeed = Math.min(raceMaxSpeed, currentSpeed + SPEED_INCREMENT * difficultyFactor * dt);
        }

        // Distance & Levels
        distance += (effectiveSpeed * dt) / 10;
        distVal.textContent = Math.floor(distance) + ' م';
        speedVal.textContent = Math.floor(effectiveSpeed) + ' كم/س';

        const prevLevel = currentLevel;
        currentLevel = Math.floor(distance / 250) + 1;
        levelVal.textContent = currentLevel;
        if (currentLevel !== prevLevel) setWeatherForLevel(currentLevel);

        lineOffset = (lineOffset + effectiveSpeed * dt) % 40;

        // Smooth steering with slight cornering tilt
        const steerDelta = player.targetX - player.x;
        player.x += steerDelta * 16 * dt * (activeCar.control || 1);
        player.tilt = Math.max(-10, Math.min(10, -steerDelta * 0.14));

        // Engine sound follows current speed
        sfx.updateEngine(effectiveSpeed / raceMaxSpeed);

        // Exhaust particles
        if (Math.random() < 0.65) spawnExhaust();
        updateParticles(dt);

        // Weather
        if (currentWeather === 'rain') updateRain(dt);

        // Collectibles Loop
        for (let i = collectibles.length - 1; i >= 0; i--) {
            const c = collectibles[i];

            if (magnetTimer > 0) {
                const px = player.x + player.width / 2, py = player.y + player.height / 2;
                const md = Math.hypot(px - c.x, py - c.y);
                if (md < MAGNET_RADIUS) {
                    c.x += (px - c.x) * 6 * dt;
                    c.y += (py - c.y) * 6 * dt;
                }
            }
            c.y += effectiveSpeed * dt;

            const dist = Math.hypot((player.x + player.width / 2) - c.x, (player.y + player.height / 2) - c.y);
            if (dist < c.radius + player.width / 2) {
                if (c.type === 'COIN') {
                    distance += 30;
                    totalStars += 1;
                    updateStarsBadge();
                    saveProfile();
                    sfx.playCoin();
                } else if (c.type === 'SLOWDOWN') {
                    slowdownTimer = SLOWDOWN_DURATION;
                    sfx.playSlowdown();
                } else if (c.type === 'SHIELD') {
                    player.hasShield = true;
                    sfx.playPowerup();
                } else if (c.type === 'MAGNET') {
                    magnetTimer = MAGNET_DURATION;
                    sfx.playPowerup();
                } else if (c.type === 'NITRO') {
                    nitroTimer = NITRO_DURATION;
                    sfx.playPowerup();
                }
                collectibles.splice(i, 1);
                continue;
            }

            if (c.y > canvas.height + 50) collectibles.splice(i, 1);
        }

        // Obstacles Loop & Collision
        let highestObsY = canvas.height;
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obs = obstacles[i];
            obs.y += effectiveSpeed * dt;

            if (obs.y < highestObsY) highestObsY = obs.y;

            if (checkCollision(player, obs)) {
                if (nitroTimer > 0) {
                    spawnExplosion(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.color, 14);
                    sfx.playShieldBreak();
                    distance += 15;
                    obstacles.splice(i, 1);
                    continue;
                } else if (player.hasShield) {
                    player.hasShield = false;
                    spawnExplosion(obs.x + obs.width / 2, obs.y + obs.height / 2, '#22C55E', 12);
                    sfx.playShieldBreak();
                    triggerScreenShake();
                    obstacles.splice(i, 1);
                    continue;
                } else {
                    sfx.playCrash();
                    spawnExplosion(player.x + player.width / 2, player.y + player.height / 2, selectedCarColor, 22);
                    triggerScreenShake();
                    gameOver();
                    return;
                }
            }

            if (obs.y > canvas.height + 100) obstacles.splice(i, 1);
        }

        if (obstacles.length === 0 || highestObsY > getDifficultyProfile(currentLevel).rowSpacing) {
            spawnRow();
        }

        updateStatusBadgesUI();
    }

    function triggerScreenShake() {
        container.classList.add('shake');
        setTimeout(() => container.classList.remove('shake'), 350);
    }

    // ==========================================
    // COLLISION DETECTION
    // ==========================================
    function checkCollision(p, o) {
        const pBox = {
            x: p.x + HITBOX_REDUCTION, y: p.y + HITBOX_REDUCTION,
            w: p.width - (HITBOX_REDUCTION * 2), h: p.height - (HITBOX_REDUCTION * 2)
        };
        const oBox = {
            x: o.x + HITBOX_REDUCTION, y: o.y + HITBOX_REDUCTION,
            w: o.width - (HITBOX_REDUCTION * 2), h: o.height - (HITBOX_REDUCTION * 2)
        };

        return (
            pBox.x < oBox.x + oBox.w && pBox.x + pBox.w > oBox.x &&
            pBox.y < oBox.y + oBox.h && pBox.y + pBox.h > oBox.y
        );
    }

    // ==========================================
    // CANVAS RENDERING
    // ==========================================
    function render() {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Shoulders
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(0, 0, roadX, canvas.height);
        ctx.fillRect(roadX + roadWidth, 0, canvas.width - (roadX + roadWidth), canvas.height);

        // Road
        ctx.fillStyle = '#334155';
        ctx.fillRect(roadX, 0, roadWidth, canvas.height);

        // Side Borders
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(roadX - 4, 0, 4, canvas.height);
        ctx.fillRect(roadX + roadWidth, 0, 4, canvas.height);

        // Dash Lines
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 3;
        ctx.setLineDash([22, 22]);
        ctx.lineDashOffset = -lineOffset;

        for (let i = 1; i < LANE_COUNT; i++) {
            const lx = roadX + (i * laneWidth);
            ctx.beginPath();
            ctx.moveTo(lx, 0);
            ctx.lineTo(lx, canvas.height);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        // Render Collectibles
        collectibles.forEach(c => {
            const st = COLLECTIBLE_STYLE[c.type];
            ctx.beginPath();
            ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
            ctx.fillStyle = st.color; ctx.fill();
            ctx.lineWidth = 2; ctx.strokeStyle = '#FFF'; ctx.stroke();
            ctx.fillStyle = '#FFF'; ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(st.icon, c.x, c.y);
        });

        // Exhaust / explosion particles (behind cars for smoke trailing under, on top for sparks — draw once, looks fine either way)
        renderParticles();

        // Player & Enemies
        drawDetailedCar(player.x, player.y, player.width, player.height, selectedCarColor, true, player.tilt);
        obstacles.forEach(obs => drawDetailedCar(obs.x, obs.y, obs.width, obs.height, obs.color, false, 0));

        // Weather overlay drawn last so it tints the whole scene
        if (currentWeather === 'night') renderNight();
        else if (currentWeather === 'rain') renderRain();
        else if (currentWeather === 'fog') renderFog();
    }

    function drawDetailedCar(x, y, w, h, mainColor, isPlayer, tiltDeg) {
        ctx.save();
        if (tiltDeg) {
            const cx = x + w / 2, cy = y + h / 2;
            ctx.translate(cx, cy);
            ctx.rotate((tiltDeg * Math.PI) / 180);
            ctx.translate(-cx, -cy);
        }

        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(x + 4, y + 4, w, h);

        ctx.fillStyle = mainColor;
        ctx.beginPath();
        roundedRectPath(ctx, x, y, w, h, 8);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.fillRect(x + w * 0.15, y + h * 0.25, w * 0.7, h * 0.38);

        ctx.fillStyle = mainColor;
        ctx.fillRect(x + w * 0.2, y + h * 0.35, w * 0.6, h * 0.18);

        ctx.fillStyle = '#000000';
        ctx.fillRect(x - 3, y + 10, 4, 16);
        ctx.fillRect(x + w - 1, y + 10, 4, 16);
        ctx.fillRect(x - 3, y + h - 26, 4, 16);
        ctx.fillRect(x + w - 1, y + h - 26, 4, 16);

        ctx.fillStyle = isPlayer ? '#FEF08A' : '#EF4444';
        const lightY = isPlayer ? y + 2 : y + h - 6;
        ctx.fillRect(x + 4, lightY, w * 0.25, 4);
        ctx.fillRect(x + w - 4 - (w * 0.25), lightY, w * 0.25, 4);

        // Nitro glow outline
        if (isPlayer && nitroTimer > 0) {
            ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            roundedRectPath(ctx, x - 2, y - 2, w + 4, h + 4, 9);
            ctx.stroke();
        }

        ctx.restore();

        // Shield pulse ring (drawn outside rotated context so it stays circular)
        if (isPlayer && player.hasShield) {
            const t = performance.now() / 200;
            ctx.strokeStyle = 'rgba(56, 189, 248,' + (0.5 + 0.3 * Math.sin(t)) + ')';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(x + w / 2, y + h / 2, Math.max(w, h) * 0.72, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    function roundedRectPath(context, x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);
        if (typeof context.roundRect === 'function') {
            context.roundRect(x, y, width, height, r);
            return;
        }
        context.moveTo(x + r, y);
        context.arcTo(x + width, y, x + width, y + height, r);
        context.arcTo(x + width, y + height, x, y + height, r);
        context.arcTo(x, y + height, x, y, r);
        context.arcTo(x, y, x + width, y, r);
        context.closePath();
    }

    // ==========================================
    // GAME OVER & CONTROL FLOW
    // ==========================================
    function startGame() {
        sfx.init();
        resetGameState();

        const inputName = playerNameInput.value.trim() || `اللاعب ${currentPlayerIndex + 1}`;
        playersList[currentPlayerIndex].name = inputName;
        playerVal.textContent = inputName;

        gameOverlay.classList.add('hidden');
        pauseOverlay.classList.add('hidden');
        shopOverlay.classList.add('hidden');
        isRunning = true;
        isPaused = false;
        lastTimeStamp = 0;

        sfx.startEngine();
        animationFrameId = requestAnimationFrame(gameLoop);
    }

    function gameOver() {
        isRunning = false;
        isPaused = false;
        if (animationFrameId !== null) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
        sfx.stopEngine();

        const activePlayerName = playersList[currentPlayerIndex].name;
        saveScore(activePlayerName, distance);

        currentPlayerIndex = (currentPlayerIndex + 1) % 2;
        const nextPlayerDefaultName = playersList[currentPlayerIndex].name;

        overlayTitle.textContent = "انتهت الجولة!";
        overlaySubtitle.textContent = `نتيجة ${activePlayerName}: ${Math.floor(distance)} متر`;
        overlayDesc.textContent = `حان دور (${nextPlayerDefaultName}) الآن! اختر لون سيارتك وابدأ التحدي.`;

        playerNameInput.value = nextPlayerDefaultName;
        mainBtn.textContent = `▶ بدء دور: ${nextPlayerDefaultName}`;

        render();
        gameOverlay.classList.remove('hidden');
    }

    // ==========================================
    // PAUSE / MUTE CONTROLS
    // ==========================================
    function togglePause() {
        if (!isRunning) return;
        isPaused = !isPaused;
        if (isPaused) {
            if (animationFrameId !== null) {
                cancelAnimationFrame(animationFrameId);
                animationFrameId = null;
            }
            sfx.stopEngine();
            pauseOverlay.classList.remove('hidden');
        } else {
            pauseOverlay.classList.add('hidden');
            lastTimeStamp = 0;
            sfx.startEngine();
            animationFrameId = requestAnimationFrame(gameLoop);
        }
    }

    function refreshMuteIcons() {
        const icon = sfx.muted ? '🔇' : '🔊';
        muteBtn.textContent = icon;
        pauseMuteBtn.textContent = icon + ' الصوت';
    }

    function toggleMute() {
        sfx.muted = !sfx.muted;
        if (sfx.muted) {
            sfx.stopEngine();
        } else if (isRunning && !isPaused) {
            sfx.startEngine();
        }
        refreshMuteIcons();
    }

    pauseBtn.addEventListener('click', togglePause);
    resumeBtn.addEventListener('click', togglePause);
    muteBtn.addEventListener('click', toggleMute);
    pauseMuteBtn.addEventListener('click', toggleMute);

    restartFromPauseBtn.addEventListener('click', () => {
        pauseOverlay.classList.add('hidden');
        startGame();
    });

    quitBtn.addEventListener('click', () => {
        isPaused = false;
        isRunning = false;
        if (animationFrameId !== null) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
        sfx.stopEngine();
        pauseOverlay.classList.add('hidden');
        overlayTitle.textContent = "سباق السيارات Pro MAX+";
        overlaySubtitle.textContent = "نمط التناوب (لاعبَيْن)";
        overlayDesc.textContent = "تجنب السيارات، اجمع النجوم، فعّل الدرع والمغناطيس والنيترو، وتنقل بين الطقس الليلي والمطر والضباب!";
        mainBtn.textContent = '▶ ابدأ الجولة';
        gameOverlay.classList.remove('hidden');
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') togglePause();
    });

    // ==========================================
    // MOVEMENT CONTROLS
    // ==========================================
    function moveLeft() {
        if (!isRunning || isPaused) return;
        if (player.lane < LANE_COUNT - 1) {
            player.lane++;
            player.targetX = getLaneCenterX(player.lane);
            sfx.playBrake();
        }
    }

    function moveRight() {
        if (!isRunning || isPaused) return;
        if (player.lane > 0) {
            player.lane--;
            player.targetX = getLaneCenterX(player.lane);
            sfx.playBrake();
        }
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            if (e.key === 'ArrowLeft') moveLeft();
            else moveRight();
        }
    });

    document.getElementById('btn-left').addEventListener('pointerdown', (e) => { e.preventDefault(); moveLeft(); });
    document.getElementById('btn-right').addEventListener('pointerdown', (e) => { e.preventDefault(); moveRight(); });

    window.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    window.addEventListener('touchend', (e) => {
        if (!isRunning || isPaused) return;
        const touchEndX = e.changedTouches[0].screenX;
        const touchEndY = e.changedTouches[0].screenY;
        const diffX = touchEndX - touchStartX;
        const diffY = touchEndY - touchStartY;

        if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 25) {
            if (diffX > 0) moveRight();
            else moveLeft();
        }
    }, { passive: true });

    mainBtn.addEventListener('click', startGame);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && isRunning && !isPaused) togglePause();
    });

    // ==========================================
    // BOOTSTRAP
    // ==========================================
    resizeCanvas();
    loadProfile();
    loadLeaderboard();
    refreshMuteIcons();
    render();
