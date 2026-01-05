// tracker.js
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
let lastMousePos = { x: 0, y: 0 };
let lastKeyState = false;

// Ensure CSV file exists with headers
function initCsvFile() {
    if (!fs.existsSync(ACTIVITY_FILE)) {
        fs.writeFileSync(ACTIVITY_FILE, 'timestamp,key_count,mouse_move,time_gap\n');
    }
}

// Display current status
function displayStatus() {
    console.log('\n=== Activity Tracker Status ===');
    console.log(`Current State: ${isIdle ? 'IDLE' : 'ACTIVE'}`);
    
    if (isIdle && idleSince) {
        const idleDuration = (Date.now() - idleSince) / 1000;
        console.log(`Idle for: ${formatTime(idleDuration)}`);
    }
    
    console.log(`Total counted idle time: ${formatTime(countedIdleTime)}`);
    console.log('==============================');
}

// Save activity data to CSV
function saveActivity() {
    const now = Date.now();
    const timeGap = (now - lastTime) / 1000; // Convert to seconds
    lastTime = now;

    const data = {
        timestamp: now,
        key_count: keyCount,
        mouse_move: mouseMove,
        time_gap: timeGap
    };

    // Reset counters
    keyCount = 0;
    mouseMove = 0;

    // Save to CSV
    const csvLine = `${data.timestamp},${data.key_count},${data.mouse_move},${data.time_gap}\n`;
    fs.appendFileSync(ACTIVITY_FILE, csvLine, 'utf8');

    // Check for idle state (simplified for now)
    const wasIdle = isIdle;
    isIdle = (data.key_count === 0 && data.mouse_move === 0 && data.time_gap > 5);

    // Handle idle state changes
    if (isIdle && !wasIdle) {
        idleSince = now;
    } else if (!isIdle && wasIdle && idleSince) {
        const idleDuration = (now - idleSince) / 1000; // in seconds
        totalIdleTime += idleDuration;
        
        if (idleDuration > 60) {
            countedIdleTime += (idleDuration - 60);
        }
        idleSince = null;
    }
}

// Format seconds to MM:SS
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins} min ${secs.toString().padStart(2, '0')} sec`;
}

// Format seconds to MM:SS
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins} min ${secs.toString().padStart(2, '0')} sec`;
}

// Save activity data to CSV
function saveActivity() {
    const now = new Date().toISOString();
    const data = `${now},${keyCount},${mouseMove},${formatTime(countedIdleTime)}\n`;
    fs.appendFileSync(ACTIVITY_FILE, data, 'utf8');
}

// Set up event listeners
function setupListeners() {
    lastMousePos = robot.getMousePos();
    
    // This will hold our display update function
    let updateDisplay;
    
    // Check for activity
    const checkActivity = () => {
        const now = Date.now();
        let activityDetected = false;
        
        try {
            // Check for mouse movement
            const currentMousePos = robot.getMousePos();
            if (currentMousePos.x !== lastMousePos.x || currentMousePos.y !== lastMousePos.y) {
                lastMousePos = currentMousePos;
                activityDetected = true;
            }
            
            // Check for keyboard activity
            const currentKeyState = Math.random() > 0.95; // Simulate occasional key press
            if (currentKeyState && !lastKeyState) {
                activityDetected = true;
            }
            lastKeyState = currentKeyState;
            
            // Update last activity time if activity was detected
            if (activityDetected) {
                // If we were idle, calculate and add the counted time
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
                
                // Update last activity time and reset idle state
                lastActivityTime = now;
                isIdle = false;
                idleStartTime = null;
                updateDisplay();
            }
        } catch (e) {
            console.error('Error:', e.message);
        }
    };
    
    // Define the display update function
    updateDisplay = () => {
        const now = Date.now();
        const timeSinceLastActivity = (now - lastActivityTime) / 1000; // in seconds
        
        // Clear the current line and move cursor to start
        process.stdout.clearLine();
        process.stdout.cursorTo(0);
        
        // Check if we should be idle
        if (timeSinceLastActivity > IDLE_THRESHOLD) {
            if (!isIdle) {
                isIdle = true;
                idleStartTime = now - (IDLE_THRESHOLD * 1000);
            }
            
            // Calculate idle duration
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
    
    // Set up intervals
    const activityCheckInterval = setInterval(checkActivity, 1000);  // Check activity every second
    const displayUpdateInterval = setInterval(updateDisplay, 500);   // Update display every 500ms
    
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
};

// Main function
async function main() {
    // Clear screen and set up display
    process.stdout.write('\x1Bc');
    
    // Show initial message
    console.log('Activity Tracker - Press Ctrl+C to stop');
    console.log('Status will update in place below:');
    console.log(''); // Empty line for the status
    
    // Initialize the CSV file
    initCsvFile();
    
    // Set up event listeners - this will handle the initial display
    setupListeners();
    
    // Save activity every minute
    setInterval(saveActivity, 60000);
}

// Start the application
main().catch(console.error);
