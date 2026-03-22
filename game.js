const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const GRID_SIZE = 40;
const GRID_COLS = 20;
const GRID_ROWS = 15;

// ===== Game State =====
const game = {
    money: 100,
    lives: 10,
    terrain: [],
    networks: [],
    buildings: [],
    wires: [],
    enemies: [],
    projectiles: [],
    selectedBuilding: null,
    wireMode: false,
    selectedWireStart: null,
    mousePos: { x: 0, y: 0 },
    gameTime: 0,
    isPlaying: false,
    currentWave: new Wave(1),
    waveSpawnTimer: 0,
    waveComplete: false,
    isGameOver: false,
    gameOverTime: 0,
};

// ===== Terrain System =====
const terrainTypes = {
    grass: { color: '#22c55e', buildable: true },
    road: { color: '#78716c', buildable: false },
};

function initTerrain() {
    game.terrain = Array(GRID_ROWS).fill(null).map(() => Array(GRID_COLS).fill('grass'));
    const roadPath = generateRoadPath();
    for (const { x, y } of roadPath) {
        if (x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS) {
            game.terrain[y][x] = 'road';
        }
    }
}

function generateRoadPath() {
    const path = [];
    const middleY = 7;
    for (let x = 0; x < 20; x++) {
        path.push({ x, y: middleY });
    }
    return path;
}

function getTerrain(gridX, gridY) {
    if (gridY < 0 || gridY >= GRID_ROWS || gridX < 0 || gridX >= GRID_COLS) {
        return 'grass';
    }
    return game.terrain[gridY][gridX];
}

// ===== Building Rendering =====
class BuildingView {
    constructor(building) {
        this.building = building;
    }

    draw(ctx) {
        const centerX = this.building.gridX * GRID_SIZE + GRID_SIZE / 2;
        const centerY = this.building.gridY * GRID_SIZE + GRID_SIZE / 2;

        if (this.building.type === 'solarPanel') {
            this.drawSolarPanel(ctx, centerX, centerY);
        } else if (this.building.type === 'battery') {
            this.drawBattery(ctx, centerX, centerY);
        } else if (this.building.type === 'gunTurret') {
            this.drawGunTurret(ctx, centerX, centerY);
        }
    }

    drawSolarPanel(ctx, centerX, centerY) {
        const size = 28;
        const offset = size / 2;

        ctx.fillStyle = '#1f2937';
        ctx.fillRect(centerX - offset, centerY - offset, size, size);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.strokeRect(centerX - offset, centerY - offset, size, size);

        ctx.fillStyle = '#0f172a';
        const cellSize = 6;
        const cellGap = 1;
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                const x = centerX - offset + 2 + col * (cellSize + cellGap);
                const y = centerY - offset + 2 + row * (cellSize + cellGap);
                ctx.fillRect(x, y, cellSize, cellSize);
                ctx.strokeStyle = '#374151';
                ctx.lineWidth = 0.5;
                ctx.strokeRect(x, y, cellSize, cellSize);
            }
        }

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(centerX, centerY, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    drawBattery(ctx, centerX, centerY) {
        const width = 20;
        const height = 28;

        ctx.fillStyle = '#1f2937';
        ctx.fillRect(centerX - width / 2, centerY - height / 2, width, height - 4);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 2;
        ctx.strokeRect(centerX - width / 2, centerY - height / 2, width, height - 4);

        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(centerX - 3, centerY + height / 2 - 4, 6, 4);

        const chargeLevel = this.building.maxEnergy > 0 ? this.building.energy / this.building.maxEnergy : 0;
        const barHeight = height - 8;
        const fillHeight = barHeight * chargeLevel;
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(
            centerX - width / 2 + 2,
            centerY + height / 2 - 6 - fillHeight,
            width - 4,
            fillHeight
        );

        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.strokeRect(
            centerX - width / 2 + 2,
            centerY - height / 2 + 2,
            width - 4,
            barHeight
        );
    }

    drawGunTurret(ctx, centerX, centerY) {
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.arc(centerX, centerY, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 12, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + 10, centerY - 8);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(239, 68, 68, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, 150, 0, Math.PI * 2);
        ctx.stroke();
    }

    contains(x, y) {
        const size = GRID_SIZE * 0.9;
        const offset = size / 2;
        const left = this.building.gridX * GRID_SIZE + GRID_SIZE / 2 - offset;
        const top = this.building.gridY * GRID_SIZE + GRID_SIZE / 2 - offset;
        return x >= left && x <= left + size &&
               y >= top && y <= top + size;
    }

    getCenter() {
        return {
            x: this.building.gridX * GRID_SIZE + GRID_SIZE / 2,
            y: this.building.gridY * GRID_SIZE + GRID_SIZE / 2,
        };
    }
}

// ===== Enemy System =====
class Enemy {
    constructor(roadY) {
        this.x = -GRID_SIZE;
        this.y = roadY * GRID_SIZE + GRID_SIZE / 2;
        this.speed = 60;
        this.health = 10;
        this.maxHealth = 10;
        this.radius = 8;
    }

    update(dt) {
        this.x += this.speed * dt;
    }

    draw(ctx) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        const healthWidth = (this.health / this.maxHealth) * (this.radius * 2);
        ctx.fillRect(this.x - this.radius, this.y - this.radius - 5, healthWidth, 2);

        ctx.strokeStyle = '#666';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.x - this.radius, this.y - this.radius - 5, this.radius * 2, 2);
    }

    takeDamage(amount) {
        this.health -= amount;
        return this.health <= 0;
    }

    isOffScreen() {
        return this.x > canvas.width + GRID_SIZE;
    }
}

// ===== Projectile System =====
class Projectile {
    constructor(fromX, fromY, targetEnemy) {
        this.x = fromX;
        this.y = fromY;
        this.targetEnemy = targetEnemy;
        this.speed = 300;
        this.damage = 5;
        this.radius = 3;
    }

    update(dt) {
        if (!this.targetEnemy || this.targetEnemy.health <= 0) {
            return false;
        }

        const dx = this.targetEnemy.x - this.x;
        const dy = this.targetEnemy.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < this.speed * dt) {
            this.targetEnemy.takeDamage(this.damage);
            return false;
        }

        const angle = Math.atan2(dy, dx);
        this.x += Math.cos(angle) * this.speed * dt;
        this.y += Math.sin(angle) * this.speed * dt;
        return true;
    }

    draw(ctx) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ===== Game Logic =====
function findOrCreateNetwork(building) {
    // Check if building is already in a network
    for (const network of game.networks) {
        if (network.buildings.includes(building)) {
            return network;
        }
    }

    // Create new network
    const network = new EnergyNetwork();
    network.addBuilding(building);
    game.networks.push(network);
    return network;
}

function mergeNetworks(network1, network2) {
    // Merge network2 into network1
    for (const building of network2.buildings) {
        network1.addBuilding(building);
    }
    for (const wire of network2.wires) {
        network1.addWire(wire[0], wire[1]);
    }

    // Remove network2
    game.networks = game.networks.filter(n => n !== network2);
}

function addWireBetweenBuildings(buildingA, buildingB) {
    const networkA = findOrCreateNetwork(buildingA);
    const networkB = findOrCreateNetwork(buildingB);

    // If they're in different networks, merge them
    if (networkA !== networkB) {
        mergeNetworks(networkA, networkB);
    }

    // Add wire to the network
    networkA.addWire(buildingA, buildingB);
    game.wires.push({
        fromX: buildingA.gridX,
        fromY: buildingA.gridY,
        toX: buildingB.gridX,
        toY: buildingB.gridY,
    });
}

function placeBuilding(x, y) {
    if (!game.selectedBuilding) return;

    const gridX = Math.floor(x / GRID_SIZE);
    const gridY = Math.floor(y / GRID_SIZE);

    const config = BUILDING_CONFIG[game.selectedBuilding];
    if (game.money < config.cost) return;

    const terrain = getTerrain(gridX, gridY);
    if (!terrainTypes[terrain].buildable) return;

    // Check collision
    if (game.buildings.some(b => b.gridX === gridX && b.gridY === gridY)) {
        return;
    }

    const building = new EnergyBuilding(game.selectedBuilding, gridX, gridY);
    findOrCreateNetwork(building);
    game.buildings.push(building);
    game.money -= config.cost;
}

function startWire(x, y) {
    const gridX = Math.floor(x / GRID_SIZE);
    const gridY = Math.floor(y / GRID_SIZE);
    const building = game.buildings.find(b => b.gridX === gridX && b.gridY === gridY);
    if (building) {
        game.selectedWireStart = building;
    }
}

function finishWire(x, y) {
    if (!game.selectedWireStart) return;

    const gridX = Math.floor(x / GRID_SIZE);
    const gridY = Math.floor(y / GRID_SIZE);
    const toBuilding = game.buildings.find(b => b.gridX === gridX && b.gridY === gridY);

    if (!toBuilding || toBuilding === game.selectedWireStart) {
        game.selectedWireStart = null;
        return;
    }

    const config = BUILDING_CONFIG.wire;
    if (game.money < config.cost) {
        game.selectedWireStart = null;
        return;
    }

    // Check if wire already exists
    const wireExists = game.wires.some(w =>
        (w.fromX === game.selectedWireStart.gridX && w.fromY === game.selectedWireStart.gridY &&
         w.toX === toBuilding.gridX && w.toY === toBuilding.gridY) ||
        (w.fromX === toBuilding.gridX && w.fromY === toBuilding.gridY &&
         w.toX === game.selectedWireStart.gridX && w.toY === game.selectedWireStart.gridY)
    );

    if (!wireExists) {
        addWireBetweenBuildings(game.selectedWireStart, toBuilding);
        game.money -= config.cost;
    }

    game.selectedWireStart = null;
}

function selectBuilding(type) {
    if (type === 'wire') {
        game.wireMode = !game.wireMode;
        game.selectedBuilding = null;
        game.selectedWireStart = null;
    } else {
        game.selectedBuilding = game.selectedBuilding === type ? null : type;
        game.wireMode = false;
        game.selectedWireStart = null;
    }
}

function startNextWave() {
    game.currentWave = new Wave(game.currentWave.waveNumber + 1);
    game.waveComplete = false;
    game.waveSpawnTimer = 0;
    game.isPlaying = false;
}

function update(dt) {
    game.gameTime += dt;

    // Update all networks
    for (const network of game.networks) {
        network.update(dt);
    }

    if (!game.isPlaying) return;

    // Check if wave is complete
    if (game.currentWave.isComplete() && !game.waveComplete) {
        game.waveComplete = true;
        game.isPlaying = false; // Auto-pause
        return;
    }

    // Spawn enemies for current wave
    game.waveSpawnTimer += dt;
    if (game.waveSpawnTimer >= game.currentWave.spawnInterval) {
        if (game.currentWave.spawnEnemy()) {
            const roadY = Math.floor(GRID_ROWS / 2);
            game.enemies.push(new Enemy(roadY));
        }
        game.waveSpawnTimer = 0;
    }

    // Update enemies
    for (let i = game.enemies.length - 1; i >= 0; i--) {
        game.enemies[i].update(dt);
        if (game.enemies[i].isOffScreen()) {
            // Enemy reached the end
            game.lives--;
            game.currentWave.remainingEnemies--;
            game.enemies.splice(i, 1);

            // Check if game over
            if (game.lives <= 0) {
                game.isGameOver = true;
                game.isPlaying = false;
                game.gameOverTime = Date.now();
            }
        }
    }

    // Update projectiles
    for (let i = game.projectiles.length - 1; i >= 0; i--) {
        if (!game.projectiles[i].update(dt)) {
            game.projectiles.splice(i, 1);
        }
    }

    // Remove dead enemies
    for (let i = game.enemies.length - 1; i >= 0; i--) {
        if (game.enemies[i].health <= 0) {
            game.money += 10;
            game.currentWave.enemyKilled();
            game.enemies.splice(i, 1);
        }
    }

    // Turrets shoot
    for (const building of game.buildings) {
        if (building.type === 'gunTurret') {
            const turretCenter = new BuildingView(building).getCenter();
            const range = 150;

            let closestEnemy = null;
            let closestDist = range;

            for (const enemy of game.enemies) {
                const dx = enemy.x - turretCenter.x;
                const dy = enemy.y - turretCenter.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < closestDist) {
                    closestDist = dist;
                    closestEnemy = enemy;
                }
            }

            if (closestEnemy && building.networkEnergy >= 1) {
                building.shootTimer = (building.shootTimer || 0) + dt;
                if (building.shootTimer >= 1.0) { // fireRate = 1.0
                    game.projectiles.push(new Projectile(turretCenter.x, turretCenter.y, closestEnemy));
                    building.shootTimer = 0;

                    // Consume energy from network
                    for (const battery of game.networks.find(n => n.buildings.includes(building)).buildings) {
                        if (battery.maxEnergy > 0 && battery.energy >= 1) {
                            battery.consumeEnergy(1);
                            break;
                        }
                    }
                }
            }
        }
    }
}

function draw() {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw terrain
    for (let row = 0; row < GRID_ROWS; row++) {
        for (let col = 0; col < GRID_COLS; col++) {
            const terrainType = game.terrain[row][col];
            const terrain = terrainTypes[terrainType];
            ctx.fillStyle = terrain.color;
            ctx.fillRect(col * GRID_SIZE, row * GRID_SIZE, GRID_SIZE, GRID_SIZE);

            if (terrainType === 'grass') {
                const seed = col * 73856093 ^ row * 19349663;
                const random = Math.abs(Math.sin(seed) * 10000) % 1;
                ctx.fillStyle = `rgba(0, 0, 0, ${0.02 + random * 0.03})`;
                ctx.fillRect(col * GRID_SIZE, row * GRID_SIZE, GRID_SIZE, GRID_SIZE);
            }
        }
    }

    // Draw wires
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 2;
    for (const wire of game.wires) {
        const fromBuilding = game.buildings.find(b => b.gridX === wire.fromX && b.gridY === wire.fromY);
        const toBuilding = game.buildings.find(b => b.gridX === wire.toX && b.gridY === wire.toY);
        if (fromBuilding && toBuilding) {
            const fromView = new BuildingView(fromBuilding);
            const toView = new BuildingView(toBuilding);
            const fromCenter = fromView.getCenter();
            const toCenter = toView.getCenter();
            ctx.beginPath();
            ctx.moveTo(fromCenter.x, fromCenter.y);
            ctx.lineTo(toCenter.x, toCenter.y);
            ctx.stroke();
        }
    }

    // Draw buildings
    for (const building of game.buildings) {
        new BuildingView(building).draw(ctx);
    }

    // Draw projectiles
    for (const projectile of game.projectiles) {
        projectile.draw(ctx);
    }

    // Draw enemies
    for (const enemy of game.enemies) {
        enemy.draw(ctx);
    }

    // Draw building preview
    if (game.selectedBuilding && !game.wireMode) {
        const gridX = Math.floor(game.mousePos.x / GRID_SIZE);
        const gridY = Math.floor(game.mousePos.y / GRID_SIZE);
        const preview = new EnergyBuilding(game.selectedBuilding, gridX, gridY);
        ctx.globalAlpha = 0.5;
        new BuildingView(preview).draw(ctx);
        ctx.globalAlpha = 1;
    }

    // Draw wire preview
    if (game.wireMode && game.selectedWireStart) {
        const fromView = new BuildingView(game.selectedWireStart);
        const fromCenter = fromView.getCenter();
        ctx.strokeStyle = '#1e40af';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(fromCenter.x, fromCenter.y);
        ctx.lineTo(game.mousePos.x, game.mousePos.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
    }
}

function updateUI() {
    if (game.isGameOver) {
        showGameOverScreen();
        return;
    }

    const moneyValue = document.getElementById('energyValue');
    moneyValue.textContent = game.money;
    moneyValue.className = 'resource-value';

    const enemyText = game.enemies.length + ' / ' + game.currentWave.totalEnemies;
    document.getElementById('powerGenValue').textContent = 'Enemies: ' + enemyText;
    document.getElementById('powerConValue').textContent = 'Lives: ' + game.lives;

    updateBuildingButtons();

    const waveStatus = game.waveComplete ? '(Complete)' : '';
    document.getElementById('stats').innerHTML = `
        Wave: ${game.currentWave.waveNumber} ${waveStatus}<br>
        Spawned: ${game.currentWave.spawnedCount} / ${game.currentWave.totalEnemies}<br>
        Buildings: ${game.buildings.length}
    `;
}

function showGameOverScreen() {
    const modal = document.getElementById('gameOverModal');
    const elapsedSeconds = Math.floor((Date.now() - game.gameOverTime) / 1000);

    // Only show once
    if (!modal.classList.contains('show')) {
        const totalMoneyEarned = game.money - 100; // Subtract starting money
        const totalEnemiesKilled = game.currentWave.spawnedCount - game.currentWave.remainingEnemies;

        document.getElementById('statsWave').textContent = game.currentWave.waveNumber;
        document.getElementById('statsMoney').textContent = Math.max(0, totalMoneyEarned);
        document.getElementById('statsKilled').textContent = totalEnemiesKilled;
        document.getElementById('statsTime').textContent = game.gameTime.toFixed(0) + 's';

        modal.classList.add('show');
    }
}

function restartGame() {
    // Reset game state
    game.money = 100;
    game.lives = 10;
    game.terrain = [];
    game.networks = [];
    game.buildings = [];
    game.wires = [];
    game.enemies = [];
    game.projectiles = [];
    game.selectedBuilding = null;
    game.wireMode = false;
    game.selectedWireStart = null;
    game.gameTime = 0;
    game.isPlaying = false;
    game.currentWave = new Wave(1);
    game.waveSpawnTimer = 0;
    game.waveComplete = false;
    game.isGameOver = false;

    // Hide modal
    const modal = document.getElementById('gameOverModal');
    modal.classList.remove('show');

    // Reset UI
    updateBuildingButtons();
}

function updateBuildingButtons() {
    for (const [key] of Object.entries(BUILDING_CONFIG)) {
        const btn = document.getElementById(`btn-${key}`);
        if (!btn) continue;

        btn.classList.remove('active', 'disabled');

        if (key === 'wire' && game.wireMode) {
            btn.classList.add('active');
        } else if (key !== 'wire' && game.selectedBuilding === key) {
            btn.classList.add('active');
        }

        const config = BUILDING_CONFIG[key];
        if (game.money < config.cost) {
            btn.classList.add('disabled');
        }
    }
}

function initUI() {
    const buildingsList = document.getElementById('buildingsList');
    for (const [key, config] of Object.entries(BUILDING_CONFIG)) {
        const btn = document.createElement('button');
        btn.className = 'building-btn';
        btn.id = `btn-${key}`;

        btn.innerHTML = `
            <div>${config.name}</div>
            <div class="building-info">Cost: ${config.cost} money</div>
        `;

        btn.addEventListener('click', () => selectBuilding(key));
        buildingsList.appendChild(btn);
    }

    document.getElementById('playBtn').addEventListener('click', () => {
        const btn = document.getElementById('playBtn');

        if (game.waveComplete) {
            // Start next wave
            startNextWave();
            game.isPlaying = true;
            btn.textContent = 'Pause';
            btn.style.background = '#ef4444';
        } else {
            // Toggle play/pause
            game.isPlaying = !game.isPlaying;
            if (game.isPlaying) {
                btn.textContent = 'Pause';
                btn.style.background = '#ef4444';
            } else {
                btn.textContent = 'Play';
                btn.style.background = '#4ade80';
            }
        }
    });

    document.getElementById('restartBtn').addEventListener('click', restartGame);
    document.getElementById('quitBtn').addEventListener('click', () => {
        // Just show alert for now
        alert('Thanks for playing!');
    });
}

// ===== Event Handlers =====
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    game.mousePos.x = e.clientX - rect.left;
    game.mousePos.y = e.clientY - rect.top;
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (game.wireMode) {
        if (!game.selectedWireStart) {
            startWire(x, y);
        } else {
            finishWire(x, y);
        }
    } else {
        let clicked = false;
        for (let i = game.buildings.length - 1; i >= 0; i--) {
            const view = new BuildingView(game.buildings[i]);
            if (view.contains(x, y)) {
                const building = game.buildings[i];

                // Remove wires connected to this building
                game.wires = game.wires.filter(w =>
                    !(w.fromX === building.gridX && w.fromY === building.gridY) &&
                    !(w.toX === building.gridX && w.toY === building.gridY)
                );

                game.buildings.splice(i, 1);
                clicked = true;
                break;
            }
        }

        if (!clicked && game.selectedBuilding) {
            placeBuilding(x, y);
        }
    }
});

// ===== Main Game Loop =====
let lastTime = Date.now();
function gameLoop() {
    const now = Date.now();
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    update(dt);
    draw();
    updateUI();

    requestAnimationFrame(gameLoop);
}

initUI();
initTerrain();
gameLoop();
