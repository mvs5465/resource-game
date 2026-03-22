// Load energy system
const { BUILDING_CONFIG, EnergyBuilding, EnergyNetwork, Wave, GameState } = require('./energy.js');

// Simple test framework
class TestSuite {
    constructor(name) {
        this.name = name;
        this.tests = [];
        this.passed = 0;
        this.failed = 0;
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    run() {
        console.log(`\n=== ${this.name} ===`);
        for (const test of this.tests) {
            try {
                test.fn();
                console.log(`✓ ${test.name}`);
                this.passed++;
            } catch (error) {
                console.error(`✗ ${test.name}`);
                console.error(`  ${error.message}`);
                this.failed++;
            }
        }
        console.log(`${this.passed} passed, ${this.failed} failed\n`);
    }
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function assertEqual(actual, expected, message) {
    if (actual !== expected) {
        throw new Error(`${message}: expected ${expected}, got ${actual}`);
    }
}

function assertCloseTo(actual, expected, tolerance, message) {
    if (Math.abs(actual - expected) > tolerance) {
        throw new Error(`${message}: expected ~${expected}, got ${actual}`);
    }
}

// ===== Energy System Tests =====
const energyTests = new TestSuite('Energy System');

energyTests.test('Building stores energy correctly', () => {
    const building = new EnergyBuilding('battery', 0, 0);
    assertEqual(building.energy, 0, 'Initial energy');
    building.energy = 5;
    assertEqual(building.energy, 5, 'Set energy');
    assertEqual(building.maxEnergy, 10, 'Battery capacity');
});

energyTests.test('Energy is clamped to max', () => {
    const building = new EnergyBuilding('battery', 0, 0);
    building.energy = 20;
    assertEqual(building.energy, 10, 'Energy clamped to max');
});

energyTests.test('Energy cannot be negative', () => {
    const building = new EnergyBuilding('battery', 0, 0);
    building.energy = -5;
    assertEqual(building.energy, 0, 'Energy clamped to min');
});

energyTests.test('Solar panel generates energy', () => {
    const panel = new EnergyBuilding('solarPanel', 0, 0);
    assertEqual(panel.powerGeneration, 1, 'Solar panel generates 1 power');
});

energyTests.test('Turret consumes energy when firing', () => {
    const turret = new EnergyBuilding('gunTurret', 0, 0);
    assertEqual(turret.powerConsumption, 1, 'Turret consumes 1 power');
});

// ===== Energy Network Tests =====
const networkTests = new TestSuite('Energy Networks');

networkTests.test('Isolated solar panel charges battery', () => {
    const network = new EnergyNetwork();
    const solar = new EnergyBuilding('solarPanel', 0, 0);
    const battery = new EnergyBuilding('battery', 1, 0);

    network.addBuilding(solar);
    network.addBuilding(battery);
    network.addWire(solar, battery);

    // Solar generates 1 power/sec, battery has 0 consumption
    // After 10 seconds, battery should be at max (10 energy)
    for (let i = 0; i < 10; i++) {
        network.update(1); // 1 second at a time
    }
    assertCloseTo(battery.energy, 10, 0.1, 'Battery charged from solar panel');
});

networkTests.test('REGRESSION: Battery charges in real gameplay scenario', () => {
    const network = new EnergyNetwork();
    const solar = new EnergyBuilding('solarPanel', 0, 0);
    const battery = new EnergyBuilding('battery', 1, 0);
    const turret = new EnergyBuilding('gunTurret', 2, 0);

    network.addBuilding(solar);
    network.addBuilding(battery);
    network.addBuilding(turret);
    network.addWire(solar, battery);
    network.addWire(battery, turret);

    // Update with small dt like real game (16ms)
    for (let i = 0; i < 625; i++) { // 625 * 16ms = 10 seconds
        network.update(0.016);
    }
    assertCloseTo(battery.energy, 10, 0.1, 'Battery charges with real dt values');
});

networkTests.test('Multiple sources share power', () => {
    const network = new EnergyNetwork();
    const solar1 = new EnergyBuilding('solarPanel', 0, 0);
    const solar2 = new EnergyBuilding('solarPanel', 1, 0);
    const battery = new EnergyBuilding('battery', 2, 0);

    network.addBuilding(solar1);
    network.addBuilding(solar2);
    network.addBuilding(battery);
    network.addWire(solar1, battery);
    network.addWire(solar2, battery);

    // 2 panels * 1 power/sec = 2 power/sec into battery
    network.update(5); // 5 seconds
    assertCloseTo(battery.energy, 10, 0.1, 'Battery charged by both panels');
});

networkTests.test('Network shares energy between connected buildings', () => {
    const network = new EnergyNetwork();
    const solar = new EnergyBuilding('solarPanel', 0, 0);
    const battery = new EnergyBuilding('battery', 1, 0);
    const turret = new EnergyBuilding('gunTurret', 2, 0);

    network.addBuilding(solar);
    network.addBuilding(battery);
    network.addBuilding(turret);
    network.addWire(solar, battery);
    network.addWire(battery, turret);

    // Charge battery first
    network.update(10); // Battery at max
    const initialEnergy = battery.energy;

    // All buildings in network have access to pool
    assertEqual(turret.networkEnergy, initialEnergy, 'Turret has access to network energy');
});

networkTests.test('Disconnected buildings have separate networks', () => {
    const network1 = new EnergyNetwork();
    const network2 = new EnergyNetwork();

    const solar1 = new EnergyBuilding('solarPanel', 0, 0);
    const battery1 = new EnergyBuilding('battery', 1, 0);

    const solar2 = new EnergyBuilding('solarPanel', 3, 0);
    const battery2 = new EnergyBuilding('battery', 4, 0);

    network1.addBuilding(solar1);
    network1.addBuilding(battery1);
    network1.addWire(solar1, battery1);

    network2.addBuilding(solar2);
    network2.addBuilding(battery2);
    network2.addWire(solar2, battery2);

    // Network 1: charge for 10 seconds (1 power/sec, 10 capacity)
    for (let i = 0; i < 10; i++) {
        network1.update(1);
    }

    // Network 2: charge for 1 second
    network2.update(1);

    assertCloseTo(battery1.energy, 10, 0.1, 'Network 1 battery fully charged');
    assertCloseTo(battery2.energy, 1, 0.1, 'Network 2 battery partially charged');
});

// ===== Wave System Tests =====
const waveTests = new TestSuite('Wave System');

waveTests.test('Wave 1 spawns 10 enemies', () => {
    const wave = new Wave(1);
    assertEqual(wave.totalEnemies, 10, 'Wave 1 enemy count');
});

waveTests.test('Wave 2 spawns 15 enemies', () => {
    const wave = new Wave(2);
    assertEqual(wave.totalEnemies, 15, 'Wave 2 enemy count');
});

waveTests.test('Wave 3 spawns 20 enemies', () => {
    const wave = new Wave(3);
    assertEqual(wave.totalEnemies, 20, 'Wave 3 enemy count');
});

waveTests.test('Wave tracks spawned enemies', () => {
    const wave = new Wave(1);
    assertEqual(wave.spawnedCount, 0, 'Initial spawned count');
    wave.spawnEnemy();
    assertEqual(wave.spawnedCount, 1, 'Spawned count incremented');
});

waveTests.test('Wave is complete when all enemies spawned and cleared', () => {
    const wave = new Wave(1);
    assert(!wave.isComplete(), 'Not complete initially');

    // Spawn all enemies
    for (let i = 0; i < 10; i++) {
        wave.spawnEnemy();
    }

    // Still not complete (enemies alive)
    assert(!wave.isComplete(), 'Not complete after spawning');

    // All enemies cleared
    wave.remainingEnemies = 0;
    assert(wave.isComplete(), 'Complete when all spawned and cleared');
});

// ===== Lives System Tests =====
const livesTests = new TestSuite('Lives System');

livesTests.test('Game starts with 10 lives', () => {
    const game = new GameState();
    assertEqual(game.lives, 10, 'Starting lives');
});

livesTests.test('Losing a life decreases count', () => {
    const game = new GameState();
    game.loseLife();
    assertEqual(game.lives, 9, 'Lives decremented');
});

livesTests.test('Game ends at 0 lives', () => {
    const game = new GameState();
    game.lives = 0;
    assert(game.isGameOver(), 'Game over at 0 lives');
});

livesTests.test('Game not over with lives remaining', () => {
    const game = new GameState();
    assert(!game.isGameOver(), 'Game not over with lives');
});

// Run all tests
energyTests.run();
networkTests.run();
waveTests.run();
livesTests.run();

// CommonJS exports
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        energyTests,
        networkTests,
        waveTests,
        livesTests,
    };
}
