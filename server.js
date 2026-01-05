const express = require('express');
const http = require('http');
const path = require('path');
const robot = require('robotjs');

const app = express();
const server = http.createServer(app);
const port = 3000;

// Serve static files from public directory
app.use(express.static('public'));

// State
let keyCount = 0;
let mouseMove = 0;
let lastActivityTime = Date.now();
let idleStart = 0;
let totalCountedIdle = 0;
let isCounting = false;
let hasPassedFirstMinute = false;

// Track mouse movement
let lastMousePos = robot.getMousePos();
setInterval(() => {
    const currentPos = robot.getMousePos();
    if (currentPos.x !== lastMousePos.x || currentPos.y !== lastMousePos.y) {
        mouseMove++;
        lastMousePos = currentPos;
        lastActivityTime = Date.now();
    }
}, 100);

// Track keyboard input (simplified for demo)
process.stdin.on('keypress', () => {
    keyCount++;
    lastActivityTime = Date.now();
});

// Check for activity and update state
setInterval(() => {
    const now = Date.now();
    const timeSinceLastActivity = (now - lastActivityTime) / 1000; // in seconds
    
    if (timeSinceLastActivity > 5) { // 5 seconds of inactivity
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
                totalCountedIdle += 1; // We check every second
            }
        }
    } else {
        if (isCounting) {
            isCounting = false;
        }
    }
}, 1000);

// SSE endpoint for real-time updates
app.get('/updates', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    // Send initial data
    res.write(`data: ${JSON.stringify({ idleTime: Math.floor(totalCountedIdle) })}\n\n`);

    // Send updates every second
    const interval = setInterval(() => {
        res.write(`data: ${JSON.stringify({ idleTime: Math.floor(totalCountedIdle) })}\n\n`);
    }, 1000);

    // Clean up on client disconnect
    req.on('close', () => {
        clearInterval(interval);
        res.end();
    });
});

// Start server
server.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log('Press Ctrl+C to stop the server');
});

// Handle process exit
process.on('SIGINT', () => {
    console.log('\nShutting down server...');
    process.exit(0);
});
