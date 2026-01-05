// system-idle-tracker.js
const { exec } = require('child_process');
const fs = require('fs');

// Configuration
const ACTIVITY_FILE = 'activity.csv';
const IDLE_THRESHOLD = 5; // seconds to consider system idle
const COUNT_AFTER = 60; // seconds of idle before starting to count
const SAVE_INTERVAL = 60000; // save to file every minute

// State
let isIdle = false;
let lastActivityTime = Date.now();
let idleStartTime = null;
let countedIdleTime = 0;

// Initialize CSV file
function initCsvFile() {
    if (!fs.existsSync(ACTIVITY_FILE)) {
        fs.writeFileSync(ACTIVITY_FILE, 'timestamp,status,idle_duration,total_counted\n');
    }
}

// Format seconds to MM:SS
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins} min ${secs.toString().padStart(2, '0')} sec`;
}

// Get system idle time (macOS specific)
function getSystemIdleTime() {
    return new Promise((resolve) => {
        exec('ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print $NF/1000000000; exit}'' || echo 0', 
            (error, stdout) => {
                resolve(parseFloat(stdout.trim()) || 0);
            });
    });
}

// Save current state to CSV
function saveActivity() {
    const now = new Date().toISOString();
    const data = `${now},${isIdle ? 'IDLE' : 'ACTIVE'},${formatTime((Date.now() - (idleStartTime || 0)) / 1000)},${formatTime(countedIdleTime)}\n`;
    fs.appendFileSync(ACTIVITY_FILE, data, 'utf8');
}

// Update the display
function updateDisplay() {
    const now = Date.now();
    const idleDuration = isIdle ? (now - idleStartTime) / 1000 : 0;
    
    process.stdout.clearLine();
    process.stdout.cursorTo(0);
    
    if (isIdle) {
        if (idleDuration > COUNT_AFTER) {
            const countedTime = (idleDuration - COUNT_AFTER);
            process.stdout.write(`IDLE: ${formatTime(idleDuration)} | Counted: ${formatTime(countedTime)} | Total: ${formatTime(countedIdleTime + countedTime)}`);
        } else {
            process.stdout.write(`IDLE: ${formatTime(idleDuration)} | Counting in ${Math.ceil(COUNT_AFTER - idleDuration)}s`);
        }
    } else {
        process.stdout.write(`ACTIVE | Total counted idle: ${formatTime(countedIdleTime)}`);
    }
}

// Main tracking function
async function trackActivity() {
    try {
        const idleTime = await getSystemIdleTime();
        const now = Date.now();
        
        if (idleTime >= IDLE_THRESHOLD) {
            if (!isIdle) {
                // Just became idle
                isIdle = true;
                idleStartTime = now - (idleTime * 1000);
            }
            
            // Check if we should start counting
            const idleDuration = (now - idleStartTime) / 1000;
            if (idleDuration > COUNT_AFTER) {
                // Already counting
            }
        } else {
            // Was idle, now active
            if (isIdle && idleStartTime) {
                const idleDuration = (now - idleStartTime) / 1000;
                if (idleDuration > COUNT_AFTER) {
                    countedIdleTime += (idleDuration - COUNT_AFTER);
                    saveActivity();
                    process.stdout.clearLine();
                    process.stdout.cursorTo(0);
                    process.stdout.write(`ACTIVE | Added ${formatTime(idleDuration - COUNT_AFTER)} | Total: ${formatTime(countedIdleTime)}`);
                    setTimeout(updateDisplay, 1500);
                }
            }
            isIdle = false;
            idleStartTime = null;
            lastActivityTime = now;
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

// Main function
async function main() {
    // Clear screen
    process.stdout.write('\x1Bc');
    
    // Show initial message
    console.log('System Idle Tracker - Press Ctrl+C to stop');
    console.log('Status will update in place below:');
    console.log(''); // Empty line for the status
    
    // Initialize files
    initCsvFile();
    
    // Set up tracking interval (check every second)
    const trackInterval = setInterval(trackActivity, 1000);
    
    // Set up display update (twice a second for smooth counting)
    const displayInterval = setInterval(updateDisplay, 500);
    
    // Save data periodically
    const saveInterval = setInterval(saveActivity, SAVE_INTERVAL);
    
    // Handle process exit
    process.on('SIGINT', () => {
        clearInterval(trackInterval);
        clearInterval(displayInterval);
        clearInterval(saveInterval);
        console.log('\nSaving final activity data...');
        saveActivity();
        process.exit(0);
    });
}

// Start the application
main().catch(console.error);
