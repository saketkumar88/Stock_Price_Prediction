// server.js (Node.js Backend Setup)
const express = require('express');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path'); // Added to safely resolve environment paths
const app = express();

app.use(cors());
app.use(express.json());

app.post('/api/forecast', (req, res) => {
    const { symbol } = req.body; // Expects: { "symbol": "ADANIPOWER.NS" }

    if (!symbol) {
        return res.status(400).json({ error: "Missing required stock ticker parameter." });
    }

    // Resolve the exact absolute path to the virtual environment python executable
    const pythonPath = path.join(__dirname, '.venv', 'Scripts', 'python.exe');

    // Launch the python processing environment pipeline using the exact .venv binary
    const pythonProcess = spawn(pythonPath, ['predict.py']);

    // Send the requested ticker to Python via system stdin stream
    pythonProcess.stdin.write(JSON.stringify({ symbol }));
    pythonProcess.stdin.end();

    let outputData = '';
    let errorData = '';

    // Stream computational data segments from the script output
    pythonProcess.stdout.on('data', (chunk) => {
        outputData += chunk.toString();
    });

    // Capture standard system error messages if crashes occur
    pythonProcess.stderr.on('data', (chunk) => {
        errorData += chunk.toString();
    });

    // Handle child lifecycle exit execution callbacks
    pythonProcess.on('close', (exitCode) => {
        if (exitCode !== 0) {
            console.error(`Subprocess pipeline crash logs: ${errorData}`);
            return res.status(500).json({ error: "Dynamic model training routine failed." });
        }

        try {
            if (!outputData.trim()) {
                console.error(`Python script exited successfully but returned no data. Logs: ${errorData}`);
                return res.status(500).json({ error: "Model returned an empty response." });
            }

            const systemResult = JSON.parse(outputData);
            if (systemResult.error) {
                return res.status(400).json({ error: systemResult.error });
            }

            // Return target stock predictions cleanly back to user dashboard UI
            res.json({
                success: true,
                symbol: systemResult.symbol,
                last_close: systemResult.last_closing_price,
                day_1_forecast: systemResult.forecast[0],
                day_2_forecast: systemResult.forecast[1],
                day_3_forecast: systemResult.forecast[2]
            });
            
        } catch (jsonErr) {
            console.error(`JSON Parse Error. Raw Output: ${outputData}`);
            res.status(500).json({ error: "Failed to decipher model computational return stream." });
        }
    });
});

const PORT = 3000;
app.listen(PORT, () => console.log(`Active training backend microservice hosting live on port ${PORT}`));