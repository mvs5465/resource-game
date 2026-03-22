// ===== Building Configuration =====
const BUILDING_CONFIG = {
    solarPanel: {
        name: 'Solar Panel',
        cost: 20,
        powerGeneration: 1,
        powerConsumption: 0,
        maxEnergy: 0,
    },
    battery: {
        name: 'Battery',
        cost: 20,
        powerGeneration: 0,
        powerConsumption: 0,
        maxEnergy: 10,
    },
    gunTurret: {
        name: 'Gun Turret',
        cost: 20,
        powerGeneration: 0,
        powerConsumption: 1,
        maxEnergy: 0,
    },
    wire: {
        name: 'Wire',
        cost: 0,
        powerGeneration: 0,
        powerConsumption: 0,
        maxEnergy: 0,
    },
};

// ===== Energy Building =====
class EnergyBuilding {
    constructor(type, gridX, gridY) {
        const config = BUILDING_CONFIG[type];
        if (!config) {
            throw new Error(`Unknown building type: ${type}`);
        }

        this.type = type;
        this.gridX = gridX;
        this.gridY = gridY;
        this._energy = 0;
        this.maxEnergy = config.maxEnergy;
        this.powerGeneration = config.powerGeneration;
        this.powerConsumption = config.powerConsumption;

        // Network tracking
        this.network = null;
        this.networkEnergy = 0;
    }

    // Energy getter/setter with clamping
    get energy() {
        return this._energy;
    }

    set energy(value) {
        this._energy = Math.max(0, Math.min(this.maxEnergy, value));
    }

    // Add energy (clamped to max)
    addEnergy(amount) {
        this.energy = this.energy + amount;
    }

    // Consume energy (returns actual amount consumed)
    consumeEnergy(amount) {
        const consumed = Math.min(this.energy, amount);
        this.energy -= consumed;
        return consumed;
    }

    // Check if this building can use network energy
    canUseNetworkEnergy() {
        return this.type === 'gunTurret';
    }
}

// ===== Energy Network =====
class EnergyNetwork {
    constructor() {
        this.buildings = [];
        this.wires = [];
    }

    addBuilding(building) {
        this.buildings.push(building);
        building.network = this;
    }

    addWire(buildingA, buildingB) {
        // Check if both buildings are in this network
        if (!this.buildings.includes(buildingA) || !this.buildings.includes(buildingB)) {
            throw new Error('Both buildings must be in the network');
        }

        // Prevent duplicate wires
        const wireExists = this.wires.some(w =>
            (w[0] === buildingA && w[1] === buildingB) ||
            (w[0] === buildingB && w[1] === buildingA)
        );

        if (!wireExists) {
            this.wires.push([buildingA, buildingB]);
        }
    }

    update(dt) {
        // Step 1: Calculate power generation (only from generators, not consumers)
        let totalGeneration = 0;
        const batteries = this.buildings.filter(b => b.maxEnergy > 0);

        for (const building of this.buildings) {
            if (building.powerGeneration > 0) {
                totalGeneration += building.powerGeneration;
            }
        }

        // Step 2: Charge/discharge batteries with net generation
        // Batteries get all generated power
        if (batteries.length > 0 && totalGeneration > 0) {
            const powerPerBattery = totalGeneration / batteries.length;
            for (const battery of batteries) {
                battery.addEnergy(powerPerBattery * dt);
            }
        }

        // Step 3: Calculate total stored network energy
        let totalNetworkEnergy = 0;
        for (const battery of batteries) {
            totalNetworkEnergy += battery.energy;
        }

        // Step 4: All buildings can access the pool
        for (const building of this.buildings) {
            building.networkEnergy = totalNetworkEnergy;
        }
    }

    getBuildingAt(gridX, gridY) {
        return this.buildings.find(b => b.gridX === gridX && b.gridY === gridY);
    }

    getNetworkEnergy() {
        let total = 0;
        for (const building of this.buildings) {
            if (building.maxEnergy > 0) {
                total += building.energy;
            }
        }
        return total;
    }
}

// ===== Wave System =====
class Wave {
    constructor(waveNumber) {
        this.waveNumber = waveNumber;
        this.totalEnemies = this.calculateTotalEnemies();
        this.spawnedCount = 0;
        this.remainingEnemies = this.totalEnemies;
        this.spawnInterval = 0.5; // Seconds between enemy spawns
    }

    calculateTotalEnemies() {
        // Wave 1: 10, Wave 2: 15, Wave 3: 20, etc.
        return 10 + (this.waveNumber - 1) * 5;
    }

    spawnEnemy() {
        if (this.spawnedCount < this.totalEnemies) {
            this.spawnedCount++;
            return true;
        }
        return false;
    }

    enemyKilled() {
        this.remainingEnemies = Math.max(0, this.remainingEnemies - 1);
    }

    isComplete() {
        return this.spawnedCount === this.totalEnemies && this.remainingEnemies === 0;
    }
}

// ===== Game State =====
class GameState {
    constructor() {
        this.lives = 10;
        this.currentWave = 1;
        this.money = 100;
        this.startTime = Date.now();
    }

    loseLife() {
        this.lives = Math.max(0, this.lives - 1);
    }

    isGameOver() {
        return this.lives <= 0;
    }

    getElapsedTime() {
        return (Date.now() - this.startTime) / 1000;
    }
}

// CommonJS exports for Node.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        BUILDING_CONFIG,
        EnergyBuilding,
        EnergyNetwork,
        Wave,
        GameState,
    };
}
