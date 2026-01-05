// tracker-fixed.js
const fs = require('fs');
const robot = require('robotjs');

// Constants
const IDLE_THRESHOLD = 5; // seconds
const COUNT_AFTER = 60; // Start counting after 1 minute
const ACTIVITY_FILE = 'activity.csv';

// Initialize state
let isIdle = false;
let idleStartTime = null;
let lastActivityTime = Date.now();
let countedIdleTime = 0;
let keyCount = 0;
let mouseMove = 0;

// Format seconds to MM:SS
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins} min ${secs.toString().padStart(2, '0')} sec`;
}

// Ensure CSV file exists with headers
function initCsvFile() {
    if (!fs.existsSync(ACTIVITY_FILE)) {
        fs.writeFileSync(ACTIVITY_FILE, 'timestamp,key_count,mouse_move,time_gap\n');
    }
}

// Save activity data to CSV
function saveActivity() {
    const now = new Date().toISOString();
    const data = `${now},${keyCount},${mouseMove},${formatTime(countedIdleTime)}\n`;
    fs.appendFileSync(ACTIVITY_FILE, data, 'utf8');
}

// Set up event listeners and tracking
function setupTrackers() {
    let lastMousePos = robot.getMousePos();
    let lastKeyState = false;
    
    // Update display function
    const updateDisplay = () => {
        const now = Date.now();
        const timeSinceLastActivity = (now - lastActivityTime) / 1000; // in seconds
        
        process.stdout.clearLine();
        process.stdout.cursorTo(0);
        
        if (timeSinceLastActivity > IDLE_THRESHOLD) {
            if (!isIdle) {
                isIdle = true;
                idleStartTime = now - (IDLE_THRESHOLD * 1000);
            }
            
            const idleDuration = (now - idleStartTime) / 1000;
            
            if (idleDuration > COUNT_AFTER) {
                const countedTime = (idleDuration - COUNT_AFTER);
                process.stdout.write(`IDLE: ${formatTime(idleDuration)} | Counted: ${formatTime(countedTime)} | Total: ${formatTime(countedIdleTime + countedTime)}`);
            } else {
                process.stdout.write(`IDLE: ${formatTime(idleDuration)} | Counting in ${Math.ceil(COUNT_AFTER - idleDuration)}s`);
            }
        } else {
            process.stdout.write(`ACTIVE | Total counted idle: ${formatTime(countedIdleTime)}`);
        }
    };
    
    // Check for activity
    const checkActivity = () => {
        const now = Date.now();
        let activityDetected = false;
        
        try {
            // Check mouse movement
            const currentMousePos = robot.getMousePos();
            if (currentMousePos.x !== lastMousePos.x || currentMousePos.y !== lastMousePos.y) {
                mouseMove++;
                lastMousePos = currentMousePos;
                activityDetected = true;
            }
            
            // Check keyboard activity (simulated)
            const currentKeyState = Math.random() > 0.95; // 5% chance of key press
            if (currentKeyState && !lastKeyState) {
                keyCount++;
                activityDetected = true;
            }
            lastKeyState = currentKeyState;
            
            // Handle activity detection
            if (activityDetected) {
                // If we were idle, add the counted time
                if (isIdle && idleStartTime) {
                    const idleDuration = (now - idleStartTime) / 1000;
                    if (idleDuration > COUNT_AFTER) {
                        const timeToAdd = (idleDuration - COUNT_AFTER);
                        countedIdleTime += timeToAdd;
                        saveActivity();
                        process.stdout.clearLine();
                        process.stdout.cursorTo(0);
                        process.stdout.write(`ACTIVE | Added ${formatTime(timeToAdd)} | Total: ${formatTime(countedIdleTime)}`);
                        setTimeout(updateDisplay, 1500);
                    }
                }
                
                lastActivityTime = now;
                isIdle = false;
                idleStartTime = null;
                updateDisplay();
            }
        } catch (e) {
            console.error('Error:', e.message);
        }
    };
    
    // Set up intervals
    const activityCheckInterval = setInterval(checkActivity, 1000);
    const displayUpdateInterval = setInterval(updateDisplay, 500);
    
    // Initial display
    updateDisplay();
    
    // Handle process exit
    process.on('SIGINT', () => {
        clearInterval(activityCheckInterval);
        clearInterval(displayUpdateInterval);
        console.log('\nSaving final activity data...');
        saveActivity();
        process.exit(0);
    });
}

// Main function
async function main() {
    // Clear screen
    process.stdout.write('\x1Bc');
    
    // Show initial message
    console.log('Activity Tracker - Press Ctrl+C to stop');
    console.log('Status will update in place below:');
    console.log(''); // Empty line for the status
    
    // Initialize the CSV file
    initCsvFile();
    
    // Start tracking
    setupTrackers();
    
    // Save activity every minute
    setInterval(saveActivity, 60000);
}

// Start the application
main().catch(console.error);
