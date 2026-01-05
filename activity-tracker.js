const fs = require('fs');
const robot = require('robotjs');
const csvFilePath = 'activity.csv';

// Initialize state
let keyCount = 0;
let mouseMove = 0;
let lastTime = Date.now();
let idleStart = 0;
let totalCountedIdle = 0;
let isCounting = false;
let hasPassedFirstMinute = false;

// Ensure CSV file exists with headers
if (!fs.existsSync(csvFilePath)) {
    fs.writeFileSync(csvFilePath, 'timestamp,key_count,mouse_move,time_gap\n');
}

// Track mouse movement
let lastMousePos = robot.getMousePos();
setInterval(() => {
    const currentPos = robot.getMousePos();
    if (currentPos.x !== lastMousePos.x || currentPos.y !== lastMousePos.y) {
        mouseMove++;
        lastMousePos = currentPos;
    }
}, 100);

// Track keyboard input
robot.keyToggle = robot.keyToggle || function() {}; // Add dummy function if not available

// Save data to CSV
function saveData() {
    const now = Date.now();
    const timeGap = (now - lastTime) / 1000; // in seconds
    lastTime = now;

    // Check for idle state
    if (keyCount === 0 && mouseMove === 0) {
        if (!isCounting) {
            idleStart = now;
            isCounting = true;
            hasPassedFirstMinute = false;
        }

        const currentIdle = (now - idleStart) / 1000; // in seconds
        
        if (currentIdle > 60) { // After 1 minute of idle
            if (!hasPassedFirstMinute) {
                hasPassedFirstMinute = true;
                totalCountedIdle += currentIdle - 60;
            } else {
                totalCountedIdle += timeGap;
            }
            
            // Display status
            const mins = Math.floor(totalCountedIdle / 60);
            const secs = Math.floor(totalCountedIdle % 60);
            process.stdout.clearLine();
            process.stdout.cursorTo(0);
            process.stdout.write(`Counted Idle Time: ${mins} min ${secs} sec`);
        }
    } else {
        if (isCounting) {
            isCounting = false;
        }
    }

    // Save to CSV
    const data = `${new Date().toISOString()},${keyCount},${mouseMove},${timeGap}\n`;
    fs.appendFileSync(csvFilePath, data, 'utf8');

    // Reset counters
    keyCount = 0;
    mouseMove = 0;
}

// Set up keyboard hook
robot.setKeyboardDelay(0);
robot.keyToggle = (key, down) => {
    if (down) keyCount++;
};

// Set up intervals
setInterval(saveData, 1000); // Save data every second

// Handle process exit
process.on('SIGINT', () => {
    console.log('\nSaving final data before exit...');
    saveData();
    process.exit(0);
});

console.log('Activity Tracker is running. Press Ctrl+C to stop.');
console.log('Counted Idle Time: 0 min 0 sec');
