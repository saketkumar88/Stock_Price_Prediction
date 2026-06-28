document.addEventListener('DOMContentLoaded', () => {
    const tickerInput = document.getElementById('tickerInput');
    const forecastBtn = document.getElementById('forecastBtn');
    const loaderContainer = document.getElementById('loaderContainer');
    const resultsSection = document.getElementById('resultsSection');
    
    // Result Target Elements
    const displaySymbol = document.getElementById('displaySymbol');
    const displayClose = document.getElementById('displayClose');
    const day1Price = document.getElementById('day1Price');
    const day2Price = document.getElementById('day2Price');
    const day3Price = document.getElementById('day3Price');

    // Handle Button Click Action
    forecastBtn.addEventListener('click', () => {
        const symbol = tickerInput.value.trim().toUpperCase();
        if (!symbol) {
            alert('Please enter a valid stock ticker symbol.');
            return;
        }
        executeForecastRequest(symbol);
    });

    // Handle Quick Select Tags Click Event
    document.querySelectorAll('.tag').forEach(tag => {
        tag.addEventListener('click', (e) => {
            const selectedTicker = e.target.getAttribute('data-ticker');
            tickerInput.value = selectedTicker;
            executeForecastRequest(selectedTicker);
        });
    });

    // Asynchronous API Pipeline Communication
    async function executeForecastRequest(tickerSymbol) {
        // Toggle view states: display loader screen, hide older results panel
        loaderContainer.classList.remove('hidden');
        resultsSection.classList.add('hidden');
        forecastBtn.disabled = true;

        try {
            const response = await fetch('http://localhost:3000/api/forecast', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ symbol: tickerSymbol })
            });

            const data = await response.json();

            if (data.success) {
                // Populate Dashboard Metrics UI elements
                displaySymbol.textContent = data.symbol;
                displayClose.textContent = data.last_close.toFixed(2);
                day1Price.textContent = data.day_1_forecast.toFixed(2);
                day2Price.textContent = data.day_2_forecast.toFixed(2);
                day3Price.textContent = data.day_3_forecast.toFixed(2);

                // Reveal compiled forecast dashboard layout panel
                resultsSection.classList.remove('hidden');
            } else {
                alert(`Error executing workflow: ${data.error}`);
            }
        } catch (error) {
            console.error('Network layer communication exception: ', error);
            alert('Failed to connect to the backend server application. Ensure node server.js is actively running.');
        } finally {
            // Drop state flags: hide loader UI components, restore buttons activation status
            loaderContainer.classList.add('hidden');
            forecastBtn.disabled = false;
        }
    }
});