# predict.py
import sys
import json
import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout

def create_sequences(features_scaled, target_scaled, seq_length):
    X, y = [], []
    for i in range(len(features_scaled) - seq_length):
        X.append(features_scaled[i:i+seq_length])
        y.append(target_scaled[i+seq_length])
    return np.array(X), np.array(y)

def main():
    try:
        # 1. Read incoming symbol from Node.js standard input channel
        input_json = sys.stdin.read()
        if not input_json:
            print(json.dumps({"error": "No stock ticker provided"}))
            return
        
        payload = json.loads(input_json)
        symbol = payload.get("symbol") # e.g., "ADANIPOWER.NS"
        
        # 2. Fetch data (2-year timeframe to match your code)
        ticker = yf.Ticker(symbol)
        data = ticker.history(period="2y")
        
        if data.empty:
            print(json.dumps({"error": f"No data found for ticker {symbol}"}))
            return

        # 3. Preprocess columns
        data.columns = [col.lower() for col in data.columns]
        selected_features = ['open', 'close', 'low', 'high', 'volume']
        features_data = data[selected_features].values

        # 4. Independent Scaling Groups (Matching your custom ranges)
        scaler_open_close = MinMaxScaler(feature_range=(0, 4))
        scaler_low_high = MinMaxScaler(feature_range=(0, 2))
        scaler_volume = MinMaxScaler(feature_range=(0, 10))

        scaled_open_close = scaler_open_close.fit_transform(features_data[:, [0, 1]]) # open, close
        scaled_low_high = scaler_low_high.fit_transform(features_data[:, [2, 3]])   # low, high
        scaled_volume = scaler_volume.fit_transform(features_data[:, [4]])          # volume

        scaled_features = np.concatenate((scaled_open_close, scaled_low_high, scaled_volume), axis=1)

        # Separate target scaler for absolute close prices
        y_scaler = MinMaxScaler(feature_range=(0, 1))
        original_close_prices = features_data[:, 1].reshape(-1, 1) # close is at index 1
        scaled_target = y_scaler.fit_transform(original_close_prices)

        # 5. Create Time Sequences
        sequence_length = 50
        X, y = create_sequences(scaled_features, scaled_target, sequence_length)
        num_features = X.shape[2]

        # 6. Build and Train the Network
        # (Using 50 epochs instead of 100 so your Node.js API responds before timing out)
        model_final_prediction = Sequential([
            LSTM(units=50, return_sequences=True, input_shape=(sequence_length, num_features)),
            Dropout(0.2),
            LSTM(units=50, return_sequences=False),
            Dropout(0.2),
            Dense(units=1)
        ])
        model_final_prediction.compile(optimizer='adam', loss='mean_squared_error')
        model_final_prediction.fit(X, y, epochs=50, batch_size=32, verbose=0)

        # 7. Execute 3-Day Recursive Forecast Loop
        three_day_forecast_prices = []
        current_prediction_sequence = scaled_features[-sequence_length:].copy()
        close_index = 1 # Index of 'close' in our selected features list

        for i in range(3):
            input_for_prediction = current_prediction_sequence.reshape(1, sequence_length, num_features)
            
            # Predict scaled close
            scaled_next_day_close_prediction = model_final_prediction.predict(input_for_prediction, verbose=0)[0][0]
            
            # Convert to absolute dollar value
            actual_next_day_close_prediction = y_scaler.inverse_transform([[scaled_next_day_close_prediction]])[0][0]
            three_day_forecast_prices.append(round(float(actual_next_day_close_prediction), 2))

            # Shift the window recursively
            new_timestep_features = current_prediction_sequence[-1].copy()
            new_timestep_features[close_index] = scaled_next_day_close_prediction
            current_prediction_sequence = np.vstack([current_prediction_sequence[1:], new_timestep_features.reshape(1, -1)])

        # 8. Send structured results back to Node.js
        print(json.dumps({
            "symbol": symbol,
            "last_closing_price": round(float(features_data[-1, 1]), 2),
            "forecast": three_day_forecast_prices
        }))

    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == '__main__':
    main()