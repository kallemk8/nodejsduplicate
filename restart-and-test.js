/**
 * 🔄 SERVER RESTART AND TEST SCRIPT
 * 
 * This script helps restart the server with the fixed implementation
 */

const { spawn } = require('child_process');
const axios = require('axios');

async function restartAndTest() {
    console.log('🔄 Restarting server with fixed Outlook sync...');

    // Kill any existing server processes
    console.log('⏹️ Stopping existing servers...');

    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('🚀 Starting server with fixed implementation...');

    // Start the server
    const serverProcess = spawn('npm', ['run', 'dev'], {
        cwd: process.cwd(),
        stdio: 'pipe'
    });

    let serverReady = false;

    serverProcess.stdout.on('data', (data) => {
        const output = data.toString();
        console.log(output);

        if (output.includes('✅ Fixed Outlook Calendar Sync Service ready')) {
            serverReady = true;
            console.log('🎉 Server is ready with fixed sync service!');

            // Run verification after a delay
            setTimeout(async () => {
                console.log('\n🧪 Running verification tests...');
                try {
                    const { spawn: spawnVerification } = require('child_process');
                    const verification = spawnVerification('node', ['outlook-sync-fix-verification.js'], {
                        cwd: process.cwd(),
                        stdio: 'inherit'
                    });

                    verification.on('close', (code) => {
                        console.log(`\n🏁 Verification completed with code ${code}`);
                    });
                } catch (error) {
                    console.error('❌ Verification failed:', error.message);
                }
            }, 5000);
        }
    });

    serverProcess.stderr.on('data', (data) => {
        console.error('Server Error:', data.toString());
    });

    serverProcess.on('close', (code) => {
        console.log(`Server process exited with code ${code}`);
    });

    // Handle process termination
    process.on('SIGINT', () => {
        console.log('\n⏹️ Stopping server...');
        serverProcess.kill();
        process.exit(0);
    });
}

restartAndTest().catch(console.error);
